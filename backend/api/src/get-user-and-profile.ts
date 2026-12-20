import {isAdminId} from 'common/envs/constants'
import {debug} from 'common/logger'
import {ProfileRow} from 'common/profiles/profile'
import {toReplyStats} from 'common/profiles/reply-stats'
import {
  canViewerSeePhotos,
  isProfileVisibleTo,
  redactMemberOnlyProfile,
  redactMemberOnlyUser,
  redactProfileFor,
} from 'common/profiles/visibility'
import {meetsSpaceRule, type ProfileSpace} from 'common/spaces'
import {convertUser} from 'common/supabase/users'
import {verifiedPhotoSendersOnlyAmong} from 'shared/photo-verification/senders'
import {
  canReachUsers,
  getProfileSpaces,
  getSpaceMemberships,
  verifiedSendersOnlyAmong,
} from 'shared/spaces'
import {createSupabaseDirectClient, type SupabaseDirectClient} from 'shared/supabase/init'

import {isBlockedBetween} from './helpers/blocks'
import {type APIHandler} from './helpers/endpoint'
import {getFirstMessageReplyCounts} from './helpers/first-message-replies'
import {isStaff} from './helpers/profile-gate'
import {getProfileViewer} from './helpers/profile-visibility'

/**
 * A profile by username, projected down to what `viewerId` is allowed to read.
 *
 * `viewerId` is the signed-in reader, or undefined for an anonymous one. It decides three things: a
 * members-only profile is redacted to its display name for anyone not signed in (see
 * common/profiles/visibility); the same redaction applies to a disabled profile (except to its owner
 * and to admins, who review them), to a banned member's profile (except to its owner and to admins and
 * mods, who decide the ban from it) and to a profile with a block in either direction between it and
 * the viewer; and `birth_date` is returned only to the profile's owner. A profile that passes all of
 * that is then redacted field by field (`redactProfileFor`): whatever its owner keeps for members, for
 * the people they approved, or for themselves is left out for a viewer outside that audience.
 */
/** Who an owner may preview their own profile as (docs/profile-visibility.md, "View as"). */
export type ViewAs = 'public' | 'member' | 'connected'

/** Stands in for "some signed-in member who is not you" in a preview. Matches no real account. */
const PREVIEW_VIEWER_ID = '__preview__'

export async function getUserAndProfile(
  username: string,
  viewerId?: string,
  viewAs?: ViewAs,
  opts: {withReplyStats?: boolean} = {},
) {
  const pg = createSupabaseDirectClient()

  const user = await pg.oneOrNone(
    'select * from users where lower(username) = lower($1)',
    [username],
    (r) => (r ? convertUser(r) : null),
  )
  if (!user) return null

  // Fetch profile like getProfileRow does
  const profileRes = await pg.oneOrNone<ProfileRow>('SELECT * FROM profiles WHERE user_id = $1', [
    user.id,
  ])

  if (!profileRes) return {user, profile: null}

  // Members-only, disabled, banned and blocked profiles stop here. Nothing to hide is read at all — not the
  // option tables, not the row's own columns — so there is nothing for a caller to find in the
  // response body, in the static page props built from it, or in the OG tags derived from those.
  // The redacted shape keeps `disabled`, which is how the page still says "disabled" rather than
  // pretending the account does not exist. Disabled used to be a browser-side decision, which shipped
  // the whole profile to anyone who asked the API directly.
  // "View as": the owner, and only the owner, may ask for their own profile as one of the three
  // audiences would get it. From here on the request is treated as coming from that audience — the
  // same gates and the same redaction a real visitor goes through, so the preview cannot show
  // something a visitor would not be sent. Anyone else's `viewAs` is ignored.
  const previewing = !!viewAs && !!viewerId && viewerId === user.id
  if (previewing) viewerId = viewAs === 'public' ? undefined : PREVIEW_VIEWER_ID

  const isOwner = viewerId === user.id
  const isStaffViewer = !!viewerId && isStaff({id: viewerId})
  // A demo account (the store reviewers', docs/demo-account.md) is closed to everyone but itself and
  // the administrators, as a paused profile is, and is answered for as one: `disabled` is set on the
  // redacted row, so every client, old store builds included, shows "paused" and nothing else. The
  // real switch is the reviewer's to flip and decides nothing for anyone else.
  const demoHidden = !isOwner && !!user.isDemo && !(viewerId && isAdminId(viewerId))
  const hiddenFromViewer =
    demoHidden ||
    !isProfileVisibleTo(profileRes, viewerId) ||
    (!isOwner && profileRes.disabled && !(viewerId && isAdminId(viewerId))) ||
    (!isOwner && user.isBannedFromPosting && !isStaffViewer) ||
    // Not for an administrator: a block is between two members, and moderating means reading the
    // profile whoever blocked whom — including when the admin's own account is one side of it.
    (!isOwner &&
      !!viewerId &&
      !isAdminId(viewerId) &&
      (await isBlockedBetween(viewerId, [user.id])))
  if (hiddenFromViewer) {
    return {
      user: redactMemberOnlyUser(user),
      profile: redactMemberOnlyProfile(demoHidden ? {...profileRes, disabled: true} : profileRes),
    }
  }

  // Parallel instead of sequential (like getProfileRow does in frontend)
  //
  // The names come back with the ids, index for index, the same way `get-profiles` sends them. The
  // browser no longer holds a map of the whole taxonomy — only the most-used slice — so a profile
  // carrying bare ids rendered its rarer tags as nothing at all (`profile-about.tsx` drops an id it
  // cannot name). A freshly created option is never in the popular slice, so a tag someone had just
  // typed was exactly the case that disappeared.
  const [interestsRes, causesRes, workRes] = await Promise.all([
    pg.any(
      `SELECT interests.id, interests.name 
            FROM profile_interests 
            JOIN interests ON profile_interests.option_id = interests.id 
            WHERE profile_interests.profile_id = $1
            ORDER BY interests.id`,
      [profileRes.id],
    ),
    pg.any(
      `SELECT causes.id, causes.name 
            FROM profile_causes 
            JOIN causes ON profile_causes.option_id = causes.id 
            WHERE profile_causes.profile_id = $1
            ORDER BY causes.id`,
      [profileRes.id],
    ),
    pg.any(
      `SELECT work.id, work.name 
            FROM profile_work 
            JOIN work ON profile_work.option_id = work.id 
            WHERE profile_work.profile_id = $1
            ORDER BY work.id`,
      [profileRes.id],
    ),
  ])

  const profileWithItems = {
    ...profileRes,
    // A profile page shows an age, and `age` is derived from the date server-side, so the date has
    // no reason to leave — to anyone but the owner, who needs it back to edit it. Nulled rather than
    // dropped so the row keeps the shape callers type against.
    birth_date: viewerId === user.id ? (profileRes.birth_date ?? null) : null,
    interests: interestsRes.map((r: any) => String(r.id)),
    causes: causesRes.map((r: any) => String(r.id)),
    work: workRes.map((r: any) => String(r.id)),
    interests_names: interestsRes.map((r: any) => r.name as string),
    causes_names: causesRes.map((r: any) => r.name as string),
    work_names: workRes.map((r: any) => r.name as string),
  }

  // Past the whole-profile gate, the per-field one (docs/profile-visibility.md): each field the
  // member keeps from this viewer is blanked here, so it is in neither the response nor the static
  // page props built from it. The avatar on `user` is the same picture as the profile's photos, so it
  // goes when they do.
  const viewer = previewing
    ? {id: viewerId, isConnected: viewAs === 'connected'}
    : await getProfileViewer(viewerId, user.id)

  // Spaces (docs/spaces.md). The labels are a profile field like the others, with one exception the
  // redaction cannot know about: members of the same space always see the space they share. The
  // profile page carries the Verified badge for every viewer who sees the label.
  const realViewerId = previewing ? undefined : viewerId
  const spaces = ((await getProfileSpaces(pg, [user.id]))[user.id] ?? []).filter((s) =>
    meetsSpaceRule(s.space, profileRes),
  )
  const viewerSpaces =
    realViewerId && !isOwner
      ? (await getSpaceMemberships(pg, realViewerId)).map((m) => m.space as string)
      : []
  const profile: typeof profileWithItems & {
    spaces?: ProfileSpace[]
    can_reach?: boolean
    needs_verification_to_write?: boolean
    needs_verified_photo_to_write?: boolean
  } = redactProfileFor(spaces.length ? {...profileWithItems, spaces} : profileWithItems, viewer)
  const shared = spaces.filter((s) => viewerSpaces.includes(s.space))
  // A member of no space, or one who keeps it from this reader, carries no `spaces` key at all.
  if (!profile.spaces?.length) {
    if (shared.length) profile.spaces = shared
    else delete profile.spaces
  }

  // Reading a page by its link and writing to its owner are separate questions (§6). Spaces decide
  // the second: the page says so in place of the message button.
  // Only ever sent as `false`: absent means no such limit, which is also what a preview of one's own
  // profile gets, so "view as" stays exactly what that audience is sent.
  const cannotReach =
    !!realViewerId &&
    !isOwner &&
    !isAdminId(realViewerId) &&
    !(await canReachUsers(pg, realViewerId, [user.id]))

  // The member takes first messages only from verified members of a space, and this reader is not
  // one (docs/spaces.md §5.3): the composer says so in the editor's place, with the way to get
  // verified. The message button itself stays on the page. Not when the two already have a
  // conversation, which the rule leaves alone, and never on top of `can_reach: false`, whose
  // sentence already says the reader cannot write.
  const needsVerification =
    !!realViewerId &&
    !isOwner &&
    !isAdminId(realViewerId) &&
    !cannotReach &&
    (await verifiedSendersOnlyAmong(pg, realViewerId, [user.id])).length > 0 &&
    !(await haveConversation(pg, realViewerId, user.id))

  // The same for a member who takes first messages only from members whose main photo is verified
  // (docs/photo-verification.md §5.2): the composer shows the way to verify. Not on top of the
  // space's notice, which is the one the reader has to answer first.
  const needsVerifiedPhoto =
    !!realViewerId &&
    !isOwner &&
    !isAdminId(realViewerId) &&
    !cannotReach &&
    !needsVerification &&
    (await verifiedPhotoSendersOnlyAmong(pg, realViewerId, [user.id])).length > 0 &&
    !(await haveConversation(pg, realViewerId, user.id))

  // How this member answers first messages, for the Message button and the composer
  // (docs/first-messages.md, "Reply statistics"). Only down here, past every gate above, so a reader
  // who may not see the profile gets nothing; only to a signed-in reader (a preview as a visitor has
  // none), and not where the reader cannot write to the member anyway. Another member gets the
  // percentage and the median, the owner their own counts too; `toReplyStats` decides which.
  const replyStats =
    opts.withReplyStats && viewerId && !cannotReach
      ? toReplyStats(await getFirstMessageReplyCounts(pg, user.id), isOwner)
      : undefined

  return {
    user: canViewerSeePhotos(profileRes, viewer) ? user : redactMemberOnlyUser(user),
    profile: {
      ...profile,
      ...(cannotReach ? {can_reach: false} : {}),
      ...(needsVerification ? {needs_verification_to_write: true} : {}),
      ...(needsVerifiedPhoto ? {needs_verified_photo_to_write: true} : {}),
      ...(replyStats !== undefined ? {reply_stats: replyStats} : {}),
    },
  }
}

/**
 * Whether the two members share a 1:1 conversation, whoever opened it and whether or not one of them
 * closed it. One query, by member, on `private_user_message_channel_members_user_id_idx`.
 */
const haveConversation = async (pg: SupabaseDirectClient, userId: string, otherId: string) =>
  !!(await pg.oneOrNone(
    `select 1
     from private_user_message_channel_members mine
     join private_user_message_channel_members theirs
       on theirs.channel_id = mine.channel_id and theirs.user_id = $(otherId)
     where mine.user_id = $(userId)
       and (select count(*) from private_user_message_channel_members m
            where m.channel_id = mine.channel_id) = 2
     limit 1`,
    {userId, otherId},
  ))

/**
 * The public read: unauthenticated, cacheable, and the one the statically generated profile page is
 * built from. A signed-in caller is still recognised (the endpoint is `authed: false`, not
 * "authentication ignored"), so a member hitting it gets the full profile; everyone else gets a
 * members-only profile redacted to its display name.
 */
export const getUserAndProfileHandler: APIHandler<'get-user-and-profile'> = async (
  {username},
  auth,
) => {
  const result = await getUserAndProfile(username, auth?.uid)
  debug(result)
  return {
    user: result?.user,
    profile: result?.profile,
  }
}

/**
 * The same lookup, for a client that knows it is signed in.
 *
 * `get-user-and-profile` would serve this too, but `authed: false` means the web `api()` helper does
 * not wait for Firebase to restore the session before firing — so a page loading straight from a
 * cached user could ask for its own profile before the token exists and get the anonymous redaction
 * back. Declaring the requirement makes the wait happen and turns a silently empty profile into an
 * error.
 */
export const getProfileHandler: APIHandler<'get-profile'> = async (
  {username, viewAs, withReplyStats},
  auth,
) => {
  const result = await getUserAndProfile(username, auth.uid, viewAs, {withReplyStats})
  return {
    user: result?.user,
    profile: result?.profile,
  }
}
