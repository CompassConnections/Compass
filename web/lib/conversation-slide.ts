import Router, {useRouter} from 'next/router'
import {useEffect} from 'react'
import {savedScrollPosition} from 'web/hooks/use-scroll-restoration'
import {pathOf} from 'web/lib/navigation-pending'

/**
 * Between the inbox and a conversation, the pages slide: the conversation comes in from the right
 * over the list, and going back it leaves to the right with the list under it.
 *
 * Done with the browser's View Transitions API, as the steps of a flow are
 * (`lib/util/step-transition.ts`), but around a page change of Next. The browser has to take its
 * picture of the page being left before Next draws the other one, so the page change is asked for
 * from inside the transition, and nothing on screen moves until it is drawn. The code of the page
 * is therefore loaded first; when that is not nearly instant, the page changes without the slide,
 * and with the usual signs that it is on its way (`navigation-pending.ts`).
 *
 * What moves is in `globals.css` ("Between the inbox and a conversation"), under
 * `data-conversation-nav` on `<html>`, which holds the direction for the length of the transition.
 *
 * Without the API, or with reduced motion asked for, the page is replaced at once.
 */

export type SlideDirection = 'forward' | 'back'

// Not in the DOM typings of the TypeScript version in use.
type ViewTransition = {ready: Promise<void>; finished: Promise<void>}
type TransitionDocument = Document & {
  startViewTransition?: (update: () => Promise<void>) => ViewTransition
}

const INBOX = '/messages'

/** How long the code of the page may take to load before the slide is given up. */
const LOAD_TIMEOUT_MS = 200

/** Which way going from one address to another slides, if it does. */
export function slideDirection(from: string, to: string): SlideDirection | undefined {
  const isConversation = (url: string) => /^\/messages\/[^/]+$/.test(pathOf(url))
  if (pathOf(from) === INBOX && isConversation(to)) return 'forward'
  if (isConversation(from) && pathOf(to) === INBOX) return 'back'
  return undefined
}

/** Whether a conversation is being slid in right now, for what it draws in its first frame. */
export function isSlidingIn() {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.dataset.conversationNav === 'forward'
  )
}

/** Whether page changes are animated here: the browser can, and the reader has not asked it not to. */
export function canSlide() {
  return (
    typeof (document as TransitionDocument).startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Whether the code of a page is there, or arrives within `LOAD_TIMEOUT_MS`. */
function isPageLoaded(url: string) {
  return Promise.race([
    Router.prefetch(url, url, {priority: true}).then(
      () => true,
      () => false,
    ),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), LOAD_TIMEOUT_MS)),
  ])
}

/** How long the slide waits for the pictures of the page it brings in. */
const PICTURES_TIMEOUT_MS = 100

/**
 * The faces on screen, which the browser usually has already (the inbox was just left). They load
 * lazily, which starts only once the page is painted: the list came back with blank discs, and the
 * faces popped in during the slide.
 */
export async function picturesReady() {
  const onScreen = [...document.querySelectorAll<HTMLImageElement>('main img')].filter((img) => {
    const {top, bottom, width} = img.getBoundingClientRect()
    return width > 0 && bottom > 0 && top < window.innerHeight
  })
  onScreen.forEach((img) => (img.loading = 'eager'))
  await Promise.race([
    // One that cannot be decoded (a broken address) is not waited for.
    Promise.all(onScreen.map((img) => img.decode?.().catch(() => undefined))),
    new Promise((resolve) => setTimeout(resolve, PICTURES_TIMEOUT_MS)),
  ])
}

/** The latest page change asked for here: an earlier one still loading its page is dropped. */
let latest = 0

/** `navigate` asks Next for the page, and resolves once it is drawn. */
async function slide(direction: SlideDirection, url: string, navigate: () => Promise<unknown>) {
  const id = ++latest
  const loaded = await isPageLoaded(url)
  if (id !== latest) return
  // A page change given up for a newer one is rejected by Next, which is not an error.
  const change = () => navigate().catch(() => undefined)
  if (!loaded) {
    await change()
    return
  }

  const root = document.documentElement
  root.dataset.conversationNav = direction
  const transition = (document as TransitionDocument).startViewTransition!(async () => {
    await change()
    // The effects of the page's first render, which place the messages and show them.
    await new Promise((resolve) => setTimeout(resolve, 0))
    await picturesReady()
  })
  const done = () => {
    if (id === latest) delete root.dataset.conversationNav
  }
  transition.finished.then(done, done)
  // Rejected when the transition is skipped (a newer one, a tab in the background).
  transition.ready.catch(() => undefined)
}

/** `Router.push`, with the slide when it goes between the inbox and a conversation. */
export function pushWithSlide(url: string) {
  const direction = slideDirection(Router.asPath, url)
  if (direction && canSlide()) void slide(direction, url, () => Router.push(url))
  else void Router.push(url)
}

/**
 * For the inbox and the conversation page: Back and Forward slide too, whatever asked for them (the
 * button of the page, the browser's, the phone's).
 */
export function useSlideOnHistoryChange() {
  useOnHistoryChange(slideOnHistoryChange)
}

function slideOnHistoryChange(to: string, navigate: () => Promise<unknown>) {
  const direction = slideDirection(Router.asPath, to)
  if (!direction || !canSlide()) return false
  // The scroll is put back here, before the browser takes its picture of the page:
  // `useScrollRestoration` does it a frame later.
  void slide(direction, to, async () => {
    await navigate()
    window.scrollTo(0, savedScrollPosition(to))
  })
  return true
}

/**
 * Lets the page on screen animate Back and Forward itself. `handle` gets the address and what Next
 * would have done, and answers whether it takes care of it. The same function at every render:
 * `beforePopState` has one slot per router, held by the page on screen.
 */
export function useOnHistoryChange(
  handle: (to: string, navigate: () => Promise<unknown>) => boolean,
) {
  const router = useRouter()

  useEffect(() => {
    // The browser has already animated the change itself (a swipe from the edge on iOS).
    let shownByBrowser = false
    const onPopState = (e: PopStateEvent) => {
      shownByBrowser = !!(e as PopStateEvent & {hasUAVisualTransition?: boolean})
        .hasUAVisualTransition
    }
    // `capture`: ahead of Next's own listener, which is the one that asks `beforePopState`.
    window.addEventListener('popstate', onPopState, {capture: true})

    router.beforePopState(({url, as, options}) => {
      if (shownByBrowser) return true
      // What Next would have done, from inside the transition. `_h: 0` as Next itself passes: the
      // entry of the page the tab was loaded on carries `_h: 1`, with which Next changes the page
      // without its `routeChange` events. The scroll kept by `useScrollRestoration` then went stale,
      // and the next page opened was scrolled to where this one had been.
      const replay = {...options, shallow: false, scroll: false, _h: 0}
      return !handle(as, () => Router.replace(url, as, replay as typeof options))
    })
    return () => {
      window.removeEventListener('popstate', onPopState, {capture: true})
      router.beforePopState(() => true)
    }
  }, [])
}
