import {type Notification} from 'common/notifications'
import {type ImpactPath, isSpaceSlug, SPACES} from 'common/spaces'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insertNotificationToSupabase} from 'shared/supabase/notifications'

import {APIErrors, type APIHandler} from './helpers/endpoint'
import {normalizePaths} from './helpers/spaces'
import {deleteVerificationFiles} from './request-space-verification'

/**
 * A moderator's decision on a verification request (docs/spaces.md §5.2).
 *
 * - Approving adds the request's path to the member's verified paths (and to their paths, since a
 *   verified path is one of theirs), and records who verified, when, and that it came from a request.
 * - Declining needs a reason, which the member is told so they can send another request.
 *
 * Either way the evidence goes: the LinkedIn profile, the other link, the file paths, the stated income and the note are cleared
 * in the same transaction as the decision, then the files are deleted from the private bucket. Only
 * the decision, its date, the path and the moderator are kept.
 *
 * The member's notice is written in that transaction too, so a decision is never made without them
 * being told, and all of it happens before the response: a continuation after the response is not
 * reliably run in production.
 */
export const decideSpaceVerification: APIHandler<'decide-space-verification'> = async (
  props,
  auth,
) => {
  await throwErrorIfNotAdmin(auth.uid)
  const {requestId, approve} = props
  const reason = props.reason || null
  if (!approve && !reason) throw APIErrors.badRequest('Give the reason the member will read')

  const pg = createSupabaseDirectClient()
  const decided = await pg.tx(async (tx) => {
    const request = await tx.oneOrNone<{
      user_id: string
      space: string
      path: string
      evidence_files: string[]
    }>(
      `select user_id, space, path, evidence_files from space_verification_requests
       where id = $(requestId) and status = 'pending'
       for update`,
      {requestId},
    )
    if (!request) throw APIErrors.notFound('This request is not waiting for a decision')
    const {user_id: userId, space} = request
    const path = request.path as ImpactPath
    if (!isSpaceSlug(space)) throw APIErrors.badRequest('This space no longer exists')

    if (approve) {
      const member = await tx.oneOrNone<{paths: ImpactPath[]; verified_paths: ImpactPath[]}>(
        `select paths, verified_paths from space_members
         where user_id = $(userId) and space = $(space) and removed_until is null
         for update`,
        {userId, space},
      )
      if (!member) {
        throw APIErrors.badRequest(
          'This member is no longer in the space. Decline the request, with that as the reason.',
        )
      }
      await tx.none(
        `update space_members
         set paths = $(paths), verified_paths = $(verifiedPaths), verified_at = now(),
             verified_by = $(adminId), verified_via = 'request'
         where user_id = $(userId) and space = $(space)`,
        {
          userId,
          space,
          adminId: auth.uid,
          paths: normalizePaths([...member.paths, path]),
          verifiedPaths: normalizePaths([...member.verified_paths, path]),
        },
      )
    }

    await tx.none(
      `update space_verification_requests
       set status = $(status), decided_at = now(), decided_by = $(adminId), reason = $(reason),
           linkedin_url = null, evidence_url = null, evidence_files = '{}', stated_income = null,
           note = null
       where id = $(requestId)`,
      {requestId, status: approve ? 'approved' : 'declined', adminId: auth.uid, reason},
    )

    const notification: Notification = {
      id: `space-verification-${requestId}`,
      userId,
      reason: approve ? 'space_verification_approved' : 'space_verification_declined',
      createdTime: Date.now(),
      isSeen: false,
      sourceType: 'space',
      sourceUpdateType: 'updated',
      sourceText: '',
      isSeenOnHref: approve ? SPACES[space].href : '/settings',
      data: {space, path, reason},
    }
    await insertNotificationToSupabase(notification, tx)

    return {userId, files: request.evidence_files}
  })

  await deleteVerificationFiles(decided.files, decided.userId)

  return {status: 'success' as const}
}
