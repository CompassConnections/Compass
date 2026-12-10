import {deleteVerificationFiles} from 'api/request-space-verification'
import {type Notification} from 'common/notifications'
import {effectiveAudience, isNarrowerThan} from 'common/profiles/visibility'
import {
  IMPACT_PATHS,
  type ImpactPath,
  isRuleSpace,
  meetsSpaceRule,
  MIN_SPACE_COUNT_SHOWN,
  MIN_SPACE_ONLY_COUNT_SHOWN,
  SPACE_LIST,
  SPACE_REJOIN_BLOCK_MONTHS,
  SPACE_RULE_FIELD,
  spaceAddedText,
  type SpaceRuleProfile,
  SPACES,
  type SpaceSlug,
  type SpaceSource,
  type SpaceStatus,
} from 'common/spaces'
import {sendSpaceAddedEmail} from 'email/functions/helpers'
import {createT} from 'shared/locale'
import {sendMobileNotifications, sendWebNotifications} from 'shared/mobile'
import {log} from 'shared/monitoring/log'
import {getSpaceMemberCounts, getSpaceMemberships, upsertSpaceMember} from 'shared/spaces'
import {type SupabaseDirectClient} from 'shared/supabase/init'
import {insertNotificationToSupabase} from 'shared/supabase/notifications'
import {getPrivateUser, getUser} from 'shared/utils'

import {APIErrors} from './endpoint'

/** The paths in their fixed order, without repeats: what is stored whatever order the client sent. */
export const normalizePaths = (paths: readonly ImpactPath[] | undefined) =>
  IMPACT_PATHS.filter((path) => paths?.includes(path))

/** What a member who does not meet a space's rule is told when they try to join it. */
const RULE_REFUSALS: Record<keyof typeof SPACE_RULE_FIELD, string> = {
  vegan: 'The Vegan space is for members whose profile says they are vegan',
  'covid-conscious':
    'The Covid-conscious space is for members whose profile says they are covid-conscious',
}

/**
 * Whether a member may join `space` now, and why not otherwise. The Vegan and Covid-conscious rules
 * read the profile; the Impact space asks for at least one path, which is how the member "says how"
 * (docs/spaces.md §5.1). All refuse a member a moderator removed until the date on their row has
 * passed.
 */
export const assertCanJoinSpace = async (
  pg: SupabaseDirectClient,
  props: {userId: string; space: SpaceSlug; paths: ImpactPath[]; diet?: string[] | null},
) => {
  const {userId, space, paths} = props
  const row = await pg.oneOrNone<SpaceRuleProfile & {removed_until: Date | null}>(
    `select p.diet, p.covid_conscious,
            (select sm.removed_until from space_members sm
             where sm.user_id = p.user_id and sm.space = $(space)) as removed_until
     from profiles p where p.user_id = $(userId)`,
    {userId, space},
  )
  if (!row) throw APIErrors.notFound('Profile not found')
  if (row.removed_until && new Date(row.removed_until) > new Date()) {
    throw APIErrors.forbidden('You cannot join this space again yet')
  }
  if (isRuleSpace(space) && !meetsSpaceRule(space, {...row, diet: props.diet ?? row.diet})) {
    throw APIErrors.forbidden(RULE_REFUSALS[space])
  }
  if (SPACES[space].hasPaths && paths.length === 0) {
    throw APIErrors.badRequest('Pick at least one way you act on it')
  }
}

/** Every space as `viewerId` stands with it. Signed out, only the counts. */
export const getSpaceStatuses = async (
  pg: SupabaseDirectClient,
  viewerId: string | undefined,
): Promise<{spaces: SpaceStatus[]; discoverableOutsideSpaces?: boolean}> => {
  const counts = await getSpaceMemberCounts(pg)
  const shownCount = (space: SpaceSlug) => {
    const count = counts[space] ?? 0
    return count >= MIN_SPACE_COUNT_SHOWN ? count : undefined
  }
  if (!viewerId) {
    return {
      spaces: SPACE_LIST.map(({slug}) => ({
        space: slug,
        memberCount: shownCount(slug),
        canJoin: false,
      })),
    }
  }

  const [memberships, own, removed, spaceOnly, pending] = await Promise.all([
    getSpaceMemberships(pg, viewerId),
    pg.oneOrNone<SpaceRuleProfile & {discoverable_outside_spaces: boolean}>(
      `select diet, covid_conscious, discoverable_outside_spaces from profiles where user_id = $(viewerId)`,
      {viewerId},
    ),
    pg.manyOrNone<{space: string; removed_until: Date}>(
      `select space, removed_until from space_members
       where user_id = $(viewerId) and removed_until > now()`,
      {viewerId},
    ),
    // Members of each space the caller cannot find from outside it: those who chose "only my spaces".
    pg.manyOrNone<{space: string; count: number}>(
      `select sm.space, count(*)::int as count
       from space_members sm
       join profiles p on p.user_id = sm.user_id
       join users u on u.id = sm.user_id
       where sm.removed_until is null
         and not p.discoverable_outside_spaces
         and p.disabled is not true and p.looking_for_matches
         and not u.is_banned_from_posting
         and not u.is_demo
       group by sm.space`,
    ),
    pg.manyOrNone<{space: string}>(
      `select space from space_verification_requests
       where user_id = $(viewerId) and status = 'pending'`,
      {viewerId},
    ),
  ])

  const spaces = SPACE_LIST.map(({slug}): SpaceStatus => {
    const membership = memberships.find((m) => m.space === slug)
    const removedUntil = removed.find((r) => r.space === slug)?.removed_until
    const meetsRule = !!own && meetsSpaceRule(slug, own)
    const canJoin = !membership && !removedUntil && meetsRule
    const hidden = spaceOnly.find((r) => r.space === slug)?.count ?? 0
    return {
      space: slug,
      memberCount: shownCount(slug),
      membership,
      canJoin,
      removedUntil: removedUntil ? new Date(removedUntil).toISOString() : undefined,
      verificationPending: pending.some((r) => r.space === slug) || undefined,
      // The honest reason to join (docs/spaces.md §7.2): a count, no names, and not when it is small.
      spaceOnlyCount: canJoin && hidden >= MIN_SPACE_ONLY_COUNT_SHOWN ? hidden : undefined,
    }
  })
  return {spaces, discoverableOutsideSpaces: own?.discoverable_outside_spaces ?? true}
}

/**
 * A request for the Verified badge means nothing once its sender is out of the space: it is dropped
 * with the membership, and the evidence that came with it is deleted, as it would be on a decision.
 * Without this the request would sit in the moderator's queue with files nobody may keep.
 */
export const dropPendingVerification = async (
  pg: SupabaseDirectClient,
  userId: string,
  space: SpaceSlug,
) => {
  const rows = await pg.manyOrNone<{evidence_files: string[]}>(
    `delete from space_verification_requests
     where user_id = $(userId) and space = $(space) and status = 'pending'
     returning evidence_files`,
    {userId, space},
  )
  const files = rows.flatMap((row) => row.evidence_files ?? [])
  if (files.length) await deleteVerificationFiles(files, userId)
}

/** The date until which a member removed now cannot join again. */
export const rejoinBlockedUntil = (now = new Date()) => {
  const until = new Date(now)
  until.setMonth(until.getMonth() + SPACE_REJOIN_BLOCK_MONTHS)
  return until
}

/**
 * Whether the member keeps from other members the answer that the rule of `space` reads: their diet
 * for the Vegan space, the Covid-conscious tick for that space (`SPACE_RULE_FIELD`). Being in such a
 * space tells its members that answer, so a member who keeps it narrower is not placed there by
 * someone else (docs/spaces.md §3, docs/covid-conscious-space.md §6).
 */
export const ruleFieldHiddenFromMembers = (
  space: keyof typeof SPACE_RULE_FIELD,
  profile: {visibility?: string | null; field_visibility?: unknown},
) => isNarrowerThan(effectiveAudience(profile, SPACE_RULE_FIELD[space]), 'member')

/**
 * Whether the member keeps their diet from other members (`connected` or `only_me`).
 *
 * Being in the Vegan space tells its members that someone is vegan: the space's label is shown to
 * them whatever the `spaces` field says, and the space's directory is the list of its vegans
 * (docs/spaces.md §3). A member who joins chooses that. One who is placed there by a moderator or by
 * the move of §10 has not, so they are placed only when their diet is already shown to members.
 */
export const dietHiddenFromMembers = (profile: {
  visibility?: string | null
  field_visibility?: unknown
}) => ruleFieldHiddenFromMembers('vegan', profile)

/**
 * How a member placed in a space is told, beside the notice in the app, which is always written.
 * The default is one email and no push. The admin page sends both, one member at a time. A move script
 * that places many members at once chooses the quieter pair, a push and no email.
 */
export type SpaceAddedChannels = {email?: boolean; push?: boolean}

/**
 * Puts a member in a space on a moderator's decision (docs/spaces.md §10), and tells them: a notice
 * in the app and one email, unless `channels` says otherwise. It never touches "who can find me". Sent before returning rather than in
 * a continuation, which the production API does not reliably run to the end.
 *
 * Refuses (400) to place someone in the Vegan space who keeps their diet from members
 * (`dietHiddenFromMembers`): they have to join it themselves.
 */
export const addMemberAsModerator = async (
  pg: SupabaseDirectClient,
  props: {
    userId: string
    space: SpaceSlug
    paths: ImpactPath[]
    notify: boolean
    channels?: SpaceAddedChannels
  },
) => {
  const {userId, space, paths, notify} = props
  const {email = true, push = false} = props.channels ?? {}
  const before = await getSpaceMemberships(pg, userId)
  // Someone already in the space chose it; only a new placement needs their diet shown to members
  // (or, for the Covid-conscious space, their tick).
  if (isRuleSpace(space) && !before.some((m) => m.space === space)) {
    const profile = await pg.oneOrNone<{visibility: string; field_visibility: unknown}>(
      `select visibility, field_visibility from profiles where user_id = $(userId)`,
      {userId},
    )
    if (!profile) throw APIErrors.notFound('This member has no profile')
    if (ruleFieldHiddenFromMembers(space, profile)) {
      throw APIErrors.badRequest(
        space === 'vegan'
          ? 'This member keeps their diet from other members, and being in the Vegan space would tell its members they are vegan. They can join it themselves, or show their diet to members first.'
          : 'This member keeps "Covid-conscious" from other members, and being in the Covid-conscious space would tell its members. They can join it themselves, or show it to members first.',
      )
    }
  }
  const source: SpaceSource = 'moved'
  await upsertSpaceMember(pg, {userId, space, source, paths})
  // Already a member: this was a correction of their paths, not news.
  if (!notify || before.some((m) => m.space === space)) return

  const notification: Notification = {
    id: `space-added-${space}-${userId}`,
    userId,
    reason: 'space_added',
    createdTime: Date.now(),
    isSeen: false,
    sourceType: 'space',
    sourceUpdateType: 'created',
    sourceText: '',
    isSeenOnHref: SPACES[space].href,
    data: {space, paths},
  }
  await insertNotificationToSupabase(notification, pg)

  if (email) {
    try {
      const [user, privateUser] = await Promise.all([getUser(userId), getPrivateUser(userId)])
      if (user && privateUser) await sendSpaceAddedEmail(user, privateUser, space, paths)
    } catch (error) {
      // The membership and the notice stand; a moderator can write to them by hand.
      log.error(`Failed to email ${userId} about the ${space} space`, {error})
    }
  }

  if (push) {
    try {
      await pushSpaceAdded(pg, userId, space, paths)
    } catch (error) {
      // The notice in the app is the record; the push is only the nudge to go and read it.
      log.error(`Failed to push ${userId} about the ${space} space`, {error})
    }
  }
}

/**
 * The push that goes with the notice above, to the member's browsers and phones: the name of the
 * space as its title, the sentence of the notice as its body, and the space as what it opens. It
 * has no preference of its own, so it follows the member's global opt-out of pushes (`mobile`), as
 * the circle notifications do. A member with no device registered simply gets none.
 *
 * `to` leaves out one kind of device. It is for the script that sends this push again after a run
 * where only the phones failed (`backend/scripts/2026-11-30-push-space-added-notice.ts`).
 */
export const pushSpaceAdded = async (
  pg: SupabaseDirectClient,
  userId: string,
  space: SpaceSlug,
  paths: ImpactPath[],
  to: {web?: boolean; mobile?: boolean} = {},
) => {
  const {web = true, mobile = true} = to
  const privateUser = await getPrivateUser(userId)
  if (!privateUser) return
  if (privateUser.notificationPreferences?.opt_out_all?.includes('mobile')) return

  const t = createT(privateUser.locale)
  const payload = {
    title: t(`spaces.${space}.name`, SPACES[space].name),
    body: spaceAddedText(t, space, paths),
    url: SPACES[space].href,
    // One per space: a second push about the same space replaces the first in the tray.
    collapseKey: `space-added-${space}`,
  }
  // Each on its own: a browser subscription that fails must not cost the phone its push.
  if (web) {
    try {
      await sendWebNotifications(pg, userId, JSON.stringify(payload))
    } catch (error) {
      log.error(`Failed to send the ${space} space web push to ${userId}`, {error})
    }
  }
  if (mobile) await sendMobileNotifications(pg, userId, payload)
}
