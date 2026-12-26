import {type SpaceSlug} from './spaces'

/**
 * Other places to meet people, listed for members on `/elsewhere` (docs/elsewhere.md).
 *
 * Compass is still small, so a member whose search finds few people is told where else to look.
 * Nothing is earned from a member who stays, which is why the page can exist at all
 * (docs/user-acquisition.md §10).
 *
 * **What gets a place listed**: it is run by its own community (not a company selling
 * subscriptions or advertising), free to join, and about meeting people who share something with
 * our members. A general dating forum is not listed: the same scams and empty posts as anywhere.
 *
 * **The list is typed by hand**, here, and checked by hand: links rot, an invite expires, a group
 * turns sour. `checked` is the day someone last opened the place and found it alive. The English
 * texts are the fallbacks of the `elsewhere.*` translation keys (`common/messages`).
 */

export const ELSEWHERE_CATEGORIES = [
  'vegan',
  'long-profiles',
  'childfree',
  'covid-conscious',
] as const
export type ElsewhereCategory = (typeof ELSEWHERE_CATEGORIES)[number]

/** What the place is, said beside its name: "Reddit", "Discord server", "Facebook group". */
export type ElsewherePlatform = 'reddit' | 'discord' | 'facebook' | 'website' | 'blog'

export type ElsewherePlace = {
  /** Stable, and part of the translation key of the description (`elsewhere.place.<id>`). */
  id: string
  /** A proper noun, so it is not translated. */
  name: string
  url: string
  platform: ElsewherePlatform
  category: ElsewhereCategory
  /**
   * One short sentence on the place, in English. Every place has one (Martin, 2026-12-13): a row
   * with a name and a platform alone read as unfinished beside the rows that said more. It says
   * what sets the place apart and leaves out what its row already says: the platform is printed at
   * the end of the row and the category above it.
   */
  description: string
  /** The day the link was last opened and the place found alive, `YYYY-MM-DD`. */
  checked?: string
}

export const ELSEWHERE_PLACES: ElsewherePlace[] = [
  // ── Vegan ──
  {
    id: 'reddit-vegandating',
    name: 'r/VeganDating',
    url: 'https://www.reddit.com/r/VeganDating/',
    platform: 'reddit',
    category: 'vegan',
    description: 'Introductions from vegans looking for a partner.',
  },
  {
    id: 'reddit-veganr4r',
    name: 'r/veganr4r',
    url: 'https://www.reddit.com/r/veganr4r/',
    platform: 'reddit',
    category: 'vegan',
    description: 'Personal ads, for a partner or for friends.',
  },
  {
    id: 'discord-vegan-dating-lounge',
    name: 'Vegan Dating Lounge',
    // TODO(Martin): this invite expires on 2027-01-08. Ask the moderators for a permanent one.
    url: 'https://discord.gg/dAnVsbBdQ',
    platform: 'discord',
    category: 'vegan',
    description: 'Live chat among vegans looking for a partner.',
    checked: '2026-12-13',
  },
  {
    id: 'facebook-plenty-of-vegan-singles',
    name: 'Plenty of Vegan Singles',
    url: 'https://www.facebook.com/groups/152789098654541',
    platform: 'facebook',
    category: 'vegan',
    description: 'For single vegans to meet each other.',
  },
  {
    id: 'facebook-vegan-date',
    name: 'Vegan Date',
    url: 'https://www.facebook.com/groups/390503597684016/',
    platform: 'facebook',
    category: 'vegan',
    description: 'For vegans looking for a date.',
  },
  {
    id: 'facebook-vegan-soul-connection',
    name: 'Vegan Soul Connection',
    url: 'https://www.facebook.com/groups/2048269245957197',
    platform: 'facebook',
    category: 'vegan',
    description: 'For vegans looking for a deeper connection.',
  },
  {
    id: 'facebook-single-vegans-worldwide',
    name: 'Single Vegans Worldwide',
    url: 'https://www.facebook.com/groups/2966271080235978/',
    platform: 'facebook',
    category: 'vegan',
    description: 'For vegans looking for a date.',
  },
  {
    id: 'facebook-single-vegans',
    name: 'Single Vegans',
    url: 'https://www.facebook.com/groups/126744417363967/',
    platform: 'facebook',
    category: 'vegan',
    description: 'For vegans looking for a date.',
  },
  {
    id: 'facebook-vegan-friendship-dating',
    name: 'Vegetarian and Vegans for Friendship or Dating',
    url: 'https://www.facebook.com/groups/347506188788104/',
    platform: 'facebook',
    category: 'vegan',
    description: 'For vegans (and vegetarians) looking for a date.',
  },
  // ── Long written profiles ──
  {
    id: 'dateme-directory',
    name: 'Date Me Directory',
    url: 'https://dateme.directory',
    platform: 'website',
    category: 'long-profiles',
    description:
      'A free directory of date-me docs, open once you sign in: long pages people write about themselves and who they hope to meet.',
    checked: '2026-12-24',
  },
  {
    id: 'acx-classifieds',
    name: 'ACX Classifieds',
    // The thread of January 2026. A new one opens a few times a year under a new address: update
    // this link, and the month in the description, when it does.
    url: 'https://www.astralcodexten.com/p/acx-classifieds-126',
    platform: 'blog',
    category: 'long-profiles',
    description:
      'A thread the blog Astral Codex Ten opens a few times a year, where readers post a short ad under "Dating". This link is the thread of January 2026.',
  },

  // ── Childfree ──
  {
    id: 'reddit-cf4cf',
    name: 'r/cf4cf',
    url: 'https://www.reddit.com/r/cf4cf/',
    platform: 'reddit',
    category: 'childfree',
    description:
      'Personal ads from people who do not want children, looking for a partner who does not either. Posts from undecided people are removed.',
  },
  {
    id: 'discord-cf4cf',
    name: 'CF4CF',
    // The server of r/cf4cf, run by the same moderators. The invite has no end date.
    url: 'https://discord.gg/tN3mVmagNM',
    platform: 'discord',
    category: 'childfree',
    description:
      'Live chat among childfree people, with channels by region, for a partner or for friends.',
    checked: '2026-12-24',
  },

  // ── Covid-conscious ──
  {
    id: 'facebook-still-coviding-dating',
    name: 'Still Coviding, Dating Edition',
    // No `checked` by the weekly check: a Facebook group cannot be read without an account. Martin
    // opened it on 2026-12-26 and pasted its "About", which the sentence below is written from.
    url: 'https://www.facebook.com/groups/698110098238060',
    platform: 'facebook',
    category: 'covid-conscious',
    description:
      'For covid-cautious people looking for a partner, or for advice on dating safely. Members are asked to mask indoors in public and not to eat inside restaurants.',
    checked: '2026-12-26',
  },
  {
    id: 'reddit-cc4cc',
    // Added by Martin on 2026-12-26 as a dating subreddit. The sentence is written from its name
    // ("covid-cautious for covid-cautious", after r/cf4cf) and not from the page: correct it if
    // the subreddit describes itself otherwise.
    name: 'r/cc4cc',
    url: 'https://www.reddit.com/r/cc4cc/',
    platform: 'reddit',
    category: 'covid-conscious',
    description: 'Personal ads from covid-cautious people looking for a partner who is too.',
  },
]

/**
 * The category a space's members are sent to. A space without one gets no link at all from its
 * directory: the other categories are not an answer to "nobody like me near me".
 */
export const ELSEWHERE_CATEGORY_OF_SPACE: Partial<Record<SpaceSlug, ElsewhereCategory>> = {
  vegan: 'vegan',
  impact: 'long-profiles',
  'covid-conscious': 'covid-conscious',
}

export const ELSEWHERE_PATH = '/elsewhere'

/**
 * Where a directory's "few results" line leads: the page for the general directory, the space's
 * category for a space, and `undefined` for a space with no category (no line is shown).
 */
export const elsewhereHref = (space?: SpaceSlug): string | undefined => {
  if (!space) return ELSEWHERE_PATH
  const category = ELSEWHERE_CATEGORY_OF_SPACE[space]
  return category && `${ELSEWHERE_PATH}#${category}`
}
