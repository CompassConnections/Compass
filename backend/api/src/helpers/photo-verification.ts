import {sendDiscordMessage} from 'common/discord/core'
import {photoVerificationDiscordMessage} from 'common/discord/messages'
import {isAdminId} from 'common/envs/constants'
import {
  MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY,
  type PhotoComparison,
  type PhotoVerificationFailure,
  type PhotoVerificationState,
  type PhotoVerificationStatus,
} from 'common/photo-verification'
import {mapAsync} from 'common/util/promise'
import {HOUR_MS} from 'common/util/time'
import {partition, uniq} from 'lodash'
import {placeAutomaticHold} from 'shared/moderation/hold'
import {log} from 'shared/monitoring/log'
import {DIDIT_MAX_FACE_MATCH_BYTES} from 'shared/photo-verification/didit'
import {fetchProfilePhoto} from 'shared/photo-verification/photos'
import {
  getPhotoVerificationProvider,
  type PhotoBytes,
  photoVerificationConfigured,
} from 'shared/photo-verification/provider'
import {SupabaseDirectClient} from 'shared/supabase/init'
import {updatePrivateUser, updateUser} from 'shared/supabase/users'
import {getPrivateUser, getUser} from 'shared/utils'

/**
 * Photo verification (docs/photo-verification.md), the part the endpoints share: reading where a
 * member stands, settling a selfie check with the provider, comparing the other photos, and
 * lifting the hold of a member who was asked to verify.
 *
 * Everything here runs before the response of the request that calls it: on Cloud Run the CPU is
 * taken away once the response is sent.
 */

/** One selfie check, as `photo_verifications` holds it. */
export type PhotoVerificationAttempt = {
  id: number
  user_id: string
  provider: string
  provider_session_id: string | null
  status: PhotoVerificationStatus
  photo_url: string
  failure_reason: PhotoVerificationFailure | null
  photo_results: Record<string, PhotoComparison>
  created_time: Date
}

const ATTEMPT_COLUMNS = `id, user_id, provider, provider_session_id, status, photo_url,
  failure_reason, photo_results, created_time`

/** A session nobody finished is given up on after this long, and deleted at the provider. */
const PENDING_GIVE_UP_MS = HOUR_MS

/**
 * Photos other than the main one compared in one go (right after a selfie check, and on a save),
 * and provider calls running at once. The main photo is always compared: it is what the filter,
 * the switch and the hold read. At 0 a member costs the provider one session, and the mark sits on
 * the main photo and on the photos that were the main one since. Above 0, each save that sends the
 * photos compares that many more, until `MAX_COMPARISONS_PER_ATTEMPT`.
 */
const MAX_OTHER_PHOTOS_PER_RUN = 0
const CONCURRENT_COMPARISONS = 3

/**
 * Photo comparisons one passed selfie check pays for, the ones made right after it and the ones
 * made for photos added later. Past it, a new photo waits for the next selfie check: with the cap
 * on those, it bounds what one account can make the provider bill.
 */
export const MAX_COMPARISONS_PER_ATTEMPT = 30

/** An answer that will not change if the same photo is asked again. `error` is asked again. */
const isSettledComparison = (result: PhotoComparison | undefined) =>
  result === 'match' || result === 'no_match' || result === 'no_face'

type ProfilePhotos = {
  pinned_url: string | null
  photo_urls: string[] | null
  verified_photo_urls: string[]
  main_photo_verified_at: Date | null
}

const getProfilePhotos = (pg: SupabaseDirectClient, userId: string) =>
  pg.oneOrNone<ProfilePhotos>(
    `select pinned_url, photo_urls, verified_photo_urls, main_photo_verified_at
     from profiles where user_id = $(userId)`,
    {userId},
  )

/** The photos the profile shows, main photo first. */
const shownPhotos = (profile: Pick<ProfilePhotos, 'pinned_url' | 'photo_urls'>) =>
  uniq([profile.pinned_url, ...(profile.photo_urls ?? [])].filter((url): url is string => !!url))

export const getLatestAttempt = (pg: SupabaseDirectClient, userId: string) =>
  pg.oneOrNone<PhotoVerificationAttempt>(
    `select ${ATTEMPT_COLUMNS} from photo_verifications
     where user_id = $(userId) order by created_time desc limit 1`,
    {userId},
  )

export const getPendingAttemptBySession = (
  pg: SupabaseDirectClient,
  provider: string,
  sessionId: string,
) =>
  pg.oneOrNone<PhotoVerificationAttempt>(
    `select ${ATTEMPT_COLUMNS} from photo_verifications
     where provider = $(provider) and provider_session_id = $(sessionId) and status = 'pending'`,
    {provider, sessionId},
  )

export const countAttemptsToday = async (pg: SupabaseDirectClient, userId: string) =>
  (
    await pg.one<{count: number}>(
      `select count(*)::int as count from photo_verifications
       where user_id = $(userId) and created_time > now() - interval '24 hours'`,
      {userId},
    )
  ).count

/** Whether the account is on the hold a moderator placed until its main photo is verified. */
export const isHeldForPhotoVerification = async (pg: SupabaseDirectClient, userId: string) => {
  const user = await getUser(userId, pg)
  if (!user?.isBannedFromPosting || user.banReason !== 'under_review') return false
  return (await getPrivateUser(userId, pg))?.holdCause === 'photo_verification'
}

/** Where the member stands, for `/verify-photo`. Asks the provider nothing. */
export async function getPhotoVerificationState(
  pg: SupabaseDirectClient,
  userId: string,
): Promise<PhotoVerificationState> {
  const [profile, latest, attemptsToday, required] = await Promise.all([
    getProfilePhotos(pg, userId),
    getLatestAttempt(pg, userId),
    countAttemptsToday(pg, userId),
    isHeldForPhotoVerification(pg, userId),
  ])
  const photos = profile ? shownPhotos(profile) : []
  return {
    configured: photoVerificationConfigured(),
    verifiedAt:
      profile?.pinned_url && profile.main_photo_verified_at
        ? new Date(profile.main_photo_verified_at).toISOString()
        : null,
    hasMainPhoto: !!profile?.pinned_url,
    photoCount: photos.length,
    verifiedPhotoCount: photos.filter((url) => profile?.verified_photo_urls.includes(url)).length,
    required,
    latest: latest
      ? {
          status: latest.status,
          failure: latest.failure_reason,
          createdTime: new Date(latest.created_time).toISOString(),
        }
      : null,
    attemptsLeft: Math.max(0, MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY - attemptsToday),
  }
}

/** Compares each photo with `reference`. A photo that cannot be read answers `error`. */
async function comparePhotos(urls: string[], reference: PhotoBytes) {
  const results: Record<string, PhotoComparison> = {}
  if (!urls.length) return results
  const provider = getPhotoVerificationProvider()
  const answers = await mapAsync(
    urls,
    async (url) => {
      const photo = await fetchProfilePhoto(url, DIDIT_MAX_FACE_MATCH_BYTES)
      return photo ? await provider.compareFaces(photo, reference) : ('error' as const)
    },
    CONCURRENT_COMPARISONS,
  )
  urls.forEach((url, i) => (results[url] = answers[i]))
  return results
}

/**
 * Adds photos to the verified ones of a profile. The trigger on `profiles` drops any that is no
 * longer on the profile, and derives `main_photo_verified_at`.
 */
const addVerifiedPhotos = (pg: SupabaseDirectClient, userId: string, urls: string[]) =>
  pg.none(
    `update profiles set verified_photo_urls = verified_photo_urls || $(urls)::text[]
     where user_id = $(userId)`,
    {userId, urls},
  )

const matchesOf = (results: Record<string, PhotoComparison>) =>
  Object.keys(results).filter((url) => results[url] === 'match')

export const postToModerators = async (
  userId: string,
  event: Parameters<typeof photoVerificationDiscordMessage>[1],
  detail?: string,
) => {
  try {
    const user = await getUser(userId)
    if (user)
      await sendDiscordMessage(photoVerificationDiscordMessage(user, event, detail), 'reports')
  } catch (e) {
    log.error('Could not post a photo verification to the moderators', {userId, error: String(e)})
  }
}

/**
 * Lifts the hold of a member who was asked to verify, once their main photo is verified. Only that
 * hold: an account held for anything else stays held, whatever its photos say.
 */
export async function liftRequirementIfMet(pg: SupabaseDirectClient, userId: string) {
  if (!(await isHeldForPhotoVerification(pg, userId))) return false
  const profile = await getProfilePhotos(pg, userId)
  if (!profile?.pinned_url || !profile.main_photo_verified_at) return false
  await updatePrivateUser(pg, userId, {holdCause: null, holdPlacedBy: null})
  await updateUser(userId, {isBannedFromPosting: false, banReason: null})
  await postToModerators(userId, 'passed')
  return true
}

/** What a photo answered when it was compared with a verified one, for the moderators. */
const COMPARISON_WORDS: Record<PhotoComparison, string> = {
  match: 'matched',
  no_match: 'does not match their verified photos',
  no_face: 'shows no face that could be compared',
  error: 'could not be compared',
}

/**
 * Holds again a member a moderator asked to verify, when a save leaves their main photo
 * unverified (docs/photo-verification.md §5.1). Without it the request could be passed once with
 * a photo of oneself, and the photos in doubt put back the next minute.
 *
 * Only while the moderator's request stands (`photoVerificationRequiredBy`): a member who verified
 * by choice is never held by this, and neither is one whose request a moderator took back. Called
 * after `verifyAddedPhotos`, so a new main photo that matches a verified one has its mark by now
 * and nothing happens. A profile with no photo at all shows nobody's face, and is left alone.
 *
 * It is the same hold, by the same moderator: the member lifts it with a new selfie, or by putting
 * a verified photo back as the main one. Never throws: a save must not fail over it.
 */
export async function holdAgainIfMainPhotoUnverified(pg: SupabaseDirectClient, userId: string) {
  try {
    if (!photoVerificationConfigured() || isAdminId(userId)) return false
    const requiredBy = (await getPrivateUser(userId, pg))?.photoVerificationRequiredBy
    if (!requiredBy) return false
    const profile = await getProfilePhotos(pg, userId)
    if (!profile || !shownPhotos(profile).length) return false
    if (profile.pinned_url && profile.main_photo_verified_at) return false
    // Already held or banned, for this or anything else: nothing to add.
    const user = await getUser(userId, pg)
    if (!user || user.isBannedFromPosting) return false

    await updatePrivateUser(pg, userId, {holdPlacedBy: requiredBy})
    await placeAutomaticHold(pg, userId, 'photo_verification')

    const mainPhoto = profile.pinned_url
    let detail = '**Main photo:** none, and the other photos are not verified'
    if (mainPhoto) {
      const compared = await pg.oneOrNone<{result: PhotoComparison | null}>(
        `select photo_results ->> $(mainPhoto) as result from photo_verifications
         where user_id = $(userId) and status = 'passed' and photo_results ? $(mainPhoto)
         order by created_time desc limit 1`,
        {userId, mainPhoto},
      )
      detail = `**New main photo:** ${compared?.result ? COMPARISON_WORDS[compared.result] : 'not compared yet'}`
    }
    await postToModerators(userId, 'held_again', detail)
    return true
  } catch (e) {
    log.error('Could not hold again a member whose main photo is no longer verified', {
      userId,
      error: String(e),
    })
    return false
  }
}

/**
 * After a save that sent the photos, for a member a moderator asked to verify: the hold follows
 * the main photo. Verified again (a verified photo put back as the main one), it is lifted;
 * unverified, it is placed again. Does nothing for anyone else. Never throws.
 */
export async function followMainPhotoOfRequiredMember(pg: SupabaseDirectClient, userId: string) {
  // With the feature off nobody was asked, and a save should not cost a query for it.
  if (!photoVerificationConfigured()) return
  try {
    if (await liftRequirementIfMet(pg, userId)) return
  } catch (e) {
    log.error('Could not lift a required photo verification', {userId, error: String(e)})
    return
  }
  await holdAgainIfMainPhotoUnverified(pg, userId)
}

/**
 * Settles a pending selfie check: asks the provider what the session came to, records it, marks the
 * photos, lifts the hold of a member who was asked to verify, and deletes the session at the
 * provider. Called by the webhook and by the member's own page, whichever comes first: the row is
 * claimed with one conditional update, so the work is done once.
 *
 * Returns without a change while the member has not finished.
 */
export async function settlePhotoVerification(
  pg: SupabaseDirectClient,
  attempt: PhotoVerificationAttempt,
) {
  if (attempt.status !== 'pending' || !attempt.provider_session_id) return
  const provider = getPhotoVerificationProvider()
  const sessionId = attempt.provider_session_id

  let decision
  try {
    decision = await provider.getDecision(sessionId)
  } catch (e) {
    log.error('Could not read a photo verification decision', {id: attempt.id, error: String(e)})
    return
  }

  if (decision.status === 'pending') {
    if (Date.now() - new Date(attempt.created_time).getTime() < PENDING_GIVE_UP_MS) return
    decision = {status: 'failed' as const, failure: 'abandoned' as const}
  }

  const status: PhotoVerificationStatus =
    decision.status === 'passed'
      ? 'passed'
      : decision.failure === 'abandoned'
        ? 'expired'
        : 'failed'
  const failure = decision.status === 'failed' ? decision.failure : null

  // The claim. Whoever loses it (the webhook and the page can both be here) stops.
  const claimed = await pg.oneOrNone(
    `update photo_verifications
     set status = $(status), failure_reason = $(failure), decided_time = now()
     where id = $(id) and status = 'pending'
     returning id`,
    {id: attempt.id, status, failure},
  )
  if (!claimed) return

  try {
    if (status === 'passed') {
      // The photo the selfie matched first, so the mark shows before the others are compared.
      await addVerifiedPhotos(pg, attempt.user_id, [attempt.photo_url])

      const profile = await getProfilePhotos(pg, attempt.user_id)
      const others = (profile ? shownPhotos(profile) : [])
        .filter((url) => url !== attempt.photo_url && !profile?.verified_photo_urls.includes(url))
        .slice(0, MAX_OTHER_PHOTOS_PER_RUN)
      const reference = others.length
        ? await fetchProfilePhoto(attempt.photo_url, DIDIT_MAX_FACE_MATCH_BYTES)
        : null
      if (reference) {
        const results = await comparePhotos(others, reference)
        await pg.none(
          `update photo_verifications set photo_results = $(results:json) where id = $(id)`,
          {id: attempt.id, results},
        )
        const matches = matchesOf(results)
        if (matches.length) await addVerifiedPhotos(pg, attempt.user_id, matches)
      }
      await liftRequirementIfMet(pg, attempt.user_id)
    } else if (status === 'failed' && (await isHeldForPhotoVerification(pg, attempt.user_id))) {
      await postToModerators(attempt.user_id, 'failed', `**Result:** ${failure}`)
    }
  } finally {
    // Whatever happened above, the selfie does not stay at the provider.
    await provider.deleteSession(sessionId)
  }
}

/**
 * Compares the main photo a verified member put first since, with one of their verified photos, so
 * that a new main photo keeps the profile's mark without a second selfie. The other photos are
 * compared too, up to `MAX_OTHER_PHOTOS_PER_RUN` (none at 0).
 *
 * Called when a profile save changes the photos. Does nothing for a member with no verified photo,
 * and asks about each photo once: what a photo answered is kept on the selfie check that vouches
 * for it (`photo_results`). Never throws: a save must not fail over it.
 */
export async function verifyAddedPhotos(pg: SupabaseDirectClient, userId: string) {
  try {
    if (!photoVerificationConfigured()) return false
    const profile = await getProfilePhotos(pg, userId)
    if (!profile?.verified_photo_urls.length) return false
    const unverified = shownPhotos(profile).filter(
      (url) => !profile.verified_photo_urls.includes(url),
    )
    if (!unverified.length) return false

    const attempts = await pg.manyOrNone<PhotoVerificationAttempt>(
      `select ${ATTEMPT_COLUMNS} from photo_verifications
       where user_id = $(userId) and status = 'passed' order by created_time desc`,
      {userId},
    )
    const latest = attempts[0]
    if (!latest) return false
    const asked = (url: string) =>
      attempts.some((attempt) => isSettledComparison(attempt.photo_results?.[url]))
    const room = MAX_COMPARISONS_PER_ATTEMPT - Object.keys(latest.photo_results ?? {}).length
    // The main photo first, and whatever the cap on the others: the profile's mark hangs on it.
    const [main, others] = partition(
      unverified.filter((url) => !asked(url)),
      (url) => url === profile.pinned_url,
    )
    const toCompare = [...main, ...others.slice(0, MAX_OTHER_PHOTOS_PER_RUN)].slice(
      0,
      Math.max(0, room),
    )
    if (!toCompare.length) return false

    // The photo the selfie itself matched when it is still there, otherwise any verified one.
    const referenceUrl = profile.verified_photo_urls.includes(latest.photo_url)
      ? latest.photo_url
      : profile.verified_photo_urls[0]
    const reference = await fetchProfilePhoto(referenceUrl, DIDIT_MAX_FACE_MATCH_BYTES)
    if (!reference) return false

    const results = await comparePhotos(toCompare, reference)
    await pg.none(
      `update photo_verifications set photo_results = photo_results || $(results)::jsonb
       where id = $(id)`,
      {id: latest.id, results: JSON.stringify(results)},
    )
    const matches = matchesOf(results)
    if (!matches.length) return false
    await addVerifiedPhotos(pg, userId, matches)
    await liftRequirementIfMet(pg, userId)
    return true
  } catch (e) {
    log.error('Could not compare the photos added to a verified profile', {
      userId,
      error: String(e),
    })
    return false
  }
}
