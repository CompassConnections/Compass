// The member's own row, read for their switch over third-party AI (docs/third-party-ai.md).
const mockOneOrNone = jest.fn()
jest.mock('shared/supabase/init', () => ({
  createSupabaseDirectClient: jest.fn(() => ({oneOrNone: mockOneOrNone})),
}))
jest.mock('shared/supabase/options', () => ({
  resolveOptionName: jest.fn(),
  findSimilarOptions: jest.fn(),
}))
jest.mock('shared/llm/gemini', () => ({callGemini: jest.fn()}))
jest.mock('shared/rate-limit/quotas', () => ({
  ...jest.requireActual('shared/rate-limit/quotas'),
  takeQuota: jest.fn(),
}))
jest.mock('shared/analytics', () => ({
  ...jest.requireActual('shared/analytics'),
  getIp: jest.fn(() => '203.0.113.7'),
}))

import {checkOptionName} from 'api/check-option-name'
import {callGemini} from 'shared/llm/gemini'
import {takeQuota} from 'shared/rate-limit/quotas'
import {findSimilarOptions, resolveOptionName} from 'shared/supabase/options'

const candidates = [
  {id: 1, name: 'Programming', usageCount: 40},
  {id: 2, name: 'Computer science', usageCount: 12},
  {id: 3, name: 'Computers', usageCount: 5},
  {id: 4, name: 'Program management', usageCount: 2},
]
const props = {table: 'interests' as const, name: 'Computer programming', locale: 'en'}
const check = () => checkOptionName(props, {uid: 'member'} as any, {} as any) as Promise<any>

beforeEach(() => {
  mockOneOrNone.mockReset().mockResolvedValue({third_party_ai: true})
  ;(resolveOptionName as jest.Mock).mockResolvedValue(null)
  ;(findSimilarOptions as jest.Mock).mockResolvedValue(candidates)
  ;(callGemini as jest.Mock).mockResolvedValue(JSON.stringify({same: ['Programming']}))
  ;(takeQuota as jest.Mock).mockResolvedValue({ok: true})
})

describe('check-option-name for a member who turned third-party AI off', () => {
  beforeEach(() => {
    ;(callGemini as jest.Mock).mockClear()
    ;(takeQuota as jest.Mock).mockClear()
  })

  it('offers the names that look alike without the model, and takes nothing from the quota', async () => {
    mockOneOrNone.mockResolvedValue({third_party_ai: false})
    const {verdict} = await check()
    expect(callGemini).not.toHaveBeenCalled()
    expect(takeQuota).not.toHaveBeenCalled()
    expect(verdict).toMatchObject({status: 'suggestion', reason: 'similar'})
  })

  it('does the same on the word of the form at signup, where no profile row exists yet', async () => {
    mockOneOrNone.mockResolvedValue(null)
    const {verdict} = (await checkOptionName(
      {...props, noAi: true},
      {uid: 'member'} as any,
      {} as any,
    )) as any
    expect(callGemini).not.toHaveBeenCalled()
    expect(mockOneOrNone).not.toHaveBeenCalled()
    expect(verdict).toMatchObject({status: 'suggestion', reason: 'similar'})
  })
})

describe('check-option-name and the quota of the model', () => {
  it('asks the model within the quota, counted for the caller', async () => {
    const {verdict} = await check()
    expect(verdict).toMatchObject({status: 'suggestion', reason: 'llm'})
    expect(verdict.candidates).toEqual([candidates[0]])
    expect(takeQuota).toHaveBeenCalledWith('option-check', {uid: 'member', address: '203.0.113.7'})
  })

  it('skips the model past the quota, and still offers the names that look alike', async () => {
    ;(takeQuota as jest.Mock).mockResolvedValue({ok: false, reason: 'own', retryAfterSeconds: 3600})
    const {verdict} = await check()
    expect(callGemini).not.toHaveBeenCalled()
    expect(verdict).toMatchObject({status: 'suggestion', reason: 'similar'})
    expect(verdict.candidates).toEqual(candidates.slice(0, 3))
  })

  it('does the same when the count cannot be read: adding an interest is never blocked', async () => {
    ;(takeQuota as jest.Mock).mockResolvedValue({
      ok: false,
      reason: 'unavailable',
      retryAfterSeconds: 60,
    })
    await expect(check()).resolves.toMatchObject({
      verdict: {status: 'suggestion', reason: 'similar'},
    })
    expect(callGemini).not.toHaveBeenCalled()
  })

  it('takes nothing from the quota when no model would be asked', async () => {
    ;(resolveOptionName as jest.Mock).mockResolvedValue({option: candidates[0], matchedOn: 'name'})
    await expect(check()).resolves.toMatchObject({verdict: {status: 'existing'}})
    ;(resolveOptionName as jest.Mock).mockResolvedValue(null)
    ;(findSimilarOptions as jest.Mock).mockResolvedValue([])
    await expect(check()).resolves.toMatchObject({verdict: {status: 'new'}})
    expect(takeQuota).not.toHaveBeenCalled()
  })
})
