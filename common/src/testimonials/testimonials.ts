import {uniq} from 'lodash'

/**
 * The testimonials wall — what members say about Compass, on a public page at `/testimonials`.
 *
 * Every submission is moderated before it is visible. The constants here are mirrored by CHECK
 * constraints on `testimonials` (see `supabase/migrations/`); changing one without the
 * other turns a friendly client-side validation message into a 500.
 */

/**
 * `pending` is where everything starts. `rejected` is a moderator saying this never goes up; `hidden`
 * is a moderator taking down something that was up. They are distinct because the second one is the
 * state a member might ask about, and "we approved it then pulled it" is a different conversation from
 * "we never published it".
 */
export const TESTIMONIAL_STATUSES = ['pending', 'approved', 'rejected', 'hidden'] as const

export type TestimonialStatus = (typeof TESTIMONIAL_STATUSES)[number]

export const TESTIMONIAL_STATUS_LABELS: Record<TestimonialStatus, string> = {
  pending: 'Pending review',
  approved: 'Published',
  rejected: 'Rejected',
  hidden: 'Taken down',
}

/** Where a testimonial was written. `deletion_survey` is the one that is also an outcome. */
export const TESTIMONIAL_SOURCES = ['member', 'deletion_survey'] as const

export type TestimonialSource = (typeof TESTIMONIAL_SOURCES)[number]

/**
 * Short enough that a sentence and a half clears it, long enough to exclude "love it!". The floor is
 * the only quality gate that can be applied before a human reads the thing.
 */
export const MIN_TESTIMONIAL_BODY_LENGTH = 40
export const MAX_TESTIMONIAL_BODY_LENGTH = 1500
export const MAX_TESTIMONIAL_HEADLINE_LENGTH = 100
export const MAX_TESTIMONIAL_AUTHOR_NAME_LENGTH = 100
export const MAX_MODERATOR_NOTE_LENGTH = 500

/**
 * The cut of a testimonial shown on the home page, beside the last sign-up button. The floor is the
 * body's own: shorter is a fragment. The ceiling is what that slot holds at its type size, about
 * seventy words; the whole testimonial is one link away on the wall.
 */
export const MIN_TESTIMONIAL_EXCERPT_LENGTH = 40
export const MAX_TESTIMONIAL_EXCERPT_LENGTH = 600

/** Where an excerpt leaves out part of the testimonial. Typed by the moderator, shown to the reader. */
export const TESTIMONIAL_EXCERPT_CUT = '[…]'

/**
 * Timestamps cross the wire as ISO-8601 strings rather than `Date`.
 *
 * The endpoint declares `returns` as a cast type rather than a Zod schema (the house style for
 * read-heavy endpoints), so nothing revives a `Date` on the client and typing the field as one would
 * be a lie the compiler happily accepts. The wall renders month-and-year, so a string is also all it
 * needs.
 */
export type IsoTimestamp = string

/** The author as the public wall shows them. Null when the testimonial was published anonymously. */
export type TestimonialAuthor = {
  name: string
  /** Present only while the account still exists — it is what makes the name a link. */
  username: string | null
  avatarUrl: string | null
}

/** One approved testimonial, as served to anyone. Never carries moderation state or a user id. */
export type PublicTestimonial = {
  id: number
  body: string
  headline: string | null
  rating: number | null
  source: TestimonialSource
  createdTime: IsoTimestamp
  /** Null means "published anonymously" — not "the account was deleted". */
  author: TestimonialAuthor | null
  /**
   * The passage shown on the home page, cut from `body` by a moderator; null when this testimonial
   * is not shown there. Always the member's own words (`getTestimonialExcerptError`).
   */
  homeExcerpt: string | null
}

/** The same row with everything a moderator needs, including who wrote an anonymous one. */
export type ModTestimonial = PublicTestimonial & {
  status: TestimonialStatus
  showAuthor: boolean
  featuredRank: number | null
  moderatorNote: string | null
  moderatedTime: IsoTimestamp | null
  /** Always populated, even when `author` is null because the member chose anonymity. */
  authorSnapshot: TestimonialAuthor
  /** Null once the account has been deleted — the testimonial outlives it by design. */
  authorId: string | null
}

/** Statuses whose rows are on the public wall. */
export const isPubliclyVisible = (status: TestimonialStatus) => status === 'approved'

export type TestimonialDraft = {
  body: string
  headline?: string | null
  rating?: number | null
  showAuthor?: boolean
}

/**
 * Client-side validation, shared so the page, the deletion survey and the API all agree on what
 * counts as writable. Returns null when the draft is submittable.
 */
export const getTestimonialDraftError = (
  draft: TestimonialDraft,
): 'too_short' | 'too_long' | 'headline_too_long' | null => {
  const body = draft.body.trim()
  if (body.length < MIN_TESTIMONIAL_BODY_LENGTH) return 'too_short'
  if (body.length > MAX_TESTIMONIAL_BODY_LENGTH) return 'too_long'
  if ((draft.headline ?? '').length > MAX_TESTIMONIAL_HEADLINE_LENGTH) return 'headline_too_long'
  return null
}

/**
 * An excerpt as it is checked and stored: trimmed, with `[...]` (three full stops, what a keyboard
 * types) turned into the `[…]` mark. The form and the API both run this, so either spelling saves and
 * the home page shows one.
 */
export const normalizeTestimonialExcerpt = (excerpt: string) =>
  excerpt.replace(/\[\s*\.\.\.\s*\]/g, TESTIMONIAL_EXCERPT_CUT).trim()

/** Spaces, tabs and line breaks as one space, so a cut may run across a paragraph break. */
const collapseWhitespace = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * Whether an excerpt may stand for this testimonial on the home page. Returns null when it may.
 *
 * The wall says its testimonials are published unedited, and the home page must not be where that
 * stops being true: an excerpt can leave words out, marked with `[…]`, and nothing else. Each passage
 * between the marks has to be found in the body, word for word and in the body's order, so a
 * moderator can shorten what a member wrote but cannot reword it, reorder it or add to it.
 * Whitespace is not compared, so two sentences either side of a paragraph break are one passage.
 *
 * Two liberties are allowed, the ones quoting conventionally takes: a passage may change the case of
 * its first letter (so one picked up mid-sentence after a cut can start with a capital), and the
 * excerpt may end with a full stop the member did not write (so one that stops mid-sentence still
 * reads as finished). Neither changes a word.
 */
export const getTestimonialExcerptError = (
  body: string,
  excerpt: string,
): 'too_short' | 'too_long' | 'not_verbatim' | null => {
  const trimmed = excerpt.trim()
  if (trimmed.length < MIN_TESTIMONIAL_EXCERPT_LENGTH) return 'too_short'
  if (trimmed.length > MAX_TESTIMONIAL_EXCERPT_LENGTH) return 'too_long'

  const source = collapseWhitespace(body)
  const passages = trimmed.split(TESTIMONIAL_EXCERPT_CUT).map(collapseWhitespace)
  // A mark at either end, or two in a row, leaves an empty passage: nothing to check, and nothing
  // a reader needs telling (an excerpt is understood to start and stop somewhere).
  if (passages.some((p) => !p)) return 'not_verbatim'

  let from = 0
  for (const [i, passage] of passages.entries()) {
    const isLast = i === passages.length - 1
    const candidates = [passage]
    if (isLast && passage.endsWith('.') && !passage.endsWith('..'))
      candidates.push(passage.slice(0, -1))
    const at = findFirstLetterCaseInsensitive(source, candidates, from)
    if (!at) return 'not_verbatim'
    from = at.index + at.length
  }
  return null
}

/**
 * The earliest place from `from` on where one of `candidates` occurs in `source`, comparing the
 * candidate's first letter in either case and the rest exactly.
 */
const findFirstLetterCaseInsensitive = (source: string, candidates: string[], from: number) => {
  let best: {index: number; length: number} | null = null
  for (const candidate of candidates) {
    if (!candidate) continue
    const rest = candidate.slice(1)
    for (const first of uniq([candidate[0].toLowerCase(), candidate[0].toUpperCase()])) {
      const index = source.indexOf(first + rest, from)
      if (index !== -1 && (!best || index < best.index)) best = {index, length: candidate.length}
    }
  }
  return best
}
