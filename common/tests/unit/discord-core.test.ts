import {
  cropForDiscord,
  DISCORD_MAX_LENGTH,
  sendDiscordMessage,
  setDiscordErrorReporter,
} from 'common/discord/core'

describe('cropForDiscord', () => {
  it('leaves a message within the limit alone', () => {
    const text = 'a'.repeat(DISCORD_MAX_LENGTH)
    expect(cropForDiscord(text)).toBe(text)
  })

  it('crops a longer message to the limit and marks the cut', () => {
    const cropped = cropForDiscord('a'.repeat(DISCORD_MAX_LENGTH + 500))
    expect(cropped).toHaveLength(DISCORD_MAX_LENGTH)
    expect(cropped.endsWith('…')).toBe(true)
  })

  it('does not split an emoji at the boundary', () => {
    // 'abc' + '😀' crop at 5: the emoji's second half would land past index 3, so it goes whole.
    expect(cropForDiscord('abc😀xyz', 5)).toBe('abc…')
  })
})

describe('sendDiscordMessage', () => {
  const env = process.env
  const reporter = jest.fn()
  const fetchMock = jest.fn()

  beforeEach(() => {
    process.env = {
      ...env,
      DISCORD_WEBHOOK_DEV: 'https://discord.test/dev',
      DISCORD_WEBHOOK_REPORTS: 'https://discord.test/reports',
    }
    global.fetch = fetchMock as unknown as typeof fetch
    setDiscordErrorReporter(reporter)
    reporter.mockReset()
    fetchMock.mockReset()
  })

  afterAll(() => {
    process.env = env
  })

  it('sends a cropped message', async () => {
    fetchMock.mockResolvedValue({ok: true})
    await sendDiscordMessage('x'.repeat(5000), 'reports')
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.content).toHaveLength(DISCORD_MAX_LENGTH)
    expect(reporter).not.toHaveBeenCalled()
  })

  it('reports a rejected post instead of throwing', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => '{"content": ["Must be 2000 or fewer in length."]}',
    })
    await expect(sendDiscordMessage('hi', 'reports')).resolves.toBeUndefined()
    expect(reporter).toHaveBeenCalledWith(
      expect.stringContaining('failed with 400'),
      expect.any(Error),
      expect.objectContaining({channel: 'reports', status: 400}),
    )
  })

  it('reports an unreachable webhook instead of throwing', async () => {
    fetchMock.mockRejectedValue(new Error('ECONNRESET'))
    await expect(sendDiscordMessage('hi', 'reports')).resolves.toBeUndefined()
    expect(reporter).toHaveBeenCalledWith(
      expect.stringContaining('could not be reached'),
      expect.objectContaining({message: 'ECONNRESET'}),
      {channel: 'reports'},
    )
  })
})
