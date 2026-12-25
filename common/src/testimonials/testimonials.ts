import {type SpaceSlug} from 'common/spaces'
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
 * The cut of a testimonial shown on the home page, beside the last sign-up button or, when it is
 * short, under the story. The floor is the body's own: shorter is a fragment. The ceiling is what the
 * slot beside the button holds at its type size, about seventy words; the whole testimonial is one
 * link away on the wall.
 */
export const MIN_TESTIMONIAL_EXCERPT_LENGTH = 40
export const MAX_TESTIMONIAL_EXCERPT_LENGTH = 600

/** Where an excerpt leaves out part of the testimonial. Typed by the moderator, shown to the reader. */
export const TESTIMONIAL_EXCERPT_CUT = '[…]'

/**
 * The ceilings of a translation (`testimonial_translations`), above the original's because a
 * translation runs longer than its English. Mirrored by that table's CHECK constraints.
 */
export const MAX_TESTIMONIAL_TRANSLATION_BODY_LENGTH = 2500
export const MAX_TESTIMONIAL_TRANSLATION_HEADLINE_LENGTH = 150
export const MAX_TESTIMONIAL_TRANSLATION_EXCERPT_LENGTH = 900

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

/**
 * A testimonial's words in another language than the one it was written in (one row of
 * `testimonial_translations`). Ours, not the member's: wherever one is shown, the page says so.
 */
export type TestimonialTranslation = {
  body: string
  /** Null when the testimonial has no headline, or when it was left untranslated. */
  headline: string | null
  /**
   * The home page's passage in this language, a cut of this translation's `body`. Null when the
   * testimonial has no excerpt, or when the excerpt was left untranslated.
   */
  homeExcerpt: string | null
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
  /**
   * Its translations, by locale ("fr", "de"); none for most. All of them are sent, not the reader's
   * alone: the pages that show testimonials are built once for every language, and the answer is
   * cached under one key. Absent in a page built before the field existed.
   */
  translations?: Record<string, TestimonialTranslation>
}

/** What a reader in one language is shown of a testimonial (`localizeTestimonial`). */
export type LocalizedTestimonial = {
  body: string
  headline: string | null
  homeExcerpt: string | null
  /** Whether `body` and `headline` are a translation, for the page to say so. */
  translated: boolean
  /** Whether `homeExcerpt` is a translation. */
  excerptTranslated: boolean
}

/**
 * The words of a testimonial for a reader in `locale`: its translation into that language where
 * there is one, and what the member wrote otherwise.
 *
 * Each part falls back on its own. A translation without a headline keeps the member's, and one
 * without an excerpt keeps the original passage: half a page in the reader's language is better
 * than none, and the excerpt decides nothing but its own wording (whether the testimonial is on
 * the home page stays with the original's `homeExcerpt`).
 */
export const localizeTestimonial = (
  testimonial: Pick<PublicTestimonial, 'body' | 'headline' | 'homeExcerpt' | 'translations'>,
  locale: string,
): LocalizedTestimonial => {
  const {body, headline, homeExcerpt} = testimonial
  const translation = testimonial.translations?.[locale]
  if (!translation?.body?.trim())
    return {body, headline, homeExcerpt, translated: false, excerptTranslated: false}
  // No excerpt in the original means none here either, whatever the translation's row holds.
  const excerpt = homeExcerpt ? translation.homeExcerpt?.trim() || null : null
  return {
    body: translation.body,
    headline: headline ? translation.headline?.trim() || headline : null,
    homeExcerpt: excerpt ?? homeExcerpt,
    translated: true,
    excerptTranslated: !!excerpt,
  }
}

/** The same row with everything a moderator needs, including who wrote an anonymous one. */
export type ModTestimonial = PublicTestimonial & {
  status: TestimonialStatus
  showAuthor: boolean
  featuredRank: number | null
  moderatorNote: string | null
  moderatedTime: IsoTimestamp | null
  /**
   * The space whose home page shows `homeExcerpt` too, beside its last sign-up button; null for
   * none. Set for a testimonial written by a member of that space, so that the person quoted on a
   * space's page is one of the space. Not in `PublicTestimonial`: a page asks for its own space's
   * (`get-testimonials`, `space`) and needs no label on what comes back.
   */
  homeSpace: SpaceSlug | null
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
