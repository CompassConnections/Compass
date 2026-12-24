import {Capacitor} from '@capacitor/core'
import {Haptics, ImpactStyle, NotificationType} from '@capacitor/haptics'

/**
 * The small taps a phone gives under the finger, in the native apps only.
 *
 * Six kinds, and they are meant to stay few: felt on every control, they stop saying anything.
 *   - `hapticTap`: a main action was pressed (every `primary` button, through `Button`).
 *   - `hapticHold`: a press and hold has taken effect (`useLongPressReveal`), the moment the hidden
 *     actions appear, so the finger knows it can lift.
 *   - `hapticTick`: a value moved one notch under the finger (a slider, the importance of a
 *     compatibility answer), or a stepped flow moved to its next card (`runStepTransition`).
 *   - `hapticSuccess`: something the member worked towards is done (the profile is created, a first
 *     message is accepted, the core questions are answered).
 *   - `hapticWarning`: something was sent back to be changed and nothing is lost (a first message to
 *     rewrite, a profile to complete before writing).
 *   - `hapticError`: something failed or was refused (every error toast, through `AppToaster`; an
 *     account put on hold).
 *
 * Not on the web: the plugin falls back to `navigator.vibrate` there, and a website that buzzes an
 * Android phone on each button is not what anyone expects of a browser tab.
 *
 * A failure is ignored. The apps load this code from their own bundle, so the plugin is there; the
 * one case where it is not is an older installed app pointed at a dev server, and a missing tap is
 * not worth an error.
 */

/**
 * The least time between a tick and the feedback before it, in milliseconds. On iOS a tick is a few
 * milliseconds long, and this only keeps a fast drag from asking for hundreds a second. On Android
 * the plugin plays each tick as a vibration of 100 ms, and a new one cuts the last one short: closer
 * together than this, the ticks of a drag ran into one long buzz.
 */
const TICK_GAP_MS = {ios: 40, android: 150}

/** How long after the last tick the phone is told the ticking is over (iOS frees its generator). */
const TICKS_OVER_MS = 1000

/** When the last feedback of any kind was asked for. */
let lastFeedback = 0

/** The ticking under way: the call that opened it, and the timer that closes it. */
let ticking: Promise<void> | undefined
let tickingOver: ReturnType<typeof setTimeout> | undefined

function run(feedback: () => Promise<void>, opts: {tick?: boolean} = {}) {
  try {
    if (!Capacitor.isNativePlatform()) return
    const now = Date.now()
    // A tick that comes with another feedback is dropped: "Next" has already given its tap when
    // the step it leads to arrives in the same instant, and two at once are felt as one muddle.
    if (opts.tick) {
      const gap = Capacitor.getPlatform() === 'android' ? TICK_GAP_MS.android : TICK_GAP_MS.ios
      if (now - lastFeedback < gap) return
    }
    lastFeedback = now
    feedback().catch(() => undefined)
  } catch {
    // No native bridge to ask.
  }
}

export function hapticTap() {
  run(() => Haptics.impact({style: ImpactStyle.Light}))
}

export function hapticHold() {
  run(() => Haptics.impact({style: ImpactStyle.Medium}))
}

/**
 * One notch. The plugin only ticks between a "selection start" and a "selection end", so the first
 * tick opens the selection and it is closed once the ticks have stopped for a second: a caller has
 * one function to call, on a slider's drag as on a single press.
 */
export function hapticTick() {
  run(
    async () => {
      ticking ??= Haptics.selectionStart()
      clearTimeout(tickingOver)
      tickingOver = setTimeout(() => {
        ticking = undefined
        Haptics.selectionEnd().catch(() => undefined)
      }, TICKS_OVER_MS)
      await ticking
      await Haptics.selectionChanged()
    },
    {tick: true},
  )
}

export function hapticSuccess() {
  run(() => Haptics.notification({type: NotificationType.Success}))
}

export function hapticWarning() {
  run(() => Haptics.notification({type: NotificationType.Warning}))
}

export function hapticError() {
  run(() => Haptics.notification({type: NotificationType.Error}))
}
