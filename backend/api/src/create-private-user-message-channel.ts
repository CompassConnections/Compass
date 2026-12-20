import {getConnectionInterests} from 'api/get-connection-interests'
import {
  assertCanReach,
  assertNotClosedOn,
  assertVerifiedPhotoWhereAsked,
  assertVerifiedWhereAsked,
} from 'api/helpers/blocks'
import {APIErrors, APIHandler, assertCanWrite} from 'api/helpers/endpoint'
import {addUsersToPrivateMessageChannel} from 'api/helpers/private-messages'
import {isStaff, ownProfileGateIssues} from 'api/helpers/profile-gate'
import {sendDiscordMessage} from 'common/discord/core'
import {DOMAIN, isAdminId} from 'common/envs/constants'
import {
  AUTO_BAN_REVIEW_HOURS,
  AUTO_BAN_UNDER_REVIEW_CODE,
  BURST_WINDOW_MINUTES,
  HoldCause,
  isNewAccount,
  MAX_NEW_CHANNELS_PER_BURST,
  MAX_NEW_CHANNELS_PER_DAY,
  MAX_NEW_CHANNELS_PER_DAY_NEW_ACCOUNT,
  NEW_ACCOUNT_HOURS,
} from 'common/moderation/ban'
import {
  MIN_ANSWERS_TO_MESSAGE,
  MIN_BIO_CHARS_TO_MESSAGE,
  PROFILE_INCOMPLETE_CODE,
} from 'common/moderation/first-message'
import {filterDefined} from 'common/util/array'
import * as admin from 'firebase-admin'
import {compact, uniq} from 'lodash'
import {placeAutomaticHold} from 'shared/moderation/hold'
import {getProfile} from 'shared/profiles/supabase'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getPrivateUser, getUser} from 'shared/utils'

export const createPrivateUserMessageChannel: APIHandler<
  'create-private-user-message-channel'
> = async (body, auth) => {
  // Do not use auth.creds.data as its info can be staled. It comes from a client token, which refreshes hourly or so
  const user = await admin.auth().getUser(auth.uid)
  // console.log(JSON.stringify(user, null, 2))
  if (!user?.emailVerified) {
    throw APIErrors.forbidden('You must verify your email to contact people.')
  }

  const userIds = uniq(body.userIds.concat(auth.uid))

  const pg = createSupabaseDirectClient()
  const creatorId = auth.uid

  const creator = await getUser(creatorId)
  if (!creator) throw APIErrors.unauthorized('Your account was not found')
  assertCanWrite(creator)
  const toPrivateUsers = filterDefined(await Promise.all(userIds.map((id) => getPrivateUser(id))))

  if (toPrivateUsers.length !== userIds.length)
    throw APIErrors.notFound(
      `Private user ${userIds.find(
        (uid) => !toPrivateUsers.map((p: any) => p.id).includes(uid),
      )} not found`,
    )

  if (
    toPrivateUsers.some((user: any) =>
      user.blockedUserIds.some((blockedId: string) => userIds.includes(blockedId)),
    )
  ) {
    throw APIErrors.forbidden('One of the users has blocked another user in the list')
  }

  // Admins bypass the "direct messaging off" wall: support, moderation and onboarding all require
  // reaching a member who has closed their inbox, and there is no other channel to reach them on.
  const isAdmin = isAdminId(creatorId)

  if (!isAdmin) {
    for (const u of toPrivateUsers) {
      const p = await getProfile(u.id)
      if (p && !p.allow_direct_messaging) {
        const {interests, targetInterests} = await getConnectionInterests(
          {targetUserId: u.id},
          auth.uid,
        )
        const matches = interests.filter((interest: string[]) => targetInterests.includes(interest))
        if (matches.length > 0) continue
        const failedUser = await getUser(u.id)
        throw APIErrors.forbidden(`${failedUser?.username} has disabled direct messaging`)
      }
    }
  }

  const currentChannel = await pg.oneOrNone(
    `
        select channel_id
        from private_user_message_channel_members
        group by channel_id
        having array_agg(user_id::text) @> array [$1]::text[]
           and array_agg(user_id::text) <@ array [$1]::text[]
    `,
    [userIds],
  )
  if (currentChannel)
    return {
      status: 'success',
      channelId: Number(currentChannel.channel_id),
    }

  // Nobody opens a conversation with a demo account (the store reviewers', docs/demo-account.md):
  // it is out of search and its profile is closed, so this is the same rule for a request made
  // without the page. Administrators may, since the conversation it is given to try messaging in is
  // one with them, and so may the demo account itself, which writes like any member. After the early
  // return above, so a conversation that already exists still opens.
  if (!isAdmin && !creator.isDemo) {
    const demo = await pg.oneOrNone(`select 1 from users where id = any ($1) and is_demo limit 1`, [
      userIds,
    ])
    if (demo) throw APIErrors.forbidden('This member cannot be written to')
  }

  // Spaces: a new conversation cannot be opened across the line of docs/spaces.md §6. Placed after
  // the early return above on purpose, so a thread that already exists survives one of its members
  // going space-only.
  await assertCanReach(
    creatorId,
    userIds.filter((id) => id !== creatorId),
  )

  // "Only verified members can write to me first" (docs/spaces.md §5.3). Also after the early return:
  // a member who asks for it and writes first can be answered by someone who is not verified.
  await assertVerifiedWhereAsked(
    creatorId,
    userIds.filter((id) => id !== creatorId),
  )

  // "Only members with a verified main photo can write to me first" (docs/photo-verification.md
  // §5.2). After the early return too, for the same reason.
  await assertVerifiedPhotoWhereAsked(
    creatorId,
    userIds.filter((id) => id !== creatorId),
  )

  // Closed conversations (docs/closed-conversations.md): nobody who closed a 1:1 conversation with
  // the creator can be put in a new one, a group included. After the early return above, so the
  // existing conversation still opens (and shows that it is closed).
  await assertNotClosedOn(
    creatorId,
    userIds.filter((id) => id !== creatorId),
  )

  // Admins and mods are exempt: they legitimately reach out to many members (support, moderation,
  // onboarding), and auto-banning the people who handle the review queue would be self-defeating.
  const creatorIsStaff = isStaff(creator)

  // Nobody starts a conversation before giving the other side something to go on: a bio of their
  // own and a few compatibility answers. Checked after the existing-channel return above, so a
  // conversation that already exists is never cut off by this; replies are not first messages.
  // The composer runs the same check (`get-profile-gate`) when it opens, so a member normally hears
  // this before writing anything; this is the floor that is actually enforced.
  if (!creatorIsStaff) {
    const issues = await ownProfileGateIssues(pg, creatorId)
    if (issues) {
      // Only the parts that are actually missing: the answers rule can be tuned down to zero, and
      // "at least 0 compatibility questions" is not something to tell anyone.
      const needed = compact([
        issues.bio && `a bio of at least ${MIN_BIO_CHARS_TO_MESSAGE} characters`,
        issues.answers && `answers to at least ${MIN_ANSWERS_TO_MESSAGE} compatibility questions`,
      ]).join(' and ')
      throw APIErrors.forbidden(
        `Before you write to anyone, give them something to read: ${needed}. Compass only works when both profiles have been written.`,
        {context: PROFILE_INCOMPLETE_CODE, ...issues},
      )
    }
  }

  // Spam guard: count how many conversations this user has started in the last
  // BURST_WINDOW_MINUTES and the last 24h. If they've already created MAX_NEW_CHANNELS_PER_BURST in
  // the burst window or MAX_NEW_CHANNELS_PER_DAY in the day, this new one is over the limit — ban them right away and
  // flag it to the admins for review.
  const recent = creatorIsStaff
    ? {burst_count: 0, day_count: 0}
    : await pg.one(
        `select count(*) filter (where c.created_time > now() - $2 * interval '1 minute') as burst_count,
                count(*) as day_count
     from private_user_message_channel_members m
     join private_user_message_channels c on c.id = m.channel_id
     where m.user_id = $1
       and m.role = 'creator'
       and c.created_time > now() - interval '24 hours'`,
        [creatorId, BURST_WINDOW_MINUTES],
      )
  const burstCount = Number(recent.burst_count)
  const dayCount = Number(recent.day_count)

  // The burst limit is checked first: it is the one a burst trips, and naming it tells the
  // reviewer what actually happened.
  const exceeded =
    burstCount >= MAX_NEW_CHANNELS_PER_BURST
      ? {
          count: burstCount,
          window: `${BURST_WINDOW_MINUTES} minutes`,
          windowLabel: `${BURST_WINDOW_MINUTES}min`,
          limit: MAX_NEW_CHANNELS_PER_BURST,
        }
      : dayCount >= MAX_NEW_CHANNELS_PER_DAY
        ? {count: dayCount, window: '24 hours', windowLabel: '24h', limit: MAX_NEW_CHANNELS_PER_DAY}
        : null

  if (!creatorIsStaff && exceeded) {
    await placeAutomaticHold(pg, creatorId, 'conversation_limit')
    try {
      const message = `
      🔨 **Auto-ban: conversation spam** 🔨
      **User:** ${creator.name} ([@${creator.username}](https://${DOMAIN}/${creator.username}))
      **Reason:** Started ${exceeded.count + 1} conversations within ${exceeded.windowLabel} (limit ${exceeded.limit}).
      Please review.
      `
      await sendDiscordMessage(message, 'reports')
    } catch (e) {
      console.error('Failed to send auto-ban discord report', e)
    }
    // Tagged with AUTO_BAN_UNDER_REVIEW_CODE so the client can show the "on hold, being reviewed"
    // explanation rather than a bare "You are banned" — most people who trip this are genuine and
    // get unbanned once a human looks at the profile.
    throw APIErrors.forbidden(
      `You've started too many new conversations in the past ${exceeded.window}, so your account is temporarily on hold. We do this automatically to protect our members from spam, scams and harassment. Our team reviews every case within ${AUTO_BAN_REVIEW_HOURS} hours and restores accounts that look genuine. Nothing you've written is lost.`,
      {
        context: AUTO_BAN_UNDER_REVIEW_CODE,
        holdCause: 'conversation_limit' satisfies HoldCause,
        resolution: 'Contact us at /contact if you want to tell us about your account.',
      },
    )
  }

  // An account's first two days: a lower daily limit, refused without a hold
  // (docs/automatic-moderation.md). After the two limits above, so a burst is still held: this one
  // only catches the account that spaces its conversations out, and tells a keen newcomer to come
  // back tomorrow.
  if (
    !creatorIsStaff &&
    isNewAccount(creator.createdTime) &&
    dayCount >= MAX_NEW_CHANNELS_PER_DAY_NEW_ACCOUNT
  ) {
    throw APIErrors.rateLimitExceeded(
      `During your first ${NEW_ACCOUNT_HOURS} hours on Compass you can start ${MAX_NEW_CHANNELS_PER_DAY_NEW_ACCOUNT} conversations a day. You can start another one tomorrow, and answer the ones you have as much as you like.`,
    )
  }

  const channel = await pg.one(
    `insert into private_user_message_channels default
     values
     returning id`,
  )

  await pg.none(
    `insert into private_user_message_channel_members (channel_id, user_id, role, status)
     values ($1, $2, 'creator', 'joined')
    `,
    [channel.id, creatorId],
  )

  const memberIds = userIds.filter((id) => id !== creatorId)
  await addUsersToPrivateMessageChannel(memberIds, channel.id, pg)
  return {status: 'success', channelId: Number(channel.id)}
}
