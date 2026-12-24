import {IS_WEBVIEW} from 'common/hosting/constants'
import {type PublicSpotlight} from 'common/profiles/spotlights'
import {useEffect, useRef, useState} from 'react'
import {type HomeData} from 'web/lib/home/home-data'

/**
 * How long the app keeps its loading mark up for the hero's photo. Past it the page is shown with
 * what there is: a visitor on a poor connection should get to read it.
 */
export const MAX_HERO_WAIT_MS = 6000

/**
 * Whether a home page built with `built` waits for its hero before it is shown. Only in the mobile
 * app, whose pages are built with no member (`EMPTY_HOME`): there the photo came in after the text,
 * above it on a phone, and pushed it down. On the website the member is in the served HTML and the
 * photo's place is kept from the first paint, so there is nothing to wait for, and hiding the page
 * would take its text away from a search engine.
 */
export const homeWaitsForHero = (built: HomeData, isAppBuild = IS_WEBVIEW) =>
  isAppBuild && !built.hero

/**
 * Photos already shown since the app was opened. Coming back to the page does not wait again: the
 * page has its full height at once, which going back to where one had scrolled to needs.
 */
const shownPhotos = new Set<string>()

type Stage = 'waiting' | 'shown' | 'shown-without-hero'

/**
 * Holds the home page back until the photo at the top of it is loaded, or is known not to come.
 *
 * `answered`: the API has said who the members are, or has failed. Once the page is shown without a
 * member it stays without one: a photo put in later would push the text down in front of the reader.
 */
export function useHeroWait(props: {
  waits: boolean
  hero: PublicSpotlight | null
  answered: boolean
}) {
  const {waits, hero, answered} = props
  const photoUrl = hero?.photoUrl
  const [stage, setStage] = useState<Stage>(() =>
    waits && !(photoUrl && shownPhotos.has(photoUrl)) ? 'waiting' : 'shown',
  )
  const waiting = stage === 'waiting'

  const photoUrlRef = useRef(photoUrl)
  useEffect(() => {
    photoUrlRef.current = photoUrl
  }, [photoUrl])

  useEffect(() => {
    if (waiting && answered && !photoUrl) setStage('shown-without-hero')
  }, [waiting, answered, photoUrl])

  useEffect(() => {
    if (!waiting) return
    // With a member whose photo is still on its way, the page can be shown: the photo's place is kept.
    const timeout = setTimeout(
      () => setStage(photoUrlRef.current ? 'shown' : 'shown-without-hero'),
      MAX_HERO_WAIT_MS,
    )
    return () => clearTimeout(timeout)
  }, [waiting])

  return {
    waiting,
    hero: stage === 'shown-without-hero' ? null : hero,
    /** The photo is loaded, or has failed to: either way nothing more is coming. */
    onPhotoSettled: () => {
      if (photoUrl) shownPhotos.add(photoUrl)
      setStage((s) => (s === 'waiting' ? 'shown' : s))
    },
  }
}
