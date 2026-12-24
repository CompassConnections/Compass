/**
 * `lib/haptics.ts`: what the phone is asked to do under the finger, in the native apps only.
 *
 * The plugin is mocked: these check which of its calls are made and how often, since too many is the
 * failure that matters (a slider's drag that turns into one long buzz, "Next" felt twice).
 */

const native = {is: true, platform: 'ios'}

jest.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => native.is,
    getPlatform: () => native.platform,
  },
}))

jest.mock('@capacitor/haptics', () => ({
  ImpactStyle: {Light: 'LIGHT', Medium: 'MEDIUM', Heavy: 'HEAVY'},
  NotificationType: {Success: 'SUCCESS', Warning: 'WARNING', Error: 'ERROR'},
  Haptics: {
    impact: jest.fn().mockResolvedValue(undefined),
    notification: jest.fn().mockResolvedValue(undefined),
    selectionStart: jest.fn().mockResolvedValue(undefined),
    selectionChanged: jest.fn().mockResolvedValue(undefined),
    selectionEnd: jest.fn().mockResolvedValue(undefined),
  },
}))

type HapticsModule = typeof import('web/lib/haptics')
type PluginMock = Record<
  'impact' | 'notification' | 'selectionStart' | 'selectionChanged' | 'selectionEnd',
  jest.Mock
>

/** A fresh copy of the module (it remembers the last feedback) with the plugin's mock. */
async function load(): Promise<{haptics: HapticsModule; plugin: PluginMock}> {
  jest.resetModules()
  const haptics = await import('web/lib/haptics')
  const plugin = (await import('@capacitor/haptics')).Haptics as unknown as PluginMock
  Object.values(plugin).forEach((call) => call.mockClear())
  return {haptics, plugin}
}

/** Lets the promises of a feedback run to their end. */
const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}

describe('haptics', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-01-01T12:00:00Z'))
    native.is = true
    native.platform = 'ios'
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('does nothing in a browser tab', async () => {
    native.is = false
    const {haptics, plugin} = await load()
    haptics.hapticTap()
    haptics.hapticTick()
    haptics.hapticSuccess()
    haptics.hapticError()
    await settle()
    Object.values(plugin).forEach((call) => expect(call).not.toHaveBeenCalled())
  })

  it('asks for the pattern that goes with each kind', async () => {
    const {haptics, plugin} = await load()
    haptics.hapticTap()
    haptics.hapticHold()
    haptics.hapticSuccess()
    haptics.hapticWarning()
    haptics.hapticError()
    await settle()
    expect(plugin.impact.mock.calls).toEqual([[{style: 'LIGHT'}], [{style: 'MEDIUM'}]])
    expect(plugin.notification.mock.calls).toEqual([
      [{type: 'SUCCESS'}],
      [{type: 'WARNING'}],
      [{type: 'ERROR'}],
    ])
  })

  it('opens the selection once for the ticks of a drag, and closes it when they stop', async () => {
    const {haptics, plugin} = await load()
    for (let i = 0; i < 3; i++) {
      haptics.hapticTick()
      await settle()
      jest.advanceTimersByTime(100)
    }
    expect(plugin.selectionStart).toHaveBeenCalledTimes(1)
    expect(plugin.selectionChanged).toHaveBeenCalledTimes(3)
    expect(plugin.selectionEnd).not.toHaveBeenCalled()

    jest.advanceTimersByTime(1000)
    expect(plugin.selectionEnd).toHaveBeenCalledTimes(1)

    // The next drag opens a selection of its own.
    haptics.hapticTick()
    await settle()
    expect(plugin.selectionStart).toHaveBeenCalledTimes(2)
    expect(plugin.selectionChanged).toHaveBeenCalledTimes(4)
  })

  it('drops the ticks that come faster than the phone can play them', async () => {
    native.platform = 'android'
    const {haptics, plugin} = await load()
    // A thumb dragged across twenty steps in 400 ms.
    for (let i = 0; i < 20; i++) {
      haptics.hapticTick()
      await settle()
      jest.advanceTimersByTime(20)
    }
    // A tick is 100 ms long on Android: one every 150 ms at the most.
    expect(plugin.selectionChanged).toHaveBeenCalledTimes(3)
  })

  it('drops the tick of a step that arrives with the tap of its button', async () => {
    const {haptics, plugin} = await load()
    haptics.hapticTap()
    haptics.hapticTick()
    await settle()
    expect(plugin.impact).toHaveBeenCalledTimes(1)
    expect(plugin.selectionChanged).not.toHaveBeenCalled()

    // A step that arrives later, once the server has answered, is felt.
    jest.advanceTimersByTime(300)
    haptics.hapticTick()
    await settle()
    expect(plugin.selectionChanged).toHaveBeenCalledTimes(1)
  })

  it('never throws when the plugin fails', async () => {
    const {haptics, plugin} = await load()
    plugin.notification.mockRejectedValueOnce(new Error('not implemented'))
    plugin.selectionStart.mockRejectedValueOnce(new Error('not implemented'))
    expect(() => {
      haptics.hapticError()
      jest.advanceTimersByTime(200)
      haptics.hapticTick()
    }).not.toThrow()
    await settle()
  })
})
