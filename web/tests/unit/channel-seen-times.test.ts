/**
 * The seen times the inbox draws its unread rows from before the server has answered
 * (web/lib/channel-seen-times.ts). Two things can go wrong silently: a time kept from the last visit
 * that does not come back as a Date, and an answer that undoes a conversation just read.
 *
 * `testEnvironment` is `node`, so `localStorage` is stubbed by hand, and the module is loaded anew
 * where a test stands for the app starting again: what it holds in memory is then gone.
 */

type SeenTimesModule = typeof import('web/lib/channel-seen-times')

const stored = new Map<string, string>()

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
    clear: () => stored.clear(),
  },
})

const startApp = async () => {
  let seenTimes: SeenTimesModule | undefined
  await jest.isolateModulesAsync(async () => {
    seenTimes = await import('web/lib/channel-seen-times')
  })
  return seenTimes as SeenTimesModule
}

const at = (minute: number) => new Date(Date.UTC(2026, 11, 7, 10, minute))

describe('channel seen times', () => {
  beforeEach(() => stored.clear())

  it('are not known before the first answer, and known after an empty one', async () => {
    const seenTimes = await startApp()
    expect(seenTimes.getChannelSeenTimes('me')).toBeUndefined()
    seenTimes.addChannelSeenTimes('me', [])
    expect(seenTimes.getChannelSeenTimes('me')).toEqual({})
  })

  it('come back as dates when the app starts again', async () => {
    ;(await startApp()).addChannelSeenTimes('me', [
      [1, at(1)],
      [2, at(2)],
    ])
    const kept = (await startApp()).getChannelSeenTimes('me')
    expect(kept).toEqual({1: at(1), 2: at(2)})
    expect(kept?.[1]).toBeInstanceOf(Date)
  })

  it('keep a conversation read on this device when an older answer arrives', async () => {
    const seenTimes = await startApp()
    seenTimes.addChannelSeenTimes('me', [[1, at(1)]])
    // Read here up to the message of minute 5, then the answer to a request sent before that.
    seenTimes.addChannelSeenTimes('me', [[1, at(5)]])
    seenTimes.addChannelSeenTimes('me', [
      [1, at(1)],
      [2, at(3)],
    ])
    expect(seenTimes.getChannelSeenTimes('me')).toEqual({1: at(5), 2: at(3)})
    expect((await startApp()).getChannelSeenTimes('me')).toEqual({1: at(5), 2: at(3)})
  })

  it('move forward with a later answer', async () => {
    const seenTimes = await startApp()
    seenTimes.addChannelSeenTimes('me', [[1, at(1)]])
    seenTimes.addChannelSeenTimes('me', [[1, at(4)]])
    expect(seenTimes.getChannelSeenTimes('me')).toEqual({1: at(4)})
  })

  it('are kept apart for two members of one conversation on the same device', async () => {
    const seenTimes = await startApp()
    seenTimes.addChannelSeenTimes('me', [[1, at(5)]])
    seenTimes.addChannelSeenTimes('them', [[1, at(1)]])
    expect(seenTimes.getChannelSeenTimes('me')).toEqual({1: at(5)})
    expect(seenTimes.getChannelSeenTimes('them')).toEqual({1: at(1)})
  })

  it('drop what was kept if it is not a time', async () => {
    stored.set(
      'private-message-seen-times-me-v1',
      JSON.stringify({1: 'not a date', 2: at(2).toISOString()}),
    )
    expect((await startApp()).getChannelSeenTimes('me')).toEqual({2: at(2)})
  })
})
