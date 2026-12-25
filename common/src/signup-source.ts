import {isEmpty, pickBy} from 'lodash'

/**
 * Where a new member came from, read without asking: the `utm_*` tags of the link they followed and
 * the site that link was on. It answers "which place brings members worth having" for the members
 * who skip "Where did you hear about Compass?" (common/src/place-suggestions.ts), which is optional
 * free text.
 *
 * - **Read** once per page load, on the page the visitor lands on (`web/lib/signup-source.ts`).
 * - **Kept** on the device (`localStorage`) until the visitor creates an account, so it is still
 *   known on a later visit. The first source seen is the one kept.
 * - **Sent** with `create-user-and-profile` and written to `signup_sources` in the transaction that
 *   creates the account, only when there is something to write.
 * - **Read back** by admins only: in SQL, and one member at a time under "Private info" on their
 *   profile (`MemberSignupOrigin` below). It is never on the profile, which other members read.
 *
 * `?referrer=<username>` is a different thing: who invited them, credited to that member
 * (`profiles.referred_by_user_id`). A link can carry both.
 */
export type SignupSource = {
  /** `utm_source`: the place the link was posted (`eaforum`, `feed`). */
  utmSource?: string
  /** `utm_medium`: the kind of link (`rss`, `email`). */
  utmMedium?: string
  /** `utm_campaign`: one post among several in the same place. */
  utmCampaign?: string
  /**
   * `utm_content`: the exact group or post the link was put in (`vegan-date`), under a source that
   * holds many (`facebook`). It is what the referring site never says: Facebook and Reddit give
   * their domain alone.
   */
  utmContent?: string
  /**
   * Host of the page the visitor came from, without `www.` (`forum.effectivealtruism.org`). When
   * the browser names none and the link carries Facebook's `fbclid`, it is `facebook.com`.
   */
  referringHost?: string
}

/**
 * Everything known about how one member arrived, as "Private info" on their profile shows it to an
 * admin (`get-private-user-admin`): the source above, who invited them and what they answered to
 * "Where did you hear about Compass?". Null where nothing was recorded.
 */
export type MemberSignupOrigin = {
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  utmContent: string | null
  referringHost: string | null
  /** The name on `?referrer=`, as it was typed on the link (`profiles.referred_by_username`). */
  referredByUsername: string | null
  /**
   * The member that name was resolved to at sign-up (`profiles.referred_by_user_id`), under the
   * username they have today. Null when the name matched no member, or that member has left.
   */
  referrer: {username: string; name: string} | null
  /**
   * Their answer on the name step of /signup (`place_suggestions`, source `signup`): the place
   * they named, or the channel alone when they named none (common/src/heard-about.ts).
   */
  heardAbout: string | null
  /** The channel they tapped. Null for an answer from before the question had steps. */
  heardAboutChannel: string | null
  /** Which post, when they said: a link or a few words. */
  heardAboutPost: string | null
}

/** Longest value kept. A tag is a word or two; a host is 253 characters at most and rarely past 40. */
export const MAX_SIGNUP_SOURCE_LENGTH = 100

const clean = (value: unknown) =>
  typeof value === 'string'
    ? value.trim().toLowerCase().slice(0, MAX_SIGNUP_SOURCE_LENGTH) || undefined
    : undefined

const bareHost = (host: string) => host.toLowerCase().replace(/^www\./, '')

/**
 * The host of the referring page, or undefined when there is none worth keeping: no referrer (a
 * typed address, most mail apps, a `noreferrer` link), a page of Compass itself, or something that
 * is not a site. Only the host is kept, never the path: a path can name a private thread or carry a
 * search query.
 *
 * `android-app://<package>` is what Chrome on Android gives for a link opened from another app
 * (`com.reddit.frontpage`), so it is kept too, as the package name.
 */
export function referringHostOf(referrer: string, ownHost: string) {
  if (!referrer) return undefined
  let url: URL
  try {
    url = new URL(referrer)
  } catch {
    return undefined
  }
  if (!['http:', 'https:', 'android-app:'].includes(url.protocol)) return undefined
  const host = bareHost(url.hostname)
  if (!host || host === bareHost(ownHost)) return undefined
  return clean(host)
}

/**
 * Keeps the known fields of anything shaped like a source, lowercased and cut to length, and gives
 * undefined when nothing is left. Used on what the URL gave and on what was read back from the
 * device, which may be anything.
 */
export function cleanSignupSource(value: unknown): SignupSource | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  const source: SignupSource = pickBy(
    {
      utmSource: clean(raw.utmSource),
      utmMedium: clean(raw.utmMedium),
      utmCampaign: clean(raw.utmCampaign),
      utmContent: clean(raw.utmContent),
      referringHost: clean(raw.referringHost),
    },
    Boolean,
  )
  return isEmpty(source) ? undefined : source
}

/** What `referringHost` holds for a link that carries `fbclid` and names no referring page. */
const FACEBOOK_HOST = 'facebook.com'

/** The source a landing page shows: its query string and the page that led to it. */
export function readSignupSource(args: {
  /** `location.search` of the landing page. */
  search: string
  /** `document.referrer`. */
  referrer: string
  /** `location.hostname`, so a page of Compass itself is not taken for a referring site. */
  ownHost: string
}): SignupSource | undefined {
  const params = new URLSearchParams(args.search)
  return cleanSignupSource({
    utmSource: params.get('utm_source'),
    utmMedium: params.get('utm_medium'),
    utmCampaign: params.get('utm_campaign'),
    utmContent: params.get('utm_content'),
    referringHost:
      referringHostOf(args.referrer, args.ownHost) ??
      // Facebook adds `fbclid` to every link clicked on it, and its apps often send no referring
      // page at all. The tag then says what the referrer would have: the click came from Facebook.
      // Only that fact is kept, never the value, which identifies the click.
      (params.has('fbclid') ? FACEBOOK_HOST : undefined),
  })
}
