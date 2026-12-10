import {type Notification} from 'common/notifications'
import {meetsSpaceRule, SPACES} from 'common/spaces'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {getSpaceMemberships} from 'shared/spaces'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insertNotificationToSupabase} from 'shared/supabase/notifications'

import {APIErrors, type APIHandler} from './helpers/endpoint'
import {
  addMemberAsModerator,
  dropPendingVerification,
  normalizePaths,
  rejoinBlockedUntil,
} from './helpers/spaces'

/**
 * The moderator's tool for memberships (docs/spaces.md §5.2 and §10): add a member to a space by
 * hand, verify them without a request, or remove them.
 *
 * - Adding gives membership and no badge, tells the member (notice, email and push) and never changes
 *   who can find them.
 * - Verifying is the separate tick: the paths the moderator confirms become the verified paths. If
 *   the member is not in the space yet, verifying adds them first.
 * - Removing is what an upheld report does: the member leaves the space, cannot join again for three
 *   months, and is told why. Their profile is untouched. If they were only findable inside this, their
 *   last space, they become findable by everyone again, and the notice says so.
 */
export const setSpaceMemberAdmin: APIHandler<'set-space-member-admin'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)
  const {userId, space, action, note, notify} = props
  const pg = createSupabaseDirectClient()

  const profile = await pg.oneOrNone<{diet: string[] | null; covid_conscious: boolean | null}>(
    `select diet, covid_conscious from profiles where user_id = $(userId)`,
    {userId},
  )
  if (!profile) throw APIErrors.notFound('This member has no profile')

  if (action === 'delete') {
    await pg.none(`delete from space_members where user_id = $(userId) and space = $(space)`, {
      userId,
      space,
    })
    await reopenIfInNoSpace(userId)
    await dropPendingVerification(pg, userId, space)
    return {status: 'success' as const}
  }

  if (action === 'remove') {
    const removed = await pg.result(
      `update space_members set removed_until = $(until)
       where user_id = $(userId) and space = $(space) and removed_until is null`,
      {userId, space, until: rejoinBlockedUntil()},
    )
    if (!removed.rowCount) throw APIErrors.badRequest('This member is not in the space')
    await reopenIfInNoSpace(userId)
    await dropPendingVerification(pg, userId, space)
    if (notify) {
      const notification: Notification = {
        id: `space-removed-${space}-${userId}-${Date.now()}`,
        userId,
        reason: 'space_removed',
        createdTime: Date.now(),
        isSeen: false,
        sourceType: 'space',
        sourceUpdateType: 'deleted',
        sourceText: '',
        isSeenOnHref: '/contact',
        data: {space},
      }
      await insertNotificationToSupabase(notification, pg)
    }
    return {status: 'success' as const}
  }

  // The Vegan rule is checked on every read, so a member whose diet does not pass it would be added
  // and never shown. The same for the Covid-conscious space and its tick. Refused here, with the reason, rather than left to look like a bug.
  if (!meetsSpaceRule(space, profile)) {
    throw APIErrors.badRequest(
      space === 'vegan'
        ? 'This profile does not say vegan (or also says omnivore), so the Vegan space would not show it. The member has to change their diet first.'
        : 'This profile does not say covid-conscious, so the Covid-conscious space would not show it. The member has to tick it first.',
    )
  }

  const current = (await getSpaceMemberships(pg, userId)).find((m) => m.space === space)
  const verifiedPaths =
    props.verifiedPaths === undefined ? undefined : normalizePaths(props.verifiedPaths)
  if (verifiedPaths?.length && !SPACES[space].verifiable) {
    throw APIErrors.badRequest('This space has no verification')
  }
  // Paths left out keep what the member has; a verified path counts as one of their paths.
  const paths = normalizePaths([
    ...(props.paths ?? current?.paths ?? []),
    ...(SPACES[space].hasPaths ? (verifiedPaths ?? []) : []),
  ])
  if (SPACES[space].hasPaths && paths.length === 0) {
    throw APIErrors.badRequest('Tick at least one path')
  }

  // One member at a time, so they get every channel: the email and the push the move scripts send.
  await addMemberAsModerator(pg, {
    userId,
    space,
    paths,
    notify,
    channels: {email: true, push: true},
  })

  if (verifiedPaths !== undefined) {
    await pg.none(
      verifiedPaths.length
        ? `update space_members
           set verified_paths = $(verifiedPaths), verified_at = now(), verified_by = $(adminId),
               verified_via = 'manual', verification_note = $(note)
           where user_id = $(userId) and space = $(space)`
        : `update space_members
           set verified_paths = '{}', verified_at = null, verified_by = null, verified_via = null,
               verification_note = $(note)
           where user_id = $(userId) and space = $(space)`,
      {userId, space, verifiedPaths, adminId: auth.uid, note: note ?? null},
    )
  }
  return {status: 'success' as const}

  /** "Only my spaces" means nothing without a space: a member taken out of their last one is open again. */
  async function reopenIfInNoSpace(memberId: string) {
    await pg.none(
      `update profiles set discoverable_outside_spaces = true
       where user_id = $(memberId) and not discoverable_outside_spaces
         and not exists (select 1 from space_members sm
                         where sm.user_id = $(memberId) and sm.removed_until is null)`,
      {memberId},
    )
  }
}
