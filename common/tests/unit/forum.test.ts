import {
  forumCategoriesFor,
  forumPostableCategoriesFor,
  forumPostOfReport,
  forumReportContentId,
  forumThreadHref,
  maxForumRepliesPerDay,
  maxForumThreadsPerDay,
} from 'common/forum'
import {withNotificationFallback} from 'common/notification-fallback'
import {type StoredNotification} from 'common/notifications'
import {getTranslationMethod} from 'common/translate'

const t = getTranslationMethod('en', {})
const GENERAL = ['spreading', 'ideas', 'contributing', 'using', 'local']

describe('forum categories', () => {
  it('shows a space category to that space’s members only, and every category to admins', () => {
    expect(forumCategoriesFor([])).toEqual(GENERAL)
    expect(forumCategoriesFor(['vegan'])).toEqual([
      ...GENERAL.slice(0, 2),
      'vegan',
      ...GENERAL.slice(2, 5),
    ])
    expect(forumCategoriesFor(['impact'])).not.toContain('vegan')
    expect(forumCategoriesFor(['covid-conscious'])).toContain('covid-conscious')
    expect(forumCategoriesFor(['vegan'])).not.toContain('covid-conscious')
    expect(forumCategoriesFor([], true)).toHaveLength(8)
  })

  it('limits a space-only member’s posts to the categories of their spaces', () => {
    expect(forumPostableCategoriesFor(['vegan'], true)).toEqual(['vegan'])
    expect(forumPostableCategoriesFor(['vegan', 'impact'], true)).toEqual(['vegan', 'impact'])
    expect(forumPostableCategoriesFor(['vegan'], false)).toEqual(forumCategoriesFor(['vegan']))
  })
})

describe('threads a day', () => {
  const NOW = Date.UTC(2026, 11, 5)
  const DAY = 24 * 60 * 60 * 1000

  it('allows one for a member who joined less than 7 days ago, and ten from the seventh day', () => {
    expect(maxForumThreadsPerDay(NOW, NOW)).toBe(1)
    expect(maxForumThreadsPerDay(NOW - 7 * DAY + 1, NOW)).toBe(1)
    expect(maxForumThreadsPerDay(NOW - 7 * DAY, NOW)).toBe(10)
    expect(maxForumThreadsPerDay(NOW - 400 * DAY, NOW)).toBe(10)
  })

  it('allows ten replies a day in that first week, and a hundred after it', () => {
    expect(maxForumRepliesPerDay(NOW, NOW)).toBe(10)
    expect(maxForumRepliesPerDay(NOW - 7 * DAY + 1, NOW)).toBe(10)
    expect(maxForumRepliesPerDay(NOW - 7 * DAY, NOW)).toBe(100)
  })
})

describe('forum reports', () => {
  it('reads the post back from the row', () => {
    const reply = {
      content_type: 'forum_reply',
      content_id: forumReportContentId('forum_reply', 34, 'abc-def'),
      parent_type: 'forum_thread',
      parent_id: '12',
    }
    expect(forumPostOfReport(reply)).toEqual({threadId: 12, replyId: 34})
    expect(
      forumPostOfReport({...reply, content_type: 'forum_thread', content_id: 'forum_thread_12_x'}),
    ).toEqual({threadId: 12, replyId: null})
    expect(
      forumPostOfReport({
        content_type: 'user',
        content_id: 'x',
        parent_type: null,
        parent_id: null,
      }),
    ).toBeUndefined()
    expect(forumThreadHref(12, 34)).toBe('/forum/12#reply-34')
  })
})

describe('forum notification fallbacks', () => {
  const base: StoredNotification = {
    id: 'n',
    userId: 'u',
    createdTime: 0,
    isSeen: false,
    sourceType: 'x',
    sourceText: '',
  }

  it('gives a reply a title and the thread as its link', () => {
    const filled = withNotificationFallback(
      {...base, reason: 'forum_reply', sourceUserName: 'Ada', data: {threadId: 12}},
      t,
    )
    expect(filled.title).toBe('Ada replied in a forum thread you follow')
    expect(filled.sourceSlug).toBe('/forum/12')
  })

  it('names a new thread by its title, and says less when it has none', () => {
    expect(
      withNotificationFallback(
        {...base, reason: 'forum_new_thread', sourceTitle: 'Welcome', data: {threadId: 3}},
        t,
      ).title,
    ).toBe('New in the forum: Welcome')
    expect(
      withNotificationFallback({...base, reason: 'forum_new_thread', data: {threadId: 3}}, t).title,
    ).toBe('New in the forum')
  })
})
