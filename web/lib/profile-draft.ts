import {ProfileWithoutUser} from 'common/profiles/profile'
import {
  fieldOfColumn,
  PROFILE_FIELDS,
  PROFILE_SECTIONS,
  ProfileSection,
} from 'common/profiles/visibility'
import {DAY_MS} from 'common/util/time'
import {isEmpty, isEqual, isPlainObject} from 'lodash'
import {safeLocalStorage} from 'web/lib/util/local'

/**
 * The changes of a profile form that were not saved, kept in the browser (docs/profile-drafts.md).
 *
 * A draft holds the difference to the saved profile, not a copy of the form. A copy would bring
 * back every field as it was when the draft was written, and so undo whatever was saved since from
 * another device or from the bio editor of the profile page.
 *
 * Nothing here is applied on its own: `/profile` asks before it restores a draft, since a draft
 * left behind without a thought would otherwise be saved with the next small edit.
 */

/** How long a draft is offered. The offer shows its date, and restoring takes a click. */
export const PROFILE_DRAFT_TTL_MS = 30 * DAY_MS

/** What a form holds, and what a draft is the difference of. */
export type DraftState = {
  profile: Partial<ProfileWithoutUser>
  name?: string
  /** Sign-up only: `/profile` does not edit it. */
  username?: string
  /** What the page keeps beside the profile row (the spaces ticked under a field, ...). */
  extra?: Record<string, unknown>
}

export type DraftChanges = {
  /** The columns that differ from the saved profile, with the form's value. */
  profile: Partial<ProfileWithoutUser>
  /**
   * The columns the form holds as `undefined` where the saved profile has a value. Kept apart
   * because JSON has no `undefined`, and `null` is not the same thing to the save: an `undefined`
   * column is left out of the request, a `null` one is cleared.
   */
  cleared?: string[]
  name?: string
  username?: string
  extra?: Record<string, unknown>
}

export type ProfileDraft = DraftChanges & {
  /** When the draft was last written, in ms. */
  savedAt: number
}

/** The edit form at `/profile`. */
export const profileDraftKey = (userId: string) => `profile-draft-v1-${userId}`
/** The bio editor of the profile page, which saves on its own. */
export const bioDraftKey = (userId: string) => `bio-draft-v1-${userId}`
/** The sign-up form, before there is a profile. */
export const signupDraftKey = (userId: string) => `signup-draft-v1-${userId}`

// Not profile columns the form edits. `bio_length` follows `bio` (below).
const IGNORED_COLUMNS = new Set(['user', 'bio_length'])

const isBlank = (value: unknown) =>
  value == null ||
  value === '' ||
  ((Array.isArray(value) || isPlainObject(value)) && isEmpty(value))

/**
 * Whether the form and the saved profile say the same thing. An answer that was never given is
 * `null` from the database and `''`, `[]` or `undefined` once a field has been touched and
 * emptied again: all of them are "no answer".
 */
export const sameDraftValue = (a: unknown, b: unknown) =>
  (isBlank(a) && isBlank(b)) || isEqual(a, b)

/** What `current` changes in `base`, or undefined when nothing. */
export function diffDraftState(base: DraftState, current: DraftState): DraftChanges | undefined {
  const baseProfile = base.profile as Record<string, unknown>
  const currentProfile = current.profile as Record<string, unknown>
  const profile: Record<string, unknown> = {}
  const cleared: string[] = []
  for (const column of new Set([...Object.keys(baseProfile), ...Object.keys(currentProfile)])) {
    if (IGNORED_COLUMNS.has(column)) continue
    const value = currentProfile[column]
    if (sameDraftValue(baseProfile[column], value)) continue
    if (value === undefined) cleared.push(column)
    else profile[column] = value
  }
  // The length is the bio's, and is saved with it.
  if ('bio' in profile) profile.bio_length = currentProfile.bio_length ?? 0

  const extra: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(current.extra ?? {})) {
    if (!sameDraftValue(base.extra?.[key], value)) extra[key] = value
  }

  const changes: DraftChanges = {profile: profile as Partial<ProfileWithoutUser>}
  if (cleared.length) changes.cleared = cleared
  if (!sameDraftValue(base.name, current.name)) changes.name = current.name ?? ''
  if (!sameDraftValue(base.username, current.username)) changes.username = current.username ?? ''
  if (!isEmpty(extra)) changes.extra = extra

  const empty =
    isEmpty(profile) &&
    !cleared.length &&
    changes.name === undefined &&
    changes.username === undefined &&
    isEmpty(extra)
  return empty ? undefined : changes
}

/** The state with the draft's changes on top. Everything the draft does not name is left alone. */
export function applyDraft<S extends DraftState>(state: S, draft: DraftChanges): S {
  const profile: Record<string, unknown> = {...state.profile, ...draft.profile}
  for (const column of draft.cleared ?? []) profile[column] = undefined
  return {
    ...state,
    profile,
    ...(draft.name !== undefined && {name: draft.name}),
    ...(draft.username !== undefined && {username: draft.username}),
    ...(draft.extra && {extra: {...state.extra, ...draft.extra}}),
  } as S
}

/**
 * The draft without what the saved profile already says, or undefined when nothing is left: a
 * field saved since from somewhere else with the same value is no longer an unsaved change.
 */
export function pruneDraft(draft: ProfileDraft, saved: DraftState): ProfileDraft | undefined {
  const changes = diffDraftState(saved, applyDraft(saved, draft))
  return changes && {...changes, savedAt: draft.savedAt}
}

const isDraft = (value: unknown): value is ProfileDraft =>
  isPlainObject(value) &&
  typeof (value as ProfileDraft).savedAt === 'number' &&
  isPlainObject((value as ProfileDraft).profile)

/** The stored draft. One past its time, or not a draft, is removed and not returned. */
export function readDraft(key: string, now = Date.now()): ProfileDraft | undefined {
  const raw = safeLocalStorage?.getItem(key)
  if (!raw) return undefined
  let draft: unknown
  try {
    draft = JSON.parse(raw)
  } catch {
    draft = undefined
  }
  if (!isDraft(draft) || now - draft.savedAt > PROFILE_DRAFT_TTL_MS) {
    safeLocalStorage?.removeItem(key)
    return undefined
  }
  return draft
}

export function writeDraft(key: string, changes: DraftChanges, now = Date.now()) {
  try {
    safeLocalStorage?.setItem(key, JSON.stringify({...changes, savedAt: now}))
  } catch {
    // Storage full or refused: the form goes on without a draft.
  }
}

export const removeDraft = (key: string) => safeLocalStorage?.removeItem(key)

/**
 * The stored draft that still changes something in `saved`: what a page offers to restore. A draft
 * with nothing left in it is removed.
 */
export function readPendingDraft(
  key: string,
  saved: DraftState,
  now = Date.now(),
): ProfileDraft | undefined {
  const draft = readDraft(key, now)
  if (!draft) return undefined
  const pending = pruneDraft(draft, saved)
  if (!pending) removeDraft(key)
  return pending
}

/**
 * Where a draft's changes are, to name them in the offer: the form's sections in form order,
 * whether the name is one of them, and whether there is anything that belongs to no section (the
 * profile's audience, a space ticked under a field).
 */
export function draftSections(draft: DraftChanges) {
  const sections = new Set<ProfileSection>()
  let other = !isEmpty(draft.extra) || draft.username !== undefined
  for (const column of [...Object.keys(draft.profile), ...(draft.cleared ?? [])]) {
    const field = fieldOfColumn(column)
    if (field) sections.add(PROFILE_FIELDS[field].section)
    else other = true
  }
  return {
    sections: PROFILE_SECTIONS.filter((section) => sections.has(section)),
    name: draft.name !== undefined,
    other,
  }
}
