jest.mock('shared/rate-limit/quotas', () => ({
  ...jest.requireActual('shared/rate-limit/quotas'),
  announceProviderRefusal: jest.fn(),
}))

import {transcribeAudio} from 'api/transcribe-audio'
import {callGemini} from 'shared/llm/gemini'
import {announceProviderRefusal} from 'shared/rate-limit/quotas'

const answer = (status: number, body: string) =>
  ({ok: status < 400, status, text: async () => body, json: async () => JSON.parse(body)}) as any
const fetchMock = jest.fn()

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock as any
  process.env.OPENAI_API_KEY = 'test-key'
  process.env.GEMINI_API_KEY = 'test-key'
})
afterAll(() => {
  delete process.env.OPENAI_API_KEY
  delete process.env.GEMINI_API_KEY
})

describe('a provider that refuses the account is said on Discord', () => {
  const transcribe = () =>
    transcribeAudio(
      {audio: 'AAAA', mimeType: 'audio/webm', locale: 'en'},
      {uid: 'u'} as any,
      {} as any,
    )

  it('OpenAI with no credit left: announced, and the member gets the usual error', async () => {
    fetchMock.mockResolvedValue(
      answer(
        429,
        '{"error": {"code": "insufficient_quota", "message": "You exceeded your quota"}}',
      ),
    )
    await expect(transcribe()).rejects.toMatchObject({code: 500})
    expect(announceProviderRefusal).toHaveBeenCalledWith('openai', 429, expect.any(String))
  })

  it('OpenAI turning the key down: announced', async () => {
    fetchMock.mockResolvedValue(answer(401, 'Incorrect API key'))
    await expect(transcribe()).rejects.toMatchObject({code: 500})
    expect(announceProviderRefusal).toHaveBeenCalledWith('openai', 401, 'Incorrect API key')
  })

  it('OpenAI asking to slow down, or failing: not announced', async () => {
    fetchMock.mockResolvedValue(answer(429, '{"error": {"code": "rate_limit_exceeded"}}'))
    await expect(transcribe()).rejects.toMatchObject({code: 500})
    fetchMock.mockResolvedValue(answer(500, 'server error'))
    await expect(transcribe()).rejects.toMatchObject({code: 500})
    expect(announceProviderRefusal).not.toHaveBeenCalled()
  })

  it('Gemini refusing every model for the account: announced once, after the last model', async () => {
    fetchMock.mockResolvedValue(answer(429, 'RESOURCE_EXHAUSTED'))
    await expect(callGemini('prompt')).rejects.toMatchObject({code: 500})
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1)
    expect(announceProviderRefusal).toHaveBeenCalledTimes(1)
    expect(announceProviderRefusal).toHaveBeenCalledWith('gemini', 429, 'RESOURCE_EXHAUSTED')
  })

  it('Gemini failing for another reason, or answering on a later model: not announced', async () => {
    fetchMock.mockResolvedValue(answer(500, 'internal'))
    await expect(callGemini('prompt')).rejects.toMatchObject({code: 500})
    fetchMock
      .mockResolvedValueOnce(answer(429, 'RESOURCE_EXHAUSTED'))
      .mockResolvedValue(answer(200, '{"candidates": [{"content": {"parts": [{"text": "{}"}]}}]}'))
    await expect(callGemini('prompt')).resolves.toBe('{}')
    expect(announceProviderRefusal).not.toHaveBeenCalled()
  })
})
