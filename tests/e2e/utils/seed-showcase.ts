import {debug} from 'common/logger'
import {tryCatch} from 'common/util/try-catch'
import {PrivateUser} from 'common/user'
import {getDefaultNotificationPreferences} from 'common/user-notification-preferences'
import {randomString} from 'common/util/random'
import {isAdminUserId} from 'common/envs/constants'
import {isProd} from 'common/envs/is-prod'
import {MIN_BIO_CHARS_TO_MESSAGE} from 'common/moderation/first-message'
import {createHash} from 'crypto'
import * as admin from 'firebase-admin'
import {existsSync} from 'fs'
import {join} from 'path'
import {initAdmin} from 'shared/init-admin'
import {createSupabaseDirectClient, SupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'
import {getUser} from 'shared/utils'

import {fetchMissingShowcasePortraits} from './fetch-showcase-portraits'
import {
  SHOWCASE_ADMIN,
  SHOWCASE_ADMIN_EMULATOR_PASSWORD,
  SHOWCASE_PROFILES,
  SHOWCASE_VIEWER,
  SHOWCASE_VIEWER_PASSWORD,
  ShowcaseProfile,
} from './showcase-profiles'

/**
 * Seeds the hand-authored showcase personas (see `showcase-profiles.ts`).
 *
 * Separate from `seedDbUser()` because the goals differ: that path randomises everything so e2e tests get
 * varied input, this one keeps every field exactly as written so marketing captures are reproducible.
 *
 * Deliberately does NOT create Firebase auth accounts. `seedUser()` does, because e2e tests sign in as
 * those users; nobody ever signs in as a showcase persona — they exist to be looked at. Skipping Firebase
 * means this runs against the remote dev DB without the emulator (SPEC_CONFIG hardcodes localhost:9099,
 * so with no emulator every sign-up fails with ECONNREFUSED).
 *
 * The one exception is the viewer account (`seedShowcaseViewer` below), which captures sign in as.
 *
 * Idempotent — ids are derived from the slug, and re-running skips personas that already exist, apart
 * from bringing their bio and ticked options up to date (`refreshShowcaseProfile`).
 */

/**
 * Deterministic stand-in for a Firebase uid: 28 chars, same shape as the real thing, stable across runs
 * so re-seeding updates nothing and capture scripts can rely on the id.
 */
export function showcaseUserId(slug: string) {
  return 'showcase' + createHash('sha256').update(slug).digest('hex').slice(0, 20)
}

/**
 * Firebase Auth emulator admin base. Hardcoded to match `tests/e2e/web/SPEC_CONFIG.ts`, which pins the
 * emulator to this host and project — there is no config to read it from.
 */
const EMULATOR_PROJECT_URL =
  'http://localhost:9099/identitytoolkit.googleapis.com/v1/projects/compass-57c3c'

/** The dev Firebase project. The only real project a showcase login may be created in. */
const DEV_FIREBASE_PROJECT_ID = 'compass-57c3c'

/** Portraits live in the web app's public dir so dev captures can load them same-origin. */
const PHOTO_PUBLIC_ROOT = join(__dirname, '../../../web/public/images')
const DEFAULT_AVATAR = '/images/default-avatar.png'

/**
 * Resolves `<slug>-1.jpg` … `<slug>-N.jpg`, keeping only files that actually exist.
 * Missing portraits are not fatal: the profile still seeds, it just wears the default avatar.
 *
 * `pinned_url` and `photo_urls` are disjoint: the pinned photo must NOT also appear in `photo_urls`.
 * `useProfilePhotos` renders `buildArray(pinned_url, photo_urls)` without deduping, so a shared entry
 * shows up twice. (The photo editor wraps the same call in `uniq`, which masks it while editing.)
 */
function resolvePhotos(profile: ShowcaseProfile) {
  const dir = profile.photoDir ?? 'showcase'
  const urls: string[] = []
  for (let i = 1; i <= profile.photoCount; i++) {
    const file = `${profile.photoSlug ?? profile.slug}-${i}.jpg`
    if (existsSync(join(PHOTO_PUBLIC_ROOT, dir, file))) urls.push(`/images/${dir}/${file}`)
  }
  if (urls.length === 0) {
    console.warn(
      `[showcase] no portraits found for ${profile.slug} in web/public/images/${dir}: ` +
        `falling back to the default avatar. See docs/marketing-visuals.md (W0b).`,
    )
    return {photo_urls: [], pinned_url: DEFAULT_AVATAR}
  }
  return {pinned_url: urls[0], photo_urls: urls.slice(1)}
}

/** Bios are stored as a tiptap doc; one paragraph node per entry. */
function toBioDoc(paragraphs: string[]) {
  return {
    type: 'doc',
    content: paragraphs.map((text) => ({
      type: 'paragraph',
      content: [{type: 'text', text}],
    })),
  }
}

/**
 * `interests` / `causes` / `work` are user-extensible lookup tables keyed by a unique name.
 * Upsert by name and hand back the id, so re-seeding never duplicates an option.
 */
async function upsertOptionIds(
  tx: SupabaseDirectClient,
  table: 'interests' | 'causes' | 'work',
  names: string[],
) {
  const ids: number[] = []
  for (const name of names) {
    const row = await tx.one<{id: number}>(
      // `on conflict (lower(name))` targets the unique expression index from
      // 20260907_canonical_options.sql, which replaced the old `(name)` constraint — option identity
      // is case-insensitive now. `do update` rather than `do nothing` so `returning` yields a row on
      // conflict; setting the name to its existing value keeps the first spelling that was created.
      `insert into ${table} (name) values ($1)
       on conflict (lower(name)) do update set name = ${table}.name
       returning id`,
      [name],
    )
    ids.push(row.id)
  }
  return ids
}

async function linkOptions(
  tx: SupabaseDirectClient,
  table: 'profile_interests' | 'profile_causes' | 'profile_work',
  profileId: number,
  optionIds: number[],
) {
  for (const optionId of optionIds) {
    await insert(tx, table, {profile_id: profileId, option_id: optionId})
  }
}

/**
 * Other names an option is searched by, written to `<table>_aliases`.
 *
 * Keyword search widens a typed keyword to every name of the option it refers to, so with these in
 * place "EA", "EAs", "effective altruist" and "effective altruism" are one search. Which personas
 * that search should find is listed at the top of `showcase-profiles.ts`.
 */
const OPTION_ALIASES: {table: 'interests' | 'causes' | 'work'; name: string; aliases: string[]}[] =
  [{table: 'causes', name: 'Effective altruism', aliases: ['EA', 'EAs', 'Effective altruist']}]

/** Runs on every seed and only ever adds, so it also reaches a database seeded before the aliases existed. */
async function seedOptionAliases() {
  const pg = createSupabaseDirectClient()
  for (const {table, name, aliases} of OPTION_ALIASES) {
    const [optionId] = await upsertOptionIds(pg, table, [name])
    await pg.none(
      `insert into ${table}_aliases (option_id, alias)
       select $(optionId), unnest($(aliases)::text[])
       on conflict do nothing`,
      {optionId, aliases},
    )
  }
  console.log(`[showcase] aliases in place for ${OPTION_ALIASES.map((o) => o.name).join(', ')}`)
}

/**
 * Brings a persona that was seeded earlier up to date with its bio and its ticked options, which are
 * the two things keyword search reads.
 *
 * Without this an edit to either never reaches a database that already has the persona, and the
 * other way of picking one up, deleting the persona with SHOWCASE_SKIP and seeding again, also
 * deletes their answers, conversations and votes, which `seed-content.ts` does not put back.
 *
 * Narrow on purpose: the bio is rewritten only when it differs, options are only ever added, and
 * every other column is left as it is.
 */
async function refreshShowcaseProfile(
  tx: SupabaseDirectClient,
  profile: ShowcaseProfile,
  userId: string,
) {
  const row = await tx.oneOrNone<{id: number}>(`select id from profiles where user_id = $1`, [
    userId,
  ])
  if (!row) return

  const updated = await tx.result(
    `update profiles
     set bio = $(bio:json), bio_length = $(bioLength)
     where id = $(id) and bio is distinct from $(bio:json)::jsonb`,
    {id: row.id, bio: toBioDoc(profile.bio), bioLength: profile.bio.join('\n\n').length},
  )
  if (updated.rowCount) debug('Showcase bio refreshed:', profile.slug)

  for (const table of ['interests', 'causes', 'work'] as const) {
    await tx.none(
      `insert into profile_${table} (profile_id, option_id)
       select $(profileId), unnest($(optionIds)::bigint[])
       on conflict (profile_id, option_id) do nothing`,
      {profileId: row.id, optionIds: await upsertOptionIds(tx, table, profile[table])},
    )
  }
}

export async function seedShowcaseProfile(profile: ShowcaseProfile, userId: string) {
  const pg = createSupabaseDirectClient()
  const {photo_urls, pinned_url} = resolvePhotos(profile)
  const bio = toBioDoc(profile.bio)
  const bioText = profile.bio.join('\n\n')

  const privateUser: PrivateUser = {
    id: userId,
    email: profile.email,
    initialIpAddress: '127.0.0.1',
    initialDeviceToken: randomString(),
    notificationPreferences: getDefaultNotificationPreferences(),
    blockedUserIds: [],
    blockedByUserIds: [],
  }

  return pg.tx(async (tx: any) => {
    if (await getUser(userId, tx)) {
      await refreshShowcaseProfile(tx, profile, userId)
      return false
    }

    await insert(tx, 'users', {
      id: userId,
      name: profile.name,
      username: profile.slug,
      // The face shown wherever the member appears outside their profile: message lists, proposal
      // bylines, the sidebar. Without it those fall back to a grey initial.
      avatar_url: pinned_url,
      data: {},
    })

    await insert(tx, 'private_users', {id: userId, data: privateUser})

    const inserted = await insert(tx, 'profiles', {
      user_id: userId,
      age: profile.age,
      gender: profile.gender,
      orientation: profile.orientation,
      neurotype: profile.neurotype ?? null,
      headline: profile.headline,
      bio,
      bio_length: bioText.length,
      keywords: profile.keywords,
      city: profile.city,
      region_code: profile.region_code,
      country: profile.country,
      city_latitude: profile.city_latitude,
      city_longitude: profile.city_longitude,
      born_in_location: profile.born_in_location,
      occupation_title: profile.occupation_title,
      company: profile.company,
      university: profile.university,
      education_level: profile.education_level,
      languages: profile.languages,
      ethnicity: profile.ethnicity,
      height_in_inches: profile.height_in_inches,
      religion: profile.religion,
      political_beliefs: profile.political_beliefs,
      diet: profile.diet,
      mbti: profile.mbti,
      big5_openness: profile.big5.openness,
      big5_conscientiousness: profile.big5.conscientiousness,
      big5_extraversion: profile.big5.extraversion,
      big5_agreeableness: profile.big5.agreeableness,
      big5_neuroticism: profile.big5.neuroticism,
      relationship_status: profile.relationship_status,
      pref_relation_styles: profile.pref_relation_styles,
      pref_romantic_styles: profile.pref_romantic_styles,
      pref_gender: profile.pref_gender,
      pref_age_min: profile.pref_age_min,
      pref_age_max: profile.pref_age_max,
      has_kids: profile.has_kids,
      wants_kids_strength: profile.wants_kids_strength,
      is_smoker: profile.is_smoker,
      drinks_per_month: profile.drinks_per_month,
      photo_urls,
      pinned_url,
      links: profile.links,
      // Public so captures can run against a logged-out browser.
      visibility: 'public',
    })

    const profileId = inserted.id
    await linkOptions(
      tx,
      'profile_interests',
      profileId,
      await upsertOptionIds(tx, 'interests', profile.interests),
    )
    await linkOptions(
      tx,
      'profile_causes',
      profileId,
      await upsertOptionIds(tx, 'causes', profile.causes),
    )
    await linkOptions(
      tx,
      'profile_work',
      profileId,
      await upsertOptionIds(tx, 'work', profile.work),
    )

    return true
  })
}

/**
 * Personas to delete and then not re-create, as a comma-separated list of slugs.
 *
 * Two uses, and the second is the reason it deletes rather than merely skipping:
 *
 *  - The A4 alert clip is captured in two passes (docs/marketing-visuals.md). Its first half has to be
 *    shot against a database where the match does not exist yet, because the story is "nobody fits this
 *    search — tell me when someone does". Skipping alone would not do it: an already-seeded row would
 *    simply stay.
 *  - Re-seeding is otherwise a no-op for anyone who already exists, so edits to a persona — or portraits
 *    generated *after* the first seed, which is easy to do in that order — never take effect. Deleting
 *    and re-running is the way to pick them up. (The exceptions are the bio and newly ticked options,
 *    which `refreshShowcaseProfile` applies on every seed.)
 *
 * `users` cascades to `profiles`, `private_users` and the join tables, so removal is clean.
 *
 *   SHOWCASE_SKIP=juliensarr ./scripts/dev_db_seed.sh   # remove, then seed the rest
 *   ./scripts/dev_db_seed.sh                            # put them back, fresh
 *
 * (`SHOWCASE=1` used to be needed to seed the personas at all. They are the only people seeded now,
 * so the flag does nothing; commands that still pass it keep working.)
 */
const SKIPPED = (process.env.SHOWCASE_SKIP ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

/** Seeds every showcase persona. Returns how many were newly created. */
export async function seedShowcaseUsers() {
  // Before anything reads the photo dir: `resolvePhotos` only records a URL for a file on disk.
  await fetchMissingShowcasePortraits()

  if (SKIPPED.length) {
    const pg = createSupabaseDirectClient()
    for (const slug of SKIPPED) {
      await pg.none(`delete from users where username = $1`, [slug])
    }
    console.log(`[showcase] removed and skipping: ${SKIPPED.join(', ')}`)
  }

  const wanted = SHOWCASE_PROFILES.filter((p) => !SKIPPED.includes(p.slug))

  let created = 0
  for (const profile of wanted) {
    if (await seedShowcaseProfile(profile, showcaseUserId(profile.slug))) {
      created++
      debug('Showcase profile created:', profile.slug)
    }
  }
  console.log(`[showcase] ${created}/${wanted.length} personas created`)

  await seedOptionAliases()

  await seedShowcaseViewer()
  await seedShowcaseAdmin()
  return created
}

/**
 * Seeds the one account captures sign in as.
 *
 * Created through the Auth emulator's admin endpoint rather than the public sign-up API, because that
 * is the only way to choose the uid. That matters more than it sounds:
 *
 *  - The emulator's auth store is in-memory and does not survive a restart, while Postgres does. With a
 *    server-assigned uid, a restart left the DB row orphaned under an id no Firebase account had, and
 *    the next seed tried to insert a second row with the same username — a unique-constraint failure.
 *    A uid derived from the slug is stable across restarts, so re-seeding always converges.
 *  - The same call sets emailVerified, so messaging is unlocked without the separate oobCode dance.
 *    Messaging is gated on a verified email, and without it the capture's payoff shot would be the
 *    "You must verify your email" error state.
 *
 * A stale row under a different id is deleted first; `users` cascades to `profiles` and `private_users`,
 * and the viewer is disposable infrastructure, so replacing it wholesale is safe.
 *
 * Non-fatal if no login can be made — the personas still seed and are still viewable logged-out; only
 * signing in as the viewer would be blocked.
 */
export async function seedShowcaseViewer() {
  const uid = showcaseUserId(SHOWCASE_VIEWER.slug)

  // The viewer is the account captures and checks sign in as, and it has to be able to write to
  // someone: under the minimum the composer shows the "Finish your profile" notice instead.
  const bioChars = SHOWCASE_VIEWER.bio.join('\n\n').length
  if (bioChars < MIN_BIO_CHARS_TO_MESSAGE) {
    console.warn(
      `[showcase] the viewer's bio is ${bioChars} characters, under the ${MIN_BIO_CHARS_TO_MESSAGE} ` +
        `a member needs to write to anyone: lengthen SHOWCASE_VIEWER.bio in showcase-profiles.ts.`,
    )
  }

  // The login. Against a local stack that is the Auth emulator; against the remote dev database
  // there is no emulator, so the account is created in the dev Firebase project instead. Either way
  // the profile row below is written: conversations, endorsements and votes all refer to the viewer,
  // and a persona that cannot sign in is still better than content pointing at nobody.
  let login: 'emulator' | 'dev project' | null = null
  const viaEmulator = await tryCatch(
    createEmulatorUser(uid, SHOWCASE_VIEWER.email, SHOWCASE_VIEWER_PASSWORD),
  )
  if (!viaEmulator.error) login = 'emulator'
  else if (process.env.ENVIRONMENT?.toLowerCase() === 'dev') {
    const viaAdmin = await tryCatch(
      createDevProjectUser(uid, SHOWCASE_VIEWER.email, SHOWCASE_VIEWER_PASSWORD),
    )
    if (!viaAdmin.error) login = 'dev project'
    else
      console.warn(
        `[showcase] could not create a login for ${SHOWCASE_VIEWER.email} in the dev Firebase ` +
          `project (${viaAdmin.error.message}).`,
      )
  }
  if (!login) {
    console.warn(
      `[showcase] ${SHOWCASE_VIEWER.email} has no login: the Firebase emulator is not on ` +
        `localhost:9099 ('yarn dev:isolated') and no dev-project account could be made. The ` +
        `persona and everything written around it are seeded; nobody can sign in as it yet.`,
    )
  }

  // Rebuild the row from scratch every run. It clears anything left under a server-assigned uid from
  // before this was deterministic (which would otherwise trip the username unique index), and it means
  // edits to the SHOWCASE_VIEWER persona actually take effect on re-seed instead of being skipped as
  // "already exists". Safe because the viewer is disposable infrastructure, and `users` cascades.
  // Skipped when the row is already there under the right id, so that a second seed does not cascade
  // away the conversations and votes `seed-content.ts` hung on it.
  const pg = createSupabaseDirectClient()
  const stale = await pg.oneOrNone<{id: string}>(`select id from users where username = $1`, [
    SHOWCASE_VIEWER.slug,
  ])
  if (stale && stale.id !== uid) {
    await pg.none(`delete from users where username = $1`, [SHOWCASE_VIEWER.slug])
  }

  const created = await seedShowcaseProfile(SHOWCASE_VIEWER, uid)
  console.log(
    `[showcase] viewer account ${created ? 'created' : 'already present'}: ${SHOWCASE_VIEWER.email} ` +
      `(${uid}), login: ${login ?? 'none'}`,
  )
  return created
}

/**
 * Seeds the test administrator (`SHOWCASE_ADMIN`), the account admin features are checked with, next
 * to the viewer above (docs/testing.md, "Test accounts").
 *
 * The same two routes to a login as the viewer, with one difference: in the dev Firebase project the
 * password is `DEV_ADMIN_PASSWORD` from the environment, and without it no login is made there. The
 * dev API is on the internet and this repository is public, so a password written here would make
 * anyone an administrator of dev. On the Auth emulator, which only the machine running it can reach,
 * the fixed password is fine.
 *
 * The row is written either way, as the viewer's is, and never rebuilt: reports handled and bans made
 * during a check refer to this id.
 */
export async function seedShowcaseAdmin() {
  const uid = showcaseUserId(SHOWCASE_ADMIN.slug)
  // What makes it an administrator is the list, not this seed. A slug renamed without the list would
  // seed an ordinary member called "Test Admin", and every check made with it would be of nothing.
  if (!isAdminUserId(uid)) {
    throw new Error(
      `[showcase] ${uid} (${SHOWCASE_ADMIN.slug}) is not in DEV_CONFIG.adminIds ` +
        `(common/src/envs/dev.ts): add it there, or put the slug back.`,
    )
  }

  let login: 'emulator' | 'dev project' | null = null
  const viaEmulator = await tryCatch(
    createEmulatorUser(uid, SHOWCASE_ADMIN.email, SHOWCASE_ADMIN_EMULATOR_PASSWORD),
  )
  if (!viaEmulator.error) login = 'emulator'
  else if (process.env.ENVIRONMENT?.toLowerCase() === 'dev') {
    const password = process.env.DEV_ADMIN_PASSWORD
    if (!password) {
      console.warn(
        `[showcase] ${SHOWCASE_ADMIN.email} gets no login in the dev Firebase project: set ` +
          `DEV_ADMIN_PASSWORD in .env (any password of your choosing) and seed again.`,
      )
    } else {
      const viaAdmin = await tryCatch(createDevProjectUser(uid, SHOWCASE_ADMIN.email, password))
      if (!viaAdmin.error) login = 'dev project'
      else
        console.warn(
          `[showcase] could not create a login for ${SHOWCASE_ADMIN.email} in the dev Firebase ` +
            `project (${viaAdmin.error.message}).`,
        )
    }
  }

  const created = await seedShowcaseProfile(SHOWCASE_ADMIN, uid)
  console.log(
    `[showcase] admin account ${created ? 'created' : 'already present'}: ${SHOWCASE_ADMIN.email} ` +
      `(${uid}), login: ${login ?? 'none'}`,
  )
  return created
}

/**
 * Creates the account in the real dev Firebase project, with the same exact uid and a verified
 * email. Used only when ENVIRONMENT is dev and there is no emulator, which is the remote dev
 * database (`./scripts/dev_db_seed.sh`). Refuses any other project, as `clear_firebase.ts` does.
 */
async function createDevProjectUser(uid: string, email: string, password: string) {
  if (isProd()) throw new Error('refusing to create a showcase login: isProd() is true')
  if (!admin.apps.length) initAdmin()
  const projectId = admin.app().options.projectId
  if (projectId !== DEV_FIREBASE_PROJECT_ID)
    throw new Error(`refusing to create a showcase login in Firebase project "${projectId}"`)

  const auth = admin.app().auth()
  try {
    await auth.createUser({uid, email, password, emailVerified: true})
  } catch (err: any) {
    // Already there from an earlier seed: bring it back to the known state rather than failing.
    if (err?.code === 'auth/uid-already-exists' || err?.code === 'auth/email-already-exists') {
      await auth.updateUser(uid, {email, password, emailVerified: true})
      return
    }
    throw err
  }
}

/**
 * Creates (or leaves in place) a Firebase Auth emulator account with an exact uid.
 *
 * The emulator accepts `Bearer owner` for admin endpoints. EMAIL_EXISTS means a previous run already
 * created it with this same deterministic uid, which is success, not failure.
 */
async function createEmulatorUser(uid: string, email: string, password: string) {
  const res = await fetch(`${EMULATOR_PROJECT_URL}/accounts`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Authorization: 'Bearer owner'},
    body: JSON.stringify({localId: uid, email, password, emailVerified: true}),
  })
  if (res.ok) return
  const body = await res.text()
  if (body.includes('EMAIL_EXISTS') || body.includes('DUPLICATE_LOCAL_ID')) return
  throw new Error(`${res.status}: ${body.slice(0, 200)}`)
}
