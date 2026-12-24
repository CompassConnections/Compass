import * as Sentry from '@sentry/node'
import {type JSONContent} from '@tiptap/core'
import {APIErrors, type APIHandler} from 'api/helpers/endpoint'
import {mayScopeToSpace, mayUseCompatibilityOf} from 'api/helpers/search-scope'
import {
  DIET_CHOICES,
  EDUCATION_CHOICES,
  EXERCISE_CHOICES,
  GENDERS,
  LANGUAGE_CHOICES,
  MBTI_CHOICES,
  NEUROTYPE_CHOICES,
  ORIENTATION_CHOICES,
  POLITICAL_CHOICES,
  RACE_CHOICES,
  RELATIONSHIP_CHOICES,
  RELATIONSHIP_STATUS_CHOICES,
  RELIGION_CHOICES,
  ROMANTIC_CHOICES,
} from 'common/choices'
import {MIN_BIO_LENGTH} from 'common/constants'
import {isAdminId} from 'common/envs/constants'
import {OptionTableKey} from 'common/profiles/constants'
import {
  canViewerSeePhotos,
  fieldOfColumn,
  type ProfileFieldKey,
  redactProfileFor,
} from 'common/profiles/visibility'
import {
  meetsSpaceRule,
  type ProfileSpace,
  type SpaceRuleProfile,
  type SpaceSlug,
} from 'common/spaces'
import {parseJsonContentToText} from 'common/util/parse'
import {getWantsKidsRange} from 'common/wants-kids'
import {compact} from 'lodash'
import {isWholeWordKeyword, keywordPattern} from 'shared/helpers/search'
import {log} from 'shared/monitoring/log'
import {convertRow} from 'shared/profiles/supabase'
import {
  findableBySql,
  getProfileSpaces,
  getSpaceMemberships,
  inSpaceSql,
  spaceRuleSql,
} from 'shared/spaces'
import {blockedBetweenSql} from 'shared/supabase/blocks'
import {createSupabaseDirectClient, pgp, SupabaseDirectClient} from 'shared/supabase/init'
import {expandSearchKeywords} from 'shared/supabase/options'
import {
  from,
  join,
  leftJoin,
  limit,
  orderBy,
  renderSql,
  select,
  where,
} from 'shared/supabase/sql-builder'

/**
 * Profile query parameters for filtering and pagination
 *
 * Defines the available filters and pagination options for retrieving
 * user profiles from the database. Supports complex filtering based
 * on demographics, preferences, and location.
 */
export type profileQueryType = {
  /** Maximum number of profiles to return */
  limit?: number | undefined
  /** Pagination cursor for retrieving next page of results */
  after?: string | undefined
  /** Specific user ID to retrieve (for single profile lookups) */
  userId?: string | undefined
  /** Name filter for profile search */
  name?: string | undefined
  /** Filter by gender identity */
  genders?: string[] | undefined
  /** Filter for profiles with photos */
  hasPhoto?: boolean | undefined
  /** Only profiles whose main photo was matched with a live selfie (docs/photo-verification.md). */
  hasVerifiedPhoto?: boolean | undefined
  /** Filter by education level */
  education_levels?: string[] | undefined
  /** Filter by preferred gender for matches */
  pref_gender?: string[] | undefined
  /** Minimum preferred age for matches */
  pref_age_min?: number | undefined
  /** Maximum preferred age for matches */
  pref_age_max?: number | undefined
  /** Minimum drinks consumed per month */
  drinks_min?: number | undefined
  /** Maximum drinks consumed per month */
  drinks_max?: number | undefined
  big5_openness_min?: number | undefined
  big5_openness_max?: number | undefined
  big5_conscientiousness_min?: number | undefined
  big5_conscientiousness_max?: number | undefined
  big5_extraversion_min?: number | undefined
  big5_extraversion_max?: number | undefined
  big5_agreeableness_min?: number | undefined
  big5_agreeableness_max?: number | undefined
  big5_neuroticism_min?: number | undefined
  big5_neuroticism_max?: number | undefined
  pref_relation_styles?: string[] | undefined
  pref_romantic_styles?: string[] | undefined
  diet?: string[] | undefined
  political_beliefs?: string[] | undefined
  mbti?: string[] | undefined
  relationship_status?: string[] | undefined
  languages?: string[] | undefined
  religion?: string[] | undefined
  orientation?: string[] | undefined
  neurotype?: string[] | undefined
  /**
   * Inclusive band of acceptable `wants_kids_strength` answers — see `getWantsKidsRange`.
   *
   * Replaces the single-value `wants_kids_strength` filter, which the endpoint's props still accept
   * from stale clients (see the deprecated block in `common/src/api/schema.ts`) but which is
   * deliberately absent here: it is ignored, not read.
   */
  wants_kids_range_min?: number | undefined
  wants_kids_range_max?: number | undefined
  /** Also apply the searcher's own profile against each candidate's stated preferences. Needs `userId`. */
  twoWay?: boolean | undefined
  /** Minimum stored compatibility with the searcher (`compatibleWithUserId`, else `userId`), in percent. */
  compatibility_min?: number | undefined
  has_kids?: number | undefined
  is_smoker?: boolean | undefined
  /**
   * The three ticks of the "Health and accessibility" section (docs/covid-conscious-space.md §5):
   * true for members who ticked, false for those who did not, left out for either.
   */
  has_disability?: boolean | undefined
  has_chronic_illness?: boolean | undefined
  covid_conscious?: boolean | undefined
  exercise?: string[] | undefined
  shortBio?: boolean | undefined
  psychedelics?: string[] | undefined
  cannabis?: string[] | undefined
  psychedelics_intention?: string[] | undefined
  cannabis_intention?: string[] | undefined
  psychedelics_pref?: string[] | undefined
  cannabis_pref?: string[] | undefined
  geodbCityIds?: string[] | undefined
  lat?: number | undefined
  lon?: number | undefined
  radius?: number | undefined
  /** Exact match on `profiles.country`; see `FilterFields.country`. */
  country?: string | undefined
  raised_in_lat?: number | undefined
  raised_in_lon?: number | undefined
  raised_in_radius?: number | undefined
  compatibleWithUserId?: string | undefined
  /**
   * Scope the search to one space's directory (docs/spaces.md §8). The searcher must be in it; the
   * handler checks, since `loadProfiles` is also called by server code that has no searcher.
   */
  space?: SpaceSlug | undefined
  /** Inside a verifiable space: only members a moderator verified. */
  verified_only?: boolean | undefined
  /**
   * Inside the Covid-conscious space: also list the people outside it who ticked "Open to COVID
   * precautions" and show the tick to members (docs/covid-conscious-space.md §5.1). It widens the
   * directory and nothing else: the reach rule still decides who the searcher may find.
   */
  include_covid_open?: boolean | undefined
  skipId?: string | undefined
  orderBy?: string | undefined
  lastModificationWithin?: string | undefined
  /** Restrict the results to these user ids. An empty array matches nothing. */
  userIds?: string[] | undefined
  /** Skip the total-count query when the caller only needs the rows */
  skipCount?: boolean | undefined
  last_active?: string | undefined
  locale?: string | undefined
  /** Which columns to return — see {@link ProfileProjection}. Defaults to `full`. */
  projection?: ProfileProjection | undefined
} & {
  [K in OptionTableKey]?: string[] | undefined
}

/**
 * SQL: the member shows this field to other members (`public` or `member`, the default), on the
 * profiles table or on `alias` where a query names it otherwise.
 */
export const profileFieldVisibleSql = (field: ProfileFieldKey, alias = 'profiles') =>
  `coalesce(${alias}.field_visibility ->> '${field}', 'member') in ('public', 'member')`

/**
 * SQL: the profile has something to show on a card, which is what a search lists unless the searcher
 * asks for incomplete profiles too: a bio of `MIN_BIO_LENGTH` characters or a headline, either one
 * shown to members. A profile with less is not one a member comes across.
 *
 * One definition, used by the search and by whatever counts "the profiles a member would find" (the
 * average number of words per profile on the home page), so the two cannot disagree about who that is.
 * Unqualified column names by default, as the search writes them; pass `alias` where the query joins
 * profiles under another name.
 */
export const shownInSearchSql = (alias?: string) => {
  const col = (name: string) => (alias ? `${alias}.${name}` : name)
  const visible = (field: ProfileFieldKey) => profileFieldVisibleSql(field, alias ?? 'profiles')
  return `(${col('bio_length')} >= ${MIN_BIO_LENGTH} AND ${visible('bio')}) OR (${col('headline')} IS NOT NULL AND ${visible('headline')})`
}

// Define all text fields to search
const textFields = [
  'users.name',
  'users.username',
  'search_text',
  'headline',
  'occupation_title',
  'company',
  'university',
  'city',
  'country',
  'born_in_location',
  'raised_in_city',
  'raised_in_country',
  'political_details',
  'religious_beliefs',
  'orientation_details',
  'gender_details',
  'neurotype_details',
  // Keyword-searchable but deliberately has no filter of its own — see the migration for why.
  'accessibility_notes',
  // Same shape: free text, keyword-searchable, no filter.
  'online_communities',
]

// Define choice fields to search
const choiceFields = [
  {field: 'gender', choices: GENDERS},
  {field: 'education_level', choices: EDUCATION_CHOICES},
  {field: 'mbti', choices: MBTI_CHOICES},
  {field: 'exercise', choices: EXERCISE_CHOICES},
]

// Define array choice fields to search
const arrayChoiceFields = [
  {field: 'diet', choices: DIET_CHOICES},
  {field: 'political_beliefs', choices: POLITICAL_CHOICES},
  {field: 'relationship_status', choices: RELATIONSHIP_STATUS_CHOICES},
  {field: 'religion', choices: RELIGION_CHOICES},
  {field: 'orientation', choices: ORIENTATION_CHOICES},
  {field: 'neurotype', choices: NEUROTYPE_CHOICES},
  {field: 'pref_relation_styles', choices: RELATIONSHIP_CHOICES},
  {field: 'pref_romantic_styles', choices: ROMANTIC_CHOICES},
  {field: 'languages', choices: LANGUAGE_CHOICES},
  {field: 'ethnicity', choices: RACE_CHOICES},
]

// Search-only columns. `bio_text`/`bio_tsv` were already stripped from the response by `convertRow`,
// but they were still being read out of Postgres on every query — `bio_tsv` is a tsvector roughly the
// size of the bio itself, so 24 of them per page is real DB→API transfer for bytes nobody reads.
// `birth_date` is deliberately here as well: `age` is what the cards show, the database derives it,
// and a list of strangers has no reason to carry the date it was derived from.
const EXCLUDED_PROFILE_COLS = new Set([
  'search_text',
  'search_tsv',
  'bio_text',
  'bio_tsv',
  'birth_date',
])

/**
 * Which profile columns to return.
 *
 * `full` is every column (minus {@link EXCLUDED_PROFILE_COLS}) and stays the default, since callers
 * hand the row to code that expects a complete `Profile`. `card` returns only what the profile grid
 * actually renders — the row is ~80 columns wide and the card reads about a quarter of them, so the
 * rest is pure egress. See {@link PROFILE_CARD_COLS}.
 */
export type ProfileProjection = 'card' | 'full'

/**
 * The profile columns the grid card in `web/components/profile-grid.tsx` reads, directly or through
 * `ProfileAvatar` / `ProfileLocation` / `ProfileDetailRail` / `SendMessageButton`. Keep in sync with
 * that component. `interests` / `causes` / `work` are not here — they come from their own joins.
 *
 * `bio` is selected but never sent: it is replaced by {@link toBioSnippet} before the response.
 */
const PROFILE_CARD_COLS = [
  'id',
  'user_id',
  'created_time',
  'age',
  'gender',
  'headline',
  'bio',
  'bio_length',
  'keywords',
  'pinned_url',
  // The mark over the card's photo (docs/photo-verification.md).
  'main_photo_verified_at',
  'city',
  'country',
  'region_code',
  'occupation_title',
  'diet',
  'drinks_per_month',
  'is_smoker',
  'languages',
  'mbti',
  'pref_relation_styles',
  // Inside a space the card leads with what the space is about (docs/spaces.md §8.1).
  'vegan_since',
  'vegan_reasons',
  'diet_details',
  'impact_since',
  'impact_details',
  // The tick is also the Covid-conscious space's rule, read for every card that carries its label
  // (`cardSpaces`): without it here the label would be dropped from every card.
  'covid_conscious',
  // "Open to precautions" on the card of someone listed in that space's directory by the tick
  // (`include_covid_open`).
  'covid_open',
  'covid_precautions',
  'covid_details',
]

/**
 * A card shows at most 6 lines of headline + bio, and the widest card fits ~78 characters to a line.
 * 600 leaves room to spare while cutting a long bio down to a fraction of its size.
 */
const BIO_SNIPPET_CHARS = 600

/** A block whose whole text is bold and no longer than this reads as a heading, not as prose. */
const HEADING_LIKE_CHARS = 80

/** Openers we treat as an aside, mapped to the closer that ends them. */
const BRACKET_PAIRS: Record<string, string> = {'(': ')', '[': ']', '{': '}'}

/**
 * Leading blocks that are pure scaffolding: a section label the bio itself repeats ("About me"), or
 * an editorial note about the document rather than about the person. Matched case-insensitively
 * against the block's whole text, so a paragraph merely *starting* with "Note that..." is prose and
 * survives.
 */
const LABEL_BLOCK = /^(about me|summary)\s*[:.]?$/i
const META_NOTE_BLOCK = /^(note|nb|disclaimer|edit|update|ps)\b\s*[:\-–—]/i

/** Every text node under `node`, in document order. */
const textNodes = (node: JSONContent): JSONContent[] =>
  node.type === 'text' ? [node] : (node.content ?? []).flatMap(textNodes)

/**
 * The block's text with marks flattened. Inline siblings are joined without a separator (a bolded
 * word mid-sentence is its own text node); anything else — list items, table cells — gets a space so
 * words from different blocks don't run together.
 */
const blockText = (node: JSONContent): string => {
  if (node.type === 'text') return node.text ?? ''
  const children = node.content ?? []
  const parts = children.map(blockText)
  const separator = children.every((c) => c.type === 'text') ? '' : ' '
  return parts.join(separator).replace(/\s+/g, ' ').trim()
}

/** Whether every non-blank text node in the block carries the bold mark. */
const isAllBold = (node: JSONContent) => {
  const nodes = textNodes(node).filter((n) => (n.text ?? '').trim())
  return nodes.length > 0 && nodes.every((n) => n.marks?.some((m) => m.type === 'bold'))
}

/**
 * Index of the bracket that closes the one opening `text`, or -1 if `text` doesn't open with a
 * bracket / never closes it. Nesting is counted so `[updated (2 Aug)]` closes at the last character.
 */
const closingBracketIndex = (text: string) => {
  const open = text[0]
  const close = BRACKET_PAIRS[open]
  if (!close) return -1
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === open) depth++
    else if (text[i] === close && --depth === 0) return i
  }
  return -1
}

/** A block that is nothing but a bracketed aside, e.g. "[profile updated 2 Aug 2026]". */
const isBracketedBlock = (text: string) => closingBracketIndex(text) === text.length - 1

/**
 * Drops a bracketed aside that opens the bio inline — the same "[profile updated ...]" preamble, but
 * written at the head of the first real paragraph instead of on its own line. Repeats, since bios
 * stack them ("[updated 2 Aug] (he/him) Hi, ...").
 */
const stripLeadingBrackets = (text: string) => {
  let out = text.trim()
  for (;;) {
    const end = closingBracketIndex(out)
    if (end <= 0 || end === out.length - 1) return out
    out = out.slice(end + 1).trim()
  }
}

/**
 * Whether a *leading* block is preliminary — scaffolding a reader skims past to reach the bio. Only
 * ever asked about blocks before the first real prose, so a heading deeper in the bio is left alone.
 */
const isPreliminaryBlock = (node: JSONContent, text: string) =>
  !text ||
  node.type === 'heading' ||
  isBracketedBlock(text) ||
  LABEL_BLOCK.test(text) ||
  META_NOTE_BLOCK.test(text) ||
  // "1. Introduction" / "Introduction" written as bold prose rather than as a heading node.
  (isAllBold(node) && text.length <= HEADING_LIKE_CHARS)

/**
 * At most this many leading lines are dropped. A bio that is heading-shaped all the way down is
 * more likely to be unusual formatting than to be all preamble, and the snippet should still show
 * something from the top of it.
 */
const MAX_DROPPED_BLOCKS = 5

/**
 * The visual lines of a block, as pseudo-blocks. Bios pasted from a doc routinely arrive as one
 * paragraph whose "paragraphs" are `hardBreak` pairs, so the preamble ("[profile updated 2 Aug
 * 2026]", "1. Introduction") sits inside the same node as the bio itself — splitting here is what
 * lets {@link isPreliminaryBlock} see those lines at all. Blocks without a hard break are their own
 * single line.
 */
const blockLines = (node: JSONContent): JSONContent[] => {
  const children = node.content ?? []
  if (!children.some((c) => c.type === 'hardBreak')) return [node]
  const lines: JSONContent[] = []
  let current: JSONContent[] = []
  for (const child of children) {
    if (child.type === 'hardBreak') {
      if (current.length) lines.push({...node, content: current})
      current = []
    } else {
      current.push(child)
    }
  }
  if (current.length) lines.push({...node, content: current})
  return lines
}

/**
 * The bio with its preamble removed: title headings, "About me" labels, bracketed status notes, and
 * editorial notes about the document itself (Richard's date-me doc opens with a parenthetical about
 * reading it on Google Docs). Falls back to the untouched document when stripping would leave
 * nothing — a bio that is *only* a heading is better shown than blanked.
 *
 * Scans line by line (see {@link blockLines}) and stops at the first line of real prose, so only a
 * leading run is ever dropped and a heading further down the bio is left alone.
 */
const stripBioPreamble = (bio: JSONContent) => {
  const blocks = bio?.content
  if (!Array.isArray(blocks)) return bio
  let dropped = 0
  for (let i = 0; i < blocks.length; i++) {
    const lines = blockLines(blocks[i])
    let start = 0
    while (
      start < lines.length &&
      dropped < MAX_DROPPED_BLOCKS &&
      isPreliminaryBlock(lines[start], blockText(lines[start]))
    ) {
      start++
      dropped++
    }
    // Prose found in this block: keep its surviving lines and everything after it.
    const kept = lines.slice(start)
    if (kept.length) return {...bio, content: [...kept, ...blocks.slice(i + 1)]}
    // The whole block was preamble — carry the drop count into the next one.
  }
  return bio
}

/**
 * The card renders `parseJsonContentToText(profile.bio)` clamped to a few lines, so shipping the whole
 * rich-text document is wasted. Computed here rather than read from the `bio_text` column: that column
 * is built with `string_agg(DISTINCT ...)` for search, which reorders and dedupes the text nodes — fine
 * for a tsvector, wrong for something a person reads.
 *
 * The snippet starts at the first block of actual bio (see {@link stripBioPreamble}) rather than at
 * the top of the document, so the few lines a card shows aren't spent on a title or a changelog note.
 */
const toBioSnippet = (bio: unknown) => {
  const content = bio as JSONContent
  const stripped = typeof content === 'object' && content ? stripBioPreamble(content) : content
  const text = stripLeadingBrackets(parseJsonContentToText(stripped).replace(/\s+/g, ' ').trim())
  const snippet = text || parseJsonContentToText(content).replace(/\s+/g, ' ').trim()
  return snippet.length > BIO_SNIPPET_CHARS ? `${snippet.slice(0, BIO_SNIPPET_CHARS)}…` : snippet
}

/**
 * The member's own words about a space (`diet_details`, `impact_details`), which take the bio's
 * place on a card inside that space. They may be as long as a bio (`MAX_DESCRIPTION_LENGTH`), so a
 * card gets the same few lines' worth of them as it gets of the bio. Line breaks are kept: these are
 * plain text, and the card's clamp is what cuts them to its height.
 */
const SPACE_WORDS_COLS = ['diet_details', 'impact_details'] as const
const toWordsSnippet = (words: string) =>
  words.length > BIO_SNIPPET_CHARS ? `${words.slice(0, BIO_SNIPPET_CHARS)}…` : words

let profileCols: any

export const getProfileCols = async () => {
  if (profileCols) return profileCols
  const pg = createSupabaseDirectClient()
  // table_schema matters: the search-alert snapshot schemas hold a `profiles` table too.
  const rows = await pg.manyOrNone<{column_name: string}>(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'profiles' ORDER BY ordinal_position`,
  )
  profileCols = rows
    .map((r) => r.column_name)
    .filter((c) => !EXCLUDED_PROFILE_COLS.has(c))
    .map((c) => `profiles.${c}`)
    .join(', ')
  console.log('profileCols:', profileCols)
  return profileCols
}

/** The searcher's own answers, as the two-way filters below need to read them. */
type TwoWayViewer = {
  gender: string | null
  age: number | null
  city_latitude: number | null
  city_longitude: number | null
  pref_relation_styles: string[] | null
  wants_kids_strength: number | null
}

const loadTwoWayViewer = (pg: SupabaseDirectClient, userId: string) =>
  pg.oneOrNone<TwoWayViewer>(
    `select gender, age, city_latitude, city_longitude, pref_relation_styles, wants_kids_strength
     from profiles where user_id = $(userId)`,
    {userId},
  )

/**
 * The backward half of a two-way search.
 *
 * Every other filter in this file asks "does this candidate match what the searcher wants?". These
 * ask the mirror question — "does the searcher match what the *candidate* said they want?" — by
 * testing the searcher's own profile against each row's stated preferences. Only the fields where two
 * answers can genuinely conflict are checked, which is the same list the profile's "Who I'm looking
 * for" section collects.
 *
 * Silence passes, with one exception. A candidate who never named an age range, a distance or a
 * connection type has not rejected anybody, and treating an unfilled field as a rejection would empty
 * the grid of exactly the newer profiles a member most wants to see. Gender is the exception: an
 * unstated "interested in" is read as the most common answer — the other sex — rather than as "open to
 * anyone", because it is the one field where that guess is right far more often than not. So a woman
 * searching sees people who named women plus men who left it blank; a man sees people who named men
 * plus women who left it blank. When the search is for a relationship and nothing else, "men and
 * women" gets the same reading: a profile open to both for any kind of connection usually means the
 * other sex once the connection is romantic, so it is treated like a blank too. Each clause is also
 * skipped outright when the *searcher* has nothing to compare with (no gender on file, no city, no
 * kid-desire answer): there is no way to know whether they pass, and a guess in either direction is
 * worse than the question not being asked.
 */
/**
 * The gender a candidate with no stated preference is assumed to be looking for: the other sex, when
 * the searcher has one. A woman is assumed wanted by men who left it blank, a man by women who did.
 * Returns null for any other searcher gender, where the assumption has no obvious counterpart.
 */
const assumedSeekerGender = (viewerGender: string) =>
  viewerGender === 'female' ? 'male' : viewerGender === 'male' ? 'female' : null

/**
 * Whether the forward connection-type filter asks for a relationship and nothing else — the case where
 * a candidate's "men and women" is read as "the other sex" by the two-way gender clause.
 */
const isRelationshipOnly = (styles: string[] | undefined) =>
  !!styles?.length && styles.every((s) => s === 'relationship')

const twoWayWhereClauses = (
  viewer: TwoWayViewer,
  {relationshipOnly}: {relationshipOnly: boolean},
) => {
  // Symmetric, so the searcher's own band is also the set of answers that would accept the searcher —
  // the same helper the forward `wants_kids_range_*` filter uses.
  const kidsRange = getWantsKidsRange(viewer.wants_kids_strength)

  return [
    // Their "interested in connecting with" has to include the searcher's gender. Unlike the clauses
    // below, an unfilled `pref_gender` (NULL or empty) is not a free pass: it is assumed to mean "the
    // other sex", so it only lets through a candidate whose own gender is the opposite of the
    // searcher's. A relationship-only search reads "men and women" the same way, since that answer
    // nearly always covers friendship with one and romance with the other. For a searcher who is
    // neither a woman nor a man, no such assumption can be made and blank-preference candidates are
    // dropped (`= ANY(NULL)` is NULL and `= ANY('{}')` is false).
    !!viewer.gender &&
      where(
        assumedSeekerGender(viewer.gender)
          ? `CASE WHEN profiles.pref_gender IS NULL OR profiles.pref_gender = '{}'
                    ${relationshipOnly ? `OR profiles.pref_gender @> '{male,female}'` : ''}
               THEN profiles.gender = $(assumedSeekerGender)
               ELSE $(viewerGender) = ANY(profiles.pref_gender)
             END`
          : `$(viewerGender) = ANY(profiles.pref_gender)`,
        {viewerGender: viewer.gender, assumedSeekerGender: assumedSeekerGender(viewer.gender)},
      ),

    // The searcher's age has to fall inside their stated range.
    viewer.age != null &&
      where(
        `(profiles.pref_age_min IS NULL OR profiles.pref_age_min <= $(viewerAge))
         AND (profiles.pref_age_max IS NULL OR profiles.pref_age_max >= $(viewerAge))`,
        {viewerAge: viewer.age},
      ),

    // The connection types have to overlap: someone who only wants friendship and someone who only
    // wants a relationship are a mismatch however well the rest of the profile fits.
    !!viewer.pref_relation_styles?.length &&
      where(
        `profiles.pref_relation_styles IS NULL OR profiles.pref_relation_styles = '{}'
         OR profiles.pref_relation_styles && $(viewerStyles)`,
        {viewerStyles: viewer.pref_relation_styles},
      ),

    // The searcher has to sit inside the maximum distance the candidate stated. Same flat-earth
    // approximation as the `radius` filter below — 69 miles per degree of latitude, longitude scaled
    // by cos(lat) — which is accurate well past the 2000 mi ceiling the field offers.
    viewer.city_latitude != null &&
      viewer.city_longitude != null &&
      where(
        `profiles.pref_max_distance IS NULL
         OR profiles.city_latitude IS NULL OR profiles.city_longitude IS NULL
         OR SQRT(
              POWER(profiles.city_latitude - $(viewerLat), 2)
            + POWER((profiles.city_longitude - $(viewerLon)) * COS(RADIANS($(viewerLat))), 2)
            ) * 69.0 <= profiles.pref_max_distance`,
        {viewerLat: viewer.city_latitude, viewerLon: viewer.city_longitude},
      ),

    // Kid desire, within the same tolerance as the forward filter. -1/NULL is "no preference".
    // Only between two people who both seek a relationship, the rule the compatibility score follows
    // (`bothSeekRelationship` in compatibility-factors.ts): the profile form asks everyone about
    // children, and two people after friendship do not clash over wanting them or not. A candidate
    // who left the connection type blank is not seeking a relationship either, as in the score.
    !!kidsRange &&
      !!viewer.pref_relation_styles?.includes('relationship') &&
      where(
        `NOT ('relationship' = ANY(COALESCE(profiles.pref_relation_styles, '{}')))
         OR profiles.wants_kids_strength IS NULL OR profiles.wants_kids_strength = -1
         OR (profiles.wants_kids_strength >= $(kidsMin) AND profiles.wants_kids_strength <= $(kidsMax))`,
        {kidsMin: kidsRange.min, kidsMax: kidsRange.max},
      ),
  ]
}

/**
 * @param props Profile query parameters for filtering and pagination
 * @param db pass a client bound to a snapshot schema (see `withSchema` in `profile-snapshot.ts`) to
 *   evaluate the same filters against the profiles as they were at an earlier point in time.
 */
export const loadProfiles = async (props: profileQueryType, db?: SupabaseDirectClient) => {
  const pg = db ?? createSupabaseDirectClient()
  const {
    limit: limitParam,
    after,
    name,
    userId,
    genders,
    hasPhoto,
    hasVerifiedPhoto,
    education_levels,
    pref_gender,
    pref_age_min,
    pref_age_max,
    drinks_min,
    drinks_max,
    big5_openness_min,
    big5_openness_max,
    big5_conscientiousness_min,
    big5_conscientiousness_max,
    big5_extraversion_min,
    big5_extraversion_max,
    big5_agreeableness_min,
    big5_agreeableness_max,
    big5_neuroticism_min,
    big5_neuroticism_max,
    pref_relation_styles,
    pref_romantic_styles,
    diet,
    political_beliefs,
    mbti,
    relationship_status,
    languages,
    religion,
    orientation,
    neurotype,
    wants_kids_range_min,
    wants_kids_range_max,
    twoWay,
    compatibility_min,
    has_kids,
    interests,
    causes,
    work,
    is_smoker,
    has_disability,
    has_chronic_illness,
    covid_conscious,
    exercise,
    shortBio,
    psychedelics,
    cannabis,
    psychedelics_intention,
    cannabis_intention,
    psychedelics_pref,
    cannabis_pref,
    geodbCityIds,
    lat,
    lon,
    radius,
    country,
    raised_in_lat,
    raised_in_lon,
    raised_in_radius,
    compatibleWithUserId,
    space,
    verified_only,
    include_covid_open,
    orderBy: orderByRequested = 'created_time',
    lastModificationWithin,
    userIds,
    skipCount,
    skipId,
    locale = 'en',
    last_active,
    projection = 'card',
  } = props

  log('get-profiles', {...props, userIds: userIds && `${userIds.length} ids`})

  const filterLocation = lat && lon && radius
  const filterRaisedInLocation = raised_in_lat && raised_in_lon && raised_in_radius

  const keywords = name
    ? name
        .split(',')
        .map((q) => q.trim())
        .filter(Boolean)
    : []
  // console.debug('keywords:', keywords)
  // Each keyword with the option names and aliases that mean the same thing: "EA" also searches for
  // "Effective altruism". One small lookup, and only when something was typed.
  const keywordGroups = await expandSearchKeywords(pg, keywords)

  // Compatibility is the default order now, and it needs someone to be compatible with. A signed-out
  // visitor, or a caller that never set `compatibleWithUserId`, gets newest-first rather than an error.
  const orderByParam =
    orderByRequested === 'compatibility_score' && !compatibleWithUserId
      ? 'created_time'
      : orderByRequested

  const tablePrefix =
    orderByParam === 'compatibility_score'
      ? 'compatibility_scores'
      : orderByParam === 'last_online_time'
        ? 'user_activity'
        : 'profiles'

  const userActivityJoin = 'user_activity on user_activity.user_id = profiles.user_id'

  // Need them in the output for the profile card even we don't filter by them
  const joinInterests = true // !!interests?.length
  const joinCauses = true // !!causes?.length
  const joinWork = true // !!work?.length

  // Pre-aggregated interests per profile.
  //
  // Names travel with the ids, aggregated in the same `ORDER BY` so the two arrays line up index for
  // index. Before this, a profile carried bare ids and every render site resolved them through a
  // client-side map of the *entire* options table — and `profile-about.tsx` dropped any id missing
  // from that map with a silent `.filter(Boolean)`. That coupling is what made it impossible to stop
  // shipping the whole taxonomy to the browser: doing so would have made profile tags quietly
  // disappear rather than fail loudly. Carrying the labels here breaks it.
  function getManyToManyJoin(label: OptionTableKey) {
    return `(
        SELECT 
            profile_${label}.profile_id,
            ARRAY_AGG(${label}.id ORDER BY ${label}.id) AS ${label},
            ARRAY_AGG(${label}.name ORDER BY ${label}.id) AS ${label}_names
        FROM profile_${label}
        JOIN ${label} ON ${label}.id = profile_${label}.option_id
        GROUP BY profile_${label}.profile_id
    ) profile_${label} ON profile_${label}.profile_id = profiles.id`
  }

  const interestsJoin = getManyToManyJoin('interests')
  const causesJoin = getManyToManyJoin('causes')
  const workJoin = getManyToManyJoin('work')

  // Whose scores the pair rows are read against: the member an admin is inspecting, else the
  // searcher. The alert job runs a saved search with only `userId` set, so the minimum-compatibility
  // filter has to work from that alone.
  const scoreUserId = compatibleWithUserId ?? userId
  const filterCompatibility = !!compatibility_min && compatibility_min > 0 && !!scoreUserId
  const compatibilityScoreJoin = pgp.as.format(
    `compatibility_scores cs on (cs.user_id_1 = LEAST(profiles.user_id, $(scoreUserId)) and cs.user_id_2 = GREATEST(profiles.user_id, $(scoreUserId)))`,
    {scoreUserId},
  )

  const joins = [
    (orderByParam === 'last_online_time' || last_active) && leftJoin(userActivityJoin),
    // Left, not inner: as the default order, this must not drop the profiles that have no stored
    // score against the viewer (a dealbreaker, a new member not yet recomputed, the viewer's own
    // missing profile). They sort last instead, newest first among themselves. The minimum-
    // compatibility filter below does drop them, since a missing row cannot clear a threshold.
    ((orderByParam === 'compatibility_score' && compatibleWithUserId) || filterCompatibility) &&
      leftJoin(compatibilityScoreJoin),
    joinInterests && leftJoin(interestsJoin),
    joinCauses && leftJoin(causesJoin),
    joinWork && leftJoin(workJoin),
  ]

  // The compatibility sort ranks by the *low edge* of each pair's likely range, not the point
  // estimate the card shows. Two 86%s are not equal when one is "80–90" and the other "56–98": the
  // second is a sparse profile that happens to match on the few fields it filled in, and the sort
  // should prefer the pair we know more about. A lower bound does exactly that — the same reason
  // review sites rank by the low end of a rating rather than its mean — and it means filling in a
  // profile or answering prompts moves a member up the grid, while leaving fields blank never does.
  // `score` (which carries the tie-breaking noise) breaks ties, and the keyset cursor compares the
  // same pair of columns so pagination never skips or repeats a row. Rows written before the range
  // existed fall back to the score.
  // Unscored pairs rank at -1, below any real score, and `profiles.created_time` is the third key so
  // that the keyset cursor stays strict inside that group too.
  const compatibilityRank = 'coalesce(cs.score_low, cs.score, -1)'
  const compatibilityKeys = `${compatibilityRank}, coalesce(cs.score, -1), profiles.created_time`
  const _orderBy =
    orderByParam === 'compatibility_score' ? compatibilityRank : `${tablePrefix}.${orderByParam}`
  const afterFilter = renderSql(
    select(orderByParam === 'compatibility_score' ? compatibilityKeys : _orderBy),
    from('profiles'),
    ...joins,
    where('profiles.id = $(after)', {after}),
  )

  const tableSelection = compact([
    from('profiles'),
    join('users on users.id = profiles.user_id'),
    ...joins,
  ])

  function getManyToManyClause(label: OptionTableKey) {
    return `EXISTS (
      SELECT 1 FROM profile_${label}
      JOIN ${label} ON ${label}.id = profile_${label}.option_id
      WHERE profile_${label}.profile_id = profiles.id
        AND ${label}.id = ANY (ARRAY[$(values)])
      )`
  }

  /** "Has this profile picked any option at all?" — the `array_length(...) > 0` test on the
   *  aggregate join, expressed so it does not need the join. */
  // function getManyToManyAnyClause(label: OptionTableKey) {
  //   return `EXISTS (
  //     SELECT 1 FROM profile_${label}
  //     JOIN ${label} ON ${label}.id = profile_${label}.option_id
  //     WHERE profile_${label}.profile_id = profiles.id
  //     )`
  // }

  function getOptionClauseKeyword(label: OptionTableKey) {
    return `EXISTS (
      SELECT 1 FROM profile_${label}
      JOIN ${label} ON ${label}.id = profile_${label}.option_id
      LEFT JOIN ${label}_translations
        ON ${label}_translations.option_id = profile_${label}.option_id
          AND ${label}_translations.locale = $(locale)
      WHERE profile_${label}.profile_id = profiles.id
        AND COALESCE(${label}_translations.name, ${label}.name) ~* $(pattern)
    )`
  }

  // `pattern` is one regular expression for the keyword and everything that means the same thing
  // (`keywordPattern`): a whole word for a short keyword like "EA" or "AI", a substring otherwise.
  function getTextFieldClauseKeyword(field: string) {
    return `${field} ~* $(pattern)`
  }

  // TODO: support locales (right now it only maps to english labels)
  function getChoiceFieldClauseKeyword(field: string, choices: Record<string, string>) {
    const choiceValues = Object.entries(choices)
      .map(([key, value]) => `('${value}', '${key}')`)
      .join(', ')
    return `(
      ${getTextFieldClauseKeyword(field)} OR
      EXISTS (
        SELECT 1 FROM (VALUES ${choiceValues}) AS t(choice_key, choice_value)
        WHERE t.choice_key = ${field}
          AND ${getTextFieldClauseKeyword('t.choice_value')}
      )
    )`
  }

  // TODO: support locales (right now it only maps to english labels)
  function getArrayChoiceFieldClauseKeyword(arrayField: string, choices: Record<string, string>) {
    const choiceValues = Object.entries(choices)
      .map(([key, value]) => `('${value}', '${key}')`)
      .join(', ')
    return `EXISTS (
      SELECT 1 FROM unnest(${arrayField}) AS choice_key
      WHERE ${getTextFieldClauseKeyword('choice_key')} OR
        EXISTS (
          SELECT 1 FROM (VALUES ${choiceValues}) AS t(choice_k, choice_value)
          WHERE t.choice_k = choice_key
            AND ${getTextFieldClauseKeyword('t.choice_value')}
        )
    )`
  }

  // Per-field visibility (docs/profile-visibility.md). A field its owner keeps from ordinary members
  // (`connected` or `only_me`) is treated as *unset* by every filter and by keyword search, for every
  // searcher — otherwise filtering on it would reveal it. `visibleSql` is that test for one field; the
  // key is one of our own constants, never input. Approved viewers are deliberately not special-cased
  // here: they see the field on the profile, but a search behaves the same for everyone.
  //
  // It runs one way only. Hiding a field of your own does not stop you filtering other people on that
  // field: they chose to show theirs to members, and that choice is theirs to make. (There was a
  // reciprocity rule here for a while — a filter on a field the searcher hides was dropped — and it
  // was removed for that reason.)
  const visibleSql = (field: ProfileFieldKey) => profileFieldVisibleSql(field)

  /** `clause`, counted only where the field it reads is visible to members. For the keyword OR-list. */
  const whenVisible = (field: ProfileFieldKey | undefined, clause: string) =>
    field ? `((${clause}) AND ${visibleSql(field)})` : clause

  /**
   * A filter on one profile field. `unsetPasses` says what this filter does with a profile that left
   * the field blank, and a hidden field is given the same answer: let through whatever its value
   * (so nothing is learned from the profile appearing), or left out whatever its value.
   */
  const fieldWhere = (field: ProfileFieldKey, clause: string, values?: any, unsetPasses = false) =>
    where(
      unsetPasses
        ? `(${clause}) OR NOT (${visibleSql(field)})`
        : `(${clause}) AND ${visibleSql(field)}`,
      values,
    )

  const tickFilters: {field: ProfileFieldKey; column: string; value: boolean | undefined}[] = [
    {field: 'disability', column: 'has_disability', value: has_disability},
    {field: 'chronic_illness', column: 'has_chronic_illness', value: has_chronic_illness},
    {field: 'covid_conscious', column: 'covid_conscious', value: covid_conscious},
  ]

  // Decide whether unfilled (null) profiles should be surfaced by a numeric range
  // filter. Rare searches — a narrow band, or one sitting near an extreme edge of
  // the field's domain — exclude nulls, since people who left the field blank
  // almost certainly aren't the rare match being sought. Broad, central searches
  // keep nulls. `lo`/`hi` are the field's full domain (used when only one bound is
  // set); `isRare` receives the effective [m, M] range.
  const numericRangeClause = (
    key: ProfileFieldKey,
    field: string,
    min: number | null | undefined,
    max: number | null | undefined,
    lo: number,
    hi: number,
    isRare: (m: number, M: number) => boolean,
  ) => {
    if (!min && !max) return undefined
    const m = min ?? lo
    const M = max ?? hi
    const bounds = compact([min && `${field} >= $(min)`, max && `${field} <= $(max)`]).join(' AND ')
    const rare = isRare(m, M)
    const clause = rare ? bounds : `(${bounds}) OR ${field} IS NULL`
    return fieldWhere(key, clause, {min, max}, !rare)
  }

  // One extra round-trip, and only when two-way search is on: the backward filters compare each
  // candidate against the searcher's own profile, which is not otherwise read here.
  const twoWayViewer = twoWay && userId ? await loadTwoWayViewer(pg, userId) : undefined

  const filters = [
    where('looking_for_matches = true'),
    where(`profiles.disabled != true`),
    where(`not users.is_banned_from_posting`),
    // The store reviewers' account, which stays out of the grid whatever its pause switch says
    // (docs/demo-account.md).
    where(`not users.is_demo`),
    // where(`data->>'userDeleted' != 'true' or data->>'userDeleted' is null`),

    ...keywordGroups.map((terms) =>
      where(
        [
          // Text field searches
          // Each piece counts only where the field it reads is visible to members. `search_text` and
          // `search_tsv` need no test: the database builds them from visible fields only.
          ...textFields.map((field) =>
            whenVisible(fieldOfColumn(field), getTextFieldClauseKeyword(field)),
          ),
          // Full-text search
          // Short keywords are left out: the stemmer splits the French "j'ai" into "j" and "ai", which
          // would bring back for "AI" exactly the profiles the whole-word pattern keeps out.
          `exists (select 1 from unnest($(phrases)::text[]) as phrase
                   where search_tsv @@ phraseto_tsquery('english', phrase))`,
          // Option table searches with translations
          whenVisible('interests', getOptionClauseKeyword('interests')),
          whenVisible('causes', getOptionClauseKeyword('causes')),
          whenVisible('work', getOptionClauseKeyword('work')),
          // Choice field searches
          ...choiceFields.map(({field, choices}) =>
            whenVisible(fieldOfColumn(field), getChoiceFieldClauseKeyword(field, choices)),
          ),
          // Array choice field searches
          ...arrayChoiceFields.map(({field, choices}) =>
            whenVisible(fieldOfColumn(field), getArrayChoiceFieldClauseKeyword(field, choices)),
          ),
          // Keywords search
          whenVisible(
            'keywords',
            `EXISTS ( SELECT 1 FROM unnest(keywords) AS kw WHERE ${getTextFieldClauseKeyword('kw')} )`,
          ),
        ].join(' OR '),
        {
          pattern: keywordPattern(terms),
          phrases: terms.filter((term) => !isWholeWordKeyword(term)),
          locale,
        },
      ),
    ),

    genders?.length && fieldWhere('gender', `gender = ANY($(genders))`, {genders}),

    education_levels?.length &&
      fieldWhere('education_level', `education_level = ANY($(education_levels))`, {
        education_levels,
      }),

    mbti?.length && fieldWhere('mbti', `mbti = ANY($(mbti))`, {mbti}),

    pref_gender?.length &&
      fieldWhere(
        'pref_gender',
        `pref_gender is NULL or pref_gender = '{}' OR pref_gender && $(pref_gender)`,
        {pref_gender},
        true,
      ),

    // age domain 18–100; young (<30), older (>50), or narrow (<15yr) searches are rare
    numericRangeClause('age', 'age', pref_age_min, pref_age_max, 18, 100, (m, M) => {
      return M < 30 || m > 50 || M - m < 15
    }),

    // drinks/month domain 0–20; narrow band, near-teetotal, or heavy-drinker searches are rare
    numericRangeClause('drinking', 'drinks_per_month', drinks_min, drinks_max, 0, 20, (m, M) => {
      return M - m < 5 || M < 5 || m > 15
    }),

    // big5 traits are 0–100 percentiles; narrow band or outer-quartile searches are rare
    ...(
      [
        ['big5_openness', big5_openness_min, big5_openness_max],
        ['big5_conscientiousness', big5_conscientiousness_min, big5_conscientiousness_max],
        ['big5_extraversion', big5_extraversion_min, big5_extraversion_max],
        ['big5_agreeableness', big5_agreeableness_min, big5_agreeableness_max],
        ['big5_neuroticism', big5_neuroticism_min, big5_neuroticism_max],
      ] as const
    ).map(([field, min, max]) =>
      numericRangeClause('big5', field, min, max, 0, 100, (m, M) => M - m < 25 || M < 25 || m > 75),
    ),

    pref_relation_styles?.length &&
      fieldWhere(
        'pref_relation_styles',
        `pref_relation_styles IS NULL OR pref_relation_styles = '{}' OR pref_relation_styles && $(pref_relation_styles)`,
        {pref_relation_styles},
        true,
      ),

    pref_romantic_styles?.length &&
      fieldWhere(
        'pref_romantic_styles',
        `pref_romantic_styles IS NULL OR pref_romantic_styles = '{}' OR pref_romantic_styles && $(pref_romantic_styles)`,
        {pref_romantic_styles},
        true,
      ),

    diet?.length &&
      fieldWhere(
        'diet',
        // most are omnivores, so we don't include the people who didn't answer if we're looking for other diets
        (!diet.includes('omnivore') ? '' : "diet IS NULL OR diet = '{}' OR ") + `diet && $(diet)`,
        {diet},
        diet.includes('omnivore'),
      ),

    // no dominant value, so unfilled profiles are never surfaced by a politics filter
    political_beliefs?.length &&
      fieldWhere('political_beliefs', `political_beliefs && $(political_beliefs)`, {
        political_beliefs,
      }),

    relationship_status?.length &&
      fieldWhere(
        'relationship_status',
        // most are single, so we don't include the people who didn't answer unless looking for single
        (!relationship_status.includes('single')
          ? ''
          : "relationship_status IS NULL OR relationship_status = '{}' OR ") +
          `relationship_status && $(relationship_status)`,
        {relationship_status},
        relationship_status.includes('single'),
      ),

    languages?.length && fieldWhere('languages', `languages && $(languages)`, {languages}),

    // no dominant value, so unfilled profiles are never surfaced by a religion filter
    religion?.length && fieldWhere('religion', `religion && $(religion)`, {religion}),

    orientation?.length &&
      fieldWhere(
        'orientation',
        // most are straight, so we don't include the people who didn't answer if we're looking for non-straight
        (!orientation.includes('straight') ? '' : "orientation IS NULL OR orientation = '{}' OR ") +
          `orientation && $(orientation)`,
        {
          orientation,
        },
        orientation.includes('straight'),
      ),

    neurotype?.length &&
      fieldWhere(
        'neurotype',
        // most are neurotypical, so we don't include the people who didn't answer if we're looking for
        // anything else — a rare value is only meaningful when it was actually stated
        (!neurotype.includes('neurotypical') ? '' : "neurotype IS NULL OR neurotype = '{}' OR ") +
          `neurotype && $(neurotype)`,
        {
          neurotype,
        },
        neurotype.includes('neurotypical'),
      ),

    interests?.length &&
      fieldWhere('interests', getManyToManyClause('interests'), {values: interests.map(Number)}),

    causes?.length &&
      fieldWhere('causes', getManyToManyClause('causes'), {values: causes.map(Number)}),

    work?.length && fieldWhere('work', getManyToManyClause('work'), {values: work.map(Number)}),

    // The band of acceptable answers to "I would like to have kids". Set directly from the filter
    // panel's range slider, or derived from the searcher's own answer by `getWantsKidsRange` when
    // the looking-for bundle is applied. Profiles that never answered stay in — -1/NULL is "no
    // preference", which is not a clash with anything.
    (wants_kids_range_min != null || wants_kids_range_max != null) &&
      fieldWhere(
        'wants_kids',
        'wants_kids_strength IS NULL OR wants_kids_strength = -1 OR (' +
          compact([
            wants_kids_range_min != null && 'wants_kids_strength >= $(wants_kids_range_min)',
            wants_kids_range_max != null && 'wants_kids_strength <= $(wants_kids_range_max)',
          ]).join(' AND ') +
          ')',
        {wants_kids_range_min, wants_kids_range_max},
        true,
      ),

    ...(twoWayViewer
      ? twoWayWhereClauses(twoWayViewer, {
          relationshipOnly: isRelationshipOnly(pref_relation_styles),
        })
      : []),

    // On the point estimate the card shows, not the low edge the sort uses: "at least 70%" should
    // mean the number the member reads. A pair with no row (a dealbreaker between them, or not yet
    // recomputed) fails the comparison and is out, which is the point. In the search-alert job the
    // rows come from `public` even on the snapshot side (see profile-snapshot.ts), so a score that
    // crosses the threshold without a profile edit does not raise an alert on its own; a new member
    // who clears it does.
    filterCompatibility &&
      where('cs.score >= $(compatibility_min)', {compatibility_min: compatibility_min! / 100}),

    has_kids === 0 && fieldWhere('has_kids', `has_kids IS NULL OR has_kids = 0`, undefined, true),
    has_kids && has_kids > 0 && fieldWhere('has_kids', `has_kids > 0`),

    is_smoker !== undefined &&
      fieldWhere(
        'smoking',
        (is_smoker ? '' : 'is_smoker IS NULL OR ') + // smokers are rare, so we don't include the people who didn't answer if we're looking for smokers
          `is_smoker = $(is_smoker)`,
        {is_smoker},
        !is_smoker,
      ),

    // A tick is set when the column is true; false and null are both "did not tick". A member who
    // keeps the tick from members reads as not having ticked: out of "yes", in "no". The Covid-conscious
    // one reads the tick and not the membership, so it finds a member who never joined the space.
    ...tickFilters.map(
      ({field, column, value}) =>
        value !== undefined &&
        fieldWhere(field, value ? `${column} is true` : `${column} is not true`, undefined, !value),
    ),

    exercise?.length && fieldWhere('exercise', `exercise = ANY($(exercise))`, {exercise}),

    psychedelics?.length &&
      fieldWhere(
        'psychedelics',
        (psychedelics.includes('never_not_interested') ? 'psychedelics IS NULL OR ' : '') +
          `psychedelics = ANY($(psychedelics))`,
        {psychedelics},
        psychedelics.includes('never_not_interested'),
      ),

    cannabis?.length &&
      fieldWhere(
        'cannabis',
        (cannabis.includes('never_not_interested') ? 'cannabis IS NULL OR ' : '') +
          `cannabis = ANY($(cannabis))`,
        {cannabis},
        cannabis.includes('never_not_interested'),
      ),

    psychedelics_intention?.length &&
      fieldWhere(
        'psychedelics',
        `(psychedelics IS NOT NULL AND psychedelics != 'never_not_interested') AND (psychedelics_intention IS NULL OR psychedelics_intention = '{}') OR psychedelics_intention && $(psychedelics_intention)`,
        {psychedelics_intention},
      ),

    cannabis_intention?.length &&
      fieldWhere(
        'cannabis',
        `(cannabis IS NOT NULL AND cannabis != 'never_not_interested') AND (cannabis_intention IS NULL OR cannabis_intention = '{}') OR cannabis_intention && $(cannabis_intention)`,
        {cannabis_intention},
      ),

    psychedelics_pref?.length &&
      fieldWhere(
        'psychedelics',
        `psychedelics_pref IS NULL OR psychedelics_pref = '{}' OR psychedelics_pref && $(psychedelics_pref)`,
        {psychedelics_pref},
        true,
      ),

    cannabis_pref?.length &&
      fieldWhere(
        'cannabis',
        `cannabis_pref IS NULL OR cannabis_pref = '{}' OR cannabis_pref && $(cannabis_pref)`,
        {cannabis_pref},
        true,
      ),

    geodbCityIds?.length &&
      fieldWhere('location', `geodb_city_id = ANY($(geodbCityIds))`, {geodbCityIds}),

    // Equality, not ILIKE: the dropdown offers the stored spellings themselves (get-countries), and
    // `country` is one of the text search fields already, so fuzzy matching lives in `name`.
    country && fieldWhere('location', `profiles.country = $(country)`, {country}),

    // miles par degree of lat: earth's radius (3950 miles) * pi / 180 = 69.0
    filterLocation &&
      fieldWhere(
        'location',
        `
      city_latitude BETWEEN $(target_lat) - ($(radius) / 69.0)
           AND $(target_lat) + ($(radius) / 69.0)
      AND city_longitude BETWEEN $(target_lon) - ($(radius) / (69.0 * COS(RADIANS($(target_lat)))))
           AND $(target_lon) + ($(radius) / (69.0 * COS(RADIANS($(target_lat)))))
      AND SQRT(
            POWER(city_latitude - $(target_lat), 2)
          + POWER((city_longitude - $(target_lon)) * COS(RADIANS($(target_lat))), 2)
          ) <= $(radius) / 69.0
      `,
        {target_lat: lat, target_lon: lon, radius},
      ),

    filterRaisedInLocation &&
      fieldWhere(
        'raised_in',
        `
      raised_in_lat BETWEEN $(target_lat) - ($(radius) / 69.0)
           AND $(target_lat) + ($(radius) / 69.0)
      AND raised_in_lon BETWEEN $(target_lon) - ($(radius) / (69.0 * COS(RADIANS($(target_lat)))))
           AND $(target_lon) + ($(radius) / (69.0 * COS(RADIANS($(target_lat)))))
      AND SQRT(
            POWER(raised_in_lat - $(target_lat), 2)
          + POWER((raised_in_lon - $(target_lon)) * COS(RADIANS($(target_lat))), 2)
          ) <= $(radius) / 69.0
      `,
        {target_lat: raised_in_lat, target_lon: raised_in_lon, radius: raised_in_radius},
      ),

    skipId && where(`profiles.user_id != $(skipId)`, {skipId}),

    userIds && where(`profiles.user_id = any($(userIds))`, {userIds}),

    // Deliberately EXISTS rather than `array_length(profile_work.work, 1) > 0`: reading the aggregate
    // joins here would tie this filter to joins that are only there to shape the output.
    // A bio or headline its owner keeps from members is no bio as far as the grid is concerned: the
    // card would be empty, which is what this filter exists to keep out.
    !shortBio && where(shownInSearchSql()),

    // About what the card will show, like the bio filter above: a photo kept from members is no photo
    // to a searcher who asked for profiles with one.
    hasPhoto && where(`(pinned_url IS NOT NULL AND pinned_url != '') AND ${visibleSql('photos')}`),

    // The mark is on the main photo, so a photo kept from members has no mark to show either.
    hasVerifiedPhoto &&
      where(
        `(profiles.main_photo_verified_at is not null and pinned_url is not null and pinned_url != '') and ${visibleSql('photos')}`,
      ),

    lastModificationWithin &&
      where(`last_modification_time >= NOW() - INTERVAL $(lastModificationWithin)`, {
        lastModificationWithin,
      }),

    last_active &&
      where(`user_activity.last_online_time >= NOW() - INTERVAL $(last_active_interval)`, {
        last_active_interval:
          last_active === 'now'
            ? '30 minutes'
            : last_active === 'today'
              ? '1 day'
              : last_active === '3days'
                ? '3 days'
                : last_active === 'week'
                  ? '7 days'
                  : last_active === 'month'
                    ? '30 days'
                    : '90 days',
      }),

    // Spaces (docs/spaces.md §6): a member who chose "only my spaces" is listed only to people who
    // share a space with them, and a searcher who chose it is shown only those people. It sits with
    // the block rule below because it is the same kind of rule, about the pair rather than the
    // filters, and like it an administrator reads past it. The count query shares these filters.
    userId && !isAdminId(userId) && where(findableBySql(userId)),

    // One space's directory. The Vegan rule is checked again on every read, not only when a profile
    // is saved (docs/spaces.md §4): a row whose diet no longer says vegan is not shown as a vegan.
    // space && where(inSpaceSql(space)),
    // The same for the Covid-conscious space and its tick.
    // space && where(spaceRuleSql(space)),
    //
    // One clause since 2026-12-12, so that the Covid-conscious directory can be widened: with
    // `include_covid_open` it also lists who ticked "Open to COVID precautions" outside the space
    // (docs/covid-conscious-space.md §5.1). They are not members, so they are tested on the tick
    // alone, and only where they show it to members, as any filter on a field is. `findableBySql`
    // above still applies: a searcher who chose "only my spaces" is not shown people outside them.
    space &&
      where(
        `((${inSpaceSql(space)} and ${spaceRuleSql(space)})${
          include_covid_open && space === 'covid-conscious'
            ? ` or (profiles.covid_open is true and ${visibleSql('covid_open')})`
            : ''
        })`,
      ),
    space &&
      verified_only &&
      where(
        `exists (select 1 from space_members sm_v
                 where sm_v.user_id = profiles.user_id and sm_v.space = $(space)
                   and sm_v.removed_until is null and cardinality(sm_v.verified_paths) > 0)`,
        {space},
      ),

    // Exclude profiles that the requester has chosen to hide
    userId &&
      where(
        `NOT EXISTS (
         SELECT 1 FROM hidden_profiles hp
         WHERE hp.hider_user_id = $(userId)
           AND hp.hidden_user_id = profiles.user_id
       )`,
        {userId},
      ),

    // Exclude blocked profiles, in both directions. Hiding is a one-way "not interested" and lives in
    // its own table; blocking is mutual removal and lives in `user_blocks`, so it needs its own
    // clause rather than an entry in `hidden_profiles`. Both sides are checked here because a block
    // the other person initiated should take them out of your grid too — otherwise the person who did
    // the blocking keeps seeing the profile of someone who wanted nothing to do with them.
    // An administrator is the exception: blocks do not take a profile out of what they can read.
    // (Until `user_blocks`, this tested the searcher's two lists of ids in `private_users.data`
    // against every candidate profile, which cost time in proportion to the length of the lists.)
    userId &&
      !isAdminId(userId) &&
      where(`not ${blockedBetweenSql('$(userId)', 'profiles.user_id')}`, {userId}),
  ]

  const profileCols =
    projection === 'card'
      ? PROFILE_CARD_COLS.map((c) => `profiles.${c}`).join(', ')
      : ((await getProfileCols()) ?? 'profiles.*') // stored at module level
  // `users.name` / `users.username` feed `convertRow`, which folds them into the `user` object and
  // then drops the top-level copies — they are not part of the response.
  // `visibility` and `field_visibility` are read on every projection, with whether this searcher is
  // one of the people the member approved, so each row can be redacted for them below.
  const viewerApprovedSql = userId
    ? pgp.as.format(
        `exists (select 1 from profile_access pa
                 where pa.owner_id = profiles.user_id and pa.viewer_id = $(userId) and pa.status = 'approved')`,
        {userId},
      )
    : 'false'
  let selectCols = `${profileCols}, profiles.visibility, profiles.field_visibility, ${viewerApprovedSql} as viewer_approved, users.name, users.username, jsonb_build_object(
    'id', users.id,
    'name', users.name,
    'username', users.username,
    'avatarUrl', users.avatar_url,
    'createdTime', users.created_time,
    'isBannedFromPosting', users.is_banned_from_posting,
    'banReason', users.ban_reason
  ) as user`
  // The supporter badge, computed here rather than fetched per card. A correlated subquery, not a
  // join: `donations` is small and indexed on (user_id, donated_at), and a left join to an aggregate
  // would have to be added to the count query's table selection as well to keep the two in step.
  // The window and the opt-out mirror `get-donor-badge`; keep them identical.
  selectCols += `, (
    select coalesce(sum(d.amount_cents), 0)
    from donations d
    where d.user_id = profiles.user_id
      and d.donated_at > now() - interval '365 days'
      and not profiles.donor_badge_hidden
  )::int as donor_past_year_cents`
  if (orderByParam === 'compatibility_score') {
    selectCols += ', cs.score as compatibility_score'
  } else if (orderByParam === 'last_online_time' || last_active) {
    selectCols += ', user_activity.last_online_time'
  }
  if (joinInterests)
    selectCols +=
      `, COALESCE(profile_interests.interests, '{}') AS interests` +
      `, COALESCE(profile_interests.interests_names, '{}') AS interests_names`
  if (joinCauses)
    selectCols +=
      `, COALESCE(profile_causes.causes, '{}') AS causes` +
      `, COALESCE(profile_causes.causes_names, '{}') AS causes_names`
  if (joinWork)
    selectCols +=
      `, COALESCE(profile_work.work, '{}') AS work` +
      `, COALESCE(profile_work.work_names, '{}') AS work_names`

  const query = renderSql(
    select(selectCols),
    ...tableSelection,
    ...filters,
    orderBy(
      orderByParam === 'compatibility_score'
        ? `${compatibilityRank} DESC, coalesce(cs.score, -1) DESC, profiles.created_time DESC`
        : `${_orderBy} DESC`,
    ),
    after &&
      where(
        orderByParam === 'compatibility_score'
          ? `(${compatibilityKeys}) < (${afterFilter})`
          : `${_orderBy} < (${afterFilter})`,
      ),
    limitParam && limit(limitParam),
  )
  // console.debug('query:', query)

  const viewerIsAdmin = !!userId && isAdminId(userId)
  const rows = await pg.map(query, [], convertRow)

  // The spaces each member is in, shown as a label on their card. Members of the same space always
  // see it; for everyone else it is a profile field with its own audience (`spaces`), which the
  // redaction below applies. The Verified badge rides on a card only inside the space it belongs to
  // (docs/spaces.md §5.2).
  const spacesByUser = await getProfileSpaces(
    pg,
    rows.map((row) => row.user_id),
  )
  const viewerSpaces = userId
    ? (await getSpaceMemberships(pg, userId)).map((m) => m.space as string)
    : []
  const cardSpaces = (ownerId: string, rule: SpaceRuleProfile): ProfileSpace[] =>
    (spacesByUser[ownerId] ?? [])
      .filter((s) => meetsSpaceRule(s.space, rule))
      .map((s) => ({...s, verified: s.verified && s.space === space}))

  const profiles = rows.map((row) => {
    // Hidden means not sent: each row is cut down to what this searcher may read of it before
    // anything else looks at it (the bio snippet below is built from the redacted bio).
    const {viewer_approved, ...profile} = row as typeof row & {viewer_approved?: boolean}
    const viewer = {
      // Search is members-only (the endpoint is `authed`), so a call with no `userId` is server code
      // working on a member's behalf, never a signed-out visitor: it reads as a member, not as the
      // public.
      id: userId ?? 'member',
      isOwner: !!userId && profile.user_id === userId,
      isAdmin: viewerIsAdmin,
      isConnected: !!viewer_approved,
    }
    const user = canViewerSeePhotos(profile, viewer)
      ? profile.user
      : {...profile.user, avatarUrl: ''}
    // `spaces` is attached only where there is one: a member of no space carries no such key.
    const spaces = cardSpaces(profile.user_id, profile)
    const redacted = redactProfileFor(
      (spaces.length ? {...profile, spaces} : profile) as typeof profile & {
        spaces?: ProfileSpace[]
      },
      viewer,
    )
    // Hidden from members in general, still shown to the people in the same space.
    const shared = spaces.filter((s) => viewerSpaces.includes(s.space))
    if (!redacted.spaces?.length) {
      if (shared.length) redacted.spaces = shared
      else delete redacted.spaces
    }
    return {...redacted, user}
  })

  if (projection === 'card') {
    for (const profile of profiles) {
      profile.bio_snippet = toBioSnippet(profile.bio)
      delete (profile as any).bio
      for (const col of SPACE_WORDS_COLS) {
        const words = (profile as any)[col]
        if (typeof words === 'string') (profile as any)[col] = toWordsSnippet(words)
      }
    }
  }

  // console.debug('profiles:', profiles)

  const countQuery = renderSql(select(`count(*) as count`), ...tableSelection, ...filters)

  const count = skipCount
    ? profiles.length
    : await pg.one<number>(countQuery, [], (r) => Number(r.count))

  return {profiles, count}
}

export const getProfiles: APIHandler<'get-profiles'> = async (props, auth) => {
  // Ordering by someone else's compatibility scores is an admin tool. For anyone else it would page
  // through another member's scores, which `compatible-profiles` serves to their owner only, by the
  // same rule. Checked outside the try so it answers 403 rather than an empty page.
  // The rule lives in `helpers/search-scope`, shared with the saved-search alerts.
  if (!mayUseCompatibilityOf(auth.uid, props.compatibleWithUserId)) {
    throw APIErrors.forbidden('Only admins can view compatibility scores for another member')
  }
  // A space's directory is for its members. Checked here, not in `loadProfiles`, which server code
  // also calls on a member's behalf.
  if (props.space && !isAdminId(auth.uid)) {
    const memberships = await getSpaceMemberships(createSupabaseDirectClient(), auth.uid)
    if (
      !mayScopeToSpace(
        auth.uid,
        props.space,
        memberships.map((m) => m.space),
      )
    ) {
      throw APIErrors.forbidden('You are not in this space')
    }
  }
  try {
    if (!props.skipId) props.skipId = auth.uid
    const {profiles, count} = await loadProfiles({...props, userId: auth.uid})
    return {status: 'success', profiles: profiles, count: count}
  } catch (error) {
    console.log(error)
    Sentry.captureException(error, {extra: props})
    return {status: 'fail', profiles: [], count: 0}
  }
}
