import {checkProfileImport, PROFILE_IMPORT_CHECKS} from 'api/check-profile-import'
import {readOnlineProfile} from 'api/llm-extract-profile'
import {sendDiscordMessage} from 'common/discord/core'

jest.mock('api/llm-extract-profile', () => ({readOnlineProfile: jest.fn()}))
jest.mock('common/discord/core', () => ({sendDiscordMessage: jest.fn()}))
jest.mock('common/util/time', () => ({
  ...jest.requireActual('common/util/time'),
  sleep: jest.fn(),
}))

const readMock = readOnlineProfile as jest.Mock
const discordMock = sendDiscordMessage as jest.Mock

const page = (text: string, notices: string[] = []) => ({
  content: {type: 'doc', content: [{type: 'paragraph', content: [{type: 'text', text}]}]},
  notices,
})

const doc = {
  name: 'Google Doc',
  url: 'https://docs.google.com/document/d/abc/view',
  expected: 'I  am the  Compass test document',
}

describe('checkProfileImport', () => {
  beforeEach(() => {
    readMock.mockReset()
    discordMock.mockReset()
  })

  it('passes a page that comes back with its sentence, whatever the case and the spacing', async () => {
    readMock.mockResolvedValue(page('Hello.\n\nI am the compass test   document, and more.'))

    expect(await checkProfileImport([doc])).toEqual({checked: 1, failures: []})
    expect(discordMock).not.toHaveBeenCalled()
    // It reports in one message of its own, so the reader is told not to.
    expect(readMock).toHaveBeenCalledWith(doc.url, {reportNotices: false})
  })

  it('reports a page that came back as something else: the menus of an editor', async () => {
    readMock.mockResolvedValue(page('File Edit View Tools Help'))

    const result = await checkProfileImport([doc])

    expect(result.failures).toEqual([
      {name: 'Google Doc', url: doc.url, problem: `"${doc.expected}" is not in what was read`},
    ])
    expect(discordMock).toHaveBeenCalledTimes(1)
    expect(discordMock.mock.calls[0][0]).toContain('Google Doc')
    expect(discordMock.mock.calls[0][1]).toBe('health')
  })

  it('reports a notice even when the page was read beside it', async () => {
    readMock.mockResolvedValue(page('I am the Compass test document.', ['unsupported browser']))

    const result = await checkProfileImport([doc])

    expect(result.failures[0].problem).toBe('the page carried a notice (unsupported browser)')
  })

  it('reports a page that could not be read, with the reason', async () => {
    readMock.mockRejectedValue(new Error('Failed to fetch content from URL'))

    const result = await checkProfileImport([doc])

    expect(result.failures[0].problem).toBe('Failed to fetch content from URL')
  })

  it('tries a second time before calling it a failure', async () => {
    readMock
      .mockRejectedValueOnce(new Error('Failed to fetch content from URL'))
      .mockResolvedValueOnce(page('I am the Compass test document.'))

    expect(await checkProfileImport([doc])).toEqual({checked: 1, failures: []})
    expect(readMock).toHaveBeenCalledTimes(2)
    expect(discordMock).not.toHaveBeenCalled()
  })

  it('names every failure in one message', async () => {
    readMock.mockRejectedValue(new Error('Failed to fetch content from URL'))

    await checkProfileImport([doc, {...doc, name: 'Notion page'}])

    expect(discordMock).toHaveBeenCalledTimes(1)
    expect(discordMock.mock.calls[0][0]).toContain('Google Doc')
    expect(discordMock.mock.calls[0][0]).toContain('Notion page')
  })

  it('reads only public https pages, each with words to look for', () => {
    expect(PROFILE_IMPORT_CHECKS.length).toBeGreaterThan(0)
    for (const check of PROFILE_IMPORT_CHECKS) {
      expect(check.url).toMatch(/^https:\/\//)
      expect(check.expected.trim()).not.toBe('')
    }
  })
})
