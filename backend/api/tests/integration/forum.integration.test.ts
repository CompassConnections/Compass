import {createForumReply} from 'api/create-forum-reply'
import {createForumThread} from 'api/create-forum-thread'
import {deleteForumReply} from 'api/delete-forum-reply'
import {deleteForumThread} from 'api/delete-forum-thread'
import {editForumReply} from 'api/edit-forum-reply'
import {editForumThread} from 'api/edit-forum-thread'
import {getForumThread} from 'api/get-forum-thread'
import {getForumThreads} from 'api/get-forum-threads'
import {getReports} from 'api/get-reports'
import {getUserDataExport} from 'api/get-user-data-export'
import {AuthedUser} from 'api/helpers/endpoint'
import {moderateForumReply, moderateForumThread} from 'api/moderate-forum'
import {reportForumPost} from 'api/report-forum-post'
import {setForumMute} from 'api/set-forum-mute'
import {API} from 'common/api/schema'
import {broadcast} from 'shared/websockets/server'

import {asAnon, getTestDb, resetDb, seedUser} from './helpers/db'

// The forum (docs/forum.md), against real Postgres. Martin's requirement: "Make sure it's only
// available (including read) to members." Each wall is checked here on every path it guards: the
// anon key, the space wall, removed posts, the ban, and the announcement and reply notifications.

const ADMIN = 'admin'
jest.mock('common/envs/constants', () => {
  const actual = jest.requireActual('common/envs/constants')
  return {
    ...actual,
    isAdminId: (id: string) => id === 'admin',
    isModId: (id: string) => id === 'admin',
  }
})
jest.mock('shared/websockets/server', () => ({broadcast: jest.fn(), broadcastMulti: jest.fn()}))
jest.mock('common/discord/core', () => ({sendDiscordMessage: jest.fn()}))
jest.mock('shared/firebase-utils', () => ({getBucket: jest.fn(), deleteUserFiles: jest.fn()}))

const VEGAN = 'vegan_member'
const VEGAN_ONLY = 'vegan_only' // in the Vegan space, chose "only my spaces"
const IMPACT = 'impact_member'
const OUTSIDER = 'outsider' // in no space
const BANNED = 'banned'
const HELD = 'held' // a provisional hold, not a verdict

const SECRET_TITLE = 'Secret vegan potluck in Lyon'
const SECRET_BODY = 'Only vegans should ever read this sentence'

const as = (uid: string) => ({uid}) as AuthedUser
const call = (handler: any, props: unknown, uid: string) => handler(props, as(uid), {} as any)
const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

const join = (userId: string, space: string) =>
  getTestDb().none(
    `insert into space_members (user_id, space, source, paths, verified_paths)
     values ($(userId), $(space), 'self', '{}', '{}')`,
    {userId, space},
  )

const notificationsOf = async (userId: string, reason: string) =>
  getTestDb().map(
    `select data from user_notifications where user_id = $1 and data ->> 'reason' = $2`,
    [userId, reason],
    (row: {data: any}) => row.data,
  )

const recipientsOf = async (reason: string) =>
  (
    await getTestDb().map(
      `select user_id from user_notifications where data ->> 'reason' = $1`,
      [reason],
      (row: {user_id: string}) => row.user_id,
    )
  ).sort()

const NOT_FOUND = {code: 404, message: 'Thread not found'}

const newThread = async (uid: string, category: string, title = 'A thread', body = 'Hello') =>
  (await call(createForumThread, {category, title, content: doc(body)}, uid)).id as number

beforeEach(async () => {
  jest.mocked(broadcast).mockClear()
  await resetDb()
  await seedUser(ADMIN)
  await seedUser(VEGAN)
  await seedUser(VEGAN_ONLY, {profile: {discoverable_outside_spaces: false}})
  await seedUser(IMPACT)
  await seedUser(OUTSIDER)
  await seedUser(BANNED, {user: {is_banned_from_posting: true, ban_reason: 'confirmed_abuse'}})
  await seedUser(HELD, {user: {is_banned_from_posting: true, ban_reason: 'under_review'}})
  await join(VEGAN, 'vegan')
  await join(VEGAN_ONLY, 'vegan')
  await join(IMPACT, 'impact')
  // Everyone above joined a month ago: a member's first week allows one thread a day, which the
  // tests that start several would trip over. The test of that cap seeds its own newcomer.
  await getTestDb().none(`update users set created_time = now() - interval '30 days'`)
})

describe('the anon key', () => {
  const TABLES = ['forum_threads', 'forum_replies', 'forum_subscriptions']

  it.each(TABLES)('can neither read nor write %s', async (table) => {
    await expect(asAnon((tx) => tx.any('select * from $1:name', [table]))).rejects.toThrow(
      /permission denied/,
    )
    await expect(
      asAnon((tx) => tx.none('insert into $1:name default values', [table])),
    ).rejects.toThrow(/permission denied/)
  })

  it('has no privilege at all on the tables and sequences, nor does authenticated', async () => {
    const granted = await getTestDb().any(
      `select grantee, table_name, privilege_type from information_schema.role_table_grants
       where table_name like 'forum_%' and grantee in ('anon', 'authenticated')`,
    )
    expect(granted).toEqual([])
    const sequences = await getTestDb().any(
      `select c.relname, r.rolname
       from pg_class c cross join (values ('anon'), ('authenticated')) as r(rolname)
       where c.relkind = 'S' and c.relname like 'forum_%'
         and (has_sequence_privilege(r.rolname, c.oid, 'usage')
              or has_sequence_privilege(r.rolname, c.oid, 'select'))`,
    )
    expect(sequences).toEqual([])
  })

  it('cannot read anything a member wrote, even with rows in the tables', async () => {
    const id = await newThread(OUTSIDER, 'ideas', SECRET_TITLE, SECRET_BODY)
    await call(createForumReply, {threadId: id, content: doc(SECRET_BODY)}, VEGAN)
    await expect(asAnon((tx) => tx.any('select * from forum_threads'))).rejects.toThrow(
      /permission denied/,
    )
  })
})

describe('every forum endpoint', () => {
  // The HTTP refusal of every authed endpoint without credentials is checked, over the wire, by
  // http-auth.integration.test.ts. This makes sure the forum's are all among them.
  it('is authed', () => {
    const forum = Object.entries(API).filter(([name]) => name.includes('forum'))
    expect(forum.length).toBe(12)
    expect(forum.filter(([, schema]) => schema.authed !== true)).toEqual([])
  })
})

describe('the space wall', () => {
  let threadId: number
  let replyId: number

  beforeEach(async () => {
    threadId = await newThread(VEGAN, 'vegan', SECRET_TITLE, SECRET_BODY)
    replyId = (await call(createForumReply, {threadId, content: doc('A reply')}, VEGAN_ONLY)).id
  })

  it('keeps the category and its threads out of an outsider’s list', async () => {
    const all = await call(getForumThreads, {}, OUTSIDER)
    expect(all.categories).not.toContain('vegan')
    expect(all.postableCategories).not.toContain('vegan')
    expect(all.threads).toEqual([])
    expect(all.matching).toBe(0)
    const filtered = await call(getForumThreads, {category: 'vegan'}, OUTSIDER)
    expect(filtered.threads).toEqual([])
    expect(filtered.matching).toBe(0)
    expect(JSON.stringify([all, filtered])).not.toContain(SECRET_TITLE)
  })

  it('keeps it out of the other space too', async () => {
    const {threads, categories} = await call(getForumThreads, {}, IMPACT)
    expect(categories).toContain('impact')
    expect(categories).not.toContain('vegan')
    expect(threads).toEqual([])
  })

  it('names it in "What to post, and where" for its members only, not for an admin outside it', async () => {
    expect((await call(getForumThreads, {}, VEGAN)).memberCategories).toContain('vegan')
    expect((await call(getForumThreads, {}, OUTSIDER)).memberCategories).not.toContain('vegan')
    const admin = await call(getForumThreads, {}, ADMIN)
    expect(admin.categories).toContain('vegan')
    expect(admin.memberCategories).not.toContain('vegan')
    expect(admin.memberCategories).not.toContain('impact')
  })

  it('lists it to the members of the space and to admins', async () => {
    for (const uid of [VEGAN, VEGAN_ONLY, ADMIN]) {
      const {threads} = await call(getForumThreads, {}, uid)
      expect(threads.map((t: any) => t.title)).toEqual([SECRET_TITLE])
    }
  })

  it('answers an outsider’s read exactly as for a thread that does not exist', async () => {
    const missing = await call(getForumThread, {id: threadId + 1000}, OUTSIDER).catch((e: any) => e)
    const walled = await call(getForumThread, {id: threadId}, OUTSIDER).catch((e: any) => e)
    expect(walled).toMatchObject(NOT_FOUND)
    expect({code: walled.code, message: walled.message, details: walled.details}).toEqual({
      code: missing.code,
      message: missing.message,
      details: missing.details,
    })
  })

  it.each([
    ['reply', createForumReply, () => ({threadId: 0, content: doc('Hi')})],
    ['mute', setForumMute, () => ({threadId: 0, muted: true})],
    ['report the thread', reportForumPost, () => ({threadId: 0})],
  ])('refuses an outsider’s %s as not found', async (_name, handler, props) => {
    await expect(call(handler, {...props(), threadId}, OUTSIDER)).rejects.toMatchObject(NOT_FOUND)
  })

  it.each([
    ['report', reportForumPost, (t: number, r: number) => ({threadId: t, replyId: r})],
    ['edit', editForumReply, (_t: number, r: number) => ({id: r, content: doc('x')})],
    ['delete', deleteForumReply, (_t: number, r: number) => ({id: r})],
  ])('refuses an outsider’s %s of a reply in it as not found', async (_name, handler, props) => {
    await expect(call(handler, props(threadId, replyId), OUTSIDER)).rejects.toMatchObject({
      code: 404,
    })
  })

  it.each([
    ['edit', editForumThread, (t: number) => ({id: t, title: 'x', content: doc('x')})],
    ['delete', deleteForumThread, (t: number) => ({id: t})],
  ])('refuses an outsider’s %s of the thread as not found', async (_name, handler, props) => {
    await expect(call(handler, props(threadId), OUTSIDER)).rejects.toMatchObject(NOT_FOUND)
  })

  it('refuses an outsider a thread in the category', async () => {
    await expect(
      call(createForumThread, {category: 'vegan', title: 'x', content: doc('x')}, OUTSIDER),
    ).rejects.toMatchObject({code: 404})
  })

  it('applies to a member who left the space', async () => {
    await getTestDb().none(`delete from space_members where user_id = $1`, [VEGAN_ONLY])
    await expect(call(getForumThread, {id: threadId}, VEGAN_ONLY)).rejects.toMatchObject(NOT_FOUND)
  })

  it('does not notify a participant who left the space', async () => {
    await getTestDb().none(
      `update space_members set removed_until = now() + interval '1 month'
                            where user_id = $1`,
      [VEGAN_ONLY],
    )
    await call(createForumReply, {threadId, content: doc('Another')}, VEGAN)
    expect(await notificationsOf(VEGAN_ONLY, 'forum_reply')).toEqual([])
  })

  it('sends a space thread’s reply notification without its title', async () => {
    await call(createForumReply, {threadId, content: doc(SECRET_BODY)}, VEGAN_ONLY)
    // VEGAN wrote the thread; VEGAN_ONLY's first reply notified them already, so clear the throttle.
    await getTestDb().none(`delete from forum_subscriptions`)
    await getTestDb().none(`delete from user_notifications`)
    await call(createForumReply, {threadId, content: doc(SECRET_BODY)}, VEGAN_ONLY)
    const [notification] = await notificationsOf(VEGAN, 'forum_reply')
    expect(notification.sourceSlug).toMatch(new RegExp(`^/forum/${threadId}#reply-`))
    expect(JSON.stringify(notification)).not.toContain(SECRET_TITLE)
    expect(JSON.stringify(notification)).not.toContain(SECRET_BODY)
  })
})

describe('a member who chose "only my spaces"', () => {
  it('posts only in the categories of their spaces', async () => {
    const {postableCategories, categories} = await call(getForumThreads, {}, VEGAN_ONLY)
    expect(categories).toContain('ideas')
    expect(postableCategories).toEqual(['vegan'])
    await expect(
      call(createForumThread, {category: 'ideas', title: 'x', content: doc('x')}, VEGAN_ONLY),
    ).rejects.toMatchObject({code: 403})
    const ideas = await newThread(OUTSIDER, 'ideas')
    await expect(
      call(createForumReply, {threadId: ideas, content: doc('x')}, VEGAN_ONLY),
    ).rejects.toMatchObject({code: 403})
    const page = await call(getForumThread, {id: ideas}, VEGAN_ONLY)
    expect(page.cannotReplyReason).toBe('space_only')
    expect(await newThread(VEGAN_ONLY, 'vegan')).toEqual(expect.any(Number))
  })
})

describe('removed posts', () => {
  it('do not send a removed thread’s title or body to a member, and keep it out of the list', async () => {
    const id = await newThread(OUTSIDER, 'ideas', SECRET_TITLE, SECRET_BODY)
    await call(moderateForumThread, {id, hidden: true}, ADMIN)

    const page = await call(getForumThread, {id}, VEGAN)
    expect(page.thread).toMatchObject({hidden: true, title: null, content: null})
    expect(page.cannotReplyReason).toBe('removed')
    const list = await call(getForumThreads, {}, VEGAN)
    expect(list.threads).toEqual([])
    // The author, too, is a member like the others here.
    const own = await call(getForumThread, {id}, OUTSIDER)
    expect(JSON.stringify([page, list, own])).not.toContain(SECRET_TITLE)
    expect(JSON.stringify([page, list, own])).not.toContain(SECRET_BODY)

    const admin = await call(getForumThread, {id}, ADMIN)
    expect(admin.thread).toMatchObject({hidden: true, title: SECRET_TITLE})
  })

  it('do not send a removed reply’s body to a member', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    const {id: replyId} = await call(
      createForumReply,
      {threadId: id, content: doc(SECRET_BODY)},
      VEGAN,
    )
    await call(moderateForumReply, {id: replyId, hidden: true}, ADMIN)

    const {replies} = await call(getForumThread, {id}, IMPACT)
    expect(replies).toEqual([expect.objectContaining({id: replyId, hidden: true, content: null})])
    expect(JSON.stringify(replies)).not.toContain(SECRET_BODY)
    const author = await call(getForumThread, {id}, VEGAN)
    expect(JSON.stringify(author.replies)).not.toContain(SECRET_BODY)
    // And its author cannot quietly edit or delete it away.
    await expect(
      call(editForumReply, {id: replyId, content: doc('x')}, VEGAN),
    ).rejects.toMatchObject({code: 403})
    await expect(call(deleteForumReply, {id: replyId}, VEGAN)).rejects.toMatchObject({code: 403})

    const admin = await call(getForumThread, {id}, ADMIN)
    expect(JSON.stringify(admin.replies)).toContain(SECRET_BODY)
  })

  it('leave moderation to admins', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    await expect(call(moderateForumThread, {id, hidden: true}, VEGAN)).rejects.toMatchObject({
      code: 403,
    })
  })

  it('a locked thread takes no reply', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    await call(moderateForumThread, {id, locked: true}, ADMIN)
    await expect(
      call(createForumReply, {threadId: id, content: doc('x')}, VEGAN),
    ).rejects.toMatchObject({code: 403})
  })
})

describe('the ban', () => {
  it.each([BANNED, HELD])('keeps %s from reading or posting', async (uid) => {
    const id = await newThread(OUTSIDER, 'ideas')
    await expect(call(getForumThreads, {}, uid)).rejects.toMatchObject({code: 403})
    await expect(call(getForumThread, {id}, uid)).rejects.toMatchObject({code: 403})
    await expect(
      call(createForumThread, {category: 'ideas', title: 'x', content: doc('x')}, uid),
    ).rejects.toMatchObject({code: 403})
    await expect(
      call(createForumReply, {threadId: id, content: doc('x')}, uid),
    ).rejects.toMatchObject({code: 403})
    await expect(call(reportForumPost, {threadId: id}, uid)).rejects.toMatchObject({code: 403})
  })

  it('refuses an account that does not exist', async () => {
    await expect(call(getForumThreads, {}, 'nobody')).rejects.toMatchObject({code: 401})
  })
})

describe('threads and replies', () => {
  it('lists by last activity, counts replies, and orders replies oldest first', async () => {
    const first = await newThread(OUTSIDER, 'ideas', 'First')
    const second = await newThread(OUTSIDER, 'using', 'Second')
    await call(createForumReply, {threadId: first, content: doc('one')}, VEGAN)
    await call(createForumReply, {threadId: first, content: doc('two')}, IMPACT)

    const {threads} = await call(getForumThreads, {}, VEGAN)
    expect(threads.map((t: any) => [t.id, t.replyCount])).toEqual([
      [first, 2],
      [second, 0],
    ])
    expect(threads[0]).not.toHaveProperty('content')
    const {replies} = await call(getForumThread, {id: first}, VEGAN)
    expect(replies.map((r: any) => r.author.id)).toEqual([VEGAN, IMPACT])
  })

  it('lets the author delete a thread only while nobody else has replied', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    await call(createForumReply, {threadId: id, content: doc('mine')}, OUTSIDER)
    const other = await newThread(OUTSIDER, 'ideas')
    await call(createForumReply, {threadId: other, content: doc('theirs')}, VEGAN)

    await call(deleteForumThread, {id}, OUTSIDER)
    await expect(call(deleteForumThread, {id: other}, OUTSIDER)).rejects.toMatchObject({code: 403})
    await expect(call(deleteForumThread, {id: other}, VEGAN)).rejects.toMatchObject({code: 403})
  })

  it('marks an edit, and lets only the author make it', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    await expect(
      call(editForumThread, {id, title: 'Hijacked', content: doc('x')}, VEGAN),
    ).rejects.toMatchObject({code: 403})
    await call(editForumThread, {id, title: 'Better title', content: doc('Better')}, OUTSIDER)
    const {thread} = await call(getForumThread, {id}, VEGAN)
    expect(thread.title).toBe('Better title')
    expect(thread.editedTime).toEqual(expect.any(Number))
  })

  it('keeps a deleted member’s threads and replies, with no trace of who wrote them', async () => {
    const id = await newThread(OUTSIDER, 'ideas', 'Kept thread')
    await call(createForumReply, {threadId: id, content: doc('Kept reply')}, OUTSIDER)
    await call(createForumReply, {threadId: id, content: doc('Answer')}, VEGAN)
    await call(setForumMute, {threadId: id, muted: true}, OUTSIDER)

    await getTestDb().none(`delete from users where id = $1`, [OUTSIDER])

    const page = await call(getForumThread, {id}, VEGAN)
    expect(page.thread.author).toBeNull()
    expect(page.replies[0]).toMatchObject({author: null})
    expect(JSON.stringify(page.replies[0].content)).toContain('Kept reply')
    const json = JSON.stringify(page)
    expect(json).not.toContain(OUTSIDER)
    expect(json).not.toContain(`Name ${OUTSIDER}`)
    expect(json).not.toContain(`username_${OUTSIDER}`)
    // Their subscriptions went with the account.
    expect(
      await getTestDb().any(`select * from forum_subscriptions where thread_id = $1`, [id]),
    ).toEqual([])
  })
})

describe('threads a day', () => {
  const NEWCOMER = 'newcomer'
  const TOO_MANY = {code: 429}

  it('lets a member who joined less than 7 days ago start one thread a day, and reply freely', async () => {
    await seedUser(NEWCOMER)
    await getTestDb().none(
      `update users set created_time = now() - interval '6 days' where id = $1`,
      [NEWCOMER],
    )
    const id = await newThread(NEWCOMER, 'ideas', 'My first')
    await expect(newThread(NEWCOMER, 'using', 'My second')).rejects.toMatchObject(TOO_MANY)
    // The cap is on threads: replies are not held back.
    await call(createForumReply, {threadId: id, content: doc('one')}, NEWCOMER)
    await call(createForumReply, {threadId: id, content: doc('two')}, NEWCOMER)

    // A thread older than 24 hours no longer counts.
    await getTestDb().none(
      `update forum_threads set created_time = now() - interval '25 hours' where id = $1`,
      [id],
    )
    await newThread(NEWCOMER, 'using', 'The next day')
  })

  it('allows several a day from the seventh day', async () => {
    await seedUser(NEWCOMER)
    await getTestDb().none(
      `update users set created_time = now() - interval '7 days 1 minute' where id = $1`,
      [NEWCOMER],
    )
    await newThread(NEWCOMER, 'ideas', 'One')
    await newThread(NEWCOMER, 'ideas', 'Two')
  })
})

describe('reply notifications', () => {
  it('reach the author and those who replied, at most once a day, unless muted', async () => {
    const id = await newThread(OUTSIDER, 'ideas', 'Where to post')
    await call(createForumReply, {threadId: id, content: doc('r1')}, VEGAN)
    expect(await recipientsOf('forum_reply')).toEqual([OUTSIDER])

    await call(createForumReply, {threadId: id, content: doc('r2')}, IMPACT)
    // OUTSIDER was told within the day; VEGAN replied, so is subscribed now.
    expect(await recipientsOf('forum_reply')).toEqual([OUTSIDER, VEGAN])

    await call(setForumMute, {threadId: id, muted: true}, IMPACT)
    await getTestDb().none(`update forum_subscriptions set last_notified_time = null`)
    await call(createForumReply, {threadId: id, content: doc('r3')}, OUTSIDER)
    expect((await notificationsOf(IMPACT, 'forum_reply')).length).toBe(0)

    const [notification] = await notificationsOf(OUTSIDER, 'forum_reply')
    expect(notification).toMatchObject({
      sourceTitle: 'Where to post',
      sourceText: '',
      data: {threadId: id, category: 'ideas'},
    })
  })

  it('do not go to a banned participant', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    await call(createForumReply, {threadId: id, content: doc('r1')}, VEGAN)
    await getTestDb().none(`update users set is_banned_from_posting = true where id = $1`, [VEGAN])
    await call(createForumReply, {threadId: id, content: doc('r2')}, IMPACT)
    expect(await notificationsOf(VEGAN, 'forum_reply')).toEqual([])
  })
})

describe('a new thread from an admin', () => {
  const MEMBERS_WHO_READ_GENERAL = [IMPACT, OUTSIDER, VEGAN, VEGAN_ONLY].sort()

  it('notifies every member who may read it, but not its author or a banned account', async () => {
    const id = await newThread(ADMIN, 'spreading', 'Welcome to the forum')
    expect(await recipientsOf('forum_new_thread')).toEqual(MEMBERS_WHO_READ_GENERAL)
    const [notification] = await notificationsOf(VEGAN, 'forum_new_thread')
    expect(notification).toMatchObject({
      sourceTitle: 'Welcome to the forum',
      sourceSlug: `/forum/${id}`,
      sourceUserUsername: `username_${ADMIN}`,
    })
    // It subscribes nobody: a later reply notifies the author and those who replied only.
    await call(createForumReply, {threadId: id, content: doc('Thanks')}, VEGAN)
    expect(await recipientsOf('forum_reply')).toEqual([ADMIN])
  })

  it('in a space category notifies that space’s members only, without the title', async () => {
    await newThread(ADMIN, 'vegan', SECRET_TITLE)
    expect(await recipientsOf('forum_new_thread')).toEqual([VEGAN, VEGAN_ONLY].sort())
    const [notification] = await notificationsOf(VEGAN, 'forum_new_thread')
    expect(JSON.stringify(notification)).not.toContain(SECRET_TITLE)
  })

  it('is the only kind: a member’s thread notifies nobody', async () => {
    await newThread(VEGAN, 'ideas')
    expect(await recipientsOf('forum_new_thread')).toEqual([])
  })

  it('does not make an admin’s reply an announcement', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    await call(createForumReply, {threadId: id, content: doc('From an admin')}, ADMIN)
    expect(await recipientsOf('forum_new_thread')).toEqual([])
    expect(await recipientsOf('forum_reply')).toEqual([OUTSIDER])
  })
})

describe('the live signal', () => {
  it('is sent on every write, on one topic, with nothing in it', async () => {
    const id = await newThread(VEGAN, 'vegan', SECRET_TITLE, SECRET_BODY)
    const {id: replyId} = await call(
      createForumReply,
      {threadId: id, content: doc('r')},
      VEGAN_ONLY,
    )
    await call(editForumReply, {id: replyId, content: doc(SECRET_BODY)}, VEGAN_ONLY)
    await call(editForumThread, {id, title: SECRET_TITLE, content: doc(SECRET_BODY)}, VEGAN)
    await call(moderateForumReply, {id: replyId, hidden: true}, ADMIN)
    await call(moderateForumThread, {id, locked: true}, ADMIN)
    await call(moderateForumThread, {id, category: 'ideas'}, ADMIN)
    const own = await newThread(VEGAN, 'vegan')
    const {id: ownReply} = await call(createForumReply, {threadId: own, content: doc('r')}, VEGAN)
    await call(deleteForumReply, {id: ownReply}, VEGAN)
    await call(deleteForumThread, {id: own}, VEGAN)

    const calls = jest.mocked(broadcast).mock.calls
    expect(calls.length).toBe(11)
    expect(calls.every(([topic, data]) => topic === 'forum' && JSON.stringify(data) === '{}')).toBe(
      true,
    )
  })

  it('is not sent when nothing a reader sees changed', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    jest.mocked(broadcast).mockClear()
    await call(setForumMute, {threadId: id, muted: true}, VEGAN)
    await call(reportForumPost, {threadId: id}, VEGAN)
    await call(getForumThread, {id}, VEGAN)
    expect(jest.mocked(broadcast)).not.toHaveBeenCalled()
  })
})

describe('reports', () => {
  it('go to /admin/reports with the post’s author and a link to it', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    const {id: replyId} = await call(createForumReply, {threadId: id, content: doc('x')}, IMPACT)
    await call(reportForumPost, {threadId: id, description: 'Off topic'}, VEGAN)
    await call(reportForumPost, {threadId: id, replyId}, VEGAN)
    // A second report of the same post is a second row, not a collision.
    await call(reportForumPost, {threadId: id, replyId}, OUTSIDER)

    const {reports} = await call(getReports, {}, ADMIN)
    expect(reports).toHaveLength(3)
    const byOwner = (owner: string) => reports.filter((r: any) => r.reported?.id === owner)
    expect(byOwner(OUTSIDER)).toEqual([
      expect.objectContaining({
        contentType: 'forum_thread',
        description: 'Off topic',
        forumPost: {threadId: id, replyId: null},
      }),
    ])
    expect(byOwner(IMPACT).map((r: any) => r.forumPost)).toEqual([
      {threadId: id, replyId},
      {threadId: id, replyId},
    ])
  })

  it('refuse a report of one’s own post, and a reply named under the wrong thread', async () => {
    const id = await newThread(OUTSIDER, 'ideas')
    const other = await newThread(OUTSIDER, 'ideas')
    const {id: replyId} = await call(createForumReply, {threadId: id, content: doc('x')}, IMPACT)
    await expect(call(reportForumPost, {threadId: id}, OUTSIDER)).rejects.toMatchObject({code: 400})
    await expect(call(reportForumPost, {threadId: other, replyId}, VEGAN)).rejects.toMatchObject({
      code: 404,
    })
  })
})

describe('the data export', () => {
  it('holds the member’s own threads and replies', async () => {
    const id = await newThread(OUTSIDER, 'ideas', 'My thread')
    await call(createForumReply, {threadId: id, content: doc('My reply')}, OUTSIDER)
    await call(createForumReply, {threadId: id, content: doc('Not mine')}, VEGAN)

    const {forum} = await call(getUserDataExport, {}, OUTSIDER)
    expect(forum.threads.map((t: any) => t.title)).toEqual(['My thread'])
    expect(forum.replies).toHaveLength(1)
    expect(JSON.stringify(forum)).not.toContain('Not mine')
  })
})
