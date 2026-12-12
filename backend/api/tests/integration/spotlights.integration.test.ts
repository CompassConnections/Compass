import {createSpotlight} from 'api/create-spotlight'
import {getSpotlights} from 'api/get-spotlights'
import {getSpotlightsAdmin} from 'api/get-spotlights-admin'
import {AuthedUser} from 'api/helpers/endpoint'
import {updateSpotlight} from 'api/update-spotlight'
import {ENV_CONFIG} from 'common/envs/constants'

import {getTestDb, resetDb, seedUser} from './helpers/db'

// Who the home page may show, against real Postgres: a live card of a member who consents and who is
// on Compass right now, whether their profile is public or members-only. A member who paused their
// profile is left out while it lasts, and so are a banned account and a demo one. The test is on the
// read, so the card leaves and returns with the member, and an admin cannot publish one in the
// meantime.

const [ADMIN] = ENV_CONFIG.adminIds
const as = (uid: string) => ({uid}) as AuthedUser
const QUOTE = 'I left the lab to grow vegetables and have not regretted a single morning since.'

const CONSENTING = {spotlight_consent: true, visibility: 'public'}

async function seedSpotlight(userId: string, status = 'live') {
  const {id} = await getTestDb().one(
    `insert into profile_spotlights (user_id, name, username, quote, status)
     values ($(userId), $(name), $(username), $(quote), $(status))
     returning id`,
    {userId, name: `Name ${userId}`, username: `username_${userId}`, quote: QUOTE, status},
  )
  return Number(id)
}

const shown = async () => {
  const {spotlights} = (await getSpotlights({}, undefined as any, {} as any)) as any
  return spotlights.map((s: any) => s.username).sort()
}

describe('spotlights', () => {
  beforeEach(async () => {
    await resetDb()
    await seedUser(ADMIN)
    await seedUser('here', {profile: CONSENTING})
    await seedUser('paused', {profile: {...CONSENTING, disabled: true}})
    await seedUser('banned', {user: {is_banned_from_posting: true}, profile: CONSENTING})
    await seedUser('demo', {user: {is_demo: true}, profile: CONSENTING})
    await seedUser('members_only', {profile: {...CONSENTING, visibility: 'member'}})
    await seedUser('withdrawn', {profile: {...CONSENTING, spotlight_consent: false}})
  })

  it('shows a live card only of a member who is on Compass', async () => {
    for (const id of ['here', 'paused', 'banned', 'demo', 'members_only', 'withdrawn']) {
      await seedSpotlight(id)
    }
    expect(await shown()).toEqual(['username_here', 'username_members_only'])
  })

  it('takes the card away when the member pauses, and brings it back with them', async () => {
    await seedSpotlight('here')
    const pg = getTestDb()

    await pg.none(`update profiles set disabled = true where user_id = 'here'`)
    expect(await shown()).toEqual([])

    await pg.none(`update profiles set disabled = false where user_id = 'here'`)
    expect(await shown()).toEqual(['username_here'])
  })

  it('tells the admin which cards are hidden for that reason, and offers no paused candidate', async () => {
    await seedSpotlight('paused')
    const {spotlights, candidates} = (await getSpotlightsAdmin({}, as(ADMIN), {} as any)) as any

    expect(spotlights).toEqual([
      expect.objectContaining({username: 'username_paused', consents: true, isMember: false}),
    ])
    // `paused` has a card already; `banned` and `demo` have none and are not on Compass either.
    // A members-only profile is offered like a public one, and marked.
    expect(candidates.map((c: any) => [c.username, c.membersOnly]).sort()).toEqual([
      ['username_here', false],
      ['username_members_only', true],
    ])
  })

  it('drafts and publishes the card of a members-only profile, and says that it is one', async () => {
    const {spotlight} = (await createSpotlight(
      {userId: 'members_only', quote: QUOTE} as any,
      as(ADMIN),
      {} as any,
    )) as any
    expect(spotlight).toMatchObject({status: 'draft', membersOnly: true})

    await expect(
      updateSpotlight({id: spotlight.id, status: 'live'} as any, as(ADMIN), {} as any),
    ).resolves.toMatchObject({spotlight: {status: 'live', membersOnly: true}})
    expect(await shown()).toEqual(['username_members_only'])

    const {spotlights} = (await getSpotlightsAdmin({}, as(ADMIN), {} as any)) as any
    expect(spotlights).toEqual([expect.objectContaining({membersOnly: true, isMember: true})])
  })

  it('refuses a draft of a paused member', async () => {
    await expect(
      createSpotlight({userId: 'paused', quote: QUOTE} as any, as(ADMIN), {} as any),
    ).rejects.toMatchObject({code: 403})

    await expect(
      createSpotlight({userId: 'here', quote: QUOTE} as any, as(ADMIN), {} as any),
    ).resolves.toMatchObject({spotlight: {status: 'draft', isMember: true}})
  })

  it('refuses to publish the card of a paused member, and still lets it be taken down', async () => {
    const id = await seedSpotlight('paused', 'draft')
    await expect(
      updateSpotlight({id, status: 'live'} as any, as(ADMIN), {} as any),
    ).rejects.toMatchObject({code: 403})

    await expect(
      updateSpotlight({id, status: 'retired'} as any, as(ADMIN), {} as any),
    ).resolves.toMatchObject({spotlight: {status: 'retired', isMember: false}})
  })
})
