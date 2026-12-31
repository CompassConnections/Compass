import {JSONContent} from '@tiptap/core'
import {getOptions} from 'api/get-options'
import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {EXTRACTION_RESULT_TTL_MS} from 'api/helpers/profile-extractions'
import {quotaCaller} from 'api/helpers/rate-limit'
import {searchLocation} from 'api/search-location'
import {APIError} from 'common/api/utils'
import {
  CANNABIS_CHOICES,
  DIET_CHOICES,
  EDUCATION_CHOICES,
  EXERCISE_CHOICES,
  GENDERS,
  LANGUAGE_CHOICES,
  MBTI_CHOICES,
  NEUROTYPE_CHOICES,
  ORIENTATION_CHOICES,
  POLITICAL_CHOICES,
  PSYCHEDELICS_CHOICES,
  RACE_CHOICES,
  RELATIONSHIP_CHOICES,
  RELATIONSHIP_STATUS_CHOICES,
  RELIGION_CHOICES,
  ROMANTIC_CHOICES,
  SUBSTANCE_INTENTION_CHOICES,
  SUBSTANCE_PREFERENCE_CHOICES,
} from 'common/choices'
import {sendDiscordMessage} from 'common/discord/core'
import {MAX_PRONOUNS_LENGTH} from 'common/gender'
import {normalizeCountry, UNITED_STATES} from 'common/geodb'
import {debug} from 'common/logger'
import {PREF_MAX_DISTANCE_CHOICES} from 'common/max-distance'
import {
  BIG5_ASPECT_KEYS,
  BIG5_ASPECT_LABELS,
  normalizeBig5Aspects,
} from 'common/profiles/big5-aspects'
import {ageFromBirthDate, birthDateFromStated} from 'common/profiles/birth-date'
import {OPTION_TABLES} from 'common/profiles/constants'
import {ProfileWithoutUser} from 'common/profiles/profile'
import {SITE_ORDER} from 'common/socials'
import {
  COVID_PRECAUTION_CHOICES,
  isSinceYear,
  isVeganDiet,
  shownCovidPrecautions,
  VEGAN_ACTIVISM_CHOICES,
  VEGAN_REASON_CHOICES,
  VEGAN_SCOPE_CHOICES,
} from 'common/spaces'
import {cleanUsername} from 'common/util/clean-username'
import {isOwnImageUrl} from 'common/util/image-url'
import {removeNullOrUndefinedProps} from 'common/util/object'
import {parseJsonContentToText, textToJSONContent} from 'common/util/parse'
import {DAY_MS, MINUTE_MS, sleep} from 'common/util/time'
import {createHash} from 'crypto'
import {promises as fs} from 'fs'
import {isIP} from 'net'
import {tmpdir} from 'os'
import {join} from 'path'
import {browserUserAgents, chromeUserAgent} from 'shared/browser-user-agent'
import {callGemini as callGeminiShared} from 'shared/llm/gemini'
import {log} from 'shared/monitoring/log'
import {dropPageNotices, PageNoticeKind} from 'shared/page-notices'
import {
  convertToJSONContent,
  extractGoogleDocId,
  extractNotionPageId,
  getBlockedProfileHost,
  hasText,
  NotionRecordMap,
  notionRecordMapToJSONContent,
} from 'shared/parse'
import {
  extractFireflyUsername,
  FireflyProfile,
  fireflyProfileToJSONContent,
} from 'shared/parse-firefly'
import {
  extractSetupSheetRecordId,
  SetupSheetRecord,
  setupSheetRecordToJSONContent,
} from 'shared/parse-setupsheet'
import {
  dropPinnedPhoto,
  FALLBACK_IMAGE_FOLDER_NAME,
  firstOwnedImageSrc,
  rehostExternalImages,
} from 'shared/profiles/rehost-images'
import {type Bucket} from 'shared/rate-limit/limits'
import {assertQuota, giveBackQuota} from 'shared/rate-limit/quotas'
import {
  BlockedUrlError,
  readTextWithLimit,
  ResponseTooLargeError,
  safeFetch,
} from 'shared/safe-fetch'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {resolveOptionName} from 'shared/supabase/options'
import {getUser, getUserByUsername} from 'shared/utils'

const MAX_CONTEXT_LENGTH = 7 * 10 * 30 * 50
const USE_CACHE = true
const CACHE_DIR = join(tmpdir(), 'compass-llm-cache')
const CACHE_TTL_MS = EXTRACTION_RESULT_TTL_MS
// A failure is worth remembering only long enough to stop a retrying client hammering the same dead
// URL. Keeping one for a day means a fixed bug, or a host that was briefly down, stays broken until
// tomorrow — which looks exactly like the fix not having landed.
const ERROR_CACHE_TTL_MS = MINUTE_MS
const PROCESSING_TTL_MS = 10 * MINUTE_MS
// 100 blocks per chunk — plenty for any realistic profile page, and a hard stop on runaway paging.
const MAX_NOTION_CHUNKS = 10

/**
 * Ceiling on the page we pull down for an import. Only the first {@link MAX_CONTEXT_LENGTH}
 * characters ever reach the model, so anything past this is bytes we buffer for nothing — and a URL
 * whose response never ends would otherwise buffer forever.
 */
const MAX_PROFILE_PAGE_BYTES = 5 * 1024 ** 2

/**
 * The ceiling for a Google Doc, whose export has every photo of the doc written into the page: a doc
 * with thirty photos came to 14 MB, and its author got "too large to read" at sign-up. Only for that
 * export: any other page of this size is not a profile. Not higher, since the page is held in memory
 * several times over while it is parsed and its photos are copied, on an instance with 1 GiB.
 */
const MAX_GOOGLE_DOC_BYTES = 20 * 1024 ** 2

/**
 * Google builds that export when asked: 7 seconds before the first byte of the 14 MB one, which
 * leaves little of the 15 seconds any other page gets for the whole download.
 */
const GOOGLE_DOC_TIMEOUT_MS = 45_000

type ExtractSource = 'text' | 'url' | 'voice'

interface ParsedBody {
  content?: string
  url?: string
  locale?: string
  source?: ExtractSource
  username?: string
}

// Bump whenever the extraction prompt changes, or whenever we start reading a source differently.
// The cache key is otherwise derived purely from the request, so a fix would keep returning the old
// answer for the 24h TTL — which looks exactly like the fix not working.
const PROMPT_VERSION = 13

// Keyed by the caller as well as the request: the bio now carries images copied into *this* user's
// storage folder, so handing a cached result to somebody else would leave their profile pointing at
// files that vanish when the first user deletes their account.
function getCacheKey(parsedBody: ParsedBody, uid: string): string {
  if (!USE_CACHE) return ''
  const hash = createHash('sha256')
  // Normalize: sort keys for consistent hashing
  const normalized = JSON.stringify(parsedBody, Object.keys(parsedBody).sort())
  hash.update(`v${PROMPT_VERSION}:${uid}:${normalized}`)
  return hash.digest('hex')
}

/** Answers the form only asks under a vegan diet, so without one their owner could not edit them. */
const VEGAN_FIELDS = [
  'vegan_since',
  'vegan_reasons',
  'vegan_activism',
  'vegan_scope',
  'diet_details',
] as const

/** The same, under the Covid-conscious tick. */
const COVID_FIELDS = [
  'covid_precautions',
  'covid_precautions_other',
  'covid_details',
  'covid_partner_needs',
] as const

/** Ticks: unticked and never answered are the same thing, so only a yes is kept. */
const TICK_FIELDS = [
  'has_disability',
  'has_chronic_illness',
  'covid_conscious',
  'covid_open',
] as const

export async function validateProfileFields(
  llmProfile: Partial<ProfileWithoutUser>,
  validChoices: Record<string, string[]>,
): Promise<Partial<ProfileWithoutUser>> {
  const result: Partial<Record<keyof ProfileWithoutUser, any>> = {
    ...removeNullOrUndefinedProps(llmProfile),
  }

  const toArray: (keyof ProfileWithoutUser)[] = [
    'diet',
    'ethnicity',
    'interests',
    'causes',
    'work',
    'languages',
    'religion',
    'political_beliefs',
    'pref_gender',
    'pref_relation_styles',
    'pref_romantic_styles',
    'relationship_status',
    'keywords',
    'psychedelics_intention',
    'cannabis_intention',
    'psychedelics_pref',
    'cannabis_pref',
    'orientation',
    'neurotype',
    'vegan_reasons',
    'vegan_scope',
    'covid_precautions',
  ]
  for (const key of toArray) {
    if (result[key] !== undefined) {
      if (!Array.isArray(result[key])) {
        result[key] = [String(result[key])]
      } else {
        result[key] = result[key].map(String)
      }
      // Filter out invalid values
      if (validChoices[key]) {
        result[key] = result[key].filter((v: string) => validChoices[key].includes(v))
        if (result[key].length === 0) {
          result[key] = undefined
        }
      }
    }
  }

  const toString: (keyof ProfileWithoutUser)[] = [
    'gender',
    'education_level',
    'mbti',
    'exercise',
    'psychedelics',
    'cannabis',
    'headline',
    'city',
    'country',
    'raised_in_city',
    'raised_in_country',
    'university',
    'company',
    'occupation_title',
    'religious_beliefs',
    'political_details',
    'gender_details',
    'pronouns',
    'orientation_details',
    'neurotype_details',
    'accessibility_notes',
    'online_communities',
    'diet_details',
    'vegan_activism',
    'covid_precautions_other',
    'covid_details',
    'covid_partner_needs',
  ]
  for (const key of toString) {
    if (result[key] !== undefined) {
      if (Array.isArray(result[key])) {
        result[key] = result[key][0] ?? ''
      }
      result[key] = String(result[key])
      if (validChoices[key] && !validChoices[key].includes(result[key])) {
        result[key] = undefined
      }
    }
  }

  // Held to the length the column takes. A longer answer is not pronouns as the form means them,
  // and cut short it would say something the member did not write, so it is left out.
  if (typeof result.pronouns === 'string') {
    const pronouns = result.pronouns.trim()
    result.pronouns = pronouns && pronouns.length <= MAX_PRONOUNS_LENGTH ? pronouns : undefined
  }

  const toNumber: (keyof ProfileWithoutUser)[] = [
    'age',
    'height_in_inches',
    'drinks_per_month',
    'has_kids',
    'wants_kids_strength',
    'big5_openness',
    'big5_conscientiousness',
    'big5_extraversion',
    'big5_agreeableness',
    'big5_neuroticism',
    ...BIG5_ASPECT_KEYS,
    'pref_age_min',
    'pref_age_max',
    'city_latitude',
    'city_longitude',
    'raised_in_lat',
    'raised_in_lon',
    'pref_max_distance',
    'vegan_since',
  ]
  for (const key of toNumber) {
    if (result[key] !== undefined) {
      const num = Number(result[key])
      result[key] = isNaN(num) ? undefined : num
    }
  }

  // An aspect is kept only with the score of its trait, and as a whole number from 0 to 100
  // (`common/src/profiles/big5-aspects.ts`). One that is not is left out, as a field the
  // source did not give: nothing is worked out in the person's name.
  const aspects = normalizeBig5Aspects(result)
  for (const key of BIG5_ASPECT_KEYS) result[key] = aspects[key] ?? undefined

  const toBoolean: (keyof ProfileWithoutUser)[] = ['is_smoker', ...TICK_FIELDS]
  for (const key of toBoolean) {
    if (result[key] !== undefined) {
      // Not `Boolean()`, which reads the string "false" as true.
      result[key] = result[key] === true || String(result[key]).toLowerCase() === 'true'
    }
  }
  for (const key of TICK_FIELDS) {
    if (!result[key]) result[key] = undefined
  }

  if (!isVeganDiet(result.diet)) {
    for (const key of VEGAN_FIELDS) result[key] = undefined
  }
  if (result.vegan_since !== undefined && !isSinceYear(result.vegan_since)) {
    result.vegan_since = undefined
  }

  if (!result.covid_conscious) {
    for (const key of COVID_FIELDS) result[key] = undefined
  }
  // At most one answer to "Indoors, I mask", as the form leaves it.
  if (result.covid_precautions) {
    result.covid_precautions = shownCovidPrecautions(result.covid_precautions)
  }

  // The form offers a few distances. The next one up never hides somebody they would have met, and
  // past the longest there is no limit to state.
  if (result.pref_max_distance !== undefined) {
    const stated = result.pref_max_distance
    result.pref_max_distance =
      stated > 0 ? PREF_MAX_DISTANCE_CHOICES.find((miles) => miles >= stated) : undefined
  }

  if (result.city) {
    if (!result.city_latitude || !result.city_longitude) {
      const response = await searchLocation({term: result.city, limit: 1})
      const locations = response.data?.data
      result.city_latitude = locations?.[0]?.latitude
      result.city_longitude = locations?.[0]?.longitude
      result.country ??= locations?.[0]?.country
    }
  }

  if (result.raised_in_city) {
    if (!result.raised_in_lat || !result.raised_in_lon) {
      const response = await searchLocation({term: result.raised_in_city, limit: 1})
      const locations = response.data?.data
      result.raised_in_lat = locations?.[0]?.latitude
      result.raised_in_lon = locations?.[0]?.longitude
      result.raised_in_country ??= locations?.[0]?.country
    }
  }

  // The model writes "USA", "U.S." or "America" as readily as the canonical name, whatever the prompt
  // asks for, so collapse the synonyms before the extraction is shown or saved.
  if (result.country) result.country = normalizeCountry(String(result.country))
  if (result.raised_in_country)
    result.raised_in_country = normalizeCountry(String(result.raised_in_country))

  if (result.links) {
    const sites = Object.keys(result.links).filter((key) => SITE_ORDER.includes(key as any))
    result.links = sites.reduce(
      (acc, key) => {
        const link = (result.links as Record<string, any>)[key]
        if (link) acc[key] = link
        return acc
      },
      {} as Record<string, any>,
    )
  }

  // Whether the document stated a year or an age, store a birth date — an extracted age is only
  // true for the year the document was written, and profiles built from one are otherwise wrong
  // forever after. A bare age is dated from now, because now is when it was read to us.
  const birthDate = birthDateFromStated({
    // Asked of the model, but not a profile column — a year is stored as its mid-year date.
    birthYear: (llmProfile as any).birth_year,
    age: result.age,
  })
  delete (result as any).birth_year
  result.birth_date = birthDate ?? undefined
  // `age` is derived from `birth_date` by the database; this only keeps the copy the form previews in
  // step with the date we just worked out.
  result.age = ageFromBirthDate(birthDate) ?? undefined

  // Validate age preferences
  if (result.pref_age_min !== undefined) {
    if (
      !Number.isFinite(result.pref_age_min) ||
      result.pref_age_min < 18 ||
      result.pref_age_min > 100
    ) {
      result.pref_age_min = undefined
    }
  }

  if (result.pref_age_max !== undefined) {
    if (
      !Number.isFinite(result.pref_age_max) ||
      result.pref_age_max < 18 ||
      result.pref_age_max > 100
    ) {
      result.pref_age_max = undefined
    }
  }

  // Ensure pref_age_max > pref_age_min when both are defined
  if (result.pref_age_min !== undefined && result.pref_age_max !== undefined) {
    if (result.pref_age_max <= result.pref_age_min) {
      result.pref_age_max = undefined
      result.pref_age_min = undefined
    }
  }

  // A blank answer means the model had nothing, exactly like omitting the key — which is what the
  // prompt asks for and what `removeNullOrUndefinedProps` above already does for null. It does emit
  // the odd `""` regardless, and the client writes back every key it is handed, so a blank left in
  // here does not merely fail to fill a field: it clears whatever the person had there.
  for (const key of Object.keys(result) as (keyof ProfileWithoutUser)[]) {
    if (typeof result[key] === 'string' && !result[key].trim()) result[key] = undefined
  }

  return result
}

async function getCachedResult(cacheKey: string): Promise<Partial<ProfileWithoutUser> | null> {
  if (!USE_CACHE) return null
  try {
    const cacheFile = join(CACHE_DIR, `${cacheKey}.json`)
    const stats = await fs.stat(cacheFile)
    const age = Date.now() - stats.mtime.getTime()
    if (age > CACHE_TTL_MS) {
      await fs.unlink(cacheFile)
      return null
    }

    const cachedData = await fs.readFile(cacheFile, 'utf-8')
    const cached = JSON.parse(cachedData)
    if (cached?.status === 'error' && age > ERROR_CACHE_TTL_MS) {
      await fs.unlink(cacheFile)
      return null
    }
    return cached
  } catch {
    return null
  }
}

async function setCachedResult(cacheKey: string, result: any): Promise<void> {
  if (!USE_CACHE) return
  try {
    await fs.mkdir(CACHE_DIR, {recursive: true})
    const cacheFile = join(CACHE_DIR, `${cacheKey}.json`)
    await fs.writeFile(cacheFile, JSON.stringify(result), 'utf-8')
    debug('Cached LLM result', {
      cacheKey: cacheKey.substring(0, 8),
      result: JSON.stringify(result),
    })
  } catch (error) {
    log('Failed to write cache', {cacheKey, error})
    // Don't throw - caching failure shouldn't break the main flow
  }
}

async function isProcessing(cacheKey: string): Promise<boolean> {
  if (!USE_CACHE) return false
  try {
    const processingFile = join(CACHE_DIR, `${cacheKey}.processing`)
    const stats = await fs.stat(processingFile)
    // Check if processing lock is still valid (not expired)
    if (Date.now() - stats.mtime.getTime() > PROCESSING_TTL_MS) {
      // Stale processing lock, remove it
      await fs.unlink(processingFile).catch(() => {})
      return false
    }
    return true
  } catch {
    return false
  }
}

async function setProcessing(cacheKey: string): Promise<void> {
  if (!USE_CACHE) return
  try {
    await fs.mkdir(CACHE_DIR, {recursive: true})
    const processingFile = join(CACHE_DIR, `${cacheKey}.processing`)
    await fs.writeFile(processingFile, Date.now().toString(), 'utf-8')
  } catch {
    // Don't throw - processing flag failure shouldn't break the main flow
  }
}

async function clearProcessing(cacheKey: string): Promise<void> {
  if (!USE_CACHE) return
  try {
    const processingFile = join(CACHE_DIR, `${cacheKey}.processing`)
    await fs.unlink(processingFile)
  } catch {
    // Ignore errors
  }
}

// ---------------------------------------------------------------------------------------------
// The same state in the `profile_extractions` table, which every instance reads.
//
// The form starts an extraction, then asks once a second whether it is done. With the files above,
// a poll that reached another instance found neither the mark nor the result, and started the
// extraction again: the model was paid twice, or as many times as there were instances. The table
// is where the state lives now. The files remain as what is used when the table cannot be read (a
// database the migration has not reached), which is as good as it was before.
// ---------------------------------------------------------------------------------------------

export type ExtractionResult = {
  profile: Partial<ProfileWithoutUser>
  status: 'success' | 'error'
  error?: string
}

/**
 * How long a row counts, by its status: the three durations the files had. The columns are named
 * with their table: in the `on conflict` of the claim, a bare `status` could also be the new row's.
 */
const LIVE_EXTRACTION = `profile_extractions.updated_time > now() - case profile_extractions.status
       when 'success' then make_interval(secs => $(successSeconds))
       when 'error' then make_interval(secs => $(errorSeconds))
       else make_interval(secs => $(pendingSeconds)) end`
const EXTRACTION_TTLS = {
  successSeconds: CACHE_TTL_MS / 1000,
  errorSeconds: ERROR_CACHE_TTL_MS / 1000,
  pendingSeconds: PROCESSING_TTL_MS / 1000,
}

const noteExtractionTableUnavailable = (error: unknown) =>
  log('profile_extractions could not be used, falling back to the files of this instance', {
    error: String(error),
  })

/**
 * What the table holds for this request: the result, 'pending' while it is being extracted, 'none'.
 * Undefined when the table could not be read.
 */
export async function readExtraction(
  cacheKey: string,
): Promise<ExtractionResult | 'pending' | 'none' | undefined> {
  if (!USE_CACHE) return 'none'
  try {
    const row = await createSupabaseDirectClient().oneOrNone<{
      status: string
      result: ExtractionResult | null
    }>(
      `select status, result from profile_extractions
       where cache_key = $(cacheKey) and ${LIVE_EXTRACTION}`,
      {cacheKey, ...EXTRACTION_TTLS},
    )
    if (!row) return 'none'
    if (row.status === 'pending' || !row.result) return 'pending'
    return row.result
  } catch (error) {
    noteExtractionTableUnavailable(error)
    return undefined
  }
}

/**
 * Marks the extraction as started by this request. True when it is this request's to run; false when
 * another one got there first, on this instance or another, and this one only has to wait for it.
 * One statement, so two requests at once cannot both be told to run it. Undefined when the table
 * could not be written.
 */
export async function claimExtraction(cacheKey: string, uid: string): Promise<boolean | undefined> {
  if (!USE_CACHE) return true
  try {
    const row = await createSupabaseDirectClient().oneOrNone(
      `insert into profile_extractions (cache_key, uid, status)
       values ($(cacheKey), $(uid), 'pending')
       on conflict (cache_key) do update
         set uid = excluded.uid, status = 'pending', result = null,
             created_time = now(), updated_time = now()
         where not (${LIVE_EXTRACTION})
       returning cache_key`,
      {cacheKey, uid, ...EXTRACTION_TTLS},
    )
    return !!row
  } catch (error) {
    noteExtractionTableUnavailable(error)
    return undefined
  }
}

/**
 * Stores the result where every instance finds it. False when the table could not be written.
 * An insert when the row is not there: the extraction was marked in a file, the table being
 * unreadable when it started.
 */
export async function storeExtraction(
  cacheKey: string,
  uid: string,
  result: ExtractionResult,
): Promise<boolean> {
  if (!USE_CACHE) return true
  try {
    await createSupabaseDirectClient().none(
      `insert into profile_extractions (cache_key, uid, status, result)
       values ($(cacheKey), $(uid), $(status), $(result:json))
       on conflict (cache_key) do update
         set status = excluded.status, result = excluded.result, updated_time = now()`,
      {cacheKey, uid, status: result.status, result},
    )
    return true
  } catch (error) {
    noteExtractionTableUnavailable(error)
    return false
  }
}

/**
 * Reads a page or a text into profile fields, and copies the page's photos into `imageFolderName`.
 * The whole import, without the request around it: `scripts/prebuild-profiles.ts` calls it too.
 */
export async function extractProfile(
  imageFolderName: string,
  input: {
    content?: string
    url?: string
    /**
     * A document the caller has read into rich text itself, in place of `url` (a PDF, which
     * `scripts/prebuild-profiles.ts` reads). Its text goes to the model and its photos are copied,
     * as a page's are.
     */
    bio?: JSONContent
    locale?: string
    source?: ExtractSource
    /** For a script: the API keeps the default, since it buffers the page in memory. */
    maxPageBytes?: number
    /** For a script too: a doc of many megabytes takes longer to arrive than a request may wait. */
    pageTimeoutMs?: number
  },
): Promise<Partial<ProfileWithoutUser>> {
  const {url, locale, source, maxPageBytes, pageTimeoutMs} = input
  let content = input.content
  let bio: JSONContent | undefined
  if (!content) {
    bio = input.bio ?? (await fetchOnlineProfile(url, {maxPageBytes, timeoutMs: pageTimeoutMs}))
    debug(JSON.stringify(bio, null, 2))
    content = parseJsonContentToText(bio)
  }
  // The LLM only ever sees the text, so copying the images into our own bucket has nothing to
  // wait for — run it alongside the call rather than adding its seconds to the import.
  const [profile, rehostedBio] = await Promise.all([
    callLLM(content, locale, source),
    bio ? rehostExternalImages(bio, imageFolderName) : undefined,
  ])
  // The model can answer with any URL it saw on the page. Only a photo we host may become the
  // avatar: anything else would be loaded from its owner's server by everyone who views the
  // profile, and the profile schema refuses it anyway (see `isOwnImageUrl`).
  if (!isOwnImageUrl(profile.pinned_url)) profile.pinned_url = undefined
  if (rehostedBio) {
    console.log('rehosted bio')
    profile.bio = rehostedBio
    // A page that leads with a photo of the person makes a far better profile picture than the
    // generated initials avatar. `create-user-and-profile` and `update-profile` both derive
    // `users.avatar_url` from `pinned_url`, so setting it here is all it takes for the imported
    // photo to become the avatar too.
    //
    // Tested for emptiness rather than `??=`: the model answers with the odd `"pinned_url": ""`
    // even though the prompt never asks for the field, and `??=` reads that as already answered —
    // an import that arrived with a photo, copied it into our bucket, and then pinned nothing.
    if (!profile.pinned_url) {
      console.log(firstOwnedImageSrc(rehostedBio))
      profile.pinned_url = firstOwnedImageSrc(rehostedBio)
      // Still nothing means every copy into our bucket failed (`rehostExternalImages` logs why)
      // or the page had no images at all. Both used to be silent.
      if (!profile.pinned_url) console.log('Imported page yielded no photo to pin', {url})
    }
    // The profile shows that photo at the top: left in the bio as well, it is there twice.
    profile.bio = dropPinnedPhoto(rehostedBio, profile.pinned_url)
  }
  return profile
}

async function processAndCache(
  cacheKey: string,
  imageFolderName: string,
  content?: string | undefined,
  url?: string | undefined,
  locale?: string,
  source?: ExtractSource,
  // Whose extraction it is, for the row of `profile_extractions`.
  uid: string = FALLBACK_IMAGE_FOLDER_NAME,
  // What this extraction took from the day's quota, given back if the link cannot be read.
  quotaTaken: Bucket[] = [],
): Promise<void> {
  log('Extracting profile from content', {
    contentLength: content?.length,
    url,
    locale,
    source,
  })
  // In the table, where a poll on any instance finds it; in a file of this one when the table
  // cannot be written.
  const store = async (result: ExtractionResult) => {
    if (!(await storeExtraction(cacheKey, uid, result))) await setCachedResult(cacheKey, result)
  }
  try {
    const profile = await extractProfile(imageFolderName, {content, url, locale, source})
    await store({profile, status: 'success'})
  } catch (error) {
    log('Async LLM processing failed', {cacheKey, error})
    // A 400 we raised ourselves is a sentence written for the person importing — "this page builds
    // its content with JavaScript, paste the text instead". It is thrown long after the request was
    // answered with `pending`, so riding along with the cached result is the only way it reaches
    // them. Anything else is a crash they can do nothing about, so it keeps the generic wording.
    const message = error instanceof APIError && error.code === 400 ? error.message : undefined
    // Every 400 of ours is raised while the link is read (`readOnlineProfile` and the readers it
    // calls), before the model is asked: nothing was spent, so the import goes back to the day's
    // quota. A failure of the model call, or after it, keeps its place: the provider may have billed
    // it, and a text written to make the answer unusable must not import without limit.
    if (message !== undefined) await giveBackQuota(quotaTaken)
    await store({profile: {}, status: 'error', error: message})
  } finally {
    await clearProcessing(cacheKey)
  }
}

/**
 * The extractor cannot do anything useful without a model, so unlike other callers it turns a
 * missing key or an empty completion into an error rather than degrading. The HTTP call itself lives
 * in `shared/llm/gemini` so `check-option-name` can reuse it.
 */
/**
 * How many option names of each taxonomy the extraction prompt carries.
 *
 * These tables are user-creatable and only grow, and they used to be pasted in whole — so the prompt
 * expanded without limit and the least-used options crowded out the instructions. The most-used ones
 * are also the ones an extracted profile should be landing on.
 */
const TAXONOMY_PROMPT_LIMIT = 300

/**
 * Maps the model's taxonomy answers onto real options, dropping the ones that match nothing.
 *
 * The model answers with names; the profile stores ids. Resolution is case-insensitive and goes
 * through the alias table, so "video games" finds "Video games" and "Gaming" finds whatever it was
 * merged into — both of which the previous exact-string whitelist silently discarded.
 *
 * Nothing is created here. An extracted name that matches no existing option is dropped rather than
 * minted: an import is exactly the situation where a near-duplicate would be created with nobody
 * looking at it, and the reader can still add it by hand through the picker, which asks first.
 */
async function resolveTaxonomies(
  parsed: Partial<ProfileWithoutUser>,
): Promise<Partial<ProfileWithoutUser>> {
  const pg = createSupabaseDirectClient()
  const result = {...parsed}

  for (const table of OPTION_TABLES) {
    const names = result[table]
    if (!Array.isArray(names) || !names.length) continue

    const resolved: string[] = []
    for (const name of names) {
      const match = await resolveOptionName(pg, table, String(name))
      if (match && !resolved.includes(match.option.id)) resolved.push(match.option.id)
    }
    result[table] = resolved.length ? resolved : undefined
  }

  return result
}

async function callGemini(text: string) {
  const outputText = await callGeminiShared(text, {maxContextLength: MAX_CONTEXT_LENGTH})
  if (outputText == null) {
    throw APIErrors.internalServerError('Profile extraction service is not configured')
  }
  return outputText
}

async function _callClaude(text: string) {
  const apiKey = process.env.ANTHROPIC_API_KEY

  if (!apiKey) {
    log('ANTHROPIC_API_KEY not configured')
    throw APIErrors.internalServerError('Profile extraction service is not configured')
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-5',
      max_tokens: 1024,
      temperature: 0,
      messages: [
        {
          role: 'user',
          content: text.slice(0, MAX_CONTEXT_LENGTH),
        },
      ],
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    log('Anthropic API error', {status: response.status, error: errorText})
    throw APIErrors.internalServerError('Failed to extract profile data')
  }

  const data = await response.json()
  const outputText = data.content?.[0]?.text
  return outputText
}

export async function callLLM(
  content: string,
  locale?: string,
  source?: ExtractSource,
): Promise<Partial<ProfileWithoutUser>> {
  const isVoice = source === 'voice'
  const [INTERESTS, CAUSE_AREAS, WORK_AREAS] = await Promise.all([
    getOptions('interests', locale, TAXONOMY_PROMPT_LIMIT),
    getOptions('causes', locale, TAXONOMY_PROMPT_LIMIT),
    getOptions('work', locale, TAXONOMY_PROMPT_LIMIT),
  ])

  // The taxonomies are deliberately absent from `validChoices`: it filters by exact string, and an
  // exact-string whitelist over a capped list would silently drop both "video games" (right option,
  // wrong casing) and every legitimate option past the cap. `resolveTaxonomies` below does that job
  // against the whole table instead, case-insensitively and through the alias table.
  const validChoices: Partial<Record<keyof ProfileWithoutUser, string[]>> = {
    diet: Object.values(DIET_CHOICES),
    ethnicity: Object.values(RACE_CHOICES),
    languages: Object.values(LANGUAGE_CHOICES),
    religion: Object.values(RELIGION_CHOICES),
    political_beliefs: Object.values(POLITICAL_CHOICES),
    pref_gender: Object.values(GENDERS),
    pref_relation_styles: Object.values(RELATIONSHIP_CHOICES),
    pref_romantic_styles: Object.values(ROMANTIC_CHOICES),
    relationship_status: Object.values(RELATIONSHIP_STATUS_CHOICES),
    cannabis: Object.values(CANNABIS_CHOICES),
    education_level: Object.values(EDUCATION_CHOICES),
    exercise: Object.values(EXERCISE_CHOICES),
    gender: Object.values(GENDERS),
    mbti: Object.values(MBTI_CHOICES),
    psychedelics: Object.values(PSYCHEDELICS_CHOICES),
    psychedelics_intention: Object.values(SUBSTANCE_INTENTION_CHOICES),
    cannabis_intention: Object.values(SUBSTANCE_INTENTION_CHOICES),
    psychedelics_pref: Object.values(SUBSTANCE_PREFERENCE_CHOICES),
    cannabis_pref: Object.values(SUBSTANCE_PREFERENCE_CHOICES),
    orientation: Object.values(ORIENTATION_CHOICES),
    neurotype: Object.values(NEUROTYPE_CHOICES),
    vegan_reasons: Object.values(VEGAN_REASON_CHOICES),
    vegan_activism: Object.values(VEGAN_ACTIVISM_CHOICES),
    vegan_scope: Object.values(VEGAN_SCOPE_CHOICES),
    covid_precautions: Object.values(COVID_PRECAUTION_CHOICES),
  }

  const PROFILE_FIELDS: Partial<Record<keyof ProfileWithoutUser | 'birth_year', any>> = {
    // Basic info.
    //
    // Two ways of saying the same thing, because documents say it both ways and we want whichever
    // one is actually written there. Working out the stored date is done in code afterwards (see
    // validateProfileFields): a model asked to subtract years from today's date gets it wrong often
    // enough to matter, and asking it only to report what it read cannot go stale.
    //
    // Note we never ask for a full date of birth, even from a document that gives one — see
    // `common/profiles/birth-date` for why we do not want to be holding one.
    birth_year:
      'Number. Year of birth, if stated — including as part of a full date of birth, of which you should report ONLY the year. Do NOT compute it from an age.',
    age: 'Number. Age in years (between 18 and 100), exactly as stated in the text — never worked out from a date.',
    gender: `String. One of: ${validChoices.pref_gender?.join(', ')}. If multiple mentioned, use the most likely one. Infer if you have enough evidence`,
    gender_details:
      'String. Free-form elaboration on their gender identity, only if they say more than the label itself.',
    pronouns: `String, at most ${MAX_PRONOUNS_LENGTH} characters. The pronouns they ask to be addressed by, as they write them (e.g. "she/her", "they/them"). Only if they state them — never infer them from the gender, a name or how the text refers to them.`,
    orientation: `Array. Any of: ${validChoices.orientation?.join(', ')}. Only if stated — never infer from the gender of a partner or of who they are looking for.`,
    orientation_details:
      'String. Free-form elaboration on their orientation, only if they say more than the label itself.',
    height_in_inches: 'Number. Height converted to inches.',
    city: 'String. Current city of residence (English spelling).',
    country: `String. Current country of residence (English spelling). For the US, always exactly "${UNITED_STATES}" — never "USA", "US", "America" or "United States of America".`,
    city_latitude: 'Number. Latitude of current city.',
    city_longitude: 'Number. Longitude of current city.',

    // Background
    raised_in_city: 'String. City where they grew up (English spelling).',
    raised_in_country: `String. Country where they grew up (English spelling). For the US, always exactly "${UNITED_STATES}".`,
    raised_in_lat: 'Number. Latitude of city where they grew up.',
    raised_in_lon: 'Number. Longitude of city where they grew up.',
    university: 'String. University or college attended.',
    education_level: `String. One of: ${validChoices.education_level?.join(', ')}. Highest level completed`,
    company: 'String. Current employer or company name.',
    occupation_title: 'String. Current job title.',

    // Lifestyle
    is_smoker: 'Boolean. Whether they smoke.',
    drinks_per_month: 'Number. Estimated alcoholic drinks per month.',
    has_kids: 'Number. 0 if no kids, otherwise number of kids.',
    wants_kids_strength:
      'Number 0–4. How strongly they want kids (0 = definitely not, 4 = definitely yes).',
    diet: `Array. Any of: ${validChoices.diet?.join(', ')}`,
    vegan_since:
      'Number. Year they became vegan. Only if they are vegan and state the year itself.',
    vegan_reasons: `Array. Any of: ${validChoices.vegan_reasons?.join(', ')}. Why they are vegan, only if they are and say why.`,
    vegan_activism: `String. One of: ${validChoices.vegan_activism?.join(', ')}. How involved they are in veganism, only if they are vegan and say so.`,
    vegan_scope: `Array. Any of: ${validChoices.vegan_scope?.join(', ')}. What their veganism covers, only if they are vegan and name it.`,
    diet_details:
      'String. Why and how they are vegan, in their own words (first person). Only if they are vegan and say more than the word itself.',
    ethnicity: `Array. Any of: ${validChoices.ethnicity?.join(', ')}`,
    exercise: `String. One of: ${validChoices.exercise?.join(', ')}. How often they exercise, only if explicitly stated.`,

    // Substances
    psychedelics: `String. One of: ${validChoices.psychedelics?.join(', ')}. Usage frequency of psychedelics/plant medicine, only if explicitly stated.`,
    cannabis: `String. One of: ${validChoices.cannabis?.join(', ')}. Usage frequency of cannabis, only if explicitly stated.`,
    psychedelics_intention: `Array. Any of: ${validChoices.psychedelics_intention?.join(', ')}. Only if they use psychedelics.`,
    cannabis_intention: `Array. Any of: ${validChoices.cannabis_intention?.join(', ')}. Only if they use cannabis.`,
    psychedelics_pref: `Array. Any of: ${validChoices.psychedelics_pref?.join(', ')}. Partner preference for psychedelics use.`,
    cannabis_pref: `Array. Any of: ${validChoices.cannabis_pref?.join(', ')}. Partner preference for cannabis use.`,

    // Identity — big5 only if person explicitly states a score, never infer from personality description
    mbti: `String. One of: ${validChoices.mbti?.join(', ')}`,
    big5_openness: 'Number 0–100. Only if explicitly self-reported, never infer.',
    big5_conscientiousness: 'Number 0–100. Only if explicitly self-reported, never infer.',
    big5_extraversion: 'Number 0–100. Only if explicitly self-reported, never infer.',
    big5_agreeableness: 'Number 0–100. Only if explicitly self-reported, never infer.',
    big5_neuroticism: 'Number 0–100. Only if explicitly self-reported, never infer.',
    // The two aspects of each trait (Big Five Aspect Scales), under the same rule as the traits. An
    // aspect is taken only with its trait's score; the check is in `validateProfileFields`, and
    // saying so here keeps the model from filling one under a trait it left out.
    ...Object.fromEntries(
      BIG5_ASPECT_KEYS.map((key) => [
        key,
        `Number 0–100. Their Big Five Aspect Scales score for the "${BIG5_ASPECT_LABELS[key]}" aspect. Only if explicitly self-reported, never infer. Only together with the score of the trait it belongs to: leave it out otherwise.`,
      ]),
    ),

    // Neurotype is an identity here, not a diagnosis: only ever take the person's own words for it.
    neurotype: `Array. Any of: ${validChoices.neurotype?.join(', ')}. Only if they identify this way themselves — never infer it from how they describe their personality, focus, energy or social life.`,
    neurotype_details:
      'String. Free-form elaboration on their neurotype, only if they say more than the label itself.',

    // Health. The ticks are the person's own word for themselves (docs/covid-conscious-space.md §3), so a
    // condition they mention is never turned into one of them.
    has_disability:
      'Boolean. true only if they call themselves disabled or say they have a disability. Never infer it from a condition, an injury or an access need; otherwise OMIT.',
    has_chronic_illness:
      'Boolean. true only if they call themselves chronically ill or say they have a chronic illness. Never infer it from a symptom or the name of a condition; otherwise OMIT.',
    covid_conscious:
      'Boolean. true only if they say they currently take precautions against COVID or airborne illness (still masking, "covid-conscious", "covid-cautious"). Being vaccinated is not enough. Otherwise OMIT.',
    covid_open:
      'Boolean. true only if they say they would take COVID precautions, or more of them, for a partner or friend. Otherwise OMIT.',
    covid_precautions: `Array. Any of: ${validChoices.covid_precautions?.join(', ')}. Only if covid_conscious. respirator_indoors = masks in all indoor public places; mask_crowded = masks in only some of them.`,
    covid_precautions_other:
      'String. Other COVID precautions they take, in their own words. Only if covid_conscious.',
    covid_details:
      'String. Why they are covid-conscious, in their own words. Only if covid_conscious and stated.',
    covid_partner_needs:
      'String. What COVID precautions they need from a partner, in their own words. Only if covid_conscious and stated.',

    // Beliefs
    religion: `Array. Any of: ${validChoices.religion?.join(', ')}`,
    religious_beliefs:
      'String. Free-form elaboration on religious views, only if explicitly stated.',
    political_beliefs: `Array. Any of: ${validChoices.political_beliefs?.join(', ')}`,
    political_details:
      'String. Free-form elaboration on political views, only if explicitly stated.',

    // Preferences
    pref_age_min:
      'Number. Minimum preferred age of match (higher than 18, only if mentioned, do NOT infer).',
    pref_age_max:
      'Number. Maximum preferred age of match (lower than 100, only if mentioned, do NOT infer).',
    pref_max_distance:
      'Number. How far away a match may live, in MILES (convert from kilometres). Only if they state a distance as a firm limit; a preference, a city, a region or "local only" is not one.',
    pref_gender: `Array. Any of: ${validChoices.pref_gender?.join(', ')}. Only the genders they actually name as sought. If they say gender does not matter to them, or is unimportant to their attraction, OMIT this field — an omitted field already means "no preference", so listing every option instead is both wrong and unreadable.`,
    pref_relation_styles: `Array. Any of: ${validChoices.pref_relation_styles?.join(', ')}`,
    pref_romantic_styles: `Array. Any of: ${validChoices.pref_romantic_styles?.join(', ')}`,
    relationship_status: `Array. Any of: ${validChoices.relationship_status?.join(', ')}`,

    // Languages
    languages: `Array. Any of: ${validChoices.languages?.join(', ')}. If none, infer from text.`,

    // Free-form
    headline:
      'String. Summary of who they are, in their own voice (first person). Maximum 200 characters total. Cannot be null.',
    // Not asked for: the Impact fields (`impact_since`, `impact_details`, `impact_giving`). The form shows
    // them to members of that space only, so anybody else would get an answer they cannot edit.
    keywords: 'Array of 3–6 short tags summarising the person.',
    accessibility_notes:
      'String. Practical things that help someone meet them well — access needs, energy levels, sensory preferences, venue preferences. Only if mentioned; never infer a disability, and keep their own framing and wording.',
    online_communities:
      'String. Online places they spend time besides Compass — forums, subreddits, Discord or Slack servers, Telegram or WhatsApp groups, newsletters. Only if mentioned; keep their wording.',
    links: `Object. Key is any of: ${SITE_ORDER.join(', ')}.`,

    // Taxonomies. Anything that does not resolve to an existing option is dropped after parsing (see
    // `resolveTaxonomies`), so asking for a new label would only produce a field that disappears.
    // The lists are the most-used options, not all of them — matching is case-insensitive and goes
    // through aliases, so an answer that is merely differently cased still lands.
    interests: `Array. Use only existing labels. Any of: ${INTERESTS.join(', ')}`,
    causes: `Array. Use only existing labels. Any of: ${CAUSE_AREAS.join(', ')}`,
    work: `Array. Use only existing labels. Any of: ${WORK_AREAS.join(', ')}`,
  }

  // For text and URL sources the bio is the source material itself, stored verbatim. A speech
  // transcript makes a poor bio (filler words, false starts, no paragraphs), so for voice we ask
  // the model to write it instead.
  if (isVoice) {
    PROFILE_FIELDS.bio =
      'String. A first-person bio written from what the person said, in their own voice and their ' +
      'own language. Keep their wording and personality wherever you can; only clean up filler ' +
      'words, false starts, repetitions and transcription noise, and organise it into ' +
      'paragraphs. Separate each paragraph from the next with a BLANK LINE, i.e. two newline ' +
      'characters ("\\n\\n") — a single newline is not enough. Never add facts, opinions or ' +
      'flourishes they did not say, and never write about them in the third person. Plain text ' +
      'only — no markdown.'
  }

  const EXTRACTION_PROMPT = `You are a profile information extraction expert analyzing ${
    isVoice
      ? 'a speech-to-text transcript of someone talking about themselves out loud'
      : 'text from a personal webpage, bio, or similar source'
  }.

TASK: Extract structured profile data and return it as a single valid JSON object.

RULES:
- Only extract information that is EXPLICITLY stated — do not infer, guess, or hallucinate
- Omit the key in the output for missing fields
- For taxonomy fields (interests, causes, work): use only labels from the lists given; do not invent new ones
- For big5 scores: only populate if the person explicitly states a test result — never infer from personality description
- Never answer a multi-choice field by selecting every option it offers. An expression of openness or indifference ("gender doesn't matter to me", "I'm open to anything") is not a selection of all values — omit the field, which already means "no preference"
- Return valid JSON only — no markdown, no explanation, no extra text${
    isVoice
      ? `
- The transcript is spoken language: expect filler words, false starts, self-corrections and speech-recognition errors. Read past them, and when the person corrects themselves keep the corrected version
- Ignore anything the person says to the recorder rather than about themselves (e.g. "let me start over", "what else should I say")
- Spoken numbers, places and names may be mis-transcribed; only fill a field when you are confident what was meant`
      : ''
  }

SCHEMA (each value describes the expected type and accepted values):
${JSON.stringify(PROFILE_FIELDS, null, 2)}

${isVoice ? 'TRANSCRIPT TO ANALYZE' : 'TEXT TO ANALYZE'}:
`
  const text = EXTRACTION_PROMPT + content
  if (text.length > MAX_CONTEXT_LENGTH) {
    log('Content exceeds maximum length, will be cropped', {length: text.length})
  }
  debug({text})

  const outputText = await callGemini(text)
  // const outputText = {pref_age_min: 0, pref_age_max: 120}

  if (!outputText) {
    throw APIErrors.internalServerError('Failed to parse LLM response')
  }

  let parsed: Partial<ProfileWithoutUser>
  try {
    parsed = typeof outputText === 'string' ? JSON.parse(outputText) : outputText
    parsed = await validateProfileFields(parsed, validChoices)
    parsed = await resolveTaxonomies(parsed)
    // The bio column holds rich text; the model answers with plain prose.
    if (typeof parsed.bio === 'string') {
      parsed.bio = parsed.bio.trim() ? textToJSONContent(parsed.bio) : undefined
    }
    parsed = removeNullOrUndefinedProps(parsed)
  } catch (parseError) {
    log('Failed to parse LLM response as JSON', {outputText, parseError})
    throw APIErrors.internalServerError('Failed to parse extracted data')
  }

  return parsed
}

/**
 * Notion serves nothing but an empty SPA shell to a plain fetch ("JavaScript must be enabled in
 * order to use Notion."), and rejects crawler user agents with a 403. Its internal `loadPageChunk`
 * API, on the other hand, returns the full content of a publicly shared page without auth, so we
 * use that instead of trying to scrape the HTML.
 */
async function fetchNotionRecordMap(pageId: string): Promise<NotionRecordMap> {
  const blocks: NotionRecordMap['block'] = {}
  let cursor: any = {stack: []}

  // Long pages come back paginated; keep pulling chunks until Notion hands back an empty cursor.
  for (let chunk = 0; chunk < MAX_NOTION_CHUNKS; chunk++) {
    const response = await fetch('https://www.notion.so/api/v3/loadPageChunk', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': chromeUserAgent('linux'),
      },
      body: JSON.stringify({
        pageId,
        limit: 100,
        cursor,
        chunkNumber: chunk,
        verticalColumns: false,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      log('Notion API error', {pageId, status: response.status, error: errorText.slice(0, 500)})
      throw new Error(`Failed to fetch Notion page: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    Object.assign(blocks, data?.recordMap?.block ?? {})

    // loadPageChunk returns `cursor`; some responses use the plural `cursors` array instead.
    cursor = data?.cursor ?? data?.cursors?.[0]
    if (!cursor?.stack?.length) break
  }

  return {block: blocks}
}

/**
 * datefirefly.com builds its profile pages in the browser, so a plain fetch of `/u/<username>` only
 * ever gets placeholders. The page fills itself in from a public Supabase RPC — a function Firefly
 * named `get_public_profile` and granted to the `anon` role — so we ask it directly, exactly as the
 * visitor's browser does. `FIREFLY_ANON_KEY` is the site's public anon key, shipped verbatim in its
 * client bundle; it identifies the project, not a user, and nothing here defeats a login, a rate
 * limit or any other gate.
 *
 * Two limits are deliberate, and both are load-bearing rather than stylistic:
 *
 * 1. Only ever on behalf of someone importing their own profile — see `fetchOnlineProfile`'s
 *    `userInitiated` option. Firefly's robots.txt disallows `/u/`, so we do not crawl these pages
 *    of our own accord; we read one when its owner hands us the link. That also keeps the personal
 *    data flowing from the data subject rather than being collected behind their back, which is
 *    what makes a lawful basis available at all (and avoids the GDPR Art. 14 duty that attaches to
 *    data obtained from anywhere else).
 * 2. Only the fields the profile page itself displays, and never the quiz endpoint — see
 *    `FireflyProfile`. Those answers are Art. 9 special-category data and are not needed here.
 */
const FIREFLY_RPC_URL = 'https://khzlfnfbpshvzkouzugj.supabase.co/rest/v1/rpc'
const FIREFLY_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtoemxmbmZicHNodnprb3V6dWdqIiwicm9sZSI6ImFub24iLCJpYXQiOjE2NDU4NTkzNjEsImV4cCI6MTk2MTQzNTM2MX0.F5kGAo0o9rjBeDN76QKkapl0d1sl3ZhFy7UX6GhE30w'

async function fetchFireflyProfile(username: string): Promise<JSONContent> {
  const response = await fetch(`${FIREFLY_RPC_URL}/get_public_profile`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apiKey: FIREFLY_ANON_KEY,
      Authorization: `Bearer ${FIREFLY_ANON_KEY}`,
    },
    body: JSON.stringify({p_identifier: username}),
  })

  if (!response.ok) {
    const errorText = await response.text()
    log('Firefly API error', {username, status: response.status, error: errorText.slice(0, 500)})
    throw new Error(`Failed to fetch Firefly profile: ${response.status} ${response.statusText}`)
  }

  const data = await response.json()
  const profile: FireflyProfile | undefined = Array.isArray(data) ? data[0] : undefined

  // The site itself redirects to /404 when the RPC comes back empty, so an unknown username is the
  // likely cause rather than anything going wrong on our side.
  if (!profile) {
    throw APIErrors.badRequest(`No Firefly profile found at datefirefly.com/u/${username}.`)
  }

  return fireflyProfileToJSONContent(profile)
}

/**
 * setupsheet.love is a client-rendered app whose `/record/<id>` pages are served as an empty shell;
 * the sheet itself arrives from `GET /api/records/<id>` on the same origin. That endpoint takes no
 * key and no session — it is the request the page makes on load — so we make the same one.
 *
 * As with Firefly, two limits are deliberate. We read a sheet only when the person importing hands
 * us the link (the pages carry `noindex` and are not linked from anywhere, so there is nothing to
 * crawl and we do not go looking). See {@link SetupSheetRecord}.
 */
async function fetchSetupSheetRecord(recordId: string): Promise<JSONContent> {
  const response = await fetch(
    `https://setupsheet.love/api/records/${encodeURIComponent(recordId)}`,
    {headers: {Accept: 'application/json'}},
  )

  if (!response.ok) {
    const errorText = await response.text()
    log('Setup Sheet API error', {
      recordId,
      status: response.status,
      error: errorText.slice(0, 500),
    })
    // The site itself shows "Record not found" for these, so an unknown or retired link is the
    // likely cause rather than anything going wrong on our side.
    if (response.status === 404) {
      throw APIErrors.badRequest(
        `No Setup Sheet found at setupsheet.love/record/${recordId}. Please check the link.`,
      )
    }
    throw new Error(`Failed to fetch Setup Sheet: ${response.status} ${response.statusText}`)
  }

  const data = await response.json()
  const record: SetupSheetRecord | undefined = data?.record
  if (!record) {
    throw APIErrors.badRequest(
      `No Setup Sheet found at setupsheet.love/record/${recordId}. Please check the link.`,
    )
  }

  return setupSheetRecordToJSONContent(record)
}

/**
 * Rejects URLs we know we cannot read, with a message that tells the user what to do instead. Kept
 * separate from `fetchOnlineProfile` so the endpoint can run it synchronously: extraction is
 * otherwise fire-and-forget, and an error raised in there only ever reaches the client as a generic
 * `status: 'error'`.
 */
export function assertProfileUrlIsFetchable(url: string) {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw APIErrors.badRequest(`${url} is not a valid link.`)
  }

  // `fetch` speaks more than http: `file:///etc/passwd` and friends are not pages anyone can
  // publish a profile at, so they are only ever an attempt to read something of ours.
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw APIErrors.badRequest(
      'Only http and https links can be read. Please copy the text of the profile and paste it instead.',
    )
  }

  // A profile is published under a name, on the port of its scheme. A link to a bare address
  // (`http://203.0.113.7/`, `http://[::1]/`, `http://2852039166/`, which `new URL()` has already
  // turned into dotted form) or to a port of its own is somebody looking for a service, not a page.
  // On top of what `safeFetch` refuses, not in its place: that one decides by where an address
  // leads, for every caller, and this one turns the whole kind of link down for the import alone.
  // Only the link a member pastes is checked here; a redirect from it is `safeFetch`'s to judge.
  if (isIP(parsed.hostname.replace(/^\[|]$/g, '')) || parsed.port) {
    throw APIErrors.badRequest(
      'Links to an IP address or to a port of their own cannot be read. Please copy the text of the profile and paste it instead.',
    )
  }

  const blockedHost = getBlockedProfileHost(url)
  if (blockedHost) {
    throw APIErrors.badRequest(
      `${blockedHost} profiles cannot be read automatically. Please copy the text of the profile and paste it instead.`,
    )
  }
}

/**
 * How much text a page must hold besides a notice to be taken for the page. Under it, the notice was
 * the answer: the sentence about our browser alone, or a login form with its few labels.
 */
const MIN_TEXT_BESIDE_NOTICE = 200

/**
 * One message per host and kind of notice a day, on each instance: the first import says everything
 * the hundredth would. The host and the kind only, never a word of the page.
 */
const noticeReportedAt = new Map<string, number>()

async function reportPageNotices(host: string, notices: PageNoticeKind[]) {
  const now = Date.now()
  const fresh = notices.filter((kind) => {
    const last = noticeReportedAt.get(`${host}:${kind}`)
    return last === undefined || now - last > DAY_MS
  })
  if (!fresh.length) return
  for (const kind of fresh) noticeReportedAt.set(`${host}:${kind}`, now)
  await sendDiscordMessage(
    `Profile import: ${host} answered a member's link with a notice (${fresh.join(', ')}) where the page ` +
      'should be. The notice was kept out of the profile, but the page may not have been read: see docs/profile-import.md.',
    'health',
  )
}

type OnlineProfileLimits = {
  // The time covers the whole download, body included, so a larger page needs more of both.
  maxPageBytes?: number
  timeoutMs?: number
  /** False for the daily check, which reports what it finds in one message of its own. */
  reportNotices?: boolean
}

/** The page behind a link as rich text, for the importer. See {@link readOnlineProfile}. */
export async function fetchOnlineProfile(
  url: string | undefined,
  limits: OnlineProfileLimits = {},
): Promise<JSONContent> {
  return (await readOnlineProfile(url, limits)).content
}

/**
 * The page behind a link, and the notices that were taken out of it (`shared/page-notices`): a site's
 * word to our reader about its browser, JavaScript, robots or a login, which is not the author's.
 */
export async function readOnlineProfile(
  url: string | undefined,
  limits: OnlineProfileLimits = {},
): Promise<{content: JSONContent; notices: PageNoticeKind[]}> {
  let {maxPageBytes = MAX_PROFILE_PAGE_BYTES, timeoutMs} = limits
  const {reportNotices = true} = limits
  if (!url) throw APIErrors.badRequest('Content or URL is required')
  assertProfileUrlIsFetchable(url)

  try {
    // 1a. Notion shortcut — must run before the generic fetch, which only ever gets the SPA shell.
    const notionPageId = extractNotionPageId(url)
    if (notionPageId) {
      const recordMap = await fetchNotionRecordMap(notionPageId)
      log('Fetched content from Notion', {
        url,
        pageId: notionPageId,
        blockCount: Object.keys(recordMap.block ?? {}).length,
      })
      return {content: notionRecordMapToJSONContent(recordMap, notionPageId), notices: []}
    }

    // 1b. Firefly shortcut — same story as Notion: the page has no content until its JS runs. Read
    // only for the person importing their own profile; see `fetchFireflyProfile` for why.
    const fireflyUsername = extractFireflyUsername(url)
    if (fireflyUsername) {
      const parsed = await fetchFireflyProfile(fireflyUsername)
      log('Fetched content from Firefly', {url, username: fireflyUsername})
      if (!hasText(parsed)) {
        throw APIErrors.badRequest(
          `The Firefly profile at ${url} has no text to read. Please copy the text and paste it instead.`,
        )
      }
      return {content: parsed, notices: []}
    }

    // 1c. Setup Sheet shortcut — a Vite app, so the fetched HTML is an empty `<div id="root">`.
    const setupSheetRecordId = extractSetupSheetRecordId(url)
    if (setupSheetRecordId) {
      const parsed = await fetchSetupSheetRecord(setupSheetRecordId)
      log('Fetched content from Setup Sheet', {url, recordId: setupSheetRecordId})
      if (!hasText(parsed)) {
        throw APIErrors.badRequest(
          `The Setup Sheet at ${url} has no text to read. Please copy the text and paste it instead.`,
        )
      }
      return {content: parsed, notices: []}
    }

    // 1d. Google Docs shortcut
    const googleDocId = extractGoogleDocId(url)
    if (googleDocId) {
      url = `https://docs.google.com/document/d/${googleDocId}/export?format=html`
      // A caller that allows more (a script) keeps what it asked for.
      maxPageBytes = Math.max(maxPageBytes, MAX_GOOGLE_DOC_BYTES)
      timeoutMs = Math.max(timeoutMs ?? 0, GOOGLE_DOC_TIMEOUT_MS)
    }

    // 2. Fetch with realistic browser headers to avoid scraping detection
    // Try multiple user agents for better success rate
    // The versions come from today's date, never from a constant: see `shared/browser-user-agent`.
    const userAgents = browserUserAgents()

    const baseHeaders = {
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
      DNT: '1',
      Connection: 'keep-alive',
      'Upgrade-Insecure-Requests': '1',
      'Sec-Fetch-Dest': 'document',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Site': 'none',
      'Sec-Fetch-User': '?1',
      'Cache-Control': 'max-age=0',
    }

    let lastError: Error | null = null
    let response: Response | null = null

    // Try different user agents until one works
    for (const userAgent of userAgents) {
      try {
        const headers = {...baseHeaders, 'User-Agent': userAgent}
        // `safeFetch`, not `fetch`: the URL is whatever the user typed, and this request leaves
        // from inside our own network. It checks every hop against the private ranges and gives up
        // on a host that never answers.
        response = await safeFetch(url, {headers, timeoutMs})

        if (response.ok) {
          break // Success, exit the loop
        } else {
          lastError = new Error(`Failed to fetch: ${response.status} ${response.statusText}`)
          await sleep(2000)
        }
      } catch (error) {
        // A link pointing inside our network will not answer differently to the next user agent,
        // and the user needs to be told what is wrong rather than left with a generic failure.
        if (error instanceof BlockedUrlError) {
          throw APIErrors.badRequest(
            `${new URL(url).hostname} is not a public address we can read. Please copy the text of the profile and paste it instead.`,
          )
        }
        lastError = error as Error
        // continue // Try next user agent
      }
    }

    if (!response || !response.ok) {
      throw lastError || new Error('Failed to fetch with all user agents')
    }

    const contentType = response.headers.get('content-type') ?? ''
    let content: string
    try {
      content = await readTextWithLimit(response, maxPageBytes)
    } catch (error) {
      if (error instanceof ResponseTooLargeError) {
        throw APIErrors.badRequest(
          `The page at ${new URL(url).hostname} is too large to read. Please copy the text of the profile and paste it instead.`,
        )
      }
      throw error
    }

    log('Fetched content from URL', {url, contentType, contentLength: content.length})
    debug({content})

    // 3. Route by content type
    const converted = convertToJSONContent(content, contentType, url)

    // 4. Take out what the site said to our reader and not to its visitors. It answered 200, so
    // nothing else would stop "This browser version is no longer supported" from becoming a bio.
    const {content: parsed, notices} = dropPageNotices(converted)
    if (notices.length) {
      const host = new URL(url).hostname
      log('Notice taken out of an imported page', {url, notices})
      if (reportNotices) await reportPageNotices(host, notices)
      if (parseJsonContentToText(parsed).trim().length < MIN_TEXT_BESIDE_NOTICE) {
        throw APIErrors.badRequest(
          `We could not read the page at ${host}: it answered with a notice (${notices.join(', ')}) in place of its content. Please copy the text and paste it instead.`,
        )
      }
    }

    // A page that fetches fine but yields no text is a client-rendered app whose content never
    // reached us. Extracting from it would silently produce an empty profile, so say so instead.
    if (!hasText(parsed)) {
      throw APIErrors.badRequest(
        `We could not read any text from ${new URL(url).hostname}: the page builds its content with JavaScript. Please copy the text and paste it instead.`,
      )
    }

    return {content: parsed, notices}
  } catch (error) {
    log('Error fetching URL', {url, error})
    // Errors we raised ourselves already say something useful; only the rest need the generic one.
    if (error instanceof APIError) throw error
    throw APIErrors.badRequest('Failed to fetch content from URL')
  }
}

/**
 * The folder imported images are copied into: `user-images/<username>/imported`. Signup autofills *before* `create-user-and-profile` runs, so there is no
 * user row to read the username from yet — hence the one the client picked, exactly as
 * `AddPhotosWidget` already does for uploads. It is never taken on trust: a name that belongs to
 * somebody else falls back to the uid, so no one can write into another profile's folder.
 *
 * Both inputs are optional. `username` is: clients from before it existed never send it, and a
 * signed-in user's stored name is preferred over it anyway. `uid` is because a script can call the
 * handler directly with no auth at all — with neither, the images land in
 * {@link FALLBACK_IMAGE_FOLDER_NAME} rather than under `undefined`.
 */
export async function resolveImageFolderName(
  uid: string | undefined,
  requested: string | undefined,
): Promise<string> {
  const user = uid ? await getUser(uid) : null
  if (user) return user.username

  const ownFolder = uid ?? FALLBACK_IMAGE_FOLDER_NAME
  const cleaned = requested ? cleanUsername(requested) : ''
  if (!cleaned) return ownFolder
  const owner = await getUserByUsername(cleaned)
  return owner ? ownFolder : cleaned
}

export const llmExtractProfileEndpoint: APIHandler<'llm-extract-profile'> = async (
  parsedBody,
  auth,
  req,
) => {
  const {url, locale, source} = parsedBody
  const content = parsedBody.content

  if (content && url) {
    throw APIErrors.badRequest('Content and URL cannot be provided together')
  }

  // Checked here and not only in fetchOnlineProfile: the fetch happens after we have already
  // replied, so this is the last point at which the client can still be told why.
  if (url) assertProfileUrlIsFetchable(url)

  const uid: string | undefined = auth?.uid

  // Check cache based on parsedBody hash
  const cacheKey = getCacheKey(parsedBody, uid ?? FALLBACK_IMAGE_FOLDER_NAME)
  // The table every instance reads, or the files of this one when it cannot be read.
  const stored = await readExtraction(cacheKey)
  const cached = stored === undefined ? await getCachedResult(cacheKey) : null
  if (cached || typeof stored === 'object') {
    log('Returning cached profile', {cacheKey: cacheKey.substring(0, 8)})
    return (cached ?? stored) as {
      profile: Partial<ProfileWithoutUser>
      status: 'success' | 'error' | 'pending'
      error?: string
    }
  }

  // Check if already processing
  if (stored === 'pending' || (stored === undefined && (await isProcessing(cacheKey)))) {
    log('Profile extraction already in progress', {cacheKey: cacheKey.substring(0, 8)})
    return {profile: {}, status: 'pending'}
  }

  // From here on this request starts an extraction, which is the call that costs money: it is taken
  // from the day's quota (docs/rate-limiting.md). The polls above take nothing.
  const quotaTaken = await assertQuota('extract', quotaCaller(auth, req))

  // Start processing asynchronously
  const claimed =
    stored === undefined
      ? undefined
      : await claimExtraction(cacheKey, uid ?? FALLBACK_IMAGE_FOLDER_NAME)
  if (claimed === false) {
    // Another request started it between the read above and here. That one took its own place in
    // the quota; this one starts nothing and gives its place back.
    await giveBackQuota(quotaTaken)
    log('Profile extraction already in progress', {cacheKey: cacheKey.substring(0, 8)})
    return {profile: {}, status: 'pending'}
  }
  if (claimed === undefined) await setProcessing(cacheKey)

  const imageFolderName = await resolveImageFolderName(uid, parsedBody.username)

  // Kick off async processing (don't await)
  processAndCache(cacheKey, imageFolderName, content, url, locale, source, uid, quotaTaken).catch(
    (err) => {
      log('Unexpected error in async processing', {cacheKey, error: err})
    },
  )

  log('Started async profile extraction', {cacheKey: cacheKey.substring(0, 8)})
  return {profile: {}, status: 'pending'}
}
