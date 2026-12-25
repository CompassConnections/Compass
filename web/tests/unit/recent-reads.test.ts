import {forgetRecentReads, readRecent} from 'web/lib/recent-reads'

describe('readRecent', () => {
  beforeEach(() => {
    forgetRecentReads()
    jest.useFakeTimers()
  })
  afterEach(() => jest.useRealTimers())

  it('gives the answer of the same read made less than a minute ago', async () => {
    const read = jest.fn().mockResolvedValue('answer')
    await readRecent('key', read)
    jest.advanceTimersByTime(59_000)
    expect(await readRecent('key', read)).toBe('answer')
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('shares one request between two askers at the same moment', () => {
    const read = jest.fn(() => new Promise(() => undefined))
    readRecent('key', read)
    readRecent('key', read)
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('reads again after a minute, and for another key', async () => {
    const read = jest.fn().mockResolvedValue('answer')
    await readRecent('key', read)
    await readRecent('other', read)
    jest.advanceTimersByTime(61_000)
    await readRecent('key', read)
    expect(read).toHaveBeenCalledTimes(3)
  })

  it('does not keep a read that failed', async () => {
    const read = jest.fn().mockRejectedValueOnce(new Error('refused')).mockResolvedValue('answer')
    await expect(readRecent('key', read)).rejects.toThrow('refused')
    expect(await readRecent('key', read)).toBe('answer')
  })

  it('forgets by prefix, or everything', async () => {
    const read = jest.fn().mockResolvedValue('answer')
    await readRecent('a 1', read)
    await readRecent('b 1', read)
    forgetRecentReads('a ')
    await readRecent('a 1', read)
    await readRecent('b 1', read)
    expect(read).toHaveBeenCalledTimes(3)
    forgetRecentReads()
    await readRecent('b 1', read)
    expect(read).toHaveBeenCalledTimes(4)
  })
})
