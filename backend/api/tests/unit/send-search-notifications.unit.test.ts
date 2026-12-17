jest.mock('shared/supabase/init')
jest.mock('api/get-profiles')
// Their own tests cover the purges; here they only have to run without touching the mocked database.
jest.mock('api/helpers/reported-conversations')
jest.mock('shared/prebuilt-profiles')
jest.mock('api/profile-snapshot')
jest.mock('api/send-answer-reminders')
jest.mock('email/functions/helpers')
jest.mock('common/discord/core')
jest.mock('shared/mobile')
jest.mock('shared/supabase/notifications')

import * as profileModules from 'api/get-profiles'
import * as snapshotModules from 'api/profile-snapshot'
import * as searchNotificationModules from 'api/send-search-notifications'
import * as helperModules from 'email/functions/helpers'
import * as mobileModules from 'shared/mobile'
import * as supabaseInit from 'shared/supabase/init'
import * as notificationModules from 'shared/supabase/notifications'

const CREATOR_ID = 'creator-1'
const SEND_ID = 42

const search = (id: number, creator_id = CREATOR_ID) => ({
  id,
  created_time: '2026-07-01T00:00:00Z',
  creator_id,
  search_filters: {genders: ['female']},
  location: null,
  last_notified_at: null,
  last_checked_at: null,
  search_name: null,
})

const profile = (user_id: string) => ({
  user_id,
  name: `name-${user_id}`,
  user: {id: user_id, name: `name-${user_id}`, username: user_id},
})

describe('sendSearchNotifications', () => {
  let mockPg = {} as any
  let takenAt: Date

  beforeEach(() => {
    jest.resetAllMocks()
    takenAt = new Date()

    mockPg = {
      manyOrNone: jest.fn(),
      none: jest.fn().mockResolvedValue(undefined),
      // The only `one` in this path is the search_alert_sends insert.
      one: jest.fn().mockResolvedValue({id: SEND_ID}),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)

    // A healthy, freshly built snapshot with one changed profile in it.
    ;(snapshotModules.hasStagingSnapshot as jest.Mock).mockResolvedValue(false)
    ;(snapshotModules.buildStagingSnapshot as jest.Mock).mockResolvedValue(undefined)
    ;(snapshotModules.isSnapshotUsable as jest.Mock).mockResolvedValue(true)
    ;(snapshotModules.promoteStagingSnapshot as jest.Mock).mockResolvedValue(undefined)
    ;(snapshotModules.getStagingTakenAt as jest.Mock).mockResolvedValue(takenAt)
    ;(snapshotModules.getChangedUserIds as jest.Mock).mockResolvedValue(['woman-1'])
    ;(snapshotModules.withSchema as jest.Mock).mockImplementation(
      (_pg: any, _schema: string, fn: any) => fn(mockPg),
    )
    ;(helperModules.sendSearchAlertsEmail as jest.Mock).mockResolvedValue(null)
    ;(mobileModules.sendWebNotifications as jest.Mock).mockResolvedValue(undefined)
    ;(mobileModules.sendMobileNotifications as jest.Mock).mockResolvedValue(undefined)
    ;(notificationModules.insertNotificationToSupabase as jest.Mock).mockResolvedValue(undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  /** searches, then users, then private_users */
  const mockQueries = (
    searches: any[],
    // An empty `notificationPreferences` is what a member who never touched their settings has, and
    // it means every destination is on.
    privateUserData: any = {email: 'creator@example.com', notificationPreferences: {}},
  ) => {
    mockPg.manyOrNone
      .mockResolvedValueOnce(searches)
      .mockResolvedValueOnce([{id: CREATOR_ID, name: 'Creator'}])
      .mockResolvedValueOnce([{id: CREATOR_ID, data: privateUserData}])
  }

  /** The payload handed to both push transports. */
  const pushPayload = () =>
    JSON.parse((mobileModules.sendWebNotifications as jest.Mock).mock.calls[0][2])

  it('notifies about a profile that did not match before it was modified', async () => {
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]}) // matches now
      .mockResolvedValueOnce({profiles: []}) // matched nothing in the snapshot

    const result = await searchNotificationModules.sendSearchNotifications()

    expect(result).toEqual({status: 'success', notified: 1, failed: 0})
    expect(helperModules.sendSearchAlertsEmail).toBeCalledTimes(1)
    expect(helperModules.sendSearchAlertsEmail).toBeCalledWith(
      {id: CREATOR_ID, name: 'Creator'},
      {email: 'creator@example.com', notificationPreferences: {}},
      [
        {
          id: CREATOR_ID,
          description: {filters: {genders: ['female']}, location: null},
          matches: [profile('woman-1').user],
        },
      ],
    )
    expect(snapshotModules.promoteStagingSnapshot).toBeCalledTimes(1)
  })

  it('does not notify when the modified profile already matched the search', async () => {
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]}) // still matches
      .mockResolvedValueOnce({profiles: [profile('woman-1')]}) // and already did yesterday

    const result = await searchNotificationModules.sendSearchNotifications()

    expect(result).toEqual({status: 'success', notified: 0, failed: 0})
    expect(helperModules.sendSearchAlertsEmail).not.toBeCalled()
    // The search is still watermarked, so a resumed run skips it.
    expect(mockPg.none).toBeCalledWith(expect.stringContaining('set last_checked_at = now()'), {
      searchIds: [1],
      matchedSearchIds: [],
    })
    expect(snapshotModules.promoteStagingSnapshot).toBeCalledTimes(1)
  })

  it('only queries the snapshot for the profiles that currently match', async () => {
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    const [liveProps] = (profileModules.loadProfiles as jest.Mock).mock.calls[0]
    const [snapshotProps] = (profileModules.loadProfiles as jest.Mock).mock.calls[1]
    expect(liveProps).toMatchObject({genders: ['female'], skipId: CREATOR_ID, userIds: ['woman-1']})
    expect(snapshotProps).toMatchObject({userIds: ['woman-1']})
    expect(snapshotModules.withSchema).toHaveBeenNthCalledWith(
      1,
      mockPg,
      snapshotModules.STAGING_SCHEMA,
      expect.any(Function),
    )
    expect(snapshotModules.withSchema).toHaveBeenNthCalledWith(
      2,
      mockPg,
      snapshotModules.SNAPSHOT_SCHEMA,
      expect.any(Function),
    )
  })

  it('skips a search whose profiles are all unchanged', async () => {
    ;(snapshotModules.getChangedUserIds as jest.Mock).mockResolvedValue([])

    const result = await searchNotificationModules.sendSearchNotifications()

    expect(result).toEqual({status: 'success', notified: 0})
    expect(profileModules.loadProfiles).not.toBeCalled()
    expect(snapshotModules.promoteStagingSnapshot).toBeCalledTimes(1)
  })

  it('seeds the snapshot without alerting when it is missing or stale', async () => {
    ;(snapshotModules.isSnapshotUsable as jest.Mock).mockResolvedValue(false)

    const result = await searchNotificationModules.sendSearchNotifications()

    expect(result).toEqual({status: 'success', notified: 0, skipped: true})
    expect(snapshotModules.getChangedUserIds).not.toBeCalled()
    expect(helperModules.sendSearchAlertsEmail).not.toBeCalled()
    expect(snapshotModules.promoteStagingSnapshot).toBeCalledTimes(1)
  })

  it('reuses the staging snapshot of a crashed run instead of rebuilding it', async () => {
    ;(snapshotModules.hasStagingSnapshot as jest.Mock).mockResolvedValue(true)
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: []})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    expect(snapshotModules.buildStagingSnapshot).not.toBeCalled()
  })

  it('keeps the staging snapshot when an email fails, so the next run retries it', async () => {
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]})
      .mockResolvedValueOnce({profiles: []})
    ;(helperModules.sendSearchAlertsEmail as jest.Mock).mockRejectedValue(new Error('smtp down'))

    const result = await searchNotificationModules.sendSearchNotifications()

    expect(result).toEqual({status: 'success', notified: 0, failed: 1})
    expect(mockPg.none).not.toBeCalled() // no watermark, so the search is retried
    expect(snapshotModules.promoteStagingSnapshot).not.toBeCalled()
  })

  it('promotes anyway once a failing staging snapshot gets too old', async () => {
    ;(snapshotModules.getStagingTakenAt as jest.Mock).mockResolvedValue(
      new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    )
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]})
      .mockResolvedValueOnce({profiles: []})
    ;(helperModules.sendSearchAlertsEmail as jest.Mock).mockRejectedValue(new Error('smtp down'))

    await searchNotificationModules.sendSearchNotifications()

    expect(snapshotModules.promoteStagingSnapshot).toBeCalledTimes(1)
  })

  it('records who the alert named, and pushes to the same person it emailed', async () => {
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    expect(mockPg.one).toBeCalledWith(expect.stringContaining('insert into search_alert_sends'), {
      creatorId: CREATOR_ID,
      searchIds: [1],
      matchedUserIds: ['woman-1'],
    })
    expect(mobileModules.sendWebNotifications).toBeCalledTimes(1)
    expect(mobileModules.sendMobileNotifications).toBeCalledTimes(1)
    expect(notificationModules.insertNotificationToSupabase).toBeCalledTimes(1)
  })

  it('sends a single match straight to their profile, not to the alert page', async () => {
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    expect(pushPayload().url).toEqual('/woman-1')
  })

  it('sends several matches to the alert page, which is the only place they exist as a set', async () => {
    ;(snapshotModules.getChangedUserIds as jest.Mock).mockResolvedValue(['woman-1', 'woman-2'])
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1'), profile('woman-2')]})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    expect(mockPg.one).toBeCalledWith(expect.anything(), {
      creatorId: CREATOR_ID,
      searchIds: [1],
      matchedUserIds: ['woman-1', 'woman-2'],
    })
    expect(pushPayload().url).toEqual(`/alerts/${SEND_ID}`)
  })

  it('does not push to someone who turned search alerts off, but still emails them', async () => {
    // `email` is left on, so this isolates the push gate from the email one.
    mockQueries([search(1)], {
      email: 'creator@example.com',
      notificationPreferences: {new_search_alerts: ['email']},
    })
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    expect(helperModules.sendSearchAlertsEmail).toBeCalledTimes(1)
    expect(mobileModules.sendWebNotifications).not.toBeCalled()
    expect(mobileModules.sendMobileNotifications).not.toBeCalled()
    expect(notificationModules.insertNotificationToSupabase).not.toBeCalled()
  })

  /** A `space_members` row, as `getProfileSpaces` reads it. */
  const membership = (space: string) => ({
    user_id: CREATOR_ID,
    space,
    source: 'self',
    joined_at: new Date(),
    paths: [],
    verified_paths: [],
    verified_at: null,
    removed_until: null,
  })

  it('drops the space scope of a search whose creator is not in that space', async () => {
    const scoped = {
      ...search(1),
      search_filters: {genders: ['female'], space: 'impact', verified_only: true},
    }
    mockQueries([scoped])
    mockPg.manyOrNone.mockResolvedValueOnce([]) // the creator is in no space
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    expect(mockPg.manyOrNone).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining('from space_members'),
      {userIds: [CREATOR_ID]},
    )
    for (const [props] of (profileModules.loadProfiles as jest.Mock).mock.calls) {
      expect(props).toMatchObject({genders: ['female']})
      expect(props).not.toHaveProperty('space')
      expect(props).not.toHaveProperty('verified_only')
    }
    // The email describes the search that was run, not the one that was stored.
    const [, , matches] = (helperModules.sendSearchAlertsEmail as jest.Mock).mock.calls[0]
    expect(matches[0].description.filters).toEqual({genders: ['female']})
  })

  it('skips a space-only search outright once its scope is dropped, rather than alerting on everyone', async () => {
    mockQueries([{...search(1), search_filters: {space: 'impact', verified_only: true}}])
    mockPg.manyOrNone.mockResolvedValueOnce([])

    const result = await searchNotificationModules.sendSearchNotifications()

    expect(profileModules.loadProfiles).not.toBeCalled()
    expect(helperModules.sendSearchAlertsEmail).not.toBeCalled()
    expect(result).toEqual({status: 'success', notified: 0, failed: 0})
  })

  it('keeps the space scope for a creator who is in that space', async () => {
    mockQueries([{...search(1), search_filters: {space: 'impact', verified_only: true}}])
    mockPg.manyOrNone.mockResolvedValueOnce([membership('impact')])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: []})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    const [props] = (profileModules.loadProfiles as jest.Mock).mock.calls[0]
    expect(props).toMatchObject({space: 'impact', verified_only: true})
  })

  it("drops someone else's compatibility scores from a stored search", async () => {
    mockQueries([
      {...search(1), search_filters: {genders: ['female'], compatibleWithUserId: 'someone-else'}},
    ])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: []})
      .mockResolvedValueOnce({profiles: []})

    await searchNotificationModules.sendSearchNotifications()

    const [props] = (profileModules.loadProfiles as jest.Mock).mock.calls[0]
    expect(props).not.toHaveProperty('compatibleWithUserId')
    // No search is scoped to a space, so no membership is looked up.
    expect(mockPg.manyOrNone).toBeCalledTimes(3)
  })

  it('does not fail the run when the push fails, so the email is never re-sent', async () => {
    mockQueries([search(1)])
    ;(profileModules.loadProfiles as jest.Mock)
      .mockResolvedValueOnce({profiles: [profile('woman-1')]})
      .mockResolvedValueOnce({profiles: []})
    ;(mobileModules.sendWebNotifications as jest.Mock).mockRejectedValue(new Error('gone'))

    const result = await searchNotificationModules.sendSearchNotifications()

    expect(result).toEqual({status: 'success', notified: 1, failed: 0})
    expect(snapshotModules.promoteStagingSnapshot).toBeCalledTimes(1)
  })
})
