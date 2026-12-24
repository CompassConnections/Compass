/** @jest-environment jsdom */
import {runStepTransition, supportsStepTransition} from 'web/lib/util/step-transition'

/**
 * `runStepTransition` moves a stepped flow (`/onboarding`, `/signup`) from one card to the next. The
 * step must change whatever the browser can do, and the direction must be on <html> for exactly the
 * length of the transition: the CSS names the parts of the card only while it is there.
 */

type Doc = Document & {startViewTransition?: unknown}

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = jest.fn().mockReturnValue({matches: reduce}) as any
}

/** A browser with view transitions: the update runs at once, and the test ends the animation. */
function mockViewTransitions() {
  const ends: (() => void)[] = []
  ;(document as Doc).startViewTransition = jest.fn((update: () => void) => {
    update()
    let end = () => {}
    const finished = new Promise<void>((resolve) => (end = resolve))
    ends.push(end)
    return {ready: Promise.resolve(), finished}
  })
  return {
    /** Ends the nth transition started, as the browser does when its animation is over. */
    end: async (n: number) => {
      ends[n]()
      await Promise.resolve()
      await Promise.resolve()
    },
  }
}

beforeEach(() => {
  delete (document as Doc).startViewTransition
  delete document.documentElement.dataset.stepNav
  setReducedMotion(false)
})

describe('runStepTransition', () => {
  it('changes the step at once in a browser without view transitions', () => {
    const update = jest.fn()
    expect(supportsStepTransition()).toBe(false)
    runStepTransition('forward', update)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.stepNav).toBeUndefined()
  })

  it('changes the step at once, with no transition, when reduced motion is asked for', () => {
    mockViewTransitions()
    setReducedMotion(true)
    const update = jest.fn()
    runStepTransition('forward', update)
    expect(update).toHaveBeenCalledTimes(1)
    expect((document as Doc).startViewTransition).not.toHaveBeenCalled()
  })

  it('changes the step at once when told the browser has animated it already', () => {
    mockViewTransitions()
    const update = jest.fn()
    runStepTransition('back', update, {skip: true})
    expect(update).toHaveBeenCalledTimes(1)
    expect((document as Doc).startViewTransition).not.toHaveBeenCalled()
  })

  it('puts the direction on <html> for the length of the transition', async () => {
    const transitions = mockViewTransitions()
    const update = jest.fn()
    runStepTransition('back', update)
    expect(update).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.stepNav).toBe('back')
    await transitions.end(0)
    expect(document.documentElement.dataset.stepNav).toBeUndefined()
  })

  it('leaves the direction of a newer transition in place when an older one ends', async () => {
    const transitions = mockViewTransitions()
    runStepTransition('forward', jest.fn())
    runStepTransition('back', jest.fn())
    // The first one, cut short by the second, ends first.
    await transitions.end(0)
    expect(document.documentElement.dataset.stepNav).toBe('back')
    await transitions.end(1)
    expect(document.documentElement.dataset.stepNav).toBeUndefined()
  })
})
