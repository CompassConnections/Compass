import {type Profile} from 'common/profiles/profile'
import {omitBy} from 'lodash'
import Router from 'next/router'
import {drawOnScreenNow} from 'web/components/widgets/drawn-near-screen'
import {showBars} from 'web/hooks/use-hide-bottom-nav-on-scroll'
import {rememberPhotoShape} from 'web/hooks/use-photo-shapes'
import {savedScrollPosition} from 'web/hooks/use-scroll-restoration'
import {canSlide, picturesReady, useOnHistoryChange} from 'web/lib/conversation-slide'
import {readProfileEarly} from 'web/lib/early-profile-read'
import {pathOf} from 'web/lib/navigation-pending'

/**
 * Between the grid of people and a profile, the card opened grows into the page, its photo with it,
 * and going back the page shrinks into the card's place.
 *
 * Both ways it is the browser's View Transitions API around a page change of Next, as between the
 * inbox and a conversation (`lib/conversation-slide.ts`): the browser takes its picture of the page
 * being left, Next draws the other one, and the browser moves from one to the other. Nothing stands
 * in for the page. A profile was first drawn over the grid while its page was on its way, with the
 * address, Back, the presses and the scroll each imitated, and each of them went wrong in turn
 * (2026-12-25).
 *
 * So the card grows when Next has the page (`pageReady`), and until then it shows that it is opening
 * as it always did, with the line along its top edge. The page then shows what the card holds
 * (`openedCard`) with an outline of the rest, until the full profile is there, which is read from
 * the tap on (`readProfileEarly`).
 *
 * What moves is in `globals.css` ("Between a card and its profile"), under `data-profile-nav` on
 * `<html>`. The names of a view transition are put on the elements themselves and not by a rule: the
 * page being left and the one arriving both have a `<main>` and a photo, and a name used twice
 * cancels the transition.
 *
 * Without the View Transitions API, or with reduced motion asked for, the page opens as any other.
 */

type ViewTransition = {ready: Promise<void>; finished: Promise<void>}
type TransitionDocument = Document & {
  startViewTransition: (update: () => void | Promise<void>) => ViewTransition
}

type OpenedCard = {
  profile: Profile
  /** The address of the grid it was opened from. */
  from: string
  /** The picture the card shows, which the browser has: stands in while the large one loads. */
  photoSrc?: string
}

const CARD = 'profile-card'
const PHOTO = 'profile-photo'

/** The last card opened. Kept while its profile is open, for the way back. */
let opened: OpenedCard | undefined

/** What the card just opened holds of this member's profile. */
export function openedCard(username: string | undefined) {
  return opened && opened.profile.user.username === username ? opened.profile : undefined
}

/** The card's own picture of this photo, if it is the one just opened. */
export function openedCardPhoto(url: string) {
  return opened?.profile.pinned_url === url ? opened.photoSrc : undefined
}

/**
 * A profile as read signed out, which may be cut down to the name, completed with what the member
 * was already shown on the card. What the profile itself says always wins.
 */
export function withCardFields<T extends object>(profile: T, card: Profile): T {
  return {...card, ...omitBy(profile, (value) => value == null)} as T
}

const photoOf = (card: Element) =>
  card.querySelector<HTMLImageElement>('[data-profile-card-photo] img')

const setName = (el: Element | null | undefined, name: string) => {
  if (el) (el as HTMLElement).style.setProperty('view-transition-name', name)
}

function isOnScreen(el: Element) {
  const {top, bottom, height} = el.getBoundingClientRect()
  return height > 0 && bottom > 0 && top < window.innerHeight
}

let latest = 0

/** Runs `update` in a transition, with `data-profile-nav` on `<html>` for the length of it. */
function transition(
  direction: 'open' | 'close',
  update: () => void | Promise<void>,
  clearNames?: () => void,
) {
  const id = ++latest
  const root = document.documentElement
  root.dataset.profileNav = direction
  const {ready, finished} = (document as TransitionDocument).startViewTransition(update)
  // Rejected when the transition is skipped (a newer one, a tab in the background).
  ready.catch(() => undefined)
  return finished
    .catch(() => undefined)
    .then(() => {
      clearNames?.()
      // The card gets its border back while its own CSS transitions are still off: it would fade in.
      void root.offsetWidth
      if (id === latest) delete root.dataset.profileNav
    })
}

/**
 * Opens a profile from its card. Returns false when the card is not to grow: the caller then lets
 * the link do what it does.
 */
export function openFromCard(url: string, profile: Profile, card: HTMLElement | null) {
  const photo = card && photoOf(card)
  opened = {
    profile,
    from: Router.asPath,
    // Not one still loading, or that failed.
    photoSrc: photo?.naturalWidth ? photo.currentSrc : undefined,
  }
  if (photo?.naturalHeight && profile.pinned_url)
    rememberPhotoShape(profile.pinned_url, photo.naturalWidth / photo.naturalHeight)
  readProfileEarly(profile.user)
  if (!card || !canSlide()) return false
  void grow(url, opened, card)
  return true
}

/**
 * Resolves when Next has what the page needs, so that changing page takes a frame. The browser
 * shows a still picture for as long as the page change inside a transition lasts.
 */
async function pageReady(url: string) {
  if (process.env.NODE_ENV !== 'development') {
    // The code of the page and its data, which Next keeps for the page change.
    await Router.prefetch(url, url, {priority: true}).catch(() => undefined)
    return
  }
  // The dev server loads nothing ahead and keeps no data. Asking for the data once has it build the
  // page, so that what is left for the page change is to ask again.
  const {buildId} = (window as unknown as {__NEXT_DATA__: {buildId: string}}).__NEXT_DATA__
  await fetch(`/_next/data/${buildId}${url}.json`).catch(() => undefined)
}

async function grow(url: string, opening: OpenedCard, card: HTMLElement) {
  // Another page asked for while this one is on its way (a link of the menu, Back): that one goes.
  let left = false
  const leave = () => (left = true)
  Router.events.on('routeChangeStart', leave)
  window.addEventListener('popstate', leave)
  await pageReady(url)
  Router.events.off('routeChangeStart', leave)
  window.removeEventListener('popstate', leave)
  // Or another card was tapped, and that one goes on.
  if (left || opened !== opening || Router.asPath !== opening.from) return

  // Scrolled away in the meantime: there is no card to grow from.
  if (!card.isConnected || !isOnScreen(card)) {
    void Router.push(url)
    return
  }

  // Where the box starts from: the browser's own animation of it would end at the full length of
  // the page, far under the screen, and be past the screen's edge in the first frames.
  const root = document.documentElement
  const {left: x, top: y, width, height} = card.getBoundingClientRect()
  root.style.setProperty('--profile-card-left', `${x}px`)
  root.style.setProperty('--profile-card-top', `${y}px`)
  root.style.setProperty('--profile-card-width', `${width}px`)
  root.style.setProperty('--profile-card-height', `${height}px`)

  const avatar = opening.photoSrc ? photoOf(card)?.parentElement : undefined
  setName(card, CARD)
  setName(avatar, PHOTO)
  let page: HTMLElement | null = null
  let heroPhoto: Element | null | undefined
  const openPage = async () => {
    // The bars hidden while the grid was scrolled down, and the profile's own bar with them (Back
    // is in it). Before the page is drawn: brought back after, they would be caught sliding in.
    showBars()
    // Given up by Next for a newer page change, which is not an error.
    await Router.push(url).catch(() => undefined)
    setName(card, '')
    setName(avatar, '')
    // The effects of the page's first render.
    await new Promise((resolve) => setTimeout(resolve, 0))
    // Another page than the profile came: it only fades in.
    if (pathOf(Router.asPath) !== url) {
      root.dataset.profileNav = 'fade'
      return
    }
    page = document.getElementById('main-content')
    setName(page, CARD)
    heroPhoto = avatar && page?.querySelector('[data-profile-hero-photo]')
    setName(heroPhoto, PHOTO)
  }
  await transition('open', openPage, () => {
    setName(page, '')
    setName(heroPhoto, '')
  })
}

/**
 * Goes back from a profile to the grid it was opened from, shrinking it into its card. `navigate`
 * asks Next for the page and resolves once it is drawn. Returns false, having done nothing, for any
 * other page change.
 */
export function closeToCard(to: string, navigate: () => Promise<unknown>) {
  const card = opened
  const username = card?.profile.user.username
  if (!card || to !== card.from || pathOf(Router.asPath) !== `/${username}` || !canSlide())
    return false

  shrink(document.getElementById('main-content'), card.profile.user.username, async () => {
    await navigate().catch(() => undefined)
    // `useScrollRestoration` does it a frame later, after the browser has taken its picture.
    window.scrollTo(0, savedScrollPosition(to))
    // No frame is drawn during this, so the grid would not see which cards are on screen.
    drawOnScreenNow()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await picturesReady()
  })
  return true
}

/** Shrinks what shows a profile into its card in the grid, which `showGrid` puts on screen. */
function shrink(page: Element | null, username: string, showGrid: () => void | Promise<void>) {
  const root = document.documentElement
  const heroPhoto = page?.querySelector('[data-profile-hero-photo]')
  const withPhoto = !!heroPhoto && isOnScreen(heroPhoto)
  if (page) {
    // What shrinks is the part of the page on screen, not its whole length: the picture of it is
    // moved up by what was scrolled past, as a share of its own height since it is scaled.
    const {left, top, width, height} = page.getBoundingClientRect()
    root.style.setProperty('--profile-page-left', `${left}px`)
    root.style.setProperty('--profile-page-width', `${width}px`)
    root.style.setProperty('--profile-page-offset', `${(top / height) * 100}%`)
  }
  setName(page, CARD)
  if (withPhoto) setName(heroPhoto, PHOTO)

  let target: HTMLElement | null = null
  let avatar: Element | null | undefined
  const goBack = async () => {
    await showGrid()
    target = document.querySelector<HTMLElement>(`[data-profile-card="${CSS.escape(username)}"]`)
    if (target && isOnScreen(target)) {
      setName(target, CARD)
      avatar = withPhoto ? photoOf(target)?.parentElement : undefined
      setName(avatar, PHOTO)
    }
    // Its card is gone from there (hidden, another search): the page only fades.
    else root.dataset.profileNav = 'fade'
  }
  void transition('close', goBack, () => {
    setName(target, '')
    setName(avatar, '')
  })
}

/** For the profile page: Back shrinks it into its card, whatever asked for it. */
export function useCloseOnHistoryChange() {
  useOnHistoryChange(closeToCard)
}
