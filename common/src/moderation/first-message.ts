/**
 * The rules a first message has to meet, and the state a member has to be in to send one.
 *
 * Pure functions shared by the composer (live feedback while someone writes) and the API (the
 * floor that is actually enforced). Keeping them in one place is what lets the client say "take
 * the link out" before the server has to say "no".
 *
 * Why these exist at all: generic openers and comments on looks are what members report most, and
 * a bulk-messager's cost per opener is the only thing that reliably changes their behaviour. A
 * message that has to anchor on something the recipient wrote cannot be pasted twenty times.
 * The enforcement lives in `backend/api/src/create-private-user-message.ts` (openers) and
 * `backend/api/src/create-private-user-message-channel.ts` (the profile gate); the reasoning in
 * `docs/first-messages.md`.
 */

import {MIN_BIO_LENGTH} from 'common/constants'
import {findListedWords} from 'common/moderation/first-message-words'

/** Shortest first message the composer and the API accept, in characters of plain text. */
export const MIN_FIRST_MESSAGE_CHARS = 200

/**
 * What a member's own profile needs before they may start a conversation. A bio is the thing a
 * recipient has to go on, and the answers are the cheapest proof that someone has thought about
 * what they want — the two things the platform asks everyone to do before asking anything of
 * anyone else.
 */
export const MIN_BIO_CHARS_TO_MESSAGE = MIN_BIO_LENGTH
export const MIN_ANSWERS_TO_MESSAGE = 0

/**
 * Machine-readable markers on the API error details, so the client can render the right panel
 * rather than a bare red line.
 */
export const PROFILE_INCOMPLETE_CODE = 'profile-incomplete'
export const FIRST_MESSAGE_REJECTED_CODE = 'first-message-rejected'
/**
 * Sent alongside `FIRST_MESSAGE_REJECTED_CODE` when the refusal was the model review's call rather
 * than a fixed rule, so the composer can say the check is new and can be contested. A refusal by a
 * fixed rule carries the `FirstMessageIssue` in the same detail instead (`rule`, `counted`,
 * `found`), which is how the composer words it in the member's language.
 */
export const OPENER_REVIEW_REJECTED_CODE = 'opener-review-rejected'
/**
 * On the 503 a new account gets when the model review could not be reached: the message was not
 * judged, only not checked, and sending it again later is the whole remedy
 * (`OPENER_REVIEW_REQUIRED_DAYS` in `backend/shared/src/moderation/opener-review.ts`).
 */
export const OPENER_REVIEW_UNAVAILABLE_CODE = 'opener-review-unavailable'

/**
 * Two openers at or above this word-set similarity are the same message with the names swapped.
 * Measured as Jaccard over words of three letters or more: a 40-word template with the recipient's
 * name and one keyword changed still lands around 0.9, while two genuinely separate messages to two
 * different people rarely pass 0.3.
 */
export const DUPLICATE_OPENER_SIMILARITY = 0.6
/** How far back a sender's earlier openers are compared, and at most how many of them. */
export const DUPLICATE_OPENER_LOOKBACK_DAYS = 30
export const DUPLICATE_OPENER_SAMPLE = 20

const MIN_DISTINCTIVE_LENGTH = 5

/**
 * Words that appear in most profiles and most openers, so sharing one proves nothing. Only words of
 * `MIN_DISTINCTIVE_LENGTH` letters or more need listing; shorter ones are dropped before the check.
 * The looks vocabulary is here on purpose: "beautiful" matching a profile that happens to contain it
 * must not count as having read the profile.
 */
const STOPWORDS = new Set(
  (
    'about above after again against almost along already although always among another anyone ' +
    'anything around because before being below between could doing during either enough every ' +
    'everyone everything first found getting going great having hello honestly interested ' +
    'interesting interest interests little looking maybe might mostly never nothing often other ' +
    'others people person please pretty probably profile quite rather really right seems should ' +
    'since someone something still their there these thing things think those though thought ' +
    'three through today under until usually wanted where whether which while whole without ' +
    'world would write writing wrote yours yourself thanks thank compass message messages ' +
    'reading friend friends partner partners relationship relationships connection connections ' +
    'meaningful genuine curious loved loves enjoy enjoyed enjoys liked likes happy awesome ' +
    'amazing beautiful gorgeous lovely stunning attractive handsome photo photos picture ' +
    'pictures smile woman women ' +
    // French and German equivalents of the commonest ones, since profiles come in both.
    'aussi avec cette comme dans faire pour votre notre mais beaucoup vraiment profil ' +
    'quelqu intéressant intéressé ' +
    'nicht sehr viel wenn haben machen über eine einen einem einer auch aber deine dich profil'
  ).split(/\s+/),
)

/** Lowercase, diacritics stripped, possessive and punctuation removed. */
export function normalizeWord(word: string): string {
  return word
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]s$/, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
}

const words = (text: string) =>
  text
    .split(/[^\p{L}\p{N}'’]+/u)
    .map(normalizeWord)
    .filter(Boolean)

/**
 * The words in a text that could only have come from reading it: five letters or more, not in the
 * stopword list, not in `exclude`, each once.
 */
export function distinctiveWords(text: string, exclude: string[] = []): string[] {
  const excluded = new Set(exclude.map(normalizeWord))
  const seen = new Set<string>()
  for (const w of words(text)) {
    if (w.length < MIN_DISTINCTIVE_LENGTH || STOPWORDS.has(w) || excluded.has(w)) continue
    seen.add(w)
  }
  return [...seen]
}

export type ProfileText = {
  name?: string | null
  username?: string | null
  headline?: string | null
  keywords?: string[] | null
  /** Plain text of the bio: `profiles.bio_text`, or `richTextToString(bio)` on the client. */
  bioText?: string | null
}

/**
 * Everything on a profile a first message could anchor to. The member's own name and username are
 * excluded: "Hi Martin" is not evidence of having read anything.
 */
export function profileVocabulary(profile: ProfileText): string[] {
  const text = [profile.headline, ...(profile.keywords ?? []), profile.bioText]
    .filter(Boolean)
    .join(' ')
  const exclude = [...(profile.name ?? '').split(/\s+/), profile.username ?? '']
  return distinctiveWords(text, exclude)
}

/**
 * Whether a message word and a profile word are the same word for this purpose. Plain prefix
 * matching stands in for stemming — "music"/"musician", "climb"/"climbing" — and is cheap enough to
 * run on every keystroke. Both sides are already five letters or more, so "inter" cannot match
 * "international" by accident of length alone.
 */
const sameWord = (a: string, b: string) => a === b || a.startsWith(b) || b.startsWith(a)

/** The profile words a message picks up, in profile order. */
export function profileReferences(message: string, vocabulary: string[]): string[] {
  const messageWords = distinctiveWords(message)
  if (!messageWords.length || !vocabulary.length) return []
  return vocabulary.filter((v) => messageWords.some((m) => sameWord(m, v)))
}

/**
 * How many profile words a message has to pick up. A profile with almost nothing on it gives a
 * sender nothing to anchor to, and that is the recipient's doing, not the sender's — so it asks for
 * nothing. Otherwise one is enough: the check is advisory (a warning in the composer, a log line in
 * the API), so a message that picks up a single keyword must not be told it mentions nothing.
 * Nothing judges whether an opener is generic since 2026-12-29.
 */
export function requiredReferences(vocabulary: string[]): number {
  return vocabulary.length < 5 ? 0 : 1
}

export function referencesProfile(message: string, vocabulary: string[]): boolean {
  return profileReferences(message, vocabulary).length >= requiredReferences(vocabulary)
}

const comparableWords = (text: string) => new Set(words(text).filter((w) => w.length >= 3))

/** Jaccard similarity of the two texts' word sets, 0 to 1. */
export function openerSimilarity(a: string, b: string): number {
  const wa = comparableWords(a)
  const wb = comparableWords(b)
  if (!wa.size || !wb.size) return 0
  let shared = 0
  for (const w of wa) if (wb.has(w)) shared++
  return shared / (wa.size + wb.size - shared)
}

/**
 * The earlier opener this one is a copy of, if any: the most similar one at or above the threshold.
 */
export function findDuplicateOpener(
  message: string,
  previous: string[],
): {index: number; similarity: number} | null {
  let best: {index: number; similarity: number} | null = null
  previous.forEach((p, index) => {
    const similarity = openerSimilarity(message, p)
    if (similarity >= DUPLICATE_OPENER_SIMILARITY && (!best || similarity > best.similarity)) {
      best = {index, similarity}
    }
  })
  return best
}

/**
 * The fixed rules on the text of a first message, since 2026-12-29 (Martin's decision). The model
 * review comes after them and judges obvious abuse alone, never effort: `OPENER_REVIEW_SCOPE` in
 * `backend/shared/src/moderation/opener-review.ts`.
 *
 * Every one is decided by the code below and by nothing else, so a refusal can say exactly what
 * was found, and say that no AI read the message. The composer runs `firstMessageIssue` while the
 * member writes and the API runs it again on what is sent, so the two cannot disagree.
 *
 * - `too_short`: under `MIN_FIRST_MESSAGE_CHARS`.
 * - `repetition`: long enough as typed, and under the minimum once repetition counts once
 *   (`withoutRepetition`): the filler that reaches the minimum without saying anything.
 * - `link`: a web address. The usual vehicle of a scam, and of a move off the platform at once.
 * - `threat`, `slur`, `explicit`, `scam` (since 2026-12-31, when the model review was turned off):
 *   words and phrases from the lists of `first-message-words.ts`, in English, French and German.
 *   The refusal quotes the words found, so a sincere member who tripped a list can rephrase.
 *
 * Contact details refuse nothing (Martin, 2026-12-29: "just refuse on links"). A sincere member
 * may offer an email address or a number, and the rule was easy to write around. `contactDetails`
 * says which kinds a message holds, and the API tells the moderators, as it does for money words.
 *
 * What these cannot see is in docs/first-messages.md ("What the rules do not catch").
 */
export type FirstMessageRule =
  | 'too_short'
  | 'repetition'
  | 'link'
  | 'threat'
  | 'slur'
  | 'explicit'
  | 'scam'

/** Every rule, for a client that checks the detail of a refusal against the ones it knows. */
export const FIRST_MESSAGE_RULES: FirstMessageRule[] = [
  'too_short',
  'repetition',
  'link',
  'threat',
  'slur',
  'explicit',
  'scam',
]

export type FirstMessageIssue = {
  rule: FirstMessageRule
  /** `too_short`, `repetition`: the length the rule counted. */
  counted?: number
  /**
   * `link`: the address found, as typed, so the sender knows what to take out. The four word-list
   * rules: the words found, lowercase, up to three, joined by `", "`.
   */
  found?: string
}

/** On every refusal by a fixed rule, after its explanation. */
export const FIRST_MESSAGE_RULE_NOTE = 'This was checked by a fixed rule in our code, not by an AI.'

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The message with repetition counted once: a character typed more than three times in a row is
 * kept three times, a word repeated straight after itself once, and a sentence of two words or
 * more that already appeared is dropped. What is left is what the minimum length is measured on.
 */
export function withoutRepetition(text: string): string {
  const runs = collapse(text).replace(/(.)\1{3,}/gu, '$1$1$1')
  let previous = ''
  const tokens = runs.split(' ').filter((token) => {
    const key = normalizeWord(token) || token
    const repeated = key === previous
    previous = key
    return !repeated
  })
  const seen = new Set<string>()
  const sentences = (tokens.join(' ').match(/[^.!?…]+[.!?…]*\s*|[.!?…]+\s*/g) ?? []).filter(
    (sentence) => {
      const key = words(sentence)
      if (key.length < 2) return true
      const joined = key.join(' ')
      if (seen.has(joined)) return false
      seen.add(joined)
      return true
    },
  )
  return sentences.join('').trim()
}

/** The length the minimum is measured on. */
export const countedLength = (text: string) => withoutRepetition(text).length

const trimFound = (found: string) => found.replace(/[.,;:!?)\]'"»]+$/, '')

/** Our own addresses are not links out. */
const OWN_LINK = /^(?:https?:\/\/)?(?:www\.)?compassmeet\.com(?:[/?#]|$)/i

/**
 * Endings a bare address ("example.com", no http) is recognised by. Short on purpose: a missing
 * space after a full stop ("...at home.it was...") must not read as an address, so endings that
 * are also common words in English, French or German are left out.
 */
const BARE_ENDINGS = 'com|org|net|io|fr|eu|uk|ru|xyz|biz|ly|gg|cc|tv'
const LINK_PATTERNS = [
  /(?:https?:\/\/|www\.)[^\s<>"']+/giu,
  new RegExp(
    `(?<![\\p{L}\\p{N}@._-])(?:[a-z0-9-]{2,}\\.)+(?:${BARE_ENDINGS})(?![\\p{L}\\p{N}-])(?:/[^\\s<>"']*)?`,
    'giu',
  ),
  // The short addresses of Telegram and WhatsApp.
  /(?<![\p{L}\p{N}@._-])(?:t|wa)\.me\/[^\s<>"']+/giu,
]

const firstMatch = (text: string, pattern: RegExp, keep: (m: string) => boolean = () => true) => {
  for (const m of text.matchAll(pattern)) {
    const found = trimFound(m[0])
    if (found && keep(found)) return found
  }
  return undefined
}

/** The first web address in the text, or among `hrefs` (the targets of linked words). */
export function findLink(text: string, hrefs: string[] = []): string | undefined {
  for (const pattern of LINK_PATTERNS) {
    const found = firstMatch(text, pattern, (m) => !OWN_LINK.test(m))
    if (found) return found
  }
  return hrefs.find((href) => /^(?:https?:|www\.)/i.test(href) && !OWN_LINK.test(href))
}

export const findEmail = (text: string) =>
  firstMatch(text, /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu)

/**
 * Nine to fifteen digits written as one number, with the separators people use. A range
 * ("10 000 - 15 000") has spaces around its dash and is not one.
 */
export const findPhone = (text: string) =>
  firstMatch(text, /(?<![\p{L}\p{N}])(?:\+|00)?\(?\d[\d\s().\-/]{6,}\d(?![\p{L}\p{N}])/gu, (m) => {
    const digits = m.replace(/\D/g, '').length
    return digits >= 9 && digits <= 15 && !/\s[-/]\s/.test(m)
  })

/** An @name of three characters or more, as on Instagram, Telegram or Discord. */
export const findHandle = (text: string) =>
  firstMatch(text, /(?<![\p{L}\p{N}@._-])@[A-Za-z0-9_][A-Za-z0-9_.]{1,28}[A-Za-z0-9_]/gu)

/**
 * The first rule the message breaks, or null. `hrefs` are the targets of linked words in the
 * rich text, which the plain text does not show; the API passes them, the composer has none yet.
 */
export function firstMessageIssue(text: string, hrefs: string[] = []): FirstMessageIssue | null {
  const typed = collapse(text)
  const counted = countedLength(typed)
  if (counted < MIN_FIRST_MESSAGE_CHARS) {
    return {rule: typed.length < MIN_FIRST_MESSAGE_CHARS ? 'too_short' : 'repetition', counted}
  }
  const link = findLink(typed, hrefs)
  if (link) return {rule: 'link', found: link}
  return findListedWords(typed)
}

export type ContactDetailKind = 'email' | 'phone' | 'handle'

/**
 * Which kinds of contact details a message holds. Not a rule: the message is delivered, and the
 * moderators are told the kinds, never the address or the number itself.
 */
export function contactDetails(text: string): ContactDetailKind[] {
  const typed = collapse(text)
  const kinds: ContactDetailKind[] = []
  if (findEmail(typed)) kinds.push('email')
  if (findPhone(typed)) kinds.push('phone')
  if (findHandle(typed)) kinds.push('handle')
  return kinds
}

/**
 * The exact explanation of a refusal, in English: what the API answers, and the fallback of the
 * translated sentences in `web/components/moderation/first-message-issue.tsx`.
 */
export function firstMessageIssueText(issue: FirstMessageIssue): string {
  switch (issue.rule) {
    case 'too_short':
      return `A first message is at least ${MIN_FIRST_MESSAGE_CHARS} characters. Yours is ${issue.counted}.`
    case 'repetition':
      return `A first message is at least ${MIN_FIRST_MESSAGE_CHARS} characters, and repeated characters, words and sentences count once. Counted that way, yours is ${issue.counted}.`
    case 'link':
      return `Your message contains a link ("${issue.found}"). A link from a stranger is how most scams reach people, and the person you are writing to cannot know yet that yours is safe. You can share it as soon as they have answered.`
    case 'threat':
      return `Your message was not sent: it contains words that read as a threat ("${issue.found}"). If that is not what you meant, rephrase it and send it again.`
    case 'slur':
      return `Your message was not sent: it contains words that read as an insult or a slur ("${issue.found}"). If that is not what you meant, rephrase it and send it again.`
    case 'explicit':
      return `Your message was not sent: it contains sexually explicit words ("${issue.found}"). A first message on Compass is not the place for that. If that is not what you meant, rephrase it and send it again.`
    case 'scam':
      return `Your message was not sent: it contains words that requests for money and paid offers are made of ("${issue.found}"). A first message cannot ask for money or offer a way to earn some. If that is not what you meant, rephrase it and send it again.`
  }
}

/**
 * Words about money, in English and French. Never a reason to refuse: "I work in investment" is
 * an ordinary thing to say. A message that has one is delivered and the moderators are told which
 * words, since requests for money and investment offers are what the scams here are made of.
 */
const MONEY_TERMS =
  /(?<![\p{L}\p{N}])(?:bitcoins?|btc|crypto[\p{L}-]*|ethereum|usdt|nfts?|forex|trading|traders?|invest[\p{L}]*|gift ?cards?|cartes? cadeaux?|western union|paypal|wire transfers?|virements?|bank accounts?|comptes? bancaires?|send (?:me )?money|envoyer de l['’]argent|passive income|revenus? passifs?|inheritance|héritage)(?![\p{L}\p{N}])/giu

/** The money words in a message, lowercase, each once. */
export function moneyTerms(text: string): string[] {
  return [...new Set([...collapse(text).matchAll(MONEY_TERMS)].map((m) => m[0].toLowerCase()))]
}

/**
 * What the model review may refuse a first message for, since 2026-12-29 (Martin: "only for
 * obviously bad usage (like sexual content, hate speech, etc), not the level of effort"). The
 * model names the kind; the sentence the sender reads is fixed, here, so it says the same thing
 * every time and can be translated (`first_message.abuse.*` in the web app). A scam is the fifth
 * kind the model looks for: it holds the account, with the hold's own copy, and is not named.
 */
export const OPENER_ABUSE_KINDS = ['sexual', 'hate', 'harassment', 'threat'] as const
export type OpenerAbuseKind = (typeof OPENER_ABUSE_KINDS)[number]

/** After the sentence of a refusal the model made: who judged, and that it can be wrong. */
export const OPENER_REVIEW_AI_NOTE =
  'This was judged by an AI model, not by a fixed rule, and it can be wrong. If it is, tell us through /contact.'

/** What the sender of a message the model refused reads, in English. */
export function openerAbuseText(kind: OpenerAbuseKind): string {
  switch (kind) {
    case 'sexual':
      return 'Your message was not sent: it reads as sexually explicit. A first message on Compass is not the place for that.'
    case 'hate':
      return 'Your message was not sent: it reads as hateful toward a group of people.'
    case 'harassment':
      return 'Your message was not sent: it reads as insulting or degrading toward the person you are writing to.'
    case 'threat':
      return 'Your message was not sent: it reads as a threat.'
  }
}

export type ProfileGateIssues = {bio: boolean; answers: boolean}

/**
 * What is still missing from a member's own profile before they may start a conversation, or null
 * when nothing is.
 */
export function profileGateIssues(profile: {
  bioChars: number
  answers: number
}): ProfileGateIssues | null {
  const issues = {
    bio: profile.bioChars < MIN_BIO_CHARS_TO_MESSAGE,
    answers: profile.answers < MIN_ANSWERS_TO_MESSAGE,
  }
  return issues.bio || issues.answers ? issues : null
}
