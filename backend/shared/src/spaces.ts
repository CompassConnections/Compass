import {
  canReach,
  type ImpactPath,
  isSpaceSlug,
  type ProfileSpace,
  type SpaceMembership,
  SPACES,
  type SpaceSlug,
  type SpaceSource,
} from 'common/spaces'
import {pgp, type SupabaseDirectClient} from 'shared/supabase/init'

/**
 * Who finds and writes to whom (docs/spaces.md §6), for the server.
 *
 * One rule, stated in `canReach` of `common/spaces`: two members can find and write to each other
 * when they share a space, or when both are open. A member is open unless they chose "only my
 * spaces" (`profiles.discoverable_outside_spaces = false`) and are in a space.
 *
 * Every list of people goes through one of the two SQL tests below; every write that reaches another
 * member goes through `canReachUsers`. Reading a profile page by its link is *not* covered: that stays
 * with the profile's visibility (docs/profile-visibility.md).
 */

/** A row of `space_members` that is a membership: one a moderator removed stays, with a date. */
const ACTIVE = 'removed_until is null'

/** SQL: the member whose user id is `userIdSql` is in at least one space. */
const inASpaceSql = (userIdSql: string) =>
  `exists (select 1 from space_members sm_any where sm_any.user_id = ${userIdSql} and sm_any.${ACTIVE})`

/**
 * SQL test: the member of the current row may be listed to anyone, signed in or not. For the lists
 * that have no viewer, or the same content for every viewer: the public feed, the home page's
 * spotlights, an email's "members near you". Not the referral leaderboard, which names space-only
 * members too (docs/spaces.md §6).
 *
 * `profilesAlias` names the `profiles` row of the member being tested. It is one of our own
 * identifiers, never input.
 */
export const openToEveryoneSql = (profilesAlias = 'profiles') =>
  `(${profilesAlias}.discoverable_outside_spaces or not ${inASpaceSql(`${profilesAlias}.user_id`)})`

/**
 * SQL test: `viewerId` may find the member of the current row. They share a space, or both are open.
 * A space-only viewer therefore gets the members of their spaces from every list, whatever the list
 * was meant to hold, which is what keeps them out of the general directory (docs/spaces.md §7.1).
 */
export const findableBySql = (viewerId: string, profilesAlias = 'profiles') =>
  pgp.as.format(
    `(
      exists (
        select 1 from space_members sm_target
        join space_members sm_viewer on sm_viewer.space = sm_target.space
        where sm_target.user_id = ${profilesAlias}.user_id and sm_viewer.user_id = $(viewerId)
          and sm_target.${ACTIVE} and sm_viewer.${ACTIVE}
      )
      or (
        ${openToEveryoneSql(profilesAlias)}
        and not exists (
          select 1 from profiles viewer_profile
          where viewer_profile.user_id = $(viewerId)
            and not viewer_profile.discoverable_outside_spaces
            and ${inASpaceSql('viewer_profile.user_id')}
        )
      )
    )`,
    {viewerId},
  )

/** SQL test: the member of the current row is an active member of `space`. */
export const inSpaceSql = (space: SpaceSlug, profilesAlias = 'profiles') =>
  pgp.as.format(
    `exists (
      select 1 from space_members sm_in
      where sm_in.user_id = ${profilesAlias}.user_id and sm_in.space = $(space) and sm_in.${ACTIVE}
    )`,
    {space},
  )

/**
 * SQL test: the profile under `profilesAlias` meets the entry rule of `space`, the rule
 * `meetsSpaceRule` of `common/spaces` states. `true` for a space whose rule is a statement the member
 * confirmed. A rule is checked again on every read, not only when a profile is saved (docs/spaces.md
 * §4): a row whose diet no longer says vegan is not listed as a vegan.
 */
export const spaceRuleSql = (space: SpaceSlug, profilesAlias = 'profiles') =>
  space === 'vegan'
    ? `(${profilesAlias}.diet @> array['vegan'] and not ${profilesAlias}.diet @> array['omnivore'])`
    : space === 'covid-conscious'
      ? `(${profilesAlias}.covid_conscious is true)`
      : 'true'

type ReachRow = {user_id: string; discoverable_outside_spaces: boolean | null; spaces: string[]}

const loadReach = async (pg: SupabaseDirectClient, userIds: string[]) =>
  pg.manyOrNone<ReachRow>(
    `select u.id as user_id,
            p.discoverable_outside_spaces,
            coalesce((select array_agg(sm.space) from space_members sm
                      where sm.user_id = u.id and sm.${ACTIVE}), '{}') as spaces
     from users u
     left join profiles p on p.user_id = u.id
     where u.id = any($(userIds))`,
    {userIds},
  )

/**
 * Whether `userId` may reach every one of `otherIds`: start a conversation, like, ask to join a
 * circle. The same rule as `findableBySql`, for a write that names its targets.
 */
export const canReachUsers = async (
  pg: SupabaseDirectClient,
  userId: string,
  otherIds: string[],
) => {
  const ids = otherIds.filter((id) => id !== userId)
  if (!ids.length) return true
  const rows = await loadReach(pg, [userId, ...ids])
  const toMember = (row: ReachRow | undefined) => ({
    spaces: row?.spaces ?? [],
    // Someone with no profile row yet has made no choice: open.
    discoverableOutsideSpaces: row?.discoverable_outside_spaces ?? true,
  })
  const self = toMember(rows.find((r) => r.user_id === userId))
  return ids.every((id) => canReach(self, toMember(rows.find((r) => r.user_id === id))))
}

/**
 * The members among `recipientIds` whom `senderId` may not write to first, because they take first
 * messages only from members verified in a space they are in, and the sender is not verified in it
 * (docs/spaces.md §5.3). Each comes with the space that asks, for the sentence the sender reads.
 *
 * Unlike `canReachUsers` this runs one way: the member who asks for it can still write to anyone.
 * It says nothing about finding, and it is for a *new* conversation only, so the caller checks it
 * after looking for one that already exists.
 */
export const verifiedSendersOnlyAmong = async (
  pg: SupabaseDirectClient,
  senderId: string,
  recipientIds: string[],
) => {
  const ids = recipientIds.filter((id) => id !== senderId)
  if (!ids.length) return []
  const rows = await pg.manyOrNone<{user_id: string; space: string}>(
    `select recipient.user_id, recipient.space
     from space_members recipient
     where recipient.user_id = any($(ids))
       and recipient.${ACTIVE}
       and recipient.verified_senders_only
       and not exists (
         select 1 from space_members sender
         where sender.user_id = $(senderId)
           and sender.space = recipient.space
           and sender.${ACTIVE}
           and cardinality(sender.verified_paths) > 0
       )
     order by recipient.user_id, recipient.space`,
    {senderId, ids},
  )
  // The switch is only offered in a verifiable space; a row that holds it elsewhere asks for
  // something nobody can have, and is not read.
  return rows
    .filter((row) => isSpaceSlug(row.space) && SPACES[row.space].verifiable)
    .map((row) => ({userId: row.user_id, space: row.space as SpaceSlug}))
}

type MemberRow = {
  user_id: string
  space: string
  source: SpaceSource
  joined_at: Date
  paths: string[]
  verified_paths: string[]
  verified_at: Date | null
  verified_senders_only: boolean
  removed_until: Date | null
}

const toMembership = (row: MemberRow): SpaceMembership => ({
  space: row.space as SpaceSlug,
  source: row.source,
  joinedAt: new Date(row.joined_at).toISOString(),
  paths: row.paths as ImpactPath[],
  verifiedPaths: row.verified_paths as ImpactPath[],
  verifiedAt: row.verified_at ? new Date(row.verified_at).toISOString() : null,
  verifiedSendersOnly: !!row.verified_senders_only,
})

/** A member's active memberships, the one they joined first at the head (docs/spaces.md §7.1). */
export const getSpaceMemberships = async (pg: SupabaseDirectClient, userId: string) => {
  const rows = await pg.manyOrNone<MemberRow>(
    `select * from space_members where user_id = $(userId) and ${ACTIVE} order by joined_at, id`,
    {userId},
  )
  // A space dropped from the code leaves rows behind; they are no longer memberships of anything.
  return rows.filter((row) => isSpaceSlug(row.space)).map(toMembership)
}

/**
 * The spaces to show on the profiles of `userIds`, keyed by user id. `verified` is filled in for
 * every row: the caller drops it where the badge is not meant to show (a card outside the space).
 */
export const getProfileSpaces = async (pg: SupabaseDirectClient, userIds: string[]) => {
  const out: Record<string, ProfileSpace[]> = {}
  if (!userIds.length) return out
  const rows = await pg.manyOrNone<MemberRow>(
    `select * from space_members where user_id = any($(userIds)) and ${ACTIVE} order by joined_at, id`,
    {userIds},
  )
  for (const row of rows) {
    if (!isSpaceSlug(row.space)) continue
    ;(out[row.user_id] ??= []).push({
      space: row.space,
      // What the member picked, with what a moderator confirmed added to it (docs/spaces.md §5.2).
      paths: [...new Set([...row.paths, ...row.verified_paths])] as ImpactPath[],
      verified: row.verified_paths.length > 0,
    })
  }
  return out
}

/** Active members of each space. */
export const getSpaceMemberCounts = async (pg: SupabaseDirectClient) => {
  const rows = await pg.manyOrNone<{space: string; count: number}>(
    `select sm.space, count(*)::int as count
     from space_members sm
     join profiles p on p.user_id = sm.user_id
     join users u on u.id = sm.user_id
     where sm.${ACTIVE} and p.disabled is not true and not u.is_banned_from_posting
       and not u.is_demo
     group by sm.space`,
  )
  return Object.fromEntries(rows.map((r) => [r.space, r.count])) as Partial<
    Record<SpaceSlug, number>
  >
}

/**
 * Puts a member in a space, or back in it. The caller has already checked that they may be there.
 * Joining again after leaving, or after a removal has run out, starts a fresh membership but keeps
 * a verification a moderator gave earlier.
 */
export const upsertSpaceMember = async (
  pg: SupabaseDirectClient,
  props: {
    userId: string
    space: SpaceSlug
    source: SpaceSource
    paths?: ImpactPath[]
    onboardingOpenToAll?: boolean
  },
) => {
  const {userId, space, source, paths = [], onboardingOpenToAll} = props
  await pg.none(
    `insert into space_members (user_id, space, source, paths, onboarding_open_to_all)
     values ($(userId), $(space), $(source), $(paths), $(onboardingOpenToAll))
     on conflict (user_id, space) do update
       set source = case when space_members.removed_until is null then space_members.source else excluded.source end,
           joined_at = case when space_members.removed_until is null then space_members.joined_at else now() end,
           paths = excluded.paths,
           onboarding_open_to_all = coalesce(excluded.onboarding_open_to_all, space_members.onboarding_open_to_all),
           removed_until = null`,
    {userId, space, source, paths, onboardingOpenToAll: onboardingOpenToAll ?? null},
  )
}

/** What leaving a space would do to a member who chose "only my spaces" (docs/spaces.md §4). */
export type SpaceExit = 'open' | 'pause'

/**
 * Takes a member out of a space. Returns false, having changed nothing, when this is the last space
 * of a member who chose "only my spaces" and `exit` does not say what should happen next: they must
 * pick between being shown to everyone and pausing their profile, never be switched silently.
 */
export const removeSpaceMember = async (
  pg: SupabaseDirectClient,
  props: {userId: string; space: SpaceSlug; exit?: SpaceExit},
) => {
  const {userId, space, exit} = props
  const state = await pg.oneOrNone<{discoverable: boolean; others: number; member: boolean}>(
    `select p.discoverable_outside_spaces as discoverable,
            (select count(*)::int from space_members sm
             where sm.user_id = p.user_id and sm.${ACTIVE} and sm.space <> $(space)) as others,
            exists (select 1 from space_members sm
                    where sm.user_id = p.user_id and sm.${ACTIVE} and sm.space = $(space)) as member
     from profiles p where p.user_id = $(userId)`,
    {userId, space},
  )
  if (!state?.member) return true
  const isLastOfSpaceOnly = !state.discoverable && state.others === 0
  if (isLastOfSpaceOnly && !exit) return false

  await pg.none(
    `delete from space_members where user_id = $(userId) and space = $(space) and ${ACTIVE}`,
    {userId, space},
  )
  if (isLastOfSpaceOnly) {
    await pg.none(
      exit === 'pause'
        ? `update profiles set disabled = true where user_id = $(userId)`
        : `update profiles set discoverable_outside_spaces = true where user_id = $(userId)`,
      {userId},
    )
  }
  return true
}
