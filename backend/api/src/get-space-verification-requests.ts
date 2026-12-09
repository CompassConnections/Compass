import {
  type SpaceVerificationRequestAdmin,
  type VerificationEvidenceFile,
  verificationFilesPrefix,
} from 'common/space-verification'
import {type ImpactPath, isSpaceSlug} from 'common/spaces'
import {DAY_MS, HOUR_MS} from 'common/util/time'
import {getPrivateBucket} from 'shared/firebase-utils'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {type APIHandler} from './helpers/endpoint'

/** Long enough to read a year of receipts in one sitting; the page asks again on every load. */
const SIGNED_URL_TTL_MS = HOUR_MS

/**
 * The moderator's queue (docs/spaces.md §5.2): requests waiting for a decision, oldest first. This is
 * the only read of what a member sent as evidence. Files stay in the private bucket and are reached
 * through signed URLs that expire, made here with the Admin SDK.
 *
 * The count and the age of the oldest are returned so the page can say when the week promised to
 * members is being missed ("if the queue passes a week's wait, appoint a second moderator").
 */
export const getSpaceVerificationRequests: APIHandler<'get-space-verification-requests'> = async (
  _props,
  auth,
) => {
  await throwErrorIfNotAdmin(auth.uid)
  const pg = createSupabaseDirectClient()
  const rows = await pg.manyOrNone(
    `select r.id, r.created_time, r.user_id, r.space, r.path, r.linkedin_url, r.evidence_url,
            r.evidence_files,
            r.stated_income, r.note,
            u.name, u.username, u.avatar_url,
            sm.paths, sm.verified_paths, (sm.user_id is not null) as is_member
     from space_verification_requests r
     join users u on u.id = r.user_id
     left join space_members sm
       on sm.user_id = r.user_id and sm.space = r.space and sm.removed_until is null
     where r.status = 'pending'
     order by r.created_time, r.id`,
  )

  const requests: SpaceVerificationRequestAdmin[] = await Promise.all(
    rows
      .filter((row) => isSpaceSlug(row.space))
      .map(async (row) => ({
        id: Number(row.id),
        createdTime: new Date(row.created_time).toISOString(),
        userId: row.user_id,
        name: row.name,
        username: row.username,
        avatarUrl: row.avatar_url ?? undefined,
        space: row.space,
        path: row.path as ImpactPath,
        currentPaths: (row.paths ?? []) as ImpactPath[],
        verifiedPaths: (row.verified_paths ?? []) as ImpactPath[],
        isMember: row.is_member,
        linkedinUrl: row.linkedin_url,
        evidenceUrl: row.evidence_url,
        evidenceFiles: await Promise.all(
          (row.evidence_files as string[]).map((file) => signFile(file, row.user_id)),
        ),
        statedIncome: row.stated_income,
        note: row.note,
      })),
  )

  const oldest = requests[0]
  return {
    requests,
    count: requests.length,
    oldestAgeDays: oldest ? (Date.now() - new Date(oldest.createdTime).getTime()) / DAY_MS : null,
  }
}

const signFile = async (file: string, userId: string): Promise<VerificationEvidenceFile> => {
  const prefix = verificationFilesPrefix(userId)
  // The upload names files `<random>-<original name>`; the moderator reads the original name.
  const stored = file.startsWith(prefix) ? file.slice(prefix.length) : file
  const name = stored.replace(/^[A-Za-z0-9_-]{10}-/, '')
  try {
    const [url] = await getPrivateBucket()
      .file(file)
      .getSignedUrl({version: 'v4', action: 'read', expires: Date.now() + SIGNED_URL_TTL_MS})
    return {name, url}
  } catch (error) {
    log.error(`Failed to sign verification file of ${userId}`, {error})
    return {name, url: null}
  }
}
