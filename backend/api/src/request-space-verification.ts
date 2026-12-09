import {sendDiscordMessage} from 'common/discord/core'
import {DOMAIN} from 'common/envs/constants'
import {
  isOwnVerificationFile,
  toLinkedinUrl,
  VERIFICATION_ANSWER_DAYS,
} from 'common/space-verification'
import {IMPACT_PATH_CHOICES, SPACES} from 'common/spaces'
import {invert, uniq} from 'lodash'
import {getPrivateBucket} from 'shared/firebase-utils'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getUser} from 'shared/utils'

import {APIErrors, type APIHandler} from './helpers/endpoint'

/**
 * A member asking for the Verified badge of a space (docs/spaces.md §5.2): one path, and private
 * evidence for it: their LinkedIn profile, another link, or files they uploaded to the private
 * bucket. At least one of the three. LinkedIn is the main way a request is checked, so the form asks
 * for it first and it is stored apart from the other link.
 *
 * One request waits per member and space. Sending again replaces the one waiting and keeps its place
 * in the queue: the 7 days the member was promised count from the first time they sent it.
 *
 * Nothing sent here is ever read back by a member, the sender included. Only the admin queue reads it
 * (`get-space-verification-requests`), and it is deleted on decision (`decide-space-verification`).
 *
 * A new request is posted to the reports channel, so the moderator learns the promised answer is
 * now owed: until 2026-11-29 a request only sat in the queue until someone opened it. The post says
 * who asked and for which path, never the evidence. Sending again posts nothing: the request keeps
 * its place and the moderator has already been told.
 */
export const requestSpaceVerification: APIHandler<'request-space-verification'> = async (
  props,
  auth,
) => {
  const {space, path} = props
  if (!SPACES[space].verifiable) throw APIErrors.badRequest('This space has no verification')

  // Stored as the link the moderator opens. Anything that is not an address on linkedin.com is
  // refused rather than kept: the other link has its own field.
  const linkedinUrl = props.linkedinUrl ? toLinkedinUrl(props.linkedinUrl) : null
  if (props.linkedinUrl && !linkedinUrl) {
    throw APIErrors.badRequest(
      'That is not a LinkedIn address. It looks like linkedin.com/in/your-name.',
    )
  }
  const evidenceUrl = props.evidenceUrl || null
  if (evidenceUrl && !isHttpUrl(evidenceUrl)) {
    throw APIErrors.badRequest('The link must start with http:// or https://')
  }
  const evidenceFiles = uniq(props.evidenceFiles ?? [])
  // The storage rules let a member write only under their own folder, so a path anywhere else is
  // someone else's file, or nothing at all.
  if (evidenceFiles.some((file) => !isOwnVerificationFile(file, auth.uid))) {
    throw APIErrors.badRequest('These files are not yours to send')
  }
  if (!linkedinUrl && !evidenceUrl && evidenceFiles.length === 0) {
    throw APIErrors.badRequest('Add your LinkedIn profile, another link or at least one file')
  }

  const pg = createSupabaseDirectClient()
  const {replacedFiles, isNew} = await pg.tx(async (tx) => {
    const member = await tx.oneOrNone(
      `select 1 from space_members
       where user_id = $(userId) and space = $(space) and removed_until is null`,
      {userId: auth.uid, space},
    )
    if (!member) throw APIErrors.forbidden('You are not in this space')

    const waiting = await tx.oneOrNone<{evidence_files: string[]}>(
      `select evidence_files from space_verification_requests
       where user_id = $(userId) and space = $(space) and status = 'pending'
       for update`,
      {userId: auth.uid, space},
    )
    await tx.none(
      `insert into space_verification_requests
         (user_id, space, path, linkedin_url, evidence_url, evidence_files, stated_income, note)
       values ($(userId), $(space), $(path), $(linkedinUrl), $(evidenceUrl), $(evidenceFiles),
               $(statedIncome), $(note))
       on conflict (user_id, space) where status = 'pending' do update
         set path = excluded.path,
             linkedin_url = excluded.linkedin_url,
             evidence_url = excluded.evidence_url,
             evidence_files = excluded.evidence_files,
             stated_income = excluded.stated_income,
             note = excluded.note`,
      {
        userId: auth.uid,
        space,
        path,
        linkedinUrl,
        evidenceUrl,
        evidenceFiles,
        statedIncome: props.statedIncome || null,
        note: props.note || null,
      },
    )
    return {
      replacedFiles: (waiting?.evidence_files ?? []).filter(
        (file) => !evidenceFiles.includes(file),
      ),
      isNew: !waiting,
    }
  })

  // Files of the request this one replaced are evidence nobody will look at any more.
  await deleteVerificationFiles(replacedFiles, auth.uid)

  // Before the response: work left to a continuation is not reliably run in production.
  if (isNew) await tellModerator(auth.uid, space, path)

  return {status: 'success' as const}
}

/** Posts that a request is waiting. A failure is logged and not thrown: the request is stored. */
const tellModerator = async (userId: string, space: string, path: string) => {
  try {
    const user = await getUser(userId)
    const pathLabel = invert(IMPACT_PATH_CHOICES)[path] ?? path
    const promise =
      VERIFICATION_ANSWER_DAYS === 1 ? 'within a day' : `within ${VERIFICATION_ANSWER_DAYS} days`
    await sendDiscordMessage(
      `**Verification requested** by ${user?.name ?? userId} (https://${DOMAIN}/${user?.username ?? ''})\n` +
        `**Space:** ${space}\n**Path:** ${pathLabel}\n` +
        `They were promised an answer ${promise}: https://${DOMAIN}/admin/spaces`,
      'reports',
    )
  } catch (error) {
    log.error('Failed to post a verification request to Discord', {error})
  }
}

const isHttpUrl = (value: string) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/**
 * Deletes evidence files from the private bucket. A failure is logged and not thrown: the database
 * no longer points at the files either way, and the request or decision that led here stands.
 */
export const deleteVerificationFiles = async (files: string[], userId: string) => {
  if (!files.length) return
  // Only ever a member's own evidence folder, whatever the row held.
  const own = files.filter((file) => isOwnVerificationFile(file, userId))
  try {
    const bucket = getPrivateBucket()
    await Promise.all(own.map((file) => bucket.file(file).delete({ignoreNotFound: true})))
  } catch (error) {
    log.error(`Failed to delete ${own.length} verification file(s) of ${userId}`, {error})
  }
}
