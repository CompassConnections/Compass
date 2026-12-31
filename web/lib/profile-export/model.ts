import {JSONContent} from '@tiptap/core'
import {ENV_CONFIG} from 'common/envs/constants'
import {convertGender, Gender} from 'common/gender'
import {getLocationText} from 'common/geodb'
import {Profile} from 'common/profiles/profile'
import {canViewerSeeField, ProfileViewer, redactProfileFor} from 'common/profiles/visibility'
import {getSocialEntries, getSocialUrl, PLATFORM_LABELS, Site} from 'common/socials'
import {Row} from 'common/supabase/utils'
import {capitalize, keyBy, sortBy, uniq} from 'lodash'
import {
  DetailRow,
  DetailsContext,
  getDetailRows,
  getPersonalityRows,
  healthTicks,
  Translate,
} from 'web/lib/profile/profile-details'
import {SpaceSection, spaceSections} from 'web/lib/spaces/profile-sections'

import {Block, blocksToText, richTextToBlocks} from './rich-text'

/**
 * One member's profile, in the words the page uses, ready to be written out as a file.
 *
 * Built in the browser from the profile the owner already has loaded: nothing here asks the server
 * for anything. Every format (`text.ts`, `json.ts`, `html.ts`, `docx.ts`, `pdf.tsx`) renders this
 * one object, so they cannot disagree about what a profile contains. See docs/profile-export.md.
 */

/**
 * Who the copy is for. `public` and `member` are the profile as a visitor or a signed-in member sees
 * it, through the same `redactProfileFor` the API applies; `everything` is the owner's own view,
 * including the fields they keep to themselves.
 */
export const EXPORT_AUDIENCES = ['public', 'member', 'everything'] as const
export type ExportAudience = (typeof EXPORT_AUDIENCES)[number]

const VIEWER_FOR: Record<ExportAudience, ProfileViewer> = {
  public: {},
  // Any id: the redaction only asks whether the viewer is signed in, not who they are.
  member: {id: 'profile-export'},
  everything: {isOwner: true},
}

export type ExportedAnswer = {
  question: string
  answer: string
  /** The answers they would accept from someone else, their own included when they accept it. */
  acceptable: string[]
  importance: string
  explanation?: string
}

export type ExportSection = {key: string; heading: string; rows: DetailRow[]}

export type ProfileExport = {
  exportedAt: Date
  locale: string
  audience: ExportAudience
  url: string
  name: string
  username: string
  /** Place, age, gender and pronouns, as the line under the name on the page. */
  summary: string[]
  headline?: string
  keywords: string[]
  photos: string[]
  bio?: {text: string; blocks: Block[]}
  /**
   * Why they are vegan, why they live for others: the sections under the bio on the page, with the
   * page's headings (`web/lib/spaces/profile-sections.ts`). Every format writes them after the bio.
   */
  spaceSections: SpaceSection[]
  sections: ExportSection[]
  interests: string[]
  causes: string[]
  links: {label: string; url: string}[]
  onlineCommunities?: string
  accessibilityNotes?: string
  /** "Disabled", "Chronically ill": the ticks the member set, printed above the notes. */
  healthTicks: string[]
  answers: ExportedAnswer[]
  /** The headings and labels each format needs, in the member's language. */
  labels: ExportLabels
}

export type ExportLabels = {
  about: string
  details: string
  personality: string
  interests: string
  causes: string
  links: string
  onlineCommunities: string
  accessibility: string
  answers: string
  acceptable: string
  importance: string
  photos: string
  liveProfile: string
  exportedOn: string
}

export type ExportOptions = {
  audience: ExportAudience
  includePhotos: boolean
  includeAnswers: boolean
}

export type ExportInput = {
  profile: Profile
  answers?: Row<'compatibility_answers'>[]
  questions?: Pick<Row<'compatibility_prompts'>, 'id' | 'question' | 'multiple_choice_options'>[]
  t: Translate
  ctx: DetailsContext
  options: ExportOptions
  now?: Date
}

/** The same four levels the answer form offers, keyed by the number stored with the answer. */
const IMPORTANCE_LABELS: Record<number, [string, string]> = {
  0: ['answers.importance.0', 'Not Important'],
  1: ['answers.importance.1', 'Somewhat Important'],
  2: ['answers.importance.2', 'Important'],
  3: ['answers.importance.3', 'Very Important'],
}

export const profileUrl = (username: string) => `https://${ENV_CONFIG.domain}/${username}`

function optionLabel(options: Record<string, number>, value: number) {
  return Object.entries(options).find(([, v]) => v === value)?.[0]
}

function exportAnswers(
  answers: Row<'compatibility_answers'>[],
  questions: ExportInput['questions'],
  t: Translate,
): ExportedAnswer[] {
  const byId = keyBy(questions ?? [], 'id')
  // Skipped prompts (importance -1) and unanswered ones are not answers.
  const answered = answers.filter((a) => a.importance >= 0 && a.multiple_choice > -1)
  return sortBy(
    answered,
    (a) => -a.importance,
    (a) => (a.explanation ? 0 : 1),
  ).flatMap((a) => {
    const question = byId[a.question_id]
    const options = question?.multiple_choice_options as Record<string, number> | null
    if (!question || !options) return []
    const answer = optionLabel(options, a.multiple_choice)
    if (!answer) return []
    const [key, fallback] = IMPORTANCE_LABELS[a.importance] ?? IMPORTANCE_LABELS[0]
    return [
      {
        question: question.question,
        answer,
        acceptable: a.pref_choices
          .map((choice) => optionLabel(options, choice))
          .filter((label): label is string => !!label),
        importance: t(key, fallback),
        explanation: a.explanation?.trim() || undefined,
      },
    ]
  })
}

/** As `useSortedChoices` on the page: the label sent with the profile, else the option map's. */
function sortedNames(
  ids: string[] | null | undefined,
  names: string[] | null | undefined,
  fallback: Record<string, string> | undefined,
  locale: string,
) {
  return (
    (ids ?? []).map((id, i) => names?.[i] ?? fallback?.[id]).filter(Boolean) as string[]
  ).sort((a, b) => a.localeCompare(b, locale))
}

export function exportLabels(t: Translate): ExportLabels {
  return {
    about: t('profile.bio.about_me', 'About me'),
    details: t('profile.details', 'Details'),
    personality: t('profile.personality', 'Personality'),
    interests: t('profile.interests', 'Interests'),
    causes: t('profile.causes', 'Causes'),
    links: t('profile.links', 'Links'),
    onlineCommunities: t('profile.online_communities_label', 'Hangs out online'),
    accessibility: t('profile.health_accessibility', 'Health and accessibility'),
    answers: t('profile_export.labels.answers', 'Compatibility answers'),
    acceptable: t('profile_export.labels.acceptable', 'Accepts'),
    importance: t('profile_export.labels.importance', 'Importance'),
    photos: t('profile_export.labels.photos', 'Photos'),
    liveProfile: t('profile_export.labels.live_profile', 'Up-to-date profile'),
    exportedOn: t('profile_export.labels.exported_on', 'Exported on'),
  }
}

export function buildProfileExport(input: ExportInput): ProfileExport {
  const {t, ctx, options} = input
  const viewer = VIEWER_FOR[options.audience]
  // The owner's own copy of their profile, narrowed the way the API narrows it for that audience.
  // Hidden fields come back blank, so the row builders below skip them as if they were never set.
  const profile = redactProfileFor(input.profile, viewer)
  const user = input.profile.user

  const gender = profile.gender
    ? capitalize(t(`profile.gender.${profile.gender}`, convertGender(profile.gender as Gender)))
    : undefined
  const summary = [
    getLocationText(profile),
    profile.age ? String(profile.age) : null,
    gender,
    profile.pronouns?.trim(),
  ].filter((part): part is string => !!part)

  const bioBlocks = richTextToBlocks(profile.bio as JSONContent | string | null)
  const labels = exportLabels(t)

  const sections: ExportSection[] = [
    {key: 'details', heading: labels.details, rows: getDetailRows(profile, t, ctx)},
    {key: 'personality', heading: labels.personality, rows: getPersonalityRows(profile, t)},
  ].filter((section) => section.rows.length > 0)

  const photos = options.includePhotos
    ? uniq([profile.pinned_url, ...(profile.photo_urls ?? [])].filter(Boolean) as string[])
    : []

  const links = getSocialEntries(profile.links as any).map(({platform, value}) => ({
    label: PLATFORM_LABELS[platform as Site] ?? platform,
    url: getSocialUrl(platform as Site, value),
  }))

  const answers =
    options.includeAnswers && canViewerSeeField(input.profile, 'answers', viewer)
      ? exportAnswers(input.answers ?? [], input.questions, t)
      : []

  return {
    exportedAt: input.now ?? new Date(),
    locale: ctx.locale,
    audience: options.audience,
    url: profileUrl(user.username),
    name: user.name,
    username: user.username,
    summary,
    headline: profile.headline ?? undefined,
    keywords: (profile.keywords ?? []).map((k) => capitalize(k)),
    photos,
    bio: bioBlocks.length ? {text: blocksToText(bioBlocks), blocks: bioBlocks} : undefined,
    // From the redacted profile, like the rows: hidden from the audience, the columns are blank.
    spaceSections: spaceSections(profile, t, ctx.locale),
    sections,
    interests: sortedNames(
      profile.interests,
      profile.interests_names,
      ctx.choices?.interests,
      ctx.locale,
    ),
    causes: sortedNames(profile.causes, profile.causes_names, ctx.choices?.causes, ctx.locale),
    links,
    onlineCommunities: (profile as any).online_communities || undefined,
    accessibilityNotes: (profile as any).accessibility_notes || undefined,
    healthTicks: healthTicks(profile, t),
    answers,
    labels,
  }
}

/** `jane-compass-profile.md`: the username, so several exports in Downloads stay apart. */
export const exportFilename = (data: ProfileExport, extension: string) =>
  `${data.username}-compass-profile.${extension}`

/**
 * Where the photos after the first go: right below Details, as on the page's own reading order
 * (the first photo heads the document). When Details is hidden from the chosen audience they follow
 * the last section shown, and with no sections at all, the bio. `null` there means "after the bio".
 * (After the bio and the space sections that follow it, which every format writes right after it.)
 */
export function galleryAnchor(data: ProfileExport): string | null {
  return data.sections.find((s) => s.key === 'details')?.key ?? data.sections.at(-1)?.key ?? null
}
