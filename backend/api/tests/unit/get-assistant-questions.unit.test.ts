jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')

import {getAssistantQuestions} from 'api/get-assistant-questions'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'

// The questions asked to the help assistant, listed at /admin/assistant. Admins only.
describe('getAssistantQuestions', () => {
  let pg: any
  const auth = {uid: 'admin'} as any
  const req = {} as any

  const base = {
    id: '7',
    created_time: new Date('2026-12-20T10:00:00Z'),
    question: 'Is it free?',
    answer: 'Yes.',
    answered: true,
    sources: ['/faq'],
    locale: 'en',
    page: 'faq',
    ip: '203.0.113.7',
    user_id: null,
    user_name: null,
    username: null,
    avatar_url: null,
  }

  beforeEach(() => {
    jest.resetAllMocks()
    pg = {manyOrNone: jest.fn().mockResolvedValue([]), one: jest.fn()}
    pg.one.mockResolvedValue({matching: 0, total: 0, last_30_days: 0, unanswered: 0})
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockResolvedValue(undefined)
  })

  it('refuses anyone who is not an admin, before reading anything', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('forbidden'))
    await expect(getAssistantQuestions({}, auth, req)).rejects.toThrow('forbidden')
    expect(pg.manyOrNone).not.toHaveBeenCalled()
  })

  it('returns a visitor with the IP address and no member', async () => {
    pg.manyOrNone.mockResolvedValue([base])
    pg.one.mockResolvedValue({matching: 1, total: 9, last_30_days: 4, unanswered: 2})

    const result = await getAssistantQuestions({}, auth, req)

    expect(result).toEqual({
      questions: [
        {
          id: 7,
          createdTime: base.created_time.valueOf(),
          question: 'Is it free?',
          answer: 'Yes.',
          answered: true,
          sources: ['/faq'],
          locale: 'en',
          page: 'faq',
          ip: '203.0.113.7',
          member: null,
        },
      ],
      matching: 1,
      total: 9,
      last30Days: 4,
      unanswered: 2,
    })
  })

  it('returns a member by their account', async () => {
    pg.manyOrNone.mockResolvedValue([
      {...base, user_id: 'u1', user_name: 'Ana', username: 'ana', avatar_url: null},
    ])

    const result = await getAssistantQuestions({}, auth, req)

    expect(result).toMatchObject({
      questions: [{member: {id: 'u1', name: 'Ana', username: 'ana', avatarUrl: undefined}}],
    })
  })

  it('filters on unanswered, and searches the typed text literally', async () => {
    await getAssistantQuestions({filter: 'unanswered', search: '100%_free', limit: 20}, auth, req)

    const [sql, params] = pg.manyOrNone.mock.calls[0]
    expect(sql).toContain('order by q.created_time desc')
    expect(params).toEqual({unanswered: true, search: '%100\\%\\_free%', limit: 20})
  })

  it('lists everything, a page at a time, when nothing is asked for', async () => {
    await getAssistantQuestions({}, auth, req)

    expect(pg.manyOrNone.mock.calls[0][1]).toEqual({unanswered: false, search: null, limit: 50})
  })
})
