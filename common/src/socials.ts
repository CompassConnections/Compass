import {discordLink} from 'common/constants'
import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {type SpaceSlug} from 'common/spaces'

export const SITE_ORDER = [
  'site', // personal site
  'x', // twitter
  'discord',
  'signal',
  'bluesky',
  'mastodon',
  'substack',
  'paypal',
  'instagram',
  'github',
  'linkedin',
  'facebook',
  'patreon',
  'okcupid',
  'calendly',
  'datingdoc',
  'friendshipdoc',
  'connectiondoc',
  'workdoc',
  'spotify',
] as const

export type Site = (typeof SITE_ORDER)[number]

// this is a lie, actually people can have anything in their links
export type SocialValue = string | string[] | null | undefined
export type Socials = {[key: string]: SocialValue}

export const MULTI_VALUE_SITES = ['site'] as const

export const isMultiValueSite = (site: string) =>
  (MULTI_VALUE_SITES as readonly string[]).includes(site)

export const getSocialLinkValues = (value: SocialValue) => {
  if (Array.isArray(value)) return value
  if (value == null) return []
  return [value]
}

export const getSocialEntries = (links: Socials | null | undefined) =>
  Object.entries(links ?? {}).flatMap(([platform, value]) =>
    getSocialLinkValues(value).map((value, index) => ({platform, value, index})),
  )

export const strip = (site: Site, input: string) => stripper[site]?.(input) ?? input

const stripper: {[key in Site]: (input: string) => string} = {
  site: (s) => s.replace(/^(https?:\/\/)/, ''),
  x: (s) =>
    s
      .replace(/^(https?:\/\/)?(www\.)?(twitter|x)(\.com\/)/, '')
      .replace(/^@/, '')
      .replace(/\/$/, ''),
  discord: (s) => s,
  // strip a signal.me deep link down to the phone number / handle for display
  signal: (s) => s.replace(/^(https?:\/\/)?(www\.)?signal\.me\/#[a-z]+\//i, '').replace(/\/$/, ''),
  paypal: (s) =>
    s.replace(/^(https?:\/\/)?(www\.)?(\w+\.)?paypal\.com\/paypalme\//, '').replace(/\/$/, ''),
  patreon: (s) => s.replace(/^(https?:\/\/)?(www\.)?(\w+\.)?patreon\.com\//, '').replace(/\/$/, ''),
  okcupid: (s) => s.replace(/^(https?:\/\/)/, ''),
  calendly: (s) => s,
  datingdoc: (s) => s,
  friendshipdoc: (s) => s,
  workdoc: (s) => s,
  connectiondoc: (s) => s,
  bluesky: (s) =>
    s
      .replace(/^(https?:\/\/)?(www\.)?bsky\.app\/profile\//, '')
      .replace(/^@/, '')
      .replace(/\/$/, ''),
  mastodon: (s) => s.replace(/^@/, ''),
  substack: (s) =>
    s.replace(/^(https?:\/\/)?(www\.)?(\w+\.)?substack\.com\//, '').replace(/\/$/, ''),
  instagram: (s) =>
    s
      .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//, '')
      .replace(/^@/, '')
      .replace(/\/$/, ''),
  github: (s) =>
    s
      .replace(/^(https?:\/\/)?(www\.)?github\.com\//, '')
      .replace(/^@/, '')
      .replace(/\/$/, ''),
  linkedin: (s) =>
    s.replace(/^(https?:\/\/)?(www\.)?linkedin\.com\/(in|company)\//, '').replace(/\/$/, ''),
  facebook: (s) => s.replace(/^(https?:\/\/)?(www\.)?facebook\.com\//, '').replace(/\/$/, ''),
  spotify: (s) =>
    s.replace(/^(https?:\/\/)?(open\.)?spotify\.com\/(artist|user)\//, '').replace(/\/$/, ''),
}

export const getSocialUrl = (site: Site, handle: string) =>
  urler[site]?.(handle) ?? urler.site(handle)

const urler: {[key in Site]: (handle: string) => string} = {
  site: (s) => (s.startsWith('http') ? s : `https://${s}`),
  okcupid: (s) => (s.startsWith('http') ? s : `https://${s}`),
  x: (s) => (s.startsWith('http') ? s : `https://x.com/${s}`),
  discord: (s) =>
    (s.length === 17 || s.length === 18) && !isNaN(parseInt(s, 10))
      ? `https://discord.com/users/${s}` // discord user id
      : discordLink, // our server
  // signal.me deep links open the Signal app directly. Phone numbers use #p/,
  // a full pasted signal.me link (e.g. a username link, #eu/) is kept as-is.
  signal: (s) => {
    if (s.startsWith('http')) return s
    const cleaned = s.replace(/[\s()\-.]/g, '')
    if (/^\+?\d{7,15}$/.test(cleaned)) {
      return `https://signal.me/#p/${cleaned.startsWith('+') ? cleaned : `+${cleaned}`}`
    }
    return `https://signal.me/#p/${s}`
  },
  bluesky: (s) => `https://bsky.app/profile/${s}`,
  mastodon: (s) => (s.includes('@') ? `https://${s.split('@')[1]}/@${s.split('@')[0]}` : s),
  substack: (s) => (s.startsWith('http') ? s : `https://${s}.substack.com`),
  instagram: (s) => (s.startsWith('http') ? s : `https://instagram.com/${s}`),
  github: (s) => (s.startsWith('http') ? s : `https://github.com/${s}`),
  linkedin: (s) => (s.startsWith('http') ? s : `https://linkedin.com/in/${s}`),
  facebook: (s) => (s.startsWith('http') ? s : `https://facebook.com/${s}`),
  spotify: (s) => (s.startsWith('http') ? s : `https://open.spotify.com/user/${s}`),
  paypal: (s) => (s.startsWith('http') ? s : `https://paypal.com/paypalme/${s}`),
  patreon: (s) => (s.startsWith('http') ? s : `https://patreon.com/${s}`),
  calendly: (s) => (s.startsWith('http') ? s : `https://${s}`),
  datingdoc: (s) => (s.startsWith('http') ? s : `https://${s}`),
  friendshipdoc: (s) => (s.startsWith('http') ? s : `https://${s}`),
  workdoc: (s) => (s.startsWith('http') ? s : `https://${s}`),
  connectiondoc: (s) => (s.startsWith('http') ? s : `https://${s}`),
}

export const PLATFORM_LABELS: {[key in Site]: string} = {
  site: 'Website',
  x: 'Twitter/X',
  discord: 'Discord',
  signal: 'Signal',
  bluesky: 'Bluesky',
  mastodon: 'Mastodon',
  substack: 'Substack',
  instagram: 'Instagram',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  spotify: 'Spotify',
  paypal: 'Paypal',
  patreon: 'Patreon',
  okcupid: 'OkCupid',
  calendly: 'Calendly',
  datingdoc: 'Dating Doc',
  friendshipdoc: 'Friendship Doc',
  workdoc: 'Work Doc',
  connectiondoc: 'Connection Doc',
}

type Translate = (key: string, fallback: string, vars?: Record<string, string | number>) => string

/**
 * The blurb a *public post* about a profile carries, on X or LinkedIn.
 *
 * Deliberately a near-verbatim echo of the OS share sheet's copy in `ShareProfileButton` — same three
 * beats, what Compass is and why this profile is worth a look — with only the framing changed: the
 * sheet is addressed to one person you picked ("thought you might want to see this"), a post is
 * addressed to a timeline. Keeping one string for both networks is what stops them drifting apart
 * again, which is how X ended up pitching "open-source alternative to dating apps" while the share
 * sheet pitched a searchable directory.
 *
 * Since 2026-11-29 (docs/positioning.md §6) it says what a member writes there rather than listing
 * filters, and a member posting their own profile gets their own words (`own`): "a profile worth
 * reading" about oneself is self-praise in the third person. `.v2` keys, since fr and de resolve
 * ahead of the English fallback.
 */
export function getShareProfilePostText(t: Translate, own = false) {
  if (own) return getOwnProfileShareText(t)
  return t(
    'share_profile.post.text.v2',
    'A profile worth reading on Compass, where people write at length about who they are, to find a life partner and close friends. Free, no ads.',
  )
}

/**
 * The message the OS share sheet carries with a profile, and what its "Copy message" copies. One
 * place for it since 2026-11-29: it was typed out in `ShareProfileButton`, the profile card modal
 * and the profile panel beside a chat, and the copies could drift.
 */
export function getShareProfileText(t: Translate, own = false) {
  if (own) return getOwnProfileShareText(t)
  return t(
    'share_profile.share.text.v2',
    "Thought you'd want to read this profile on Compass. People there write at length about who they are, to find a life partner and close friends. It's free, with no ads.",
  )
}

/** The title of that share sheet, which a mail app uses as the subject. */
export function getShareProfileTitle(t: Translate, own = false) {
  return own
    ? t('share_profile.own.title', 'My profile on Compass')
    : t('share_profile.share.title.v2', 'A profile worth reading on Compass')
}

/**
 * What a member says when the profile they share is their own: the share sheet and a post alike,
 * since in both they speak of themselves. Used wherever the sharer is known to be the profile's
 * owner (their own profile page, the soft gate, the export dialog, the card of their own profile,
 * "Post your profile" in the share email).
 */
const getOwnProfileShareText = (t: Translate) =>
  t(
    // `.v2` (2026-12-12): "members write a page" for "long profiles".
    'share_profile.own.text.v2',
    "I wrote down who I am, what I'm looking for and what has to match. It's on Compass, a free directory where members write a page about who they are, to find a life partner and close friends.",
  )

/** X's composer, pre-filled. Split out so the profile and the whole-site shares can't drift apart. */
const getXIntentUrl = (text: string, url: string) =>
  `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`

export function getXShareProfileUrl(
  t: Translate,
  username?: string,
  /** Overrides the bare profile URL — pass the referrer-tagged link so an X share is credited too. */
  url?: string,
  /** The sharer is the profile's owner: the post speaks of their own profile. */
  own = false,
) {
  // X counts every link as 23 characters regardless of length, so the blurb plus the handle plus the
  // link sits around 210 of the 280 — room left for whatever the sharer types in front of it.
  // Measured 2026-11-29: the English blurbs run 160 to 180 characters, which leaves about 65 for the
  // sharer's own words; keep a translation under about 195, which still leaves 45.
  return getXIntentUrl(
    getShareProfilePostText(t, own) + '\n\n@compassmeet',
    url ?? `${DEPLOYED_WEB_URL}/${username || ''}`,
  )
}

/**
 * LinkedIn's post composer, pre-filled with the same blurb X gets.
 *
 * Goes through `/feed/?shareActive=true` rather than the older `/sharing/share-offsite/?url=`: that
 * endpoint takes a URL and nothing else — it silently drops any text you hand it (the `title` and
 * `summary` params it used to honour were removed years ago), which is why a LinkedIn share had no
 * message at all while the OS sheet and X both had one.
 */
export function getLinkedInShareProfileUrl(
  t: Translate,
  username?: string,
  /** Overrides the bare profile URL — pass the referrer-tagged link so the share is credited. */
  url?: string,
  /** The sharer is the profile's owner: the post speaks of their own profile. */
  own = false,
) {
  return getLinkedInShareUrl(
    getShareProfilePostText(t, own),
    url ?? `${DEPLOYED_WEB_URL}/${username || ''}`,
  )
}

/** Same endpoint, same reason as `getXIntentUrl` — see the note above on why it isn't `share-offsite`. */
const getLinkedInShareUrl = (text: string, url: string) =>
  `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(
    text,
  )}&shareUrl=${encodeURIComponent(url)}`

/**
 * Facebook's share dialog for a profile.
 *
 * Carries the link and nothing else, unlike X and LinkedIn: Facebook's platform policy forbids
 * pre-filling a post's text, and the `quote` param that once did it is ignored. What the post shows is
 * the link preview built from the profile page's OG tags, so that is where the pitch has to live.
 */
export function getFacebookShareProfileUrl(
  username?: string,
  /** Overrides the bare profile URL — pass the referrer-tagged link so the share is credited. */
  url?: string,
) {
  return getFacebookShareUrl(url ?? `${DEPLOYED_WEB_URL}/${username || ''}`)
}

const getFacebookShareUrl = (url: string) =>
  `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`

/**
 * The blurb a public post about *Compass itself* carries — the /about and /referrals "Share Compass"
 * shares, as opposed to a share of one profile.
 *
 * Not `about.share.text`: that one is the message you send a friend directly, opening "Hi! Reaching out
 * about something I care about" and running two paragraphs. A timeline is not a friend, so this keeps
 * the same beats — what Compass is, and that it improves as people join — in one post-shaped sentence.
 *
 * Note of 2026-11-29: /about has no share button any more. `ShareCompassButton` is on /referrals, in
 * the share prompt, on the onboarding soft gate and in the panel before deleting an account; the
 * share email posts this text too. The friend message now opens "Hi! I think you'd like Compass", and
 * this post carries the three facts of docs/positioning.md §6 (long written profiles, searching
 * yourself, a first message of a paragraph) rather than the growth line.
 *
 * With `space`, the post about that space, for a link that opens the space's page (/referrals, when
 * the member invites to one of their spaces): the button says "Share the Vegan space", so the post
 * names it too.
 *
 * Note of 2026-12-12: the posts say "write a page about who they are" where they said "long written
 * profiles", and none of them says "no investors" any more. New keys for all four.
 */
export function getShareCompassPostText(t: Translate, space?: SpaceSlug) {
  if (space === 'vegan')
    return t(
      'vegan.share.post_text.v2',
      'The Vegan space on Compass: vegans write a page about who they are, to find a life partner and close friends. A first message has to be a paragraph. Free, no ads.',
    )
  if (space === 'impact')
    return t(
      'impact.share.post_text.v2',
      'The Impact space on Compass: people who give their work, money or time to others write a page about who they are, to find a life partner and close friends. Free, no ads.',
    )
  if (space === 'covid-conscious')
    return t(
      'covid-conscious.share.post_text.v2',
      'The Covid-conscious space on Compass: people who still take COVID seriously write a page about who they are, to find a life partner and close friends. Free, no ads.',
    )
  return t(
    'about.share.post_text.v3',
    'Compass: people write a page about who they are, to find a life partner and close friends. You search them yourself, and a first message has to be a paragraph. Free, no ads.',
  )
}

export function getXShareCompassUrl(
  t: Translate,
  /** The link to post — pass the referrer-tagged one so the share is credited to the sharer. */
  url?: string,
  /** The space the link opens, if any: the post is then about that space. */
  space?: SpaceSlug,
) {
  return getXIntentUrl(
    getShareCompassPostText(t, space) + '\n\n@compassmeet',
    url ?? DEPLOYED_WEB_URL,
  )
}

export function getLinkedInShareCompassUrl(t: Translate, url?: string, space?: SpaceSlug) {
  return getLinkedInShareUrl(getShareCompassPostText(t, space), url ?? DEPLOYED_WEB_URL)
}

/** Link only, like the profile one — see `getFacebookShareProfileUrl` on why it carries no text. */
export function getFacebookShareCompassUrl(url?: string) {
  return getFacebookShareUrl(url ?? DEPLOYED_WEB_URL)
}
