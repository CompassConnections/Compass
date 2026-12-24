import {flushSync} from 'react-dom'
import {hapticTick} from 'web/lib/haptics'

/**
 * Moving from one card of a stepped flow to the next (`/onboarding`, `/signup`), animated by the
 * browser's View Transitions API.
 *
 * The browser takes a picture of the page, runs `update`, takes a second picture and animates from
 * one to the other. Nothing has to stay mounted for the old step to leave, which is what the sign-up
 * form needs: it is one mounted instance that must not be built again between steps.
 *
 * What moves is decided in CSS (`.step-card` and its parts in `styles/globals.css`). The names are
 * given to the elements only while `data-step-nav` is on `<html>`, so nothing about the page's
 * stacking changes outside the transition. Its value is the direction, which mirrors the slide.
 *
 * Without the API (Firefox before 144, iOS before 18), or with reduced motion asked for, `update`
 * runs at once and the step is replaced as it used to be.
 */

export type StepDirection = 'forward' | 'back'

// Not in the DOM typings of the TypeScript version in use.
type ViewTransition = {ready: Promise<void>; finished: Promise<void>}
type TransitionDocument = Document & {
  startViewTransition?: (update: () => void) => ViewTransition
}

/** The latest transition started: an earlier one, cut short by it, must not take the names off. */
let latest = 0

export function supportsStepTransition() {
  return (
    typeof document !== 'undefined' &&
    typeof (document as TransitionDocument).startViewTransition === 'function'
  )
}

/**
 * Runs `update` (the state change, and the scroll that goes with it) inside a transition.
 *
 * `skip`: the browser has animated the change itself (`PopStateEvent.hasUAVisualTransition`, a swipe
 * back on iOS), or there is nothing on screen to move from. `update` then runs at once.
 */
export function runStepTransition(
  direction: StepDirection,
  update: () => void,
  opts: {skip?: boolean} = {},
) {
  // In the native apps the move is felt as well as seen: one tick as the step changes, whichever
  // way it goes and whether or not it is animated. Not felt when the button that asked for the
  // step has just given its own tap (lib/haptics.ts).
  hapticTick()

  const doc = document as TransitionDocument
  if (
    opts.skip ||
    !doc.startViewTransition ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    update()
    return
  }

  const root = document.documentElement
  const id = ++latest
  root.dataset.stepNav = direction
  // `flushSync`: the second picture is taken when this callback returns, so React has to have
  // rendered the new step by then.
  const transition = doc.startViewTransition(() => flushSync(update))
  const done = () => {
    if (id === latest) delete root.dataset.stepNav
  }
  transition.finished.then(done, done)
  // Rejected when a newer transition cuts this one short, which is not an error.
  transition.ready.catch(() => undefined)
}
