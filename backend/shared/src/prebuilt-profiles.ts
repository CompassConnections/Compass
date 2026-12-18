import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {
  PREBUILT_PROFILE_PATH,
  PREBUILT_PROFILE_TTL_DAYS,
  prebuiltProfileHash,
  PrebuiltProfileLink,
} from 'common/prebuilt-profiles'
import {OPTION_TABLES} from 'common/profiles/constants'
import {ProfileWithoutUser} from 'common/profiles/profile'
import {createHash, randomBytes} from 'crypto'
import {DraftMatch} from 'shared/compatibility/compute-scores'
import {keyedFingerprint} from 'shared/encryption'
import {getBucket} from 'shared/firebase-utils'
import {normalizeEmail} from 'shared/moderation/banned-emails'
import {log} from 'shared/monitoring/log'
import {SupabaseDirectClient} from 'shared/supabase/init'
import {resolveOptionNames} from 'shared/supabase/options'

/** Draft profiles built from a public doc before its author has an account: docs/prebuilt-profiles.md. */

export type PrebuiltProfileRow = {
  id: string
  contact: string
  first_name: string
  source_url: string
  profile: Partial<ProfileWithoutUser>
  claimed_by: string | null
  expires_at: Date
}

export const newPrebuiltToken = () => randomBytes(32).toString('hex')
export const hashPrebuiltToken = (token: string) => createHash('sha256').update(token).digest('hex')

export const prebuiltProfileUrl = (kind: PrebuiltProfileLink, token: string) =>
  `${DEPLOYED_WEB_URL}${PREBUILT_PROFILE_PATH}${prebuiltProfileHash(kind, token)}`

/**
 * A contact is an email address, or a handle behind the name of its network (`signal:ana.12`). Null when
 * it is neither.
 */
export const contactFingerprint = (contact: string) => {
  const normalized = /^[a-z]+:\S+$/i.test(contact.trim())
    ? contact.trim().toLowerCase()
    : normalizeEmail(contact)
  return normalized ? keyedFingerprint('prebuilt-profile-contact', normalized) : null
}

// -------------------------------------------------------------------------------------------------
// Photos
// -------------------------------------------------------------------------------------------------

/**
 * What the import files the draft's photos under, in place of a username: `user-images/<this>/`. One
 * folder per draft, so that deleting a draft deletes its photos and nobody else's. The dash keeps it
 * apart from every username (`cleanUsername`).
 */
export const prebuiltImageFolder = (id: string) => `prebuilt-${id}`

const imagePrefix = (id: string) => {
  // `user-images/prebuilt-` with nothing after it would match the photos of every draft.
  if (!id) throw new Error('prebuilt profile: id is required')
  return `user-images/${prebuiltImageFolder(id)}/`
}

async function deletePrebuiltImages(id: string) {
  const [files] = await getBucket().getFiles({prefix: imagePrefix(id)})
  await Promise.all(files.map((file) => file.delete({ignoreNotFound: true})))
}

/**
 * Copies the draft's photos into the folder of the login that is claiming it, and returns the profile
 * pointing at the copies. From then on they are the member's: a deleted account and an unfinished
 * sign-up both sweep `user-images/<uid>/`. The originals go with the draft.
 */
export async function copyPrebuiltImages(
  id: string,
  uid: string,
  profile: Partial<ProfileWithoutUser>,
): Promise<Partial<ProfileWithoutUser>> {
  if (!uid) throw new Error('copyPrebuiltImages: uid is required')
  const from = imagePrefix(id)
  const to = `user-images/${uid}/`
  const bucket = getBucket()
  const [files] = await bucket.getFiles({prefix: from})
  await Promise.all(
    files.map((file) =>
      file.copy(bucket.file(to + file.name.slice(from.length)), {predefinedAcl: 'publicRead'}),
    ),
  )
  // The urls carry the object's path percent-encoded (`downloadUrl` in rehost-images), in the bio as
  // well as in `pinned_url`, so they are replaced wherever they are.
  return JSON.parse(
    JSON.stringify(profile).replaceAll(encodeURIComponent(from), encodeURIComponent(to)),
  )
}

// -------------------------------------------------------------------------------------------------
// Interests, causes and work
// -------------------------------------------------------------------------------------------------

/** The import answers option ids; a draft keeps names (see the migration). */
export function optionIdsToNames(
  profile: Partial<ProfileWithoutUser>,
  labels: Record<(typeof OPTION_TABLES)[number], Record<string, string>>,
): Partial<ProfileWithoutUser> {
  const result = {...profile}
  for (const table of OPTION_TABLES) {
    const names = (profile[table] ?? []).map((id) => labels[table][id]).filter(Boolean)
    if (names.length) result[table] = names
    else delete result[table]
  }
  return result
}

/**
 * The way back, for the sign-up form. A name that no longer leads to an option is dropped.
 *
 * `withNames` adds the names beside the ids (`interests_names`), as a real profile is sent: the page
 * that shows the draft has only the names of the most used options.
 */
export async function optionNamesToIds(
  pg: SupabaseDirectClient,
  profile: Partial<ProfileWithoutUser>,
  opts: {withNames?: boolean} = {},
): Promise<Partial<ProfileWithoutUser>> {
  const result = {...profile}
  for (const table of OPTION_TABLES) {
    const found = await resolveOptionNames(pg, table, profile[table] ?? [])
    if (found.length) {
      result[table] = found.map((option) => option.id)
      if (opts.withNames) result[`${table}_names`] = found.map((option) => option.name)
    } else delete result[table]
  }
  return result
}

// -------------------------------------------------------------------------------------------------
// Rows
// -------------------------------------------------------------------------------------------------

/** Why no draft may be built for this contact, or null when one may. */
export async function prebuiltContactProblem(
  pg: SupabaseDirectClient,
  contact: string,
): Promise<'invalid' | 'opted_out' | 'contacted' | 'member' | null> {
  const hash = contactFingerprint(contact)
  if (!hash) return 'invalid'
  const past = await pg.oneOrNone<{opted_out: boolean}>(
    `select opted_out from prebuilt_profile_contacts where contact_hash = $(hash)`,
    {hash},
  )
  if (past) return past.opted_out ? 'opted_out' : 'contacted'
  const member = await pg.oneOrNone(
    `select 1 from private_users where lower(data ->> 'email') = lower($(contact)) limit 1`,
    {contact: contact.trim()},
  )
  return member ? 'member' : null
}

/**
 * Saves the draft, and records that its author has been written to, in one transaction. The contact
 * is the lock: a second run for the same address or handle, under any spelling of it, throws on the primary key.
 */
export async function savePrebuiltProfile(
  pg: SupabaseDirectClient,
  draft: {
    id: string
    token: string
    contact: string
    firstName: string
    sourceUrl: string
    profile: Partial<ProfileWithoutUser>
    matches: DraftMatch[]
  },
): Promise<{expiresAt: Date}> {
  const hash = contactFingerprint(draft.contact)
  if (!hash) throw new Error('savePrebuiltProfile: not an email address or a handle')
  return pg.tx(async (tx) => {
    await tx.none(`insert into prebuilt_profile_contacts (contact_hash) values ($(hash))`, {hash})
    const row = await tx.one<{expires_at: Date}>(
      `insert into prebuilt_profiles
         (id, token_hash, contact, first_name, source_url, profile, matches, expires_at)
       values ($(id), $(tokenHash), $(contact), $(firstName), $(sourceUrl), $(profile)::jsonb,
               $(matches)::jsonb, now() + make_interval(days => $(days)))
       returning expires_at`,
      {
        id: draft.id,
        tokenHash: hashPrebuiltToken(draft.token),
        contact: draft.contact.trim(),
        firstName: draft.firstName,
        sourceUrl: draft.sourceUrl,
        profile: JSON.stringify(draft.profile),
        matches: JSON.stringify(draft.matches.map(({userId, score}) => ({userId, score}))),
        days: PREBUILT_PROFILE_TTL_DAYS,
      },
    )
    return {expiresAt: new Date(row.expires_at)}
  })
}

/**
 * Puts a profile read again in place of a draft's, for a doc that was read badly the first time. The
 * link, the contact and the day of deletion stay as they are, so a message already written still
 * holds. Not once the author has opened the draft in the sign-up form: they are editing the old one.
 * The photos nothing points at any more are deleted.
 */
export async function replacePrebuiltProfileContent(
  pg: SupabaseDirectClient,
  id: string,
  content: {profile: Partial<ProfileWithoutUser>; matches: DraftMatch[]},
) {
  const profile = JSON.stringify(content.profile)
  const replaced = await pg.oneOrNone(
    `update prebuilt_profiles
     set profile = $(profile)::jsonb, matches = $(matches)::jsonb
     where id = $(id) and claimed_by is null and expires_at > now()
     returning id`,
    {
      id,
      profile,
      matches: JSON.stringify(content.matches.map(({userId, score}) => ({userId, score}))),
    },
  )
  if (!replaced) throw new Error('the draft is gone, or its author has opened it to sign up')
  // The urls carry the object's path percent-encoded, as in `copyPrebuiltImages`.
  const [files] = await getBucket().getFiles({prefix: imagePrefix(id)})
  await Promise.all(
    files
      .filter((file) => !profile.includes(encodeURIComponent(file.name)))
      .map((file) => file.delete({ignoreNotFound: true})),
  )
}

/** The draft a link opens, or null once it expired or its author has finished signing up. */
export const getPrebuiltProfile = (pg: SupabaseDirectClient, token: string) =>
  pg.oneOrNone<PrebuiltProfileRow>(
    `select d.id, d.contact, d.first_name, d.source_url, d.profile, d.claimed_by, d.expires_at
     from prebuilt_profiles d
     where d.token_hash = $(hash)
       and d.expires_at > now()
       and not exists (select 1 from users u where u.id = d.claimed_by)`,
    {hash: hashPrebuiltToken(token)},
  )

/** Photos first: a failure in between leaves the row, and the next run finds it again. */
export async function deletePrebuiltProfile(pg: SupabaseDirectClient, id: string) {
  await deletePrebuiltImages(id)
  await pg.none(`delete from prebuilt_profiles where id = $(id)`, {id})
}

/** The person asked for the draft to go, which also means: never write to them again. */
export async function optOutOfPrebuiltProfile(
  pg: SupabaseDirectClient,
  draft: Pick<PrebuiltProfileRow, 'id' | 'contact'>,
) {
  const hash = contactFingerprint(draft.contact)
  if (hash) {
    await pg.none(
      `insert into prebuilt_profile_contacts (contact_hash, opted_out)
       values ($(hash), true)
       on conflict (contact_hash) do update set opted_out = true`,
      {hash},
    )
  }
  await deletePrebuiltProfile(pg, draft.id)
}

/**
 * The daily deletion: drafts whose date has come, and drafts whose author has become a member. "Date"
 * and not "moment", since the email names a day: a draft that expires this evening goes in this
 * morning's run, not in tomorrow's.
 */
export async function purgePrebuiltProfiles(pg: SupabaseDirectClient) {
  const rows = await pg.manyOrNone<{id: string}>(
    `select d.id
     from prebuilt_profiles d
     where d.expires_at < date_trunc('day', now() at time zone 'utc') at time zone 'utc'
                          + interval '1 day'
        or exists (select 1 from users u where u.id = d.claimed_by)`,
  )
  let deleted = 0
  for (const {id} of rows) {
    try {
      await deletePrebuiltProfile(pg, id)
      deleted++
    } catch (error) {
      // One draft whose photos cannot be deleted must not keep the others.
      log.error('Failed to delete a prebuilt profile', {id, error})
    }
  }
  if (rows.length) log.info('Deleted prebuilt profiles', {due: rows.length, deleted})
  return deleted
}
