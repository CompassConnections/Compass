/**
 * The address a flyer's QR code opens (docs/invite-flyers.md §3).
 *
 * It carries up to three marks, and a visitor who scans it signs up with all of them:
 *
 * - `referrer=<username>`, who invited them, when the member asks for the credit;
 * - `utm_source=<place>`, where the flyer hangs, when the member says so;
 * - `utm_medium=flyer`, always: paper has no referring site, so this is the only sign that a member
 *   came from a flyer and not from a link shared online (`common/src/signup-source.ts`).
 */

/** `utm_medium` of every flyer. */
export const FLYER_MEDIUM = 'flyer'

/**
 * Longest place kept on the link. Each character adds to the code, and a denser code is read from
 * less far. A plain invite link makes a code of 37 to 45 modules a side; with a referrer, a short
 * place and the medium it is 53 to 57. This cap keeps the worst case (the longest username, a
 * space's address, a place of this length) at 61: a module of 0.9mm on the poster, read at arm's
 * length, and of 0.45mm on a handout, read in the hand. A test holds the 61.
 */
export const MAX_PLACE_LENGTH = 30

/**
 * "A vegan café in Brussels" as `a-vegan-cafe-in-brussels`: lowercase, accents dropped, anything
 * that is not a letter or a digit turned into one hyphen, cut to `MAX_PLACE_LENGTH`. Empty when
 * nothing is left.
 */
export function placeSlug(place: string) {
  return place
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_PLACE_LENGTH)
    .replace(/-+$/, '')
}

export function flyerLink(args: {
  /** The site's host (`ENV_CONFIG.domain`). */
  domain: string
  /** The page the code opens: `/` or a space's own address. */
  path: string
  /** The member to credit, or nothing: a visitor signed out, or a member who declined the credit. */
  username?: string
  /** Where the flyer hangs, as the member typed it. */
  place?: string
}) {
  const {domain, path, username, place} = args
  const params = new URLSearchParams()
  if (username) params.set('referrer', username)
  const source = placeSlug(place ?? '')
  if (source) params.set('utm_source', source)
  params.set('utm_medium', FLYER_MEDIUM)
  return `https://${domain}${path || '/'}?${params.toString()}`
}

/** The address as it is printed for a reader who does not scan: no scheme, no `www.`, no marks. */
export function flyerTypedAddress(domain: string, path: string) {
  return `${domain.replace(/^www\./, '')}${path === '/' ? '' : path}`
}
