jest.mock('shared/supabase/init')
jest.mock('shared/llm/gemini')
jest.mock('shared/analytics')
jest.mock('api/stats')
jest.mock('api/helpers/assistant', () => ({
  ...jest.requireActual('api/helpers/assistant'),
  getAssistantPages: jest.fn(),
}))

import {askHelp, purgeAssistantQuestions} from 'api/ask-help'
import {getAssistantPages} from 'api/helpers/assistant'
import {AuthedUser} from 'api/helpers/endpoint'
import {stats} from 'api/stats'
import {
  ASSISTANT_DAILY_CEILING,
  ASSISTANT_HOURLY_LIMIT_SIGNED_IN,
  ASSISTANT_HOURLY_LIMIT_SIGNED_OUT,
  ASSISTANT_RETENTION_MONTHS,
} from 'common/assistant'
import {getIp} from 'shared/analytics'
import {callGemini} from 'shared/llm/gemini'
import * as supabaseInit from 'shared/supabase/init'

const PAGES = {'/help': 'A first message is at least 200 characters.', '/faq': 'Compass is free.'}
const STATS = {
  profiles: 1000,
  activeMembers: 400,
  countryCount: 60,
  countries: [{country: 'United States', count: 300}],
  upcomingEvents: 1,
  proposals: 5,
  ballots: 40,
}
const props = {question: 'How long must a first message be?', page: 'help' as const, locale: 'en'}
const req = {} as any

describe('ask-help', () => {
  let mockPg: any

  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      one: jest.fn().mockResolvedValue({today: 0, mine: 0}),
      none: jest.fn(),
      // The `users` row of whoever asks: every signed-in asker of these tests is a member.
      oneOrNone: jest.fn(async (_sql: string, {uid}: {uid: string}) => ({id: uid})),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
    ;(getIp as jest.Mock).mockReturnValue('203.0.113.7')
    ;(getAssistantPages as jest.Mock).mockResolvedValue(PAGES)
    ;(stats as jest.Mock).mockResolvedValue(STATS)
    ;(callGemini as jest.Mock).mockResolvedValue(
      JSON.stringify({answered: true, answer: 'At least 200 characters.', sources: ['/help']}),
    )
  })

  it('answers a member, and stores the question with the account and the IP address', async () => {
    const result = await askHelp(props, {uid: 'user-1'} as AuthedUser, req)

    expect(result).toEqual({
      answered: true,
      answer: 'At least 200 characters.',
      sources: ['/help'],
    })
    expect(mockPg.none).toHaveBeenCalledTimes(1)
    const [sql, stored] = mockPg.none.mock.calls[0]
    expect(sql).toContain('insert into assistant_questions')
    expect(stored).toEqual({
      userId: 'user-1',
      ip: '203.0.113.7',
      question: props.question,
      answer: 'At least 200 characters.',
      answered: true,
      sources: ['/help'],
      locale: 'en',
      page: 'help',
    })
  })

  it('writes the row with bound values, so an IPv6 address or a question ending in "::x" is text', async () => {
    ;(getIp as jest.Mock).mockReturnValue('::1')
    await askHelp({...props, question: 'What is a::b'}, undefined, req)

    const [sql, stored] = mockPg.none.mock.calls[0]
    expect(sql).not.toContain('::1')
    expect(sql).not.toContain('a::b')
    expect(stored).toMatchObject({ip: '::1', question: 'What is a::b'})
  })

  it('stores a visitor with no account, and counts their questions by IP address', async () => {
    await askHelp(props, undefined, req)

    const [sql, params] = mockPg.one.mock.calls[0]
    expect(sql).toContain('user_id is null and ip is not distinct from $(ip)')
    expect(params).toEqual({userId: null, ip: '203.0.113.7'})
    expect(mockPg.none.mock.calls[0][1]).toMatchObject({userId: null, ip: '203.0.113.7'})
  })

  it('treats an account with no users row as a visitor: stored and counted by IP address', async () => {
    mockPg.oneOrNone.mockResolvedValue(null)
    mockPg.one.mockResolvedValue({today: 0, mine: ASSISTANT_HOURLY_LIMIT_SIGNED_OUT - 1})

    await askHelp(props, {uid: 'no-profile'} as AuthedUser, req)

    const [sql, params] = mockPg.one.mock.calls[0]
    expect(sql).toContain('user_id is null and ip is not distinct from $(ip)')
    expect(params).toEqual({userId: null, ip: '203.0.113.7'})
    // Null, so the row does not fail on the key to `users` once the model has answered.
    expect(mockPg.none.mock.calls[0][1]).toMatchObject({userId: null, ip: '203.0.113.7'})
  })

  it('holds an account with no users row to the limit of a visitor', async () => {
    mockPg.oneOrNone.mockResolvedValue(null)
    mockPg.one.mockResolvedValue({today: 0, mine: ASSISTANT_HOURLY_LIMIT_SIGNED_OUT})

    await expect(askHelp(props, {uid: 'no-profile'} as AuthedUser, req)).rejects.toMatchObject({
      code: 429,
    })
    expect(callGemini).not.toHaveBeenCalled()
  })

  it('counts a member by account, not by IP address', async () => {
    await askHelp(props, {uid: 'user-1'} as AuthedUser, req)

    const [sql] = mockPg.one.mock.calls[0]
    expect(sql).toContain('user_id = $(userId)')
    expect(sql).not.toContain('ip is not distinct from')
  })

  it('sends the pages, the live figures and the question to the model, uncut', async () => {
    await askHelp(props, undefined, req)

    const [prompt, options] = (callGemini as jest.Mock).mock.calls[0]
    expect(prompt).toContain('===== /help (Help center) =====')
    expect(prompt).toContain('A first message is at least 200 characters.')
    expect(prompt).toContain('Members (people with a profile, not paused or banned): 1000')
    expect(prompt.trimEnd().endsWith(`<question>\n${props.question}\n</question>`)).toBe(true)
    // `callGemini` cuts at this length, and the question is at the end.
    expect(options).toEqual({maxContextLength: prompt.length})
  })

  it.each([
    ['a visitor', undefined, ASSISTANT_HOURLY_LIMIT_SIGNED_OUT],
    ['a member', {uid: 'user-1'} as AuthedUser, ASSISTANT_HOURLY_LIMIT_SIGNED_IN],
  ])('refuses %s past the hourly limit, without asking the model', async (_who, auth, limit) => {
    mockPg.one.mockResolvedValue({today: limit, mine: limit})

    await expect(askHelp(props, auth as any, req)).rejects.toMatchObject({code: 429})
    expect(callGemini).not.toHaveBeenCalled()
    expect(mockPg.none).not.toHaveBeenCalled()
  })

  it('lets a member ask more than a visitor may', async () => {
    mockPg.one.mockResolvedValue({today: 50, mine: ASSISTANT_HOURLY_LIMIT_SIGNED_OUT})

    await expect(askHelp(props, {uid: 'user-1'} as AuthedUser, req)).resolves.toMatchObject({
      answered: true,
    })
  })

  it('refuses everyone once the day has reached its ceiling', async () => {
    mockPg.one.mockResolvedValue({today: ASSISTANT_DAILY_CEILING, mine: 0})

    await expect(askHelp(props, undefined, req)).rejects.toMatchObject({code: 429})
    expect(callGemini).not.toHaveBeenCalled()
  })

  it('stores the question unanswered when the model gives nothing', async () => {
    ;(callGemini as jest.Mock).mockResolvedValue(null)

    const result = await askHelp(props, undefined, req)

    expect(result).toEqual({answered: false, answer: null, sources: []})
    expect(mockPg.none.mock.calls[0][1]).toMatchObject({
      question: props.question,
      answer: null,
      answered: false,
    })
  })

  it('stores the question unanswered when the model fails or returns something else', async () => {
    ;(callGemini as jest.Mock).mockRejectedValueOnce(new Error('down'))
    await expect(askHelp(props, undefined, req)).resolves.toMatchObject({answered: false})
    ;(callGemini as jest.Mock).mockResolvedValueOnce('Sure! Here is the answer')
    await expect(askHelp(props, undefined, req)).resolves.toMatchObject({answered: false})

    expect(mockPg.none).toHaveBeenCalledTimes(2)
  })

  it('does not ask the model when no page could be read', async () => {
    ;(getAssistantPages as jest.Mock).mockResolvedValue({})

    const result = await askHelp(props, undefined, req)

    expect(result).toMatchObject({answered: false})
    expect(callGemini).not.toHaveBeenCalled()
    expect(mockPg.none).toHaveBeenCalledTimes(1)
  })

  it('answers without the live figures when they cannot be read', async () => {
    ;(stats as jest.Mock).mockRejectedValue(new Error('db'))

    await expect(askHelp(props, undefined, req)).resolves.toMatchObject({answered: true})
    expect((callGemini as jest.Mock).mock.calls[0][0]).toContain('Not available right now.')
  })

  it('reads the figures of each space, and gives the ones the pages show', async () => {
    ;(stats as jest.Mock).mockImplementation(async (props: {space?: string}) =>
      props.space === 'vegan'
        ? {...STATS, profiles: 120, activeMembers: 50}
        : props.space === 'impact'
          ? {...STATS, profiles: 4, activeMembers: 2}
          : props.space
            ? Promise.reject(new Error('db'))
            : STATS,
    )

    await expect(askHelp(props, undefined, req)).resolves.toMatchObject({answered: true})

    expect((stats as jest.Mock).mock.calls.map(([p]) => p.space)).toEqual([
      undefined,
      'vegan',
      'impact',
      'covid-conscious',
    ])
    const prompt = (callGemini as jest.Mock).mock.calls[0][0]
    expect(prompt).toContain('All of Compass')
    expect(prompt).toContain('The Vegan space (/vegan), over its own members')
    expect(prompt).toContain('not paused or banned): 120')
    // Under the count the pages show, and the one that failed: neither is given.
    expect(prompt).not.toContain('The Impact space (/impact), over its own members')
    expect(prompt).not.toContain('The Covid-conscious space (/covid-conscious), over')
  })

  it('never links a page the assistant does not know', async () => {
    ;(callGemini as jest.Mock).mockResolvedValue(
      JSON.stringify({
        answered: true,
        answer: 'See the help page.',
        sources: ['https://evil.example/login', '/help#messages-first', '/admin', '/faq'],
      }),
    )

    const result = await askHelp(props, undefined, req)

    expect(result).toMatchObject({sources: ['/help', '/faq']})
  })
})

describe('purgeAssistantQuestions', () => {
  it('deletes what is older than the period the privacy policy states', async () => {
    const pg = {one: jest.fn().mockResolvedValue({count: 3})} as any

    await expect(purgeAssistantQuestions(pg)).resolves.toBe(3)
    const [sql, params] = pg.one.mock.calls[0]
    expect(sql).toContain('delete from assistant_questions')
    expect(params).toEqual({months: ASSISTANT_RETENTION_MONTHS})
  })
})
