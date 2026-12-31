import {type JSONContent} from '@tiptap/core'
import {MAX_DESCRIPTION_LENGTH} from 'common/envs/constants'
import {FEED_VISIBILITY_LEVELS} from 'common/feed/feed'
import {MAX_PRONOUNS_LENGTH, normalizeGender, normalizeGenders} from 'common/gender'
import {MAX_PREF_MAX_DISTANCE, MIN_PREF_MAX_DISTANCE} from 'common/max-distance'
import {normalizeOrientations} from 'common/orientation'
import {MAX_PROFILE_AGE, MIN_PROFILE_AGE, STORED_BIRTH_DATE_REGEX} from 'common/profiles/birth-date'
import {AUDIENCES, PROFILE_FIELD_KEYS, type ProfileFieldKey} from 'common/profiles/visibility'
import {
  COVID_PRECAUTION_CHOICES,
  IMPACT_GIVING_CHOICES,
  MIN_SINCE_YEAR,
  VEGAN_ACTIVISM_CHOICES,
  VEGAN_REASON_CHOICES,
  VEGAN_SCOPE_CHOICES,
} from 'common/spaces'
import {arrify} from 'common/util/array'
import {isOwnImageUrl} from 'common/util/image-url'
import {stripForeignMedia} from 'common/util/rich-text-media'
import {z} from 'zod'

/**
 * A photo URL other members will load: only images we host, so a member cannot point theirs at a
 * server that logs who views it. See {@link isOwnImageUrl}.
 */
export const ownImageUrl = z
  .string()
  .refine(isOwnImageUrl, {message: 'Photos must be uploaded to Compass'})

/* GET request array can be like ?a=1 or ?a=1&a=2  */
export const arraybeSchema = z.array(z.string()).or(z.string()).transform(arrify)

/** The shape of a rich-text node, and of the nodes inside it. Says nothing about what they hold. */
const contentNodeSchema: z.ZodType<JSONContent> = z.lazy(() =>
  z.intersection(
    z.record(z.any()),
    z.object({
      type: z.string().optional(),
      attrs: z.record(z.any()).optional(),
      content: z.array(contentNodeSchema).optional(),
      marks: z
        .array(
          z.intersection(
            z.record(z.any()),
            z.object({
              type: z.string(),
              attrs: z.record(z.any()).optional(),
            }),
          ),
        )
        .optional(),
      text: z.string().optional(),
    }),
  ),
)

/**
 * Rich text a member writes: a bio, a message, a comment, a forum post. Parsing it takes out the
 * pictures and videos that are not hosted by us, the rule of {@link ownImageUrl} for the media
 * inside rich text (see {@link stripForeignMedia}). They are taken out without an error, where a
 * photo URL is refused: a picture pasted from another page is one node of a text worth keeping.
 *
 * Every endpoint that takes rich text uses this schema, and a handler is given the parsed value
 * (`validate` in `backend/api/src/helpers/endpoint.ts`), so what is stored is what is left.
 */
export const contentSchema = contentNodeSchema.transform(stripForeignMedia)

/** The stored values of a label → value choices map, as a non-empty tuple for `z.enum`. */
const valuesOf = <T extends string>(choices: Record<string, T>) =>
  Object.values(choices) as [T, ...T[]]

/** "Vegan since", "Since": a plausible year, never one in the future (a year of slack for time zones). */
const sinceYear = z
  .number()
  .int()
  .min(MIN_SINCE_YEAR)
  .max(new Date().getFullYear() + 1)

export const dateSchema = z.union([z.string(), z.date(), z.number()]).pipe(z.coerce.date())

// Old values still arrive for a while after the list was cut down (a tab on the previous release),
// so they are folded here rather than rejected — see `normalizeGender`.
const genderType = z.string().transform(normalizeGender)
// z.union([
//   z.literal('male'),
//   z.literal('female'),
//   z.literal('trans-woman'),
//   z.literal('trans-man'),
//   z.literal('non-binary'),
// ])
const genderTypes = z.array(z.string()).transform(normalizeGenders)

export const zBoolean = z
  .union([z.boolean(), z.string()])
  .transform((val) => val === true || val === 'true')

const linkValueSchema = z.union([z.string(), z.array(z.string())]).nullable()

export const profileSchema = z.object({
  // `age` is derived from `birth_date` by the database and is only still accepted here for clients
  // that predate the column — whatever they send is overwritten from the date. New writers send
  // `birth_date` instead.
  age: z.number().min(MIN_PROFILE_AGE).max(MAX_PROFILE_AGE).optional().nullable(),
  // Mid-year dates only: we ask for a birth year, so a caller sending a real date of birth is
  // rejected here rather than quietly storing one. The database check constraint says the same.
  birth_date: z.string().regex(STORED_BIRTH_DATE_REGEX).optional().nullable(),
  allow_direct_messaging: zBoolean.optional(),
  allow_interest_indicating: zBoolean.optional(),
  // "Only members with a verified main photo can write to me first" (docs/photo-verification.md).
  // `main_photo_verified_at` and `verified_photo_urls` are deliberately absent from this schema:
  // only the API writes them.
  verified_photo_senders_only: zBoolean.optional(),
  // Whether a first message written to this member goes to the third-party AI model that looks for
  // obvious abuse (docs/first-messages.md, "The receiver's switch"). On unless the member turns it off.
  third_party_ai: zBoolean.optional(),
  bio: contentSchema.optional().nullable(),
  bio_length: z.number().optional().nullable(),
  city: z.string().optional().nullable(),
  city_latitude: z.number().optional().nullable(),
  city_longitude: z.number().optional().nullable(),
  country: z.string().optional().nullable(),
  gender: genderType.optional().nullable(),
  geodb_city_id: z.string().optional().nullable(),
  languages: z.array(z.string()).optional().nullable(),
  looking_for_matches: zBoolean.optional(),
  photo_urls: z.array(ownImageUrl).optional().nullable(),
  // Empty means "no photo", as for the other optional strings here.
  pinned_url: ownImageUrl.or(z.literal('')).optional().nullable(),
  pref_age_max: z.number().min(18).max(100).optional().nullable(),
  pref_age_min: z.number().min(18).max(100).optional().nullable(),
  pref_gender: genderTypes.optional().nullable(),
  // Miles between their city and someone else's, past which they don't want to be shown at all.
  // `null` (the default) means no limit — see `PREF_MAX_DISTANCE_CHOICES`.
  pref_max_distance: z
    .number()
    .min(MIN_PREF_MAX_DISTANCE)
    .max(MAX_PREF_MAX_DISTANCE)
    .optional()
    .nullable(),
  pref_relation_styles: z.array(z.string()).optional().nullable(),
  referred_by_username: z.string().optional().nullable(),
  region_code: z.string().optional().nullable(),
  visibility: z.union([z.literal('public'), z.literal('member')]),
  // How much of a *public* profile may be republished off-site (RSS today, ActivityPub later).
  // Optional rather than required like `visibility`: signup does not have to send it, and profiles
  // created before the column existed fall back to the 'basic' column default.
  feed_visibility: z.enum(FEED_VISIBILITY_LEVELS).optional(),
  // Per-field audience exceptions (docs/profile-visibility.md). The whole map is sent and replaces the
  // stored one, so removing a key is how a field goes back to following `visibility`. An
  // unknown key is rejected: it is a client that disagrees with the server about which fields exist, and silently
  // dropping it would leave the member believing something is hidden that is not.
  field_visibility: z
    .record(
      z.enum(PROFILE_FIELD_KEYS as [ProfileFieldKey, ...ProfileFieldKey[]]),
      z.enum(AUDIENCES),
    )
    .optional(),
  wants_kids_strength: z.number().optional().nullable(),
  big5_openness: z.number().min(0).max(100).optional().nullable(),
  big5_conscientiousness: z.number().min(0).max(100).optional().nullable(),
  big5_extraversion: z.number().min(0).max(100).optional().nullable(),
  big5_agreeableness: z.number().min(0).max(100).optional().nullable(),
  big5_neuroticism: z.number().min(0).max(100).optional().nullable(),
  // The two aspects of each trait (common/src/profiles/big5-aspects.ts), on the same scale.
  big5_aspect_intellect: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_openness: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_industriousness: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_orderliness: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_enthusiasm: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_assertiveness: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_compassion: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_politeness: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_withdrawal: z.number().min(0).max(100).optional().nullable(),
  big5_aspect_volatility: z.number().min(0).max(100).optional().nullable(),
  born_in_location: z.string().optional().nullable(),
  causes: z.array(z.string()).optional().nullable(),
  comments_enabled: zBoolean.optional(),
  company: z.string().optional().nullable(),
  diet: z.array(z.string()).optional().nullable(),
  // The fields of the two first spaces (docs/spaces.md §8.1), all optional.
  vegan_since: sinceYear.optional().nullable(),
  vegan_reasons: z
    .array(z.enum(valuesOf(VEGAN_REASON_CHOICES)))
    .optional()
    .nullable(),
  // The member's own words, in the space's section of the profile: as long as a bio may be (the
  // editor's `max`), where they were 500 and 2000 characters and cut an answer off mid-sentence.
  diet_details: z.string().max(MAX_DESCRIPTION_LENGTH).optional().nullable(),
  vegan_activism: z.enum(valuesOf(VEGAN_ACTIVISM_CHOICES)).optional().nullable(),
  vegan_scope: z
    .array(z.enum(valuesOf(VEGAN_SCOPE_CHOICES)))
    .optional()
    .nullable(),
  impact_since: sinceYear.optional().nullable(),
  impact_details: z.string().max(MAX_DESCRIPTION_LENGTH).optional().nullable(),
  impact_giving: z.enum(valuesOf(IMPACT_GIVING_CHOICES)).optional().nullable(),
  // Three ticks of the "Health and accessibility" section, and the answers under the third
  // (docs/covid-conscious-space.md §3, §4). A tick is set when true; false and null both mean not ticked.
  has_disability: zBoolean.optional().nullable(),
  has_chronic_illness: zBoolean.optional().nullable(),
  covid_conscious: zBoolean.optional().nullable(),
  covid_open: zBoolean.optional().nullable(),
  covid_precautions: z
    .array(z.enum(valuesOf(COVID_PRECAUTION_CHOICES)))
    .optional()
    .nullable(),
  covid_precautions_other: z.string().max(MAX_DESCRIPTION_LENGTH).optional().nullable(),
  covid_details: z.string().max(MAX_DESCRIPTION_LENGTH).optional().nullable(),
  covid_partner_needs: z.string().max(MAX_DESCRIPTION_LENGTH).optional().nullable(),
  // "Who can find me" (docs/spaces.md §3). False is refused by the server for a member of no space.
  discoverable_outside_spaces: zBoolean.optional(),
  disabled: zBoolean.optional(),
  drinks_max: z.number().min(0).optional().nullable(),
  drinks_min: z.number().min(0).optional().nullable(),
  drinks_per_month: z.number().min(0).optional().nullable(),
  education_level: z.string().optional().nullable(),
  ethnicity: z.array(z.string()).optional().nullable(),
  has_kids: z.number().min(0).optional().nullable(),
  has_pets: zBoolean.optional().nullable(),
  headline: z.string().optional().nullable(),
  height_in_inches: z.number().optional().nullable(),
  keywords: z.array(z.string()).optional().nullable(),
  image_descriptions: z.any().optional().nullable(),
  interests: z.array(z.string()).optional().nullable(),
  is_smoker: zBoolean.optional().nullable(),
  exercise: z.string().optional().nullable(),
  links: z.record(linkValueSchema).optional(),
  mbti: z.string().optional().nullable(),
  occupation_title: z.string().optional().nullable(),
  political_beliefs: z.array(z.string()).optional().nullable(),
  political_details: z.string().optional().nullable(),
  pref_romantic_styles: z.array(z.string()).optional().nullable(),
  psychedelics: z.string().optional().nullable(),
  cannabis: z.string().optional().nullable(),
  psychedelics_intention: z.array(z.string()).optional().nullable(),
  cannabis_intention: z.array(z.string()).optional().nullable(),
  psychedelics_pref: z.array(z.string()).optional().nullable(),
  cannabis_pref: z.array(z.string()).optional().nullable(),
  raised_in_city: z.string().optional().nullable(),
  raised_in_country: z.string().optional().nullable(),
  raised_in_geodb_city_id: z.string().optional().nullable(),
  raised_in_lat: z.number().optional().nullable(),
  raised_in_lon: z.number().optional().nullable(),
  raised_in_region_code: z.string().optional().nullable(),
  relationship_status: z.array(z.string()).optional().nullable(),
  // Standing consent for an admin to snapshot this profile into a home-page spotlight. Only ever
  // half the gate — a snapshot still has to be built and set live by hand. See
  // `common/profiles/spotlights.ts`.
  spotlight_consent: zBoolean.optional(),
  // The narrower, nested half of that consent: may we also feature the profile on Compass's own
  // social accounts (the Instagram scroll clip in `media-creator`)? Only meaningful while
  // `spotlight_consent` is true, and unlike it, revoking cannot unpublish what is already posted.
  social_media_consent: zBoolean.optional(),
  // The member's opt-out of the supporter badge (past-year donation total on the profile). The
  // donations themselves are admin-entered; this is the only part of the feature a member writes.
  // See `common/donations.ts`.
  donor_badge_hidden: zBoolean.optional(),
  gender_details: z.string().optional().nullable(),
  // How the member asks to be addressed, in their own words. Short, because it sits in the line under
  // the name; an empty box is stored as no answer.
  pronouns: z
    .string()
    .trim()
    .max(MAX_PRONOUNS_LENGTH)
    .transform((value) => value || null)
    .optional()
    .nullable(),
  // Folded like gender: the list was cut down, and a tab on the previous release still sends old values.
  orientation: z.array(z.string()).transform(normalizeOrientations).optional().nullable(),
  orientation_details: z.string().optional().nullable(),
  neurotype: z.array(z.string()).optional().nullable(),
  neurotype_details: z.string().optional().nullable(),
  accessibility_notes: z.string().optional().nullable(),
  online_communities: z.string().optional().nullable(),
  religion: z.array(z.string()).optional().nullable(),
  religious_beliefs: z.string().optional().nullable(),
  twitter: z.string().optional().nullable(),
  university: z.string().optional().nullable(),
  website: z.string().optional().nullable(),
  work: z.array(z.string()).optional().nullable(),
})
