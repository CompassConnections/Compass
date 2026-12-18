// Draft profiles built from a public doc (docs/prebuilt-profiles.md), against real Postgres: which
// members an email may name, what a link opens, claiming, opting out and the daily deletion. The
// storage bucket is a list of file names in memory.
const files = new Set<string>()
const file = (name: string) => ({
  name,
  delete: async () => files.delete(name),
  copy: async (to: {name: string}) => files.add(to.name),
})
jest.mock('shared/firebase-utils', () => ({
  getBucket: () => ({
    file,
    getFiles: async ({prefix}: {prefix: string}) => [
      [...files].filter((name) => name.startsWith(prefix)).map(file),
    ],
  }),
}))

import {AuthedUser} from 'api/helpers/endpoint'
import {
  claimPrebuiltProfile,
  deletePrebuiltProfileEndpoint,
  getPrebuiltProfileEndpoint,
} from 'api/prebuilt-profiles'
import {randomUUID} from 'crypto'
import {findMatchesForDraft} from 'shared/compatibility/compute-scores'
import {
  newPrebuiltToken,
  prebuiltContactProblem,
  purgePrebuiltProfiles,
  replacePrebuiltProfileContent,
  savePrebuiltProfile,
} from 'shared/prebuilt-profiles'

import {asAnon, getTestDb, resetDb, seedUser} from './helpers/db'

const EMAIL = 'Chris.Doe@gmail.com'
const MATCHABLE = {looking_for_matches: true, pinned_url: 'https://x.test/a.jpg'}

const photo = (folder: string) =>
  `https://s.test/v0/b/b/o/${encodeURIComponent(`user-images/${folder}/imported/a.jpg`)}?alt=media`

async function build(email = EMAIL, profile: Record<string, unknown> = {}) {
  const id = randomUUID()
  const token = newPrebuiltToken()
  files.add(`user-images/prebuilt-${id}/imported/a.jpg`)
  await savePrebuiltProfile(getTestDb(), {
    id,
    token,
    contact: email,
    firstName: 'Chris',
    sourceUrl: 'https://chris.test',
    profile: {headline: 'Hi', pinned_url: photo(`prebuilt-${id}`), ...profile} as any,
    matches: [],
  })
  return {id, token}
}
const open = (token: string) => getPrebuiltProfileEndpoint({token}, undefined as any, {} as any)
const claim = (token: string, uid: string) =>
  claimPrebuiltProfile({token}, {uid} as AuthedUser, {} as any) as Promise<any>
const remove = (token: string) =>
  deletePrebuiltProfileEndpoint({token}, undefined as any, {} as any)
const draftIds = () =>
  getTestDb().map('select id from prebuilt_profiles', [], (row) => row.id as string)

beforeEach(async () => {
  files.clear()
  await resetDb()
})

describe('the members an email may name', () => {
  it('names a members-only member, marked as such', async () => {
    await seedUser('open', {profile: {...MATCHABLE, visibility: 'public'}})
    await seedUser('gated', {profile: {...MATCHABLE, visibility: 'member'}})
    const matches = await findMatchesForDraft({}, 10)
    expect(Object.fromEntries(matches.map((m) => [m.userId, m.membersOnly]))).toEqual({
      open: false,
      gated: true,
    })
  })

  it('leaves out everyone a stranger may not be pointed to', async () => {
    await seedUser('paused', {profile: {...MATCHABLE, disabled: true}})
    await seedUser('space-only', {profile: {...MATCHABLE, discoverable_outside_spaces: false}})
    await seedUser('not-looking', {profile: {...MATCHABLE, looking_for_matches: false}})
    await seedUser('no-photo', {profile: {looking_for_matches: true}})
    await seedUser('banned', {user: {is_banned_from_posting: true}, profile: MATCHABLE})
    await seedUser('demo', {user: {is_demo: true}, profile: MATCHABLE})
    expect(await findMatchesForDraft({}, 10)).toEqual([])
  })

  it('applies dealbreakers, the limit, and writes no score', async () => {
    await seedUser('woman', {profile: {...MATCHABLE, gender: 'female'}})
    await seedUser('man', {profile: {...MATCHABLE, gender: 'male'}})
    const wantsWomen = {gender: 'male', pref_gender: ['female']}
    expect((await findMatchesForDraft(wantsWomen, 10)).map((m) => m.userId)).toEqual(['woman'])
    expect(await findMatchesForDraft({}, 1)).toHaveLength(1)
    const {count} = await getTestDb().one('select count(*)::int from compatibility_scores')
    expect(count).toBe(0)
  })

  it('counts a shared interest, which a draft holds by name', async () => {
    const pg = getTestDb()
    await seedUser('a', {profile: MATCHABLE})
    await seedUser('b', {profile: MATCHABLE})
    await pg.none(
      `with o as (insert into interests (name, creator_id) values ('Climbing', 'b') returning id)
       insert into profile_interests (profile_id, option_id)
       select p.id, o.id from profiles p, o where p.user_id = 'b'`,
    )
    const matches = await findMatchesForDraft({interests: ['Climbing']}, 10)
    expect(matches[0].userId).toBe('b')
  })
})

describe('the link', () => {
  it('opens the draft, and the token itself is stored nowhere', async () => {
    const {token} = await build()
    expect(await open(token)).toMatchObject({status: 'ok', firstName: 'Chris'})
    const row = await getTestDb().one('select * from prebuilt_profiles')
    expect(JSON.stringify(row)).not.toContain(token)
  })

  it('answers gone for a token nobody issued, and for an expired draft', async () => {
    expect(await open(newPrebuiltToken())).toEqual({status: 'gone'})
    const {token} = await build()
    await getTestDb().none(`update prebuilt_profiles set expires_at = now() - interval '1 minute'`)
    expect(await open(token)).toEqual({status: 'gone'})
  })

  it('keeps both tables from the anon key', async () => {
    await build()
    for (const table of ['prebuilt_profiles', 'prebuilt_profile_contacts']) {
      await expect(asAnon((tx) => tx.any(`select * from ${table}`))).rejects.toThrow(
        'permission denied',
      )
    }
  })
})

describe('the options of a draft', () => {
  it('are found by name in any casing or by alias, in order and once each, with their names', async () => {
    const pg = getTestDb()
    await seedUser('creator')
    const add = async (name: string) =>
      String(
        (
          await pg.one(
            `insert into interests (name, creator_id) values ($(name), 'creator') returning id`,
            {name},
          )
        ).id,
      )
    const games = await add('Video games')
    const climbing = await add('Climbing')
    await pg.none(`insert into interests_aliases (alias, option_id) values ('Gaming', $(games))`, {
      games,
    })
    const {token} = await build(EMAIL, {interests: ['climbing', 'Gaming', 'VIDEO GAMES', 'Gone']})
    const view = (await open(token)) as any
    expect(view.profile.interests).toEqual([climbing, games])
    expect(view.profile.interests_names).toEqual(['Climbing', 'Video games'])
  })
})

describe('claiming', () => {
  it('hands over the fields with option ids, and the photos under the login', async () => {
    const pg = getTestDb()
    await seedUser('creator')
    const {id: optionId} = await pg.one(
      `insert into interests (name, creator_id) values ('Climbing', 'creator') returning id`,
    )
    const {token} = await build(EMAIL, {interests: ['climbing', 'Merged away long ago']})
    const view = await claim(token, 'newcomer')
    expect(view.profile.interests).toEqual([String(optionId)])
    expect(view.profile.pinned_url).toBe(photo('newcomer'))
    expect(files).toContain('user-images/newcomer/imported/a.jpg')
  })

  it('keeps the draft until the account exists, then closes the link and deletes it', async () => {
    const {token} = await build()
    await claim(token, 'newcomer')
    expect(await purgePrebuiltProfiles(getTestDb())).toBe(0)
    expect(await open(token)).toMatchObject({status: 'ok'})

    await seedUser('newcomer')
    expect(await open(token)).toEqual({status: 'gone'})
    expect(await purgePrebuiltProfiles(getTestDb())).toBe(1)
    // The member's copy of the photo stays.
    expect([...files]).toEqual(['user-images/newcomer/imported/a.jpg'])
  })
})

describe('reading the doc again', () => {
  it('changes what the same link opens, and deletes the photos it no longer shows', async () => {
    const {id, token} = await build()
    const {expires_at} = await getTestDb().one('select expires_at from prebuilt_profiles')
    const kept = `user-images/prebuilt-${id}/imported/b.jpg`
    files.add(kept)
    const pinned_url = photo(`prebuilt-${id}`).replace('a.jpg', 'b.jpg')
    await replacePrebuiltProfileContent(getTestDb(), id, {
      profile: {headline: 'Read from the PDF', pinned_url},
      matches: [{userId: 'u', name: 'U', username: 'u', score: 0.5, membersOnly: false}],
    })
    const view: any = await open(token)
    expect(view.profile).toMatchObject({headline: 'Read from the PDF', pinned_url})
    expect([...files]).toEqual([kept])
    const row = await getTestDb().one('select * from prebuilt_profiles')
    expect(row.matches).toEqual([{userId: 'u', score: 0.5}])
    expect(row.expires_at).toEqual(expires_at)
  })

  it('leaves a draft alone once its author has opened it to sign up', async () => {
    const {id, token} = await build()
    await claim(token, 'newcomer')
    await expect(
      replacePrebuiltProfileContent(getTestDb(), id, {profile: {headline: 'Later'}, matches: []}),
    ).rejects.toThrow('opened it to sign up')
    expect(await open(token)).toMatchObject({profile: {headline: 'Hi'}})
    expect(files).toContain(`user-images/prebuilt-${id}/imported/a.jpg`)
  })
})

describe('deletion', () => {
  it('on request: the draft and its photos go, and the person is never contacted again', async () => {
    const other = await build('someone@else.test')
    const {token} = await build()
    expect(await remove(token)).toEqual({status: 'deleted'})
    expect(await remove(token)).toEqual({status: 'gone'})
    expect(await draftIds()).toEqual([other.id])
    expect([...files]).toEqual([`user-images/prebuilt-${other.id}/imported/a.jpg`])
    // The same inbox under another spelling.
    expect(await prebuiltContactProblem(getTestDb(), 'chrisdoe+x@googlemail.com')).toBe('opted_out')
  })

  it('remembers a handle as it does an address', async () => {
    const {token} = await build('signal:Chris.12')
    expect(await prebuiltContactProblem(getTestDb(), 'signal:chris.12')).toBe('contacted')
    await remove(token)
    expect(await prebuiltContactProblem(getTestDb(), 'signal:chris.12')).toBe('opted_out')
    expect(await prebuiltContactProblem(getTestDb(), 'telegram:chris.12')).toBeNull()
    expect(await prebuiltContactProblem(getTestDb(), 'chris.12')).toBe('invalid')
  })

  it('on the day the email names, and not the day before', async () => {
    const today = await build('today@x.test')
    const tomorrow = await build('tomorrow@x.test')
    const setExpiry = (id: string, sql: string) =>
      getTestDb().none(
        `update prebuilt_profiles
         set expires_at = (date_trunc('day', now() at time zone 'utc') + ${sql}) at time zone 'utc'
         where id = $1`,
        [id],
      )
    await setExpiry(today.id, `interval '23 hours 59 minutes'`)
    await setExpiry(tomorrow.id, `interval '24 hours 1 minute'`)
    expect(await purgePrebuiltProfiles(getTestDb())).toBe(1)
    expect(await draftIds()).toEqual([tomorrow.id])
  })
})

describe('who gets a draft', () => {
  it('nobody twice, even after the draft has expired', async () => {
    await build()
    await getTestDb().none('delete from prebuilt_profiles')
    expect(await prebuiltContactProblem(getTestDb(), EMAIL)).toBe('contacted')
    await expect(build()).rejects.toThrow('duplicate key')
    expect(await draftIds()).toEqual([])
  })

  it('no member, and no invalid address', async () => {
    await seedUser('member')
    await getTestDb().none(
      `update private_users set data = data || '{"email": "chris.doe@gmail.com"}' where id = 'member'`,
    )
    expect(await prebuiltContactProblem(getTestDb(), EMAIL)).toBe('member')
    expect(await prebuiltContactProblem(getTestDb(), 'nope')).toBe('invalid')
    expect(await prebuiltContactProblem(getTestDb(), 'new@x.test')).toBeNull()
  })
})
