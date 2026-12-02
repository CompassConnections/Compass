import {
  hasFallbackText,
  notificationFallback,
  withNotificationFallback,
} from 'common/notification-fallback'
import {NOTIFICATION_REASONS, StoredNotification} from 'common/notifications'
import {getTranslationMethod} from 'common/translate'

// English: the fallback string, with placeholders filled in.
const t = getTranslationMethod('en', {})

const base = (overrides: Partial<StoredNotification>): StoredNotification => ({
  id: 'n1',
  userId: 'u1',
  createdTime: 0,
  isSeen: false,
  sourceType: 'test',
  sourceText: '',
  ...overrides,
})

describe('notification fallbacks', () => {
  it('gives the space notice, which the client used to compose alone, a title, a text and a link', () => {
    // As written by addMemberAsModerator in backend/api/src/helpers/spaces.ts.
    const notice = base({
      reason: 'space_added',
      sourceType: 'space',
      isSeenOnHref: '/vegan',
      data: {space: 'vegan', paths: []},
    })
    expect(hasFallbackText(notice)).toBe(false)

    const filled = withNotificationFallback(notice, t)
    expect(filled.title).toBe('Vegan space')
    expect(filled.sourceText).toMatch(/^You're now in the Vegan space/)
    expect(filled.sourceSlug).toBe('/vegan')
    expect(hasFallbackText(filled)).toBe(true)
  })

  it('translates, through the t it is given', () => {
    const fr = getTranslationMethod('fr', {'spaces.impact.name': 'Espace Impact'})
    const filled = withNotificationFallback(
      base({reason: 'space_removed', data: {space: 'impact'}}),
      fr,
    )
    expect(filled.title).toBe('Espace Impact')
    expect(filled.sourceSlug).toBe('/contact')
  })

  it('keeps the words a notification already has', () => {
    const search = base({
      reason: 'new_search_alerts',
      sourceUserName: 'Ada',
      sourceText: 'They just joined.',
      sourceSlug: '/ada',
      data: {count: 1},
    })
    const filled = withNotificationFallback(search, t)
    expect(filled.title).toBe('Ada matches your saved search')
    expect(filled.sourceText).toBe('They just joined.')
    expect(filled.sourceSlug).toBe('/ada')

    const titled = base({reason: 'profile_access', title: 'Own title', sourceText: 'Own text'})
    expect(withNotificationFallback(titled, t)).toMatchObject({
      title: 'Own title',
      sourceText: 'Own text',
    })
  })

  it('links to the page that marks it seen when it has no link of its own', () => {
    const filled = withNotificationFallback(
      base({reason: 'unknown_future_reason', sourceText: 'Hi', isSeenOnHref: '/somewhere'}),
      t,
    )
    expect(filled.sourceSlug).toBe('/somewhere')
    expect(filled.title).toBeUndefined()
  })

  it('has a title for every reason the server writes', () => {
    for (const reason of NOTIFICATION_REASONS) {
      const n = base({
        reason,
        sourceUserName: 'Ada',
        sourceUserUsername: 'ada',
        data: {space: 'impact', paths: ['work'], connectionType: 'friendship', count: 2},
      })
      const fallback = notificationFallback(n, t)
      // The reason rides along so a failure names it.
      expect({reason, title: fallback.title}).toEqual({reason, title: expect.stringMatching(/\S/)})
      expect(hasFallbackText(withNotificationFallback(n, t))).toBe(true)
    }
  })

  it('does not fail on a stored row with data it does not expect', () => {
    const odd = base({reason: 'space_added', data: {space: 'gone', paths: 'not-a-list'}})
    expect(notificationFallback(odd, t)).toEqual({})
    const broken = base({reason: 'space_added', data: {space: 'impact', paths: 'not-a-list'}})
    expect(() => withNotificationFallback(broken, t)).not.toThrow()
  })
})
