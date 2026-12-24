jest.mock('shared/supabase/init')
jest.mock('common/discord/core', () => ({sendDiscordMessage: jest.fn()}))

import {transcribeAudio} from 'api/transcribe-audio'

// A recording keeps its place in the day's quota only once OpenAI has answered it. Until then the
// request carries what the limiter took (`quotaToGiveBack`), and the error handler gives it back
// (helpers/rate-limit.ts): a member who tries again while the provider is down has not used the day.
describe('transcribeAudio and the quota of the day', () => {
  const TAKEN = [{key: 'q:transcribe:u:member', capacity: 5, refillPerSecond: 5 / 86400}]
  const props = {audio: Buffer.from('sound').toString('base64'), mimeType: 'audio/webm'} as any
  const auth = {uid: 'member'} as any
  /** A request as the limiter leaves it: what it took rides on the response. */
  const request = () => {
    const locals: {quotaToGiveBack?: object[]} = {quotaToGiveBack: TAKEN}
    return {req: {res: {locals}} as any, locals}
  }
  const fetchMock = jest.fn()

  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test-key'
    fetchMock.mockReset()
    global.fetch = fetchMock as any
  })

  it('keeps its place once OpenAI has answered', async () => {
    fetchMock.mockResolvedValue({ok: true, text: async () => ' Hello there. '})
    const {req, locals} = request()
    await expect(transcribeAudio(props, auth, req)).resolves.toEqual({transcript: 'Hello there.'})
    expect(locals.quotaToGiveBack).toBeUndefined()
  })

  it('keeps its place for a recording with no speech: it was transcribed, and billed', async () => {
    fetchMock.mockResolvedValue({ok: true, text: async () => '   '})
    const {req, locals} = request()
    await expect(transcribeAudio(props, auth, req)).rejects.toMatchObject({code: 400})
    expect(locals.quotaToGiveBack).toBeUndefined()
  })

  it('leaves it to be given back when OpenAI answers an error', async () => {
    fetchMock.mockResolvedValue({ok: false, status: 500, text: async () => 'upstream error'})
    const {req, locals} = request()
    await expect(transcribeAudio(props, auth, req)).rejects.toMatchObject({code: 500})
    expect(locals.quotaToGiveBack).toBe(TAKEN)
  })

  it('leaves it to be given back when OpenAI cannot be reached, or the recording is too long', async () => {
    fetchMock.mockRejectedValue(new Error('socket hang up'))
    const unreachable = request()
    await expect(transcribeAudio(props, auth, unreachable.req)).rejects.toMatchObject({code: 500})
    expect(unreachable.locals.quotaToGiveBack).toBe(TAKEN)

    const long = request()
    const tooLong = {...props, audio: 'A'.repeat(28 * 1024 * 1024)}
    await expect(transcribeAudio(tooLong, auth, long.req)).rejects.toMatchObject({code: 400})
    expect(long.locals.quotaToGiveBack).toBe(TAKEN)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
