import {createPrivateUserMessageChannel} from 'api/create-private-user-message-channel'
import {createUserAndProfile} from 'api/create-user-and-profile'
import {getProfileFeed} from 'api/get-profile-feed'
import {getProfiles} from 'api/get-profiles'
import {getReferralLeaderboardHandler as getReferralLeaderboard} from 'api/get-referral-leaderboard'
import {getSpaces} from 'api/get-spaces'
import {getUserAndProfile} from 'api/get-user-and-profile'
import {AuthedUser} from 'api/helpers/endpoint'
import {joinSpace} from 'api/join-space'
import {leaveSpace} from 'api/leave-space'
import {likeProfile} from 'api/like-profile'
import {searchUsers} from 'api/search-users'
import {setSpaceMemberAdmin} from 'api/set-space-member-admin'
import {updateConnectionInterests} from 'api/update-connection-interests'
import {updateProfileEndpoint} from 'api/update-profile'
import {updateSpaceSettings} from 'api/update-space-settings'
import {ENV_CONFIG} from 'common/envs/constants'
import {SPACE_EXIT_CHOICE_CODE, SPACE_ONLY_CODE, VERIFIED_SENDERS_ONLY_CODE} from 'common/spaces'
import * as emails from 'email/functions/helpers'
import * as mobile from 'shared/mobile'
import {getLocalDensity} from 'shared/outreach/local-density'

import {asAnon, getTestDb, resetDb, seedUser} from './helpers/db'

jest.mock('common/discord/core', () => ({sendDiscordMessage: jest.fn()}))
jest.mock('email/functions/helpers', () => ({
  sendSpaceAddedEmail: jest.fn(),
  sendWelcomeEmail: jest.fn(),
}))
jest.mock('shared/mobile', () => ({
  sendWebNotifications: jest.fn(),
  sendMobileNotifications: jest.fn(),
}))
jest.mock('shared/compatibility/compute-scores', () => ({
  recomputeCompatibilityScoresForUser: jest.fn(),
}))
// Sign-up reaches for storage (a generated avatar), analytics and the VPN table; none is under test.
jest.mock('shared/firebase-utils', () => ({getBucket: jest.fn()}))
jest.mock('shared/helpers/generate-and-update-avatar-urls', () => ({
  generateAvatarUrl: jest.fn(async () => 'https://example.com/avatar.png'),
}))
jest.mock('shared/analytics', () => ({getIp: jest.fn(() => '127.0.0.1'), track: jest.fn()}))
jest.mock('shared/moderation/vpn-check', () => ({
  isVpnTableComplete: jest.fn(async () => false),
  lookupVpnNetwork: jest.fn(async () => null),
}))
// Starting a conversation asks Firebase whether the address is verified.
jest.mock('firebase-admin', () => ({
  auth: jest.fn(() => ({getUser: jest.fn(async () => ({emailVerified: true, email: 'a@b.c'}))})),
}))

// Spaces (docs/spaces.md), against real Postgres. The table of §6 is the contract: a member who
// chose "only my spaces" is found and written to only by people who share a space with them, and
// finds and writes only to those people. Each surface where a profile can appear is checked here,
// because the landing pages promise it.

// The cast, by what the table of §6 calls them.
const VEGAN_ONLY = 'vegan_only' // space-only member of the Vegan space
const VEGAN_OPEN = 'vegan_open' // open member of the Vegan space
const IMPACT_ONLY = 'impact_only' // space-only member of the Impact space
const OUTSIDER = 'outsider' // member of no space
const OTHER_OUTSIDER = 'other_outsider'

const as = (uid: string) => ({uid}) as AuthedUser
const call = (handler: any, props: unknown, uid?: string) =>
  handler(props, uid ? as(uid) : undefined, {} as any)

const searchIds = async (uid: string, props: Record<string, unknown> = {}) => {
  const {status, profiles} = await call(getProfiles, {limit: 20, shortBio: true, ...props}, uid)
  expect(status).toBe('success')
  return (profiles as any[]).map((profile) => profile.user_id).sort()
}

const join = (userId: string, space: string, extra: Record<string, unknown> = {}) =>
  getTestDb().none(
    `insert into space_members (user_id, space, source, paths, verified_paths)
     values ($(userId), $(space), 'self', $(paths), $(verifiedPaths))`,
    {userId, space, paths: [], verifiedPaths: [], ...extra},
  )

const spacesOf = (userId: string) =>
  getTestDb().map(
    `select space from space_members where user_id = $1 and removed_until is null order by space`,
    [userId],
    (r) => r.space as string,
  )

const profileRow = (userId: string) =>
  getTestDb().one(`select * from profiles where user_id = $1`, [userId])

const vegan = {diet: ['vegan'], headline: 'A headline', city_latitude: 50.85, city_longitude: 4.35}
const here = {headline: 'A headline', city_latitude: 50.85, city_longitude: 4.35}

beforeEach(async () => {
  await resetDb()
  jest.clearAllMocks()
  await seedUser(VEGAN_ONLY, {profile: {...vegan, discoverable_outside_spaces: false}})
  await seedUser(VEGAN_OPEN, {profile: vegan})
  await seedUser(IMPACT_ONLY, {profile: {...here, discoverable_outside_spaces: false}})
  await seedUser(OUTSIDER, {profile: here})
  await seedUser(OTHER_OUTSIDER, {profile: here})
  await join(VEGAN_ONLY, 'vegan')
  await join(VEGAN_OPEN, 'vegan')
  await join(IMPACT_ONLY, 'impact', {paths: ['work']})
})

describe('who finds whom in search', () => {
  it('a member of no space finds open members and no space-only member', async () => {
    expect(await searchIds(OUTSIDER)).toEqual([OTHER_OUTSIDER, VEGAN_OPEN].sort())
  })

  it('an open member of a space finds their space and everyone open', async () => {
    expect(await searchIds(VEGAN_OPEN)).toEqual([OTHER_OUTSIDER, OUTSIDER, VEGAN_ONLY].sort())
  })

  it('a space-only member finds only the members of their space, from the general directory too', async () => {
    expect(await searchIds(VEGAN_ONLY)).toEqual([VEGAN_OPEN])
    expect(await searchIds(IMPACT_ONLY)).toEqual([])
  })

  it('counts what it lists', async () => {
    const {count} = await call(getProfiles, {limit: 20, shortBio: true}, VEGAN_ONLY)
    expect(count).toBe(1)
  })

  it('"only my spaces" means nothing once the member is in no space', async () => {
    await getTestDb().none(`delete from space_members where user_id = $1`, [VEGAN_ONLY])
    expect(await searchIds(OUTSIDER)).toContain(VEGAN_ONLY)
    expect(await searchIds(VEGAN_ONLY)).toContain(OUTSIDER)
  })

  it('a member a moderator removed no longer shares the space', async () => {
    await getTestDb().none(
      `update space_members set removed_until = now() + interval '3 months' where user_id = $1`,
      [VEGAN_OPEN],
    )
    expect(await searchIds(VEGAN_OPEN)).not.toContain(VEGAN_ONLY)
    expect(await searchIds(VEGAN_ONLY)).toEqual([])
  })

  it('an administrator reads past the rule, as with blocks', async () => {
    const [adminId] = ENV_CONFIG.adminIds
    await seedUser(adminId, {profile: here})
    expect(await searchIds(adminId)).toEqual(
      [IMPACT_ONLY, OTHER_OUTSIDER, OUTSIDER, VEGAN_ONLY, VEGAN_OPEN].sort(),
    )
  })
})

describe('the directory of one space', () => {
  it('lists the members of the space to a member', async () => {
    expect(await searchIds(VEGAN_OPEN, {space: 'vegan'})).toEqual([VEGAN_ONLY])
  })

  it('is refused to someone outside it', async () => {
    await expect(call(getProfiles, {limit: 20, space: 'vegan'}, OUTSIDER)).rejects.toMatchObject({
      code: 403,
    })
  })

  it('checks the Vegan rule on every read', async () => {
    // The row is still there, the diet no longer passes: not shown as a vegan.
    await getTestDb().none(
      `update profiles set diet = array['vegan','omnivore'] where user_id = $1`,
      [VEGAN_ONLY],
    )
    expect(await searchIds(VEGAN_OPEN, {space: 'vegan'})).toEqual([])
  })

  it('filters on verified members, and carries the badge on cards inside the space only', async () => {
    await seedUser('impact_open', {profile: here})
    await seedUser('impact_verified', {profile: here})
    await join('impact_open', 'impact', {paths: ['time']})
    await join('impact_verified', 'impact', {paths: ['work'], verifiedPaths: ['work']})

    expect(await searchIds('impact_open', {space: 'impact', verified_only: true})).toEqual([
      'impact_verified',
    ])

    const inside = await call(
      getProfiles,
      {limit: 20, shortBio: true, space: 'impact'},
      'impact_open',
    )
    const cardInside = inside.profiles.find((p: any) => p.user_id === 'impact_verified')
    expect(cardInside.spaces).toEqual([{space: 'impact', paths: ['work'], verified: true}])

    const general = await call(getProfiles, {limit: 20, shortBio: true}, OUTSIDER)
    const cardOutside = general.profiles.find((p: any) => p.user_id === 'impact_verified')
    expect(cardOutside.spaces).toEqual([{space: 'impact', paths: ['work'], verified: false}])
  })
})

describe('filters that belong to a space', () => {
  it('ignores "verified only" outside a space, where it means nothing', async () => {
    expect(await searchIds(OUTSIDER, {verified_only: true})).toEqual(await searchIds(OUTSIDER))
  })

  // docs/covid-conscious-space.md §5.1: the space is for people who take precautions now, and its
  // members can add the people outside it who ticked "Open to COVID precautions".
  describe('"include people open to precautions", in the Covid-conscious space', () => {
    const CC = 'cc_open' // open member of the Covid-conscious space
    const CC_OTHER = 'cc_other'
    const CC_ONLY = 'cc_only' // space-only member of it
    const OPEN = 'open_to_precautions' // outside it, ticked "Open to COVID precautions"
    const OPEN_HIDDEN = 'open_hidden' // the same, and keeps the tick from members

    beforeEach(async () => {
      const cc = {...here, covid_conscious: true}
      await seedUser(CC, {profile: cc})
      await seedUser(CC_OTHER, {profile: cc})
      await seedUser(CC_ONLY, {profile: {...cc, discoverable_outside_spaces: false}})
      await seedUser(OPEN, {profile: {...here, covid_open: true}})
      await seedUser(OPEN_HIDDEN, {
        profile: {...here, covid_open: true, field_visibility: {covid_open: 'only_me'}},
      })
      for (const userId of [CC, CC_OTHER, CC_ONLY]) await join(userId, 'covid-conscious')
    })

    it('lists the members alone until it is turned on', async () => {
      expect(await searchIds(CC, {space: 'covid-conscious'})).toEqual([CC_ONLY, CC_OTHER].sort())
    })

    it('adds who ticked it and shows it to members, and nobody else from outside', async () => {
      expect(await searchIds(CC, {space: 'covid-conscious', include_covid_open: true})).toEqual(
        [CC_ONLY, CC_OTHER, OPEN].sort(),
      )
    })

    it('adds no one for a member who chose "only my spaces"', async () => {
      expect(
        await searchIds(CC_ONLY, {space: 'covid-conscious', include_covid_open: true}),
      ).toEqual([CC, CC_OTHER].sort())
    })

    it('means nothing in another space or in the general directory', async () => {
      expect(await searchIds(VEGAN_OPEN, {space: 'vegan', include_covid_open: true})).toEqual([
        VEGAN_ONLY,
      ])
      expect(await searchIds(OUTSIDER, {include_covid_open: true})).toEqual(
        await searchIds(OUTSIDER),
      )
    })

    it('does not let the tick into the space', async () => {
      await expect(
        call(joinSpace, {space: 'covid-conscious', source: 'self'}, OPEN),
      ).rejects.toMatchObject({code: 403})
    })
  })
})

describe('the other lists', () => {
  it('searching by name finds only who the directory would', async () => {
    const names = async (uid: string) =>
      ((await call(searchUsers, {term: 'Name', page: 0, limit: 20}, uid)) as any[])
        .map((user) => user.id)
        .sort()
    expect(await names(OUTSIDER)).toEqual([OTHER_OUTSIDER, OUTSIDER, VEGAN_OPEN].sort())
    expect(await names(VEGAN_ONLY)).toEqual([VEGAN_ONLY, VEGAN_OPEN].sort())
  })

  it('the public feed leaves out a space-only member, even with a public profile', async () => {
    await getTestDb().none(`update profiles set visibility = 'public', looking_for_matches = true`)
    const {items} = await call(getProfileFeed, {})
    const usernames = items.map((item: any) => item.username)
    expect(usernames).toContain(`username_${VEGAN_OPEN}`)
    expect(usernames).not.toContain(`username_${VEGAN_ONLY}`)
    expect(usernames).not.toContain(`username_${IMPACT_ONLY}`)
  })

  it('"members near you" counts and names only people the recipient could find', async () => {
    const forOutsider = await getLocalDensity(OUTSIDER)
    expect(forOutsider?.count).toBe(2)
    expect(forOutsider?.nearby.map((m) => m.username)).not.toContain(`username_${VEGAN_ONLY}`)

    const forVeganOnly = await getLocalDensity(VEGAN_ONLY)
    expect(forVeganOnly?.nearby.map((m) => m.username)).toEqual([`username_${VEGAN_OPEN}`])
  })

  it('"members near you" names nobody who hides their location or has a block with the recipient', async () => {
    // Still counted: the count is the number the outreach dashboard shows.
    await getTestDb().none(
      `update profiles set field_visibility = '{"location": "only_me"}' where user_id = $1`,
      [OTHER_OUTSIDER],
    )
    await getTestDb().none(
      `update private_users set data = jsonb_set(data, '{blockedUserIds}', $2::jsonb)
       where id = $1`,
      [VEGAN_OPEN, JSON.stringify([OUTSIDER])],
    )
    const density = await getLocalDensity(OUTSIDER)
    expect(density?.count).toBe(2)
    expect(density?.nearby).toEqual([])
    expect(density?.nearbyPublic).toEqual([])
  })

  it('"public people near you" means a public location too', async () => {
    await getTestDb().none(`update profiles set visibility = 'public'`)
    await getTestDb().none(
      `update profiles set field_visibility = '{"location": "member"}' where user_id = $1`,
      [OTHER_OUTSIDER],
    )
    const density = await getLocalDensity(OUTSIDER)
    expect(density?.nearby.map((m) => m.username).sort()).toEqual(
      [`username_${OTHER_OUTSIDER}`, `username_${VEGAN_OPEN}`].sort(),
    )
    expect(density?.nearbyPublic.map((m) => m.username)).toEqual([`username_${VEGAN_OPEN}`])
  })

  it('the referral leaderboard shows a space-only member to everyone', async () => {
    await getTestDb().none(`update profiles set referred_by_user_id = $1 where user_id = $2`, [
      VEGAN_ONLY,
      OUTSIDER,
    ])
    const board = async (uid?: string) =>
      (await call(getReferralLeaderboard, {}, uid)).entries.map((e: any) => e.userId)
    expect(await board()).toContain(VEGAN_ONLY)
    expect(await board(OUTSIDER)).toContain(VEGAN_ONLY)
    expect(await board(VEGAN_ONLY)).toContain(VEGAN_ONLY)
  })

  it('memberships cannot be read with the anon key', async () => {
    await expect(asAnon((tx) => tx.any('select * from space_members'))).rejects.toThrow(
      /permission denied/,
    )
    await expect(
      asAnon((tx) => tx.any('select * from space_verification_requests')),
    ).rejects.toThrow(/permission denied/)
    await expect(asAnon((tx) => tx.any('select * from space_proposals'))).rejects.toThrow(
      /permission denied/,
    )
  })
})

describe('a profile page opened by its link', () => {
  it('is readable from outside the space, and says the reader cannot write', async () => {
    await getTestDb().none(`update profiles set visibility = 'member' where user_id = $1`, [
      VEGAN_ONLY,
    ])
    const {profile} = (await getUserAndProfile(`username_${VEGAN_ONLY}`, OUTSIDER))!
    expect(profile?.headline).toBe('A headline')
    expect((profile as any).can_reach).toBe(false)
  })

  it('lets a member of the same space write', async () => {
    const {profile} = (await getUserAndProfile(`username_${VEGAN_ONLY}`, VEGAN_OPEN))!
    expect((profile as any).can_reach).toBeUndefined()
  })

  it('works both ways: a space-only member can read an outside profile and not write to it', async () => {
    const {profile} = (await getUserAndProfile(`username_${OUTSIDER}`, VEGAN_ONLY))!
    expect(profile?.headline).toBe('A headline')
    expect((profile as any).can_reach).toBe(false)
  })

  it('never sends the setting itself to another member', async () => {
    const {profile} = (await getUserAndProfile(`username_${VEGAN_ONLY}`, VEGAN_OPEN))!
    expect(profile).not.toHaveProperty('discoverable_outside_spaces')
  })

  it('shows the space label to members, always to the same space, and not to the public by default', async () => {
    await getTestDb().none(`update profiles set visibility = 'public' where user_id = $1`, [
      VEGAN_OPEN,
    ])
    const label = [{space: 'vegan', paths: [], verified: false}]
    const seenBy = async (viewer?: string) =>
      ((await getUserAndProfile(`username_${VEGAN_OPEN}`, viewer))!.profile as any).spaces
    expect(await seenBy(OUTSIDER)).toEqual(label)
    // A public profile: the label still starts out for members only.
    expect((await seenBy(undefined)) ?? []).toEqual([])

    await getTestDb().none(`update profiles set field_visibility = $2 where user_id = $1`, [
      VEGAN_OPEN,
      {spaces: 'only_me'},
    ])
    expect((await seenBy(OUTSIDER)) ?? []).toEqual([])
    expect(await seenBy(VEGAN_ONLY)).toEqual(label)
  })
})

describe('who can write to whom', () => {
  const open = (from: string, to: string) =>
    call(createPrivateUserMessageChannel, {userIds: [to]}, from)

  it('refuses a new conversation across the line, in both directions', async () => {
    await expect(open(OUTSIDER, VEGAN_ONLY)).rejects.toMatchObject({
      code: 403,
      details: {context: SPACE_ONLY_CODE},
    })
    await expect(open(VEGAN_ONLY, OUTSIDER)).rejects.toMatchObject({code: 403})
    await expect(open(IMPACT_ONLY, VEGAN_ONLY)).rejects.toMatchObject({code: 403})
  })

  it('allows one inside a shared space', async () => {
    // Long enough bios are not what is under test: the profile gate is, and it comes after.
    const result = await open(VEGAN_OPEN, VEGAN_ONLY).catch((error: any) => error)
    expect(result?.details?.context).not.toBe(SPACE_ONLY_CODE)
  })

  it('keeps a conversation that already exists', async () => {
    const pg = getTestDb()
    const channel = await pg.one(
      `insert into private_user_message_channels default values returning id`,
    )
    for (const userId of [OUTSIDER, VEGAN_ONLY]) {
      await pg.none(
        `insert into private_user_message_channel_members (channel_id, user_id) values ($1, $2)`,
        [channel.id, userId],
      )
    }
    expect(await open(OUTSIDER, VEGAN_ONLY)).toMatchObject({channelId: Number(channel.id)})
  })

  it('refuses a like and a declared interest across the line', async () => {
    await expect(call(likeProfile, {targetUserId: VEGAN_ONLY}, OUTSIDER)).rejects.toMatchObject({
      code: 403,
    })
    await expect(
      call(
        updateConnectionInterests,
        {targetUserId: VEGAN_ONLY, connectionType: 'friendship', seeking: true},
        OUTSIDER,
      ),
    ).rejects.toMatchObject({code: 403})
  })
})

// "Only verified members can write to me first" (docs/spaces.md §5.3): a member of the Impact space
// may ask that only members verified in it start a conversation with them. One way, and for a new
// conversation only.
describe('only verified members can write first', () => {
  const ASKS = 'impact_asks' // open member of the Impact space who asks for it, not verified herself
  const VERIFIED = 'impact_verified'
  const UNVERIFIED = 'impact_unverified'

  const open = (from: string, to: string | string[]) =>
    call(createPrivateUserMessageChannel, {userIds: [to].flat()}, from)
  const refusal = {code: 403, details: {context: VERIFIED_SENDERS_ONLY_CODE}}
  const flag = async (viewer: string) =>
    ((await getUserAndProfile(`username_${ASKS}`, viewer))!.profile as any)
      .needs_verification_to_write
  const converse = async (a: string, b: string) => {
    const pg = getTestDb()
    const channel = await pg.one(
      `insert into private_user_message_channels default values returning id`,
    )
    for (const userId of [a, b]) {
      await pg.none(
        `insert into private_user_message_channel_members (channel_id, user_id) values ($1, $2)`,
        [channel.id, userId],
      )
    }
    return Number(channel.id)
  }

  beforeEach(async () => {
    await seedUser(ASKS, {profile: here})
    await seedUser(VERIFIED, {profile: here})
    await seedUser(UNVERIFIED, {profile: here})
    await join(ASKS, 'impact', {paths: ['work']})
    await join(VERIFIED, 'impact', {paths: ['work'], verifiedPaths: ['work']})
    await join(UNVERIFIED, 'impact', {paths: ['giving']})
    await call(updateSpaceSettings, {space: 'impact', verifiedSendersOnly: true}, ASKS)
  })

  it('is a setting of the member, reported with their membership', async () => {
    const membership = async () =>
      (await call(getSpaces, {}, ASKS)).spaces.find((s: any) => s.space === 'impact').membership
    expect((await membership()).verifiedSendersOnly).toBe(true)

    const {membership: off} = await call(
      updateSpaceSettings,
      {space: 'impact', verifiedSendersOnly: false},
      ASKS,
    )
    expect(off.verifiedSendersOnly).toBe(false)
    expect((await membership()).verifiedSendersOnly).toBe(false)
    await expect(open(UNVERIFIED, ASKS)).rejects.not.toMatchObject(refusal)
  })

  it('is offered only in a space that verifies, and only to its members', async () => {
    await expect(
      call(updateSpaceSettings, {space: 'vegan', verifiedSendersOnly: true}, VEGAN_OPEN),
    ).rejects.toMatchObject({code: 400})
    await expect(
      call(updateSpaceSettings, {space: 'impact', verifiedSendersOnly: true}, OUTSIDER),
    ).rejects.toMatchObject({code: 403})
  })

  it('refuses a first message from a member who is not verified, in the space or outside it', async () => {
    await expect(open(UNVERIFIED, ASKS)).rejects.toMatchObject(refusal)
    await expect(open(OUTSIDER, ASKS)).rejects.toMatchObject(refusal)
    // A group that holds her is a first message to her too.
    await expect(open(OUTSIDER, [ASKS, OTHER_OUTSIDER])).rejects.toMatchObject(refusal)
  })

  it('lets a verified member write', async () => {
    // Stopped later, by the profile gate, which is not what is under test.
    await expect(open(VERIFIED, ASKS)).rejects.not.toMatchObject(refusal)
  })

  it('counts a verification in that space only, and only while the membership stands', async () => {
    // A row a moderator removed keeps its verified paths, and is not a membership.
    await getTestDb().none(
      `update space_members set removed_until = now() + interval '1 month' where user_id = $1`,
      [VERIFIED],
    )
    await expect(open(VERIFIED, ASKS)).rejects.toMatchObject(refusal)
  })

  it('runs one way: the member who asks can write first, and is then answered', async () => {
    await expect(open(ASKS, UNVERIFIED)).rejects.not.toMatchObject(refusal)
    const channelId = await converse(ASKS, UNVERIFIED)
    expect(await open(UNVERIFIED, ASKS)).toMatchObject({channelId})
  })

  it('stops with the membership: a member removed from the space asks for nothing', async () => {
    await getTestDb().none(
      `update space_members set removed_until = now() + interval '1 month' where user_id = $1`,
      [ASKS],
    )
    await expect(open(OUTSIDER, ASKS)).rejects.not.toMatchObject(refusal)
    expect(await flag(OUTSIDER)).toBeUndefined()
  })

  it('leaves an administrator through, as with the other rules', async () => {
    const [adminId] = ENV_CONFIG.adminIds
    await seedUser(adminId, {profile: here})
    expect(await flag(adminId)).toBeUndefined()
    // Staff also pass the profile gate, so the conversation is opened.
    await expect(open(adminId, ASKS)).resolves.toMatchObject({status: 'success'})
  })

  it('leaves likes and declared interests alone', async () => {
    await expect(call(likeProfile, {targetUserId: ASKS}, UNVERIFIED)).resolves.toBeDefined()
  })

  it('is said on the profile page to a reader who would have to be verified, and to no one else', async () => {
    expect(await flag(UNVERIFIED)).toBe(true)
    expect(await flag(OUTSIDER)).toBe(true)
    expect(await flag(VERIFIED)).toBeUndefined()
    expect(await flag(ASKS)).toBeUndefined()
    // Not on top of "only open to people in their space", which already says the reader cannot write.
    const viaSpaceOnly = (await getUserAndProfile(`username_${VEGAN_ONLY}`, OUTSIDER))!.profile
    expect(viaSpaceOnly).toMatchObject({can_reach: false})
    expect((viaSpaceOnly as any).needs_verification_to_write).toBeUndefined()
  })

  it('is not said to someone she already has a conversation with', async () => {
    await converse(ASKS, UNVERIFIED)
    expect(await flag(UNVERIFIED)).toBeUndefined()
    expect(await flag(OUTSIDER)).toBe(true)
  })
})

describe('joining and leaving', () => {
  it('lets a vegan join, and refuses someone whose profile does not say vegan', async () => {
    await seedUser('new_vegan', {profile: vegan})
    await call(joinSpace, {space: 'vegan', source: 'self'}, 'new_vegan')
    expect(await spacesOf('new_vegan')).toEqual(['vegan'])
    // Joining never changes who can find the member.
    expect((await profileRow('new_vegan')).discoverable_outside_spaces).toBe(true)

    await expect(call(joinSpace, {space: 'vegan', source: 'self'}, OUTSIDER)).rejects.toMatchObject(
      {code: 403},
    )
  })

  it('asks the Impact space for at least one path', async () => {
    await expect(
      call(joinSpace, {space: 'impact', source: 'self'}, OUTSIDER),
    ).rejects.toMatchObject({code: 400})
    const {membership} = await call(
      joinSpace,
      {space: 'impact', source: 'invited', paths: ['time', 'work']},
      OUTSIDER,
    )
    expect(membership).toMatchObject({space: 'impact', source: 'invited', paths: ['work', 'time']})
  })

  it('reports where a member stands with each space', async () => {
    const {spaces, discoverableOutsideSpaces} = await call(getSpaces, {}, VEGAN_ONLY)
    expect(discoverableOutsideSpaces).toBe(false)
    expect(spaces.find((s: any) => s.space === 'vegan').membership).toMatchObject({space: 'vegan'})
    expect(spaces.find((s: any) => s.space === 'impact').canJoin).toBe(true)

    const signedOut = await call(getSpaces, {})
    expect(signedOut.discoverableOutsideSpaces).toBeUndefined()
    expect(signedOut.spaces.every((s: any) => !s.membership && !s.canJoin)).toBe(true)
  })

  it('leaving is immediate for an open member', async () => {
    await call(leaveSpace, {space: 'vegan'}, VEGAN_OPEN)
    expect(await spacesOf(VEGAN_OPEN)).toEqual([])
  })

  it('a space-only member leaving their last space must say what happens next', async () => {
    await expect(call(leaveSpace, {space: 'vegan'}, VEGAN_ONLY)).rejects.toMatchObject({
      code: 400,
      details: {context: SPACE_EXIT_CHOICE_CODE},
    })
    expect(await spacesOf(VEGAN_ONLY)).toEqual(['vegan'])

    await call(leaveSpace, {space: 'vegan', exit: 'pause'}, VEGAN_ONLY)
    expect(await spacesOf(VEGAN_ONLY)).toEqual([])
    expect((await profileRow(VEGAN_ONLY)).disabled).toBe(true)

    await call(leaveSpace, {space: 'impact', exit: 'open'}, IMPACT_ONLY)
    expect((await profileRow(IMPACT_ONLY)).discoverable_outside_spaces).toBe(true)
  })

  it('"only my spaces" is refused to a member of no space', async () => {
    await expect(
      call(updateProfileEndpoint, {discoverable_outside_spaces: false}, OUTSIDER),
    ).rejects.toMatchObject({code: 400})
  })

  it('unticking vegan leaves the Vegan space', async () => {
    await call(updateProfileEndpoint, {diet: ['veg']}, VEGAN_OPEN)
    expect(await spacesOf(VEGAN_OPEN)).toEqual([])
  })

  it('unticking vegan is never a silent change for a space-only member', async () => {
    await expect(call(updateProfileEndpoint, {diet: ['veg']}, VEGAN_ONLY)).rejects.toMatchObject({
      code: 400,
      details: {context: SPACE_EXIT_CHOICE_CODE},
    })
    expect((await profileRow(VEGAN_ONLY)).diet).toEqual(['vegan'])

    await call(updateProfileEndpoint, {diet: ['veg'], space_exit: 'open'}, VEGAN_ONLY)
    expect(await spacesOf(VEGAN_ONLY)).toEqual([])
    expect((await profileRow(VEGAN_ONLY)).discoverable_outside_spaces).toBe(true)
  })

  it('adding vegetarian beside vegan changes nothing', async () => {
    await call(updateProfileEndpoint, {diet: ['vegan', 'veg']}, VEGAN_ONLY)
    expect(await spacesOf(VEGAN_ONLY)).toEqual(['vegan'])
  })
})

describe('sign-up from a space landing page', () => {
  const signUp = (uid: string, profile: Record<string, unknown>, space: Record<string, unknown>) =>
    createUserAndProfile(
      {
        username: `fresh_${uid}`,
        name: 'Fresh Member',
        profile: {visibility: 'member', ...profile},
        space,
      } as any,
      {uid, creds: {kind: 'jwt', data: {email: `${uid}@example.com`}}} as any,
      {get: () => undefined, headers: {}, ip: '127.0.0.1', socket: {}} as any,
    )

  it('registers the member in the space with their answer', async () => {
    await signUp('lander', {diet: ['vegan']}, {slug: 'vegan', openToAll: false})
    const row = await getTestDb().one(`select * from space_members where user_id = 'lander'`)
    expect(row).toMatchObject({space: 'vegan', source: 'landing', onboarding_open_to_all: false})
    expect((await profileRow('lander')).discoverable_outside_spaces).toBe(false)
  })

  it('creates an ordinary member when the rule is not met', async () => {
    await signUp('not_vegan', {diet: ['omnivore']}, {slug: 'vegan', openToAll: false})
    expect(await spacesOf('not_vegan')).toEqual([])
    expect((await profileRow('not_vegan')).discoverable_outside_spaces).toBe(true)
  })
})

describe('the moderator tools', () => {
  const [adminId] = ENV_CONFIG.adminIds
  beforeEach(() => seedUser(adminId, {profile: here}))

  it('are refused to a member', async () => {
    await expect(
      call(
        setSpaceMemberAdmin,
        {userId: OUTSIDER, space: 'impact', action: 'add', notify: true},
        OUTSIDER,
      ),
    ).rejects.toMatchObject({code: 403})
  })

  it('add a member with paths, tell them once, and leave who can find them alone', async () => {
    const add = {userId: OUTSIDER, space: 'impact', action: 'add', paths: ['giving'], notify: true}
    await call(setSpaceMemberAdmin, add, adminId)
    const row = await getTestDb().one(`select * from space_members where user_id = $1`, [OUTSIDER])
    expect(row).toMatchObject({space: 'impact', source: 'moved', paths: ['giving']})
    expect((await profileRow(OUTSIDER)).discoverable_outside_spaces).toBe(true)
    expect(emails.sendSpaceAddedEmail).toHaveBeenCalledTimes(1)
    expect(mobile.sendWebNotifications).toHaveBeenCalledTimes(1)
    expect(mobile.sendMobileNotifications).toHaveBeenCalledTimes(1)
    const notices = await getTestDb().one(
      `select count(*)::int as n from user_notifications where user_id = $1`,
      [OUTSIDER],
    )
    expect(notices.n).toBe(1)

    // A correction of the paths is not news.
    await call(setSpaceMemberAdmin, {...add, paths: ['giving', 'work']}, adminId)
    expect(emails.sendSpaceAddedEmail).toHaveBeenCalledTimes(1)
    expect(mobile.sendMobileNotifications).toHaveBeenCalledTimes(1)
  })

  it('verify without a request, adding the member if needed', async () => {
    await call(
      setSpaceMemberAdmin,
      {
        userId: OUTSIDER,
        space: 'impact',
        action: 'add',
        verifiedPaths: ['work'],
        note: 'Known',
        notify: false,
      },
      adminId,
    )
    const row = await getTestDb().one(`select * from space_members where user_id = $1`, [OUTSIDER])
    expect(row).toMatchObject({
      paths: ['work'],
      verified_paths: ['work'],
      verified_via: 'manual',
      verified_by: adminId,
    })
    expect(emails.sendSpaceAddedEmail).not.toHaveBeenCalled()
  })

  it('refuse to add a non-vegan to the Vegan space, and to verify in it', async () => {
    await expect(
      call(
        setSpaceMemberAdmin,
        {userId: OUTSIDER, space: 'vegan', action: 'add', notify: true},
        adminId,
      ),
    ).rejects.toMatchObject({code: 400})
    await expect(
      call(
        setSpaceMemberAdmin,
        {userId: VEGAN_OPEN, space: 'vegan', action: 'add', verifiedPaths: ['work'], notify: false},
        adminId,
      ),
    ).rejects.toMatchObject({code: 400})
  })

  it('refuse to place a vegan in the Vegan space who keeps their diet from members', async () => {
    await seedUser('vegan_hidden', {
      profile: {...vegan, field_visibility: {diet: 'only_me'}},
    })
    await expect(
      call(
        setSpaceMemberAdmin,
        {userId: 'vegan_hidden', space: 'vegan', action: 'add', notify: true},
        adminId,
      ),
    ).rejects.toMatchObject({code: 400})
    expect(await spacesOf('vegan_hidden')).toEqual([])
    expect(emails.sendSpaceAddedEmail).not.toHaveBeenCalled()

    // Shown to members: placed as before.
    await getTestDb().none(
      `update profiles set field_visibility = '{"diet": "member"}' where user_id = $1`,
      ['vegan_hidden'],
    )
    await call(
      setSpaceMemberAdmin,
      {userId: 'vegan_hidden', space: 'vegan', action: 'add', notify: false},
      adminId,
    )
    expect(await spacesOf('vegan_hidden')).toEqual(['vegan'])
  })

  it('leave a member who joined the Vegan space themselves alone, whatever their diet audience', async () => {
    await getTestDb().none(
      `update profiles set field_visibility = '{"diet": "connected"}' where user_id = $1`,
      [VEGAN_OPEN],
    )
    await call(
      setSpaceMemberAdmin,
      {userId: VEGAN_OPEN, space: 'vegan', action: 'add', notify: false},
      adminId,
    )
    expect(await spacesOf(VEGAN_OPEN)).toEqual(['vegan'])
  })

  it('remove a member for three months, reopen them, and block joining again', async () => {
    await call(
      setSpaceMemberAdmin,
      {userId: VEGAN_ONLY, space: 'vegan', action: 'remove', notify: true},
      adminId,
    )
    expect(await spacesOf(VEGAN_ONLY)).toEqual([])
    expect((await profileRow(VEGAN_ONLY)).discoverable_outside_spaces).toBe(true)
    await expect(
      call(joinSpace, {space: 'vegan', source: 'self'}, VEGAN_ONLY),
    ).rejects.toMatchObject({code: 403})
    const {spaces} = await call(getSpaces, {}, VEGAN_ONLY)
    expect(spaces.find((s: any) => s.space === 'vegan')).toMatchObject({canJoin: false})
    expect(spaces.find((s: any) => s.space === 'vegan').removedUntil).toBeTruthy()
  })
})
