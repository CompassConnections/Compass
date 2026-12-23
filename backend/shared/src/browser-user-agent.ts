import {DAY_MS} from 'common/util/time'

// The browser strings we read a linked page with (a profile import, see docs/profile-import.md).
//
// They used to be written out, "Chrome/120" and "Firefox/121", and nobody came back to them: three
// years on, Google answered those versions with "This browser version is no longer supported. Please
// upgrade to a supported browser." in place of the page, and that sentence was imported as a bio. A
// version written here is out of date the month after, so it is worked out from the date instead.
//
// Each browser ships a major version on a fixed cadence, so one known release and that cadence give
// the current one. The estimate does not have to be exact: a site refuses a browser that is too old,
// never one that is a release ahead (checked on docs.google.com, which takes any version from about
// 130 up, including ones not released yet). It is kept one release behind anyway, so that what we
// claim is a version that exists, whatever a holiday pause did to the schedule.
//
// If a cadence changes, move the anchor: `/internal/check-profile-import` reads a few pages with
// these strings every day and reports the day one of them is refused.

type ReleaseAnchor = {major: number; released: number; everyDays: number}

/**
 * Chrome 153, 8 September 2026: the first release of the two-week cycle
 * (https://developer.chrome.com/blog/chrome-two-week-release). It was four weeks before that.
 */
const CHROME: ReleaseAnchor = {major: 153, released: Date.UTC(2026, 8, 8), everyDays: 14}

/** Firefox 146, 9 December 2025. A release every four weeks. */
const FIREFOX: ReleaseAnchor = {major: 146, released: Date.UTC(2025, 11, 9), everyDays: 28}

const RELEASES_BEHIND = 1

function majorVersion(anchor: ReleaseAnchor, now: Date) {
  const releasesSince = Math.floor((now.getTime() - anchor.released) / (anchor.everyDays * DAY_MS))
  // A clock before the anchor (a test, a machine with the wrong date) still gets a real version.
  return anchor.major + Math.max(0, releasesSince - RELEASES_BEHIND)
}

export const chromeMajorVersion = (now = new Date()) => majorVersion(CHROME, now)
export const firefoxMajorVersion = (now = new Date()) => majorVersion(FIREFOX, now)

const PLATFORMS = {
  windows: 'Windows NT 10.0; Win64; x64',
  mac: 'Macintosh; Intel Mac OS X 10_15_7',
  linux: 'X11; Linux x86_64',
}

type Platform = keyof typeof PLATFORMS

export function chromeUserAgent(platform: Platform = 'linux', now = new Date()) {
  return `Mozilla/5.0 (${PLATFORMS[platform]}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajorVersion(now)}.0.0.0 Safari/537.36`
}

export function firefoxUserAgent(platform: Platform = 'windows', now = new Date()) {
  const version = firefoxMajorVersion(now)
  return `Mozilla/5.0 (${PLATFORMS[platform]}; rv:${version}.0) Gecko/20100101 Firefox/${version}.0`
}

/** The strings a page is tried with, in order, until one is answered. */
export function browserUserAgents(now = new Date()) {
  return [
    chromeUserAgent('windows', now),
    chromeUserAgent('mac', now),
    firefoxUserAgent('windows', now),
    chromeUserAgent('linux', now),
  ]
}
