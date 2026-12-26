import {sortBy} from 'lodash'

import {
  ELSEWHERE_CATEGORY_OF_SPACE,
  ELSEWHERE_PLACES,
  type ElsewhereCategory,
  type ElsewherePlatform,
} from './elsewhere'
import {type SignupSource} from './signup-source'
import {type SpaceSlug} from './spaces'

/**
 * "Where did you hear about Compass?" on the name step of /signup, asked in steps
 * (docs/user-acquisition.md §4.9).
 *
 * One free-text field got "Facebook" from most people: a complete answer to the question, and no
 * help in knowing which group or post brings members. So the question is now:
 *
 * 1. **The channel**, one tap: a friend, Facebook, Reddit…
 * 2. **The place**, worded for that channel: "Which group or page?", "Which subreddit?". Where
 *    `/elsewhere` lists places on that platform (common/src/elsewhere.ts), they are suggested, with
 *    "Another one" (typed) and "I don't remember".
 * 3. **The post**, only once a group or a subreddit is named: a link or a few words.
 *
 * Every step is optional, and each one appears only after the one before it was answered.
 *
 * **Stored** in `place_suggestions` (source `signup`) by `create-user-and-profile`: the channel in
 * `channel`, the place in `place` and the post in `note`, so each can be counted on its own. Read by
 * admins only (common/src/place-suggestions.ts).
 *
 * **Preselected** from what the link already says (`guessHeardAbout`): the referring site or the
 * `utm_source` tag gives the channel, and `utm_content` the place when it names a listed one. A
 * guess the visitor did not touch is not sent as their answer: `signup_sources` holds it already.
 */

export const HEARD_ABOUT_CHANNELS = [
  'friend',
  'facebook',
  'reddit',
  'discord',
  'instagram',
  'search',
  'website',
  'flyer',
  'other',
] as const
export type HeardAboutChannel = (typeof HEARD_ABOUT_CHANNELS)[number]

/**
 * The channels in English. They are the fallbacks of the `signup.heard_about.channel.<id>` keys,
 * and what the admin pages print, which are not translated.
 */
export const HEARD_ABOUT_CHANNEL_LABELS: Record<HeardAboutChannel, string> = {
  friend: 'A friend',
  facebook: 'Facebook',
  reddit: 'Reddit',
  discord: 'Discord',
  instagram: 'Instagram',
  // An assistant too (ChatGPT, Claude…): people ask one where they used to search (Martin, 2026-12-25).
  search: 'Search engine or AI',
  website: 'Website or newsletter',
  flyer: 'Flyer or poster',
  other: 'Elsewhere',
}

/** The `/elsewhere` platforms whose places are suggested under each channel. */
const SUGGESTED_PLATFORMS: Partial<Record<HeardAboutChannel, ElsewherePlatform[]>> = {
  facebook: ['facebook'],
  reddit: ['reddit'],
  discord: ['discord'],
  website: ['website', 'blog'],
}

/** A place suggested under a channel: what the list shows and what is stored is its name. */
export type HeardAboutSuggestion = {
  /** Stable: the sign-up draft keeps it, and `utm_content` can name it. */
  id: string
  /** A proper noun, so it is not translated. */
  name: string
  /** Its address, when it has one worth matching a referring site against. */
  url?: string
  /** The category of `/elsewhere` it belongs to, which puts it first for a space's sign-up. */
  category?: ElsewhereCategory
}

/**
 * Suggested here and not listed on `/elsewhere`: places where Compass gets posted or talked about,
 * which are not places to meet a partner, so they do not meet what gets a place listed there
 * (docs/elsewhere.md §3). Added by Martin, 2026-12-25. They come after the places of `/elsewhere`.
 *
 * Vegan World and So...Are we still COVIDing? were on `/elsewhere` with "more for friends than
 * dating" in their sentence; Martin took them off it on 2026-12-26 and kept them here.
 */
const EXTRA_SUGGESTIONS: Partial<Record<HeardAboutChannel, HeardAboutSuggestion[]>> = {
  facebook: [
    {
      id: 'facebook-so-are-we-still-coviding',
      name: 'So...Are we still COVIDing?',
      url: 'https://www.facebook.com/groups/SoAreWeStill/',
      category: 'covid-conscious',
    },
  ],
  discord: [
    {
      id: 'discord-vegan-world',
      name: 'Vegan World',
      url: 'https://discord.gg/vegan',
      category: 'vegan',
    },
  ],
  reddit: [
    {id: 'reddit-vegan', name: 'r/vegan', category: 'vegan'},
    {id: 'reddit-covidlonghaulers', name: 'r/covidlonghaulers', category: 'covid-conscious'},
    {id: 'reddit-chronicillness', name: 'r/ChronicIllness', category: 'covid-conscious'},
    {id: 'reddit-zerocovidcommunity', name: 'r/ZeroCovidCommunity', category: 'covid-conscious'},
    {id: 'reddit-longcovid', name: 'r/LongCovid', category: 'covid-conscious'},
    {id: 'reddit-mecfs', name: 'r/mecfs', category: 'covid-conscious'},
  ],
}

/**
 * The places to suggest under a channel: those of `/elsewhere` on its platform, in the order of
 * that list, then the extra ones above. None for most channels.
 *
 * `space` is the space the visitor is signing up from, when there is one. Its places come first
 * (the category `ELSEWHERE_CATEGORY_OF_SPACE` gives it), in the same order among themselves:
 * someone who joins from the Covid-conscious space most likely saw Compass in a covid-conscious
 * group, and should not scroll past six vegan ones to find it. The rest follow, none is removed.
 */
export function heardAboutSuggestions(
  channel: HeardAboutChannel,
  space?: SpaceSlug,
): HeardAboutSuggestion[] {
  const platforms = SUGGESTED_PLATFORMS[channel]
  const listed = platforms ? ELSEWHERE_PLACES.filter((p) => platforms.includes(p.platform)) : []
  const all = [...listed, ...(EXTRA_SUGGESTIONS[channel] ?? [])]
  const first = space && ELSEWHERE_CATEGORY_OF_SPACE[space]
  // `sortBy` is stable: within each half the order of the list is kept.
  return first ? sortBy(all, (p) => p.category !== first) : all
}

/**
 * The channels where the place holds many posts, so "which post?" is worth asking once the place
 * is named. A Discord server is left out: a message there has no link a member would think to copy.
 */
export const HEARD_ABOUT_POST_CHANNELS: readonly HeardAboutChannel[] = ['facebook', 'reddit']

/** In the list of suggestions: a place that is not listed, typed by the visitor. */
export const HEARD_ABOUT_OTHER_PLACE = 'other'
/** In the list of suggestions: "I don't remember". Stored as the channel alone. */
export const HEARD_ABOUT_UNKNOWN_PLACE = 'unknown'

/** The answer as the form holds it, and as the sign-up draft keeps it in the browser. */
export type HeardAboutAnswer = {
  channel?: HeardAboutChannel
  /**
   * What was picked in the list of suggestions: the id of a place of `/elsewhere`,
   * `HEARD_ABOUT_OTHER_PLACE` or `HEARD_ABOUT_UNKNOWN_PLACE`. Unused by a channel with no suggestion.
   */
  placeId?: string
  /** The place as typed: under a channel with no suggestion, or after "Another one". */
  place?: string
  /** Which post, a link or a few words. */
  post?: string
  /**
   * The answer was filled in from the link (`guessHeardAbout`) and the visitor has not changed it.
   * Such an answer is not sent: it would store our guess as their word.
   */
  guessed?: boolean
}

/** Whether the visitor types the place, and not picks it: no suggestion, or "Another one". */
export function heardAboutPlaceIsTyped(answer: HeardAboutAnswer) {
  if (!answer.channel) return false
  return (
    heardAboutSuggestions(answer.channel).length === 0 || answer.placeId === HEARD_ABOUT_OTHER_PLACE
  )
}

/** The place the answer names, or undefined: the name of the suggestion picked, or what was typed. */
export function heardAboutPlace(answer: HeardAboutAnswer): string | undefined {
  if (!answer.channel) return undefined
  if (heardAboutPlaceIsTyped(answer)) return answer.place?.trim() || undefined
  return heardAboutSuggestions(answer.channel).find((p) => p.id === answer.placeId)?.name
}

/** Whether "which post?" is asked: a group or a subreddit has been named. */
export function heardAboutAsksPost(answer: HeardAboutAnswer) {
  return (
    !!answer.channel &&
    HEARD_ABOUT_POST_CHANNELS.includes(answer.channel) &&
    !!heardAboutPlace(answer)
  )
}

/** What `create-user-and-profile` is sent. Every key is left out when there is nothing to say. */
export type HeardAboutProps = {
  heardAboutChannel?: HeardAboutChannel
  heardAbout?: string
  heardAboutPost?: string
}

/**
 * The answer as it is sent. Empty for no answer, and for a guess the visitor left as it was. The
 * post is sent only where it was asked, so one typed before the group was changed to "I don't
 * remember" does not go out with nothing to belong to.
 */
export function heardAboutProps(answer: HeardAboutAnswer): HeardAboutProps {
  if (!answer.channel || answer.guessed) return {}
  const props: HeardAboutProps = {heardAboutChannel: answer.channel}
  const place = heardAboutPlace(answer)
  if (place) props.heardAbout = place
  const post = answer.post?.trim()
  if (post && heardAboutAsksPost(answer)) props.heardAboutPost = post
  return props
}

/**
 * An answer read back from the sign-up draft, which may be anything: the shape above, or the plain
 * text the question took before it had steps, kept as a place typed under "Elsewhere".
 */
export function restoreHeardAbout(value: unknown): HeardAboutAnswer {
  if (typeof value === 'string') {
    return value.trim() ? {channel: 'other', place: value} : {}
  }
  if (!value || typeof value !== 'object') return {}
  const raw = value as Record<string, unknown>
  const channel = HEARD_ABOUT_CHANNELS.find((c) => c === raw.channel)
  if (!channel) return {}
  const text = (v: unknown) => (typeof v === 'string' ? v : undefined)
  return {
    channel,
    placeId: text(raw.placeId),
    place: text(raw.place),
    post: text(raw.post),
    guessed: raw.guessed === true ? true : undefined,
  }
}

// The search engines and AI assistants whose referring host is kept. Matched on the whole host:
// `mail.google.com` is a mailbox, not a search.
const SEARCH_HOST =
  /^(google\.[a-z.]+|bing\.com|duckduckgo\.com|ecosia\.org|qwant\.com|search\.brave\.com|startpage\.com|kagi\.com|search\.yahoo\.com|yandex\.[a-z.]+|chatgpt\.com|chat\.openai\.com|claude\.ai|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|chat\.mistral\.ai)$/

// A word that names the channel wherever it sits, in a host (`m.facebook.com`, `out.reddit.com`),
// in the package of an Android app (`com.reddit.frontpage`) or in a tag (`reddit-vegan`).
const NAMED_CHANNELS: [RegExp, HeardAboutChannel][] = [
  [/facebook|(^|[.-])fb([.-]|$)/, 'facebook'],
  [/reddit/, 'reddit'],
  [/discord/, 'discord'],
  [/instagram/, 'instagram'],
]

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')

/**
 * The answer the link already gives, to preselect, or undefined when it says nothing usable.
 *
 * - **The channel** from `utm_source` first (we wrote that tag, so it is what we meant), then from
 *   the referring site. `utm_medium=flyer` is a flyer of `/flyer`.
 * - **The place** from `utm_content` when it names a place suggested under that channel: its id
 *   (`facebook-vegan-date`), the id without the platform (`vegan-date`) or its name as a slug. A
 *   referring site that is itself a listed website (`dateme.directory`) is that place.
 *
 * Facebook, Reddit and the like give their domain alone as the referring site, never the group: only
 * a tagged link can name it. The last click is also not always where someone first heard of
 * Compass, so this is a starting point they can change, marked `guessed`.
 */
export function guessHeardAbout(source: SignupSource | undefined): HeardAboutAnswer | undefined {
  if (!source) return undefined
  const {utmSource, utmMedium, utmContent, referringHost} = source

  let channel: HeardAboutChannel | undefined
  let placeId: string | undefined

  if (utmMedium === 'flyer') channel = 'flyer'
  for (const text of [utmSource, referringHost]) {
    if (channel || !text) continue
    channel = NAMED_CHANNELS.find(([pattern]) => pattern.test(text))?.[1]
  }
  if (!channel && referringHost) {
    if (SEARCH_HOST.test(referringHost)) channel = 'search'
    const listed = heardAboutSuggestions('website').find(
      (p) => p.url && hostOf(p.url) === referringHost,
    )
    if (listed) {
      channel = 'website'
      placeId = listed.id
    }
  }
  if (!channel) return undefined

  if (!placeId && utmContent) {
    const wanted = slug(utmContent)
    placeId = heardAboutSuggestions(channel).find((p) =>
      [p.id, p.id.replace(/^[a-z]+-/, ''), slug(p.name)].includes(wanted),
    )?.id
  }
  return {channel, ...(placeId ? {placeId} : {}), guessed: true}
}
