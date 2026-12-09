import {getUserAndProfile} from 'api/get-user-and-profile'
import {getFirstMessageReplyCounts} from 'api/helpers/first-message-replies'
import {
  MIN_FIRST_MESSAGES_FOR_REPLY_RATE,
  type ReplyStats,
  toReplyStats,
} from 'common/profiles/reply-stats'
import {REPLY_RATE_MAX_AGE_DAYS, REPLY_RATE_MIN_AGE_DAYS, type Stats} from 'common/stats'
import * as supabaseInit from 'shared/supabase/init'

import {getTestDb, resetDb, seedUser} from './helpers/db'

// A member's reply figures against real Postgres (docs/first-messages.md, "Reply statistics"): the
// definition shared with /stats, the window, the minimums, the per-member exclusions, the median, and
// who is sent what.

const MEMBER = 'member'
const HOUR_MS = 3600_000
const DAY_MS = 24 * HOUR_MS

/** A two-person conversation opened by `opener`, `daysAgo` days ago. Returns the channel id. */
async function conversation(
  opener: string,
  other: string,
  daysAgo: number,
  opts: {replyAfterHours?: number; replier?: string; extraMembers?: string[]} = {},
) {
  const pg = getTestDb()
  const {id} = await pg.one<{id: number}>(
    `insert into private_user_message_channels default values returning id`,
  )
  for (const userId of [opener, other, ...(opts.extraMembers ?? [])]) {
    await pg.none(
      `insert into private_user_message_channel_members (channel_id, user_id) values ($1, $2)`,
      [id, userId],
    )
  }
  const opened = new Date(Date.now() - daysAgo * DAY_MS)
  await message(id, opener, opened)
  if (opts.replyAfterHours != null) {
    await message(
      id,
      opts.replier ?? other,
      new Date(opened.getTime() + opts.replyAfterHours * HOUR_MS),
    )
  }
  return id
}

const message = (channelId: number, userId: string, at: Date, visibility = 'private') =>
  getTestDb().none(
    `insert into private_user_messages (channel_id, user_id, created_time, visibility, ciphertext, iv, tag)
     values ($1, $2, $3, $4, 'x', 'x', 'x')`,
    [channelId, userId, at, visibility],
  )

/** `count` senders, each opening one conversation with MEMBER, `days` days ago. */
async function senders(prefix: string, count: number) {
  const ids = Array.from({length: count}, (_, i) => `${prefix}${i}`)
  for (const id of ids) await seedUser(id)
  return ids
}

const countsFor = (memberId = MEMBER) => getFirstMessageReplyCounts(getTestDb(), memberId)

const statsSeenBy = async (viewerId: string | undefined, viewAs?: 'public' | 'member') =>
  (
    (await getUserAndProfile(`username_${MEMBER}`, viewerId, viewAs, {withReplyStats: true}))!
      .profile as {reply_stats?: ReplyStats | null}
  ).reply_stats

const MID = (REPLY_RATE_MIN_AGE_DAYS + REPLY_RATE_MAX_AGE_DAYS) / 2

describe('first-message reply figures', () => {
  beforeEach(async () => {
    await resetDb()
    await seedUser(MEMBER)
  })

  it('shows nothing under the minimum and the rate at it', async () => {
    const ids = await senders('s', MIN_FIRST_MESSAGES_FOR_REPLY_RATE)
    for (const id of ids.slice(0, -1)) await conversation(id, MEMBER, MID, {replyAfterHours: 2})

    const under = await countsFor()
    expect(under).toMatchObject({received: MIN_FIRST_MESSAGES_FOR_REPLY_RATE - 1, replied: 4})
    expect(toReplyStats(under, false)).toBeNull()

    await conversation(ids.at(-1)!, MEMBER, MID)
    const at = await countsFor()
    expect(at).toMatchObject({received: MIN_FIRST_MESSAGES_FOR_REPLY_RATE, replied: 4})
    expect(toReplyStats(at, false)?.replyRate).toBe(80)
  })

  it('counts any reply, a decline included, and only what the member did not open', async () => {
    const [a, b] = await senders('s', 2)
    // The member's "Thanks, but no" is a message like any other: only its existence is read.
    await conversation(a, MEMBER, MID, {replyAfterHours: 1})
    await conversation(b, MEMBER, MID)
    // A conversation the member opened is not a first message they received.
    await conversation(MEMBER, b, MID, {replyAfterHours: 1})
    expect(await countsFor()).toMatchObject({received: 2, replied: 1})
  })

  it('measures over conversations opened inside the window, edges included as stated', async () => {
    const [young, justOld, justYoung, old] = await senders('s', 4)
    await conversation(young, MEMBER, REPLY_RATE_MIN_AGE_DAYS - 1 / 24)
    await conversation(justOld, MEMBER, REPLY_RATE_MIN_AGE_DAYS + 1 / 24)
    await conversation(justYoung, MEMBER, REPLY_RATE_MAX_AGE_DAYS - 1 / 24)
    await conversation(old, MEMBER, REPLY_RATE_MAX_AGE_DAYS + 1 / 24)
    expect((await countsFor()).received).toBe(2)
  })

  it('takes the median time to the first reply over answered conversations only', async () => {
    const [a, b, c, d] = await senders('s', 4)
    await conversation(a, MEMBER, MID, {replyAfterHours: 1})
    await conversation(b, MEMBER, MID, {replyAfterHours: 3})
    await conversation(c, MEMBER, MID, {replyAfterHours: 50})
    await conversation(d, MEMBER, MID)
    const counts = await countsFor()
    expect(counts).toMatchObject({received: 4, replied: 3})
    expect(Math.round(counts.medianReplyMs!)).toBe(3 * HOUR_MS)
  })

  it('measures from the first reply, not a later one', async () => {
    const [a] = await senders('s', 1)
    const channel = await conversation(a, MEMBER, MID, {replyAfterHours: 2})
    await message(channel, MEMBER, new Date(Date.now() - (MID - 1) * DAY_MS))
    expect(Math.round((await countsFor()).medianReplyMs!)).toBe(2 * HOUR_MS)
  })

  it('leaves out group channels and system messages, as /stats does', async () => {
    const [a, b, c] = await senders('s', 3)
    await conversation(a, MEMBER, MID, {extraMembers: [b]})
    const channel = await conversation(c, MEMBER, MID)
    // A system line in the channel neither opens nor answers it.
    await message(channel, MEMBER, new Date(Date.now() - (MID - 1) * DAY_MS), 'system_status')
    expect(await countsFor()).toMatchObject({received: 1, replied: 0})
  })

  describe('exclusions', () => {
    let kept: string, excluded: string

    beforeEach(async () => {
      ;[kept, excluded] = await senders('s', 2)
      await conversation(kept, MEMBER, MID)
      await conversation(excluded, MEMBER, MID)
    })

    const blocks = (blocker: string, blocked: string) =>
      getTestDb().none(
        `update private_users
         set data = jsonb_set(data, '{blockedUserIds}', (data -> 'blockedUserIds') || to_jsonb($2::text))
         where id = $1`,
        [blocker, blocked],
      )

    it('drops a sender the member blocked', async () => {
      await blocks(MEMBER, excluded)
      expect((await countsFor()).received).toBe(1)
    })

    it('drops a sender who blocked the member, who then cannot answer', async () => {
      await blocks(excluded, MEMBER)
      expect((await countsFor()).received).toBe(1)
    })

    it('drops a sender the member reported, and not one someone else reported', async () => {
      await getTestDb().none(
        // One report per piece of content (`content_id` is the key): here, one of their messages each.
        `insert into reports (user_id, content_owner_id, content_type, content_id)
         values ('s0', $1, 'message', 'message-1'), ($2, $1, 'message', 'message-2')`,
        [excluded, MEMBER],
      )
      expect((await countsFor()).received).toBe(1)
      await getTestDb().none(`delete from reports where user_id = $1`, [MEMBER])
      await getTestDb().none(
        `insert into reports (user_id, content_owner_id, content_type, content_id)
         values ('s0', $1, 'user', $1)`,
        [kept],
      )
      expect((await countsFor()).received).toBe(2)
    })

    it('drops a banned sender', async () => {
      await getTestDb().none(`update users set is_banned_from_posting = true where id = $1`, [
        excluded,
      ])
      expect((await countsFor()).received).toBe(1)
    })

    it('has nothing to drop for an opener moderation stopped: it was never stored', async () => {
      // A refused or held opener throws before the insert, leaving a channel with no message.
      const [stopped] = await senders('stopped', 1)
      const pg = getTestDb()
      const {id} = await pg.one(
        `insert into private_user_message_channels default values returning id`,
      )
      await pg.none(
        `insert into private_user_message_channel_members (channel_id, user_id) values ($1, $2), ($1, $3)`,
        [id, stopped, MEMBER],
      )
      expect((await countsFor()).received).toBe(2)
    })
  })

  describe('who is sent what', () => {
    const READER = 'reader'

    beforeEach(async () => {
      await seedUser(READER)
      const ids = await senders('s', 6)
      for (const [i, id] of ids.entries())
        await conversation(id, MEMBER, MID, i < 4 ? {replyAfterHours: 24 + i} : {})
    })

    it('gives another member the percentage and the median, never the counts', async () => {
      const stats = await statsSeenBy(READER)
      expect(stats).toEqual({replyRate: 67, medianReplyMs: expect.any(Number)})
      expect(stats).not.toHaveProperty('own')
      // Median of 24, 25, 26 and 27 hours.
      expect(Math.round(stats!.medianReplyMs! / HOUR_MS)).toBe(26)
    })

    it('gives the owner their own counts', async () => {
      expect(await statsSeenBy(MEMBER)).toMatchObject({
        replyRate: 67,
        own: {received: 6, replied: 4},
      })
    })

    it('gives nothing to a reader with a block between them and the member', async () => {
      await getTestDb().none(
        `update private_users set data = jsonb_set(data, '{blockedUserIds}', jsonb_build_array($2::text))
         where id = $1`,
        [MEMBER, READER],
      )
      expect(await statsSeenBy(READER)).toBeUndefined()
    })

    it('gives nothing to a signed-out reader, nor in a preview as one', async () => {
      await getTestDb().none(`update profiles set visibility = 'public' where user_id = $1`, [
        MEMBER,
      ])
      expect(await statsSeenBy(undefined)).toBeUndefined()
      expect(await statsSeenBy(MEMBER, 'public')).toBeUndefined()
      expect(await statsSeenBy(MEMBER, 'member')).toEqual({
        replyRate: 67,
        medianReplyMs: expect.any(Number),
      })
    })

    it('gives nothing on a paused profile', async () => {
      await getTestDb().none(`update profiles set disabled = true where user_id = $1`, [MEMBER])
      expect(await statsSeenBy(READER)).toBeUndefined()
    })
  })

  it('leaves the site-wide /stats figure on the same definition', async () => {
    // 16 of 22 answered, 73%: over the floor under which /stats publishes nothing
    // (`MIN_REPLY_RATE_PUBLISHED`, 70%).
    const ids = await senders('s', 22)
    for (const [i, id] of ids.entries())
      await conversation(id, MEMBER, MID, i < 16 ? {replyAfterHours: 1} : {})
    // Outside the window, and a group: neither counts on /stats either.
    await conversation(ids[0], MEMBER, REPLY_RATE_MIN_AGE_DAYS - 1, {replyAfterHours: 1})
    await conversation(ids[1], MEMBER, MID, {extraMembers: [ids[2]]})

    jest.resetModules()
    jest.doMock('shared/supabase/init', () => supabaseInit)
    const {stats} = await import('api/stats')
    const s = (await stats({}, undefined as any, {} as any)) as Stats
    expect(s.firstMessageReplies).toEqual({replied: 16, base: 22})
    expect(s.firstMessageRepliesMeasured).toEqual({replied: 16, base: 22})
    expect(await countsFor()).toMatchObject({received: 22, replied: 16})
  })

  // A space's landing page prints the rate of its own members (`spaces.<slug>.firstMessageReplies`),
  // not the one of all of Compass: here the space answers 17 of 22 (77%) while Compass as a whole,
  // with 20 unanswered conversations outside the space, is at 17 of 42 (40%) and publishes nothing.
  it('gives each space the rate between its own members, whatever the site-wide one', async () => {
    const pg = getTestDb()
    const inSpace = await senders('i', 22)
    const outside = await senders('o', 20)
    for (const id of [MEMBER, ...inSpace])
      await pg.none(
        `insert into space_members (user_id, space, source, paths, verified_paths)
         values ($1, 'impact', 'self', '{}', '{}')`,
        [id],
      )
    for (const [i, id] of inSpace.entries())
      await conversation(id, MEMBER, MID, i < 17 ? {replyAfterHours: 1} : {})
    // One side outside the space: not a conversation of the space, answered or not.
    for (const id of outside) await conversation(id, MEMBER, MID)

    jest.resetModules()
    jest.doMock('shared/supabase/init', () => supabaseInit)
    const {stats} = await import('api/stats')
    const s = (await stats({}, undefined as any, {} as any)) as Stats
    expect(s.firstMessageReplies).toBeUndefined()
    expect(s.firstMessageRepliesMeasured).toEqual({replied: 17, base: 42})
    expect(s.spaces?.impact.firstMessageReplies).toEqual({replied: 17, base: 22})
    // No conversation between two vegans: under the floor on conversations, so left off.
    expect(s.spaces?.vegan).not.toHaveProperty('firstMessageReplies')
  })

  // A space under the floor on the ratio is left off like the site-wide figure: 15 of 22 is 68%.
  it("leaves a space's rate off when too few were answered", async () => {
    const pg = getTestDb()
    const inSpace = await senders('i', 22)
    for (const id of [MEMBER, ...inSpace])
      await pg.none(
        `insert into space_members (user_id, space, source, paths, verified_paths)
         values ($1, 'impact', 'self', '{}', '{}')`,
        [id],
      )
    for (const [i, id] of inSpace.entries())
      await conversation(id, MEMBER, MID, i < 15 ? {replyAfterHours: 1} : {})

    jest.resetModules()
    jest.doMock('shared/supabase/init', () => supabaseInit)
    const {stats} = await import('api/stats')
    const s = (await stats({}, undefined as any, {} as any)) as Stats
    expect(s.spaces?.impact).not.toHaveProperty('firstMessageReplies')
  })

  // Under the floor, /stats publishes no figure at all (`MIN_REPLY_RATE_PUBLISHED`, 70%), so no page
  // prints it. The member's own counts are not concerned. 15 of 22 answered is 68%.
  // The rate measured stays on the payload under `firstMessageRepliesMeasured`, which no page reads.
  it('leaves the site-wide figure off /stats when too few were answered', async () => {
    const ids = await senders('h', 22)
    for (const [i, id] of ids.entries())
      await conversation(id, MEMBER, MID, i < 15 ? {replyAfterHours: 1} : {})

    jest.resetModules()
    jest.doMock('shared/supabase/init', () => supabaseInit)
    const {stats} = await import('api/stats')
    const s = (await stats({}, undefined as any, {} as any)) as Stats
    expect(s.firstMessageReplies).toBeUndefined()
    expect(s.firstMessageRepliesMeasured).toEqual({replied: 15, base: 22})
    expect(await countsFor()).toMatchObject({received: 22, replied: 15})
  })
})
