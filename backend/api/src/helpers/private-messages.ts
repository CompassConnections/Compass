import {type JSONContent} from '@tiptap/core'
import {assertChannelWritable} from 'api/helpers/closed-conversation'
import {APIErrors} from 'common/api/utils'
import {ChatVisibility, getFirstName, groupChatName} from 'common/chat-message'
import {type MessageKind} from 'common/closed-conversations'
import {debug} from 'common/logger'
import {messageNotificationTag} from 'common/notifications'
import {Json} from 'common/supabase/schema'
import {User} from 'common/user'
import {parseJsonContentToText} from 'common/util/parse'
import dayjs from 'dayjs'
import timezone from 'dayjs/plugin/timezone'
import utc from 'dayjs/plugin/utc'
import {sendNewMessageEmail} from 'email/functions/helpers'
import {type NewMessageStage} from 'email/new-message'
import {first} from 'lodash'
import {track} from 'shared/analytics'
import {encryptMessage} from 'shared/encryption'
import {sendMobileNotifications, sendWebNotifications} from 'shared/mobile'
import {log} from 'shared/monitoring/log'
import {SupabaseDirectClient} from 'shared/supabase/init'
import {getPrivateUser, getUser} from 'shared/utils'
import {broadcast} from 'shared/websockets/server'

dayjs.extend(utc)
dayjs.extend(timezone)

export const leaveChatContent = (userName: string) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [{text: `${userName} left the chat`, type: 'text'}],
    },
  ],
})
// export const joinChatContent = (userName: string) => {
//   return {
//     type: 'doc',
//     content: [
//       {
//         type: 'paragraph',
//         content: [{text: `${userName} joined the chat!`, type: 'text'}],
//       },
//     ],
//   }
// }

export type InsertMessageOptions = {
  /** 'decline' for the kind decline (docs/closed-conversations.md); an ordinary message otherwise. */
  kind?: MessageKind
  /**
   * The first message of a 1:1 conversation: what the receiver is shown beside it. Stored on the
   * channel, since there is one opener per channel.
   */
  opener?: {reviewPassed: boolean; shortNoWelcome: boolean | null}
  /**
   * The author has read the conversation up to this message: their seen time is written in the same
   * transaction, as `set-channel-seen-time` would. For a reply sent from a notification, whose
   * author never opened the conversation (docs/push-notifications.md).
   */
  markSeen?: boolean
}

export const insertPrivateMessage = async (
  content: Json,
  channelId: number,
  userId: string,
  visibility: ChatVisibility,
  pg: SupabaseDirectClient,
  options: InsertMessageOptions = {},
) => {
  // With the seen time, in one transaction: now() is then the same for the message and the seen
  // time, so the conversation is not left unread by the message that answered it.
  if (options.markSeen) {
    await pg.tx(async (tx) => {
      await insertPrivateMessage(content, channelId, userId, visibility, tx, {
        ...options,
        markSeen: false,
      })
      await tx.none(
        `insert into private_user_seen_message_channels (user_id, channel_id)
         values ($1, $2)`,
        [userId, channelId],
      )
    })
    return
  }
  const plaintext = JSON.stringify(content)
  const {ciphertext, iv, tag} = encryptMessage(plaintext)
  const lastMessage = await pg.one(
    `insert into private_user_messages (ciphertext, iv, tag, channel_id, user_id, visibility, kind)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning created_time`,
    [ciphertext, iv, tag, channelId, userId, visibility, options.kind ?? null],
  )
  if (options.opener) {
    await pg.none(
      `update private_user_message_channels
       set last_updated_time    = $1,
           opener_review_passed = $3,
           short_no_welcome     = $4
       where id = $2`,
      [
        lastMessage.created_time,
        channelId,
        options.opener.reviewPassed,
        options.opener.shortNoWelcome,
      ],
    )
  } else {
    await pg.none(
      `update private_user_message_channels
       set last_updated_time = $1
       where id = $2`,
      [lastMessage.created_time, channelId],
    )
  }
}

export const addUsersToPrivateMessageChannel = async (
  userIds: string[],
  channelId: number,
  pg: SupabaseDirectClient,
) => {
  await Promise.all(
    userIds.map((id) =>
      pg.none(
        `insert into private_user_message_channel_members (channel_id, user_id, role, status)
         values ($1, $2, 'member', 'proposed')
         on conflict do nothing
        `,
        [channelId, id],
      ),
    ),
  )
  await pg.none(
    `update private_user_message_channels
     set last_updated_time = now()
     where id = $1`,
    [channelId],
  )
}

export async function broadcastPrivateMessages(
  pg: SupabaseDirectClient,
  channelId: number,
  userId: string,
) {
  const otherUserIds = await pg.map<string>(
    `select user_id
     from private_user_message_channel_members
     where channel_id = $1
       and user_id != $2
       and status != 'left'
    `,
    [channelId, userId],
    (r) => r.user_id,
  )
  otherUserIds.concat(userId).forEach((otherUserId) => {
    broadcast(`private-user-messages/${otherUserId}`, {})
  })
  return otherUserIds
}

export const createPrivateUserMessageMain = async (
  creator: User,
  channelId: number,
  content: JSONContent,
  pg: SupabaseDirectClient,
  visibility: ChatVisibility,
  options: Pick<InsertMessageOptions, 'opener' | 'markSeen'> = {},
) => {
  debug('createPrivateUserMessageMain', creator, channelId, content)

  // Closed conversations (docs/closed-conversations.md): a 1:1 conversation either member closed
  // takes no message from anyone, the member still in it included. First, so that the member who
  // closed it hears that rather than the bare refusal below.
  await assertChannelWritable(pg, channelId, creator.id)

  // Normally, users can only submit messages to channels that they are active members of
  // (a member who has left keeps their row with status = 'left' and must not be able to post).
  const authorized = await pg.oneOrNone(
    `select 1
     from private_user_message_channel_members
     where channel_id = $1
       and user_id = $2
       and status != 'left'`,
    [channelId, creator.id],
  )
  if (!authorized) throw APIErrors.forbidden('You are not authorized to post to this channel')

  await insertPrivateMessage(content, channelId, creator.id, visibility, pg, options)

  const privateMessage = {
    content: content as Json,
    channel_id: channelId,
    user_id: creator.id,
  }
  const otherUserIds = await broadcastPrivateMessages(pg, channelId, creator.id)

  // Fire and forget safely
  void notifyOtherUserInChannelIfInactive(channelId, creator, content, pg, {
    opener: !!options.opener,
  }).catch((err) => {
    console.error('notifyOtherUserInChannelIfInactive failed', err)
  })

  track(creator.id, 'send private message', {
    channelId,
    otherUserIds,
  })

  return privateMessage
}

/** A member of a channel, as the notifications of a message need them. */
type ChannelMember = {
  user_id: string
  has_left: boolean
  muted: boolean
  name: string
}

type MessagePush = {
  title: string
  body: string
  url: string
  collapseKey: string
  conversation: true
  avatarUrl?: string
}

/**
 * The web push and the mobile push of one message to one member. A failure of either is logged and
 * never thrown: the other, and the other members of a group, still get theirs.
 */
const sendMessagePush = async (
  pg: SupabaseDirectClient,
  receiverId: string,
  payload: MessagePush,
  // Only the mobile push carries what the notification's actions need
  // (docs/push-notifications.md): the reply token is made per device from `replyChannelId`, and
  // the first message of the conversation offers the sender's profile. The web push has neither.
  mobileOnly: {replyChannelId?: number; profilePath?: string},
) => {
  try {
    await sendWebNotifications(pg, receiverId, JSON.stringify(payload))
  } catch (err) {
    console.error('Failed to send web notification:', err)
  }
  try {
    await sendMobileNotifications(pg, receiverId, {...payload, ...mobileOnly})
  } catch (err) {
    console.error('Failed to send mobile notification:', err)
  }
}

export const notifyOtherUserInChannelIfInactive = async (
  channelId: number,
  creator: User,
  content: JSONContent,
  pg: SupabaseDirectClient,
  // A kind decline (docs/closed-conversations.md): the email says the conversation is closed and
  // offers no reply.
  {decline = false, opener = false}: {decline?: boolean; opener?: boolean} = {},
) => {
  // Every member, the sender and those who left included: a group's push is titled with the names of
  // its members, and whether this is a 1:1 channel is a matter of how many rows it has, whatever
  // their status (docs/closed-conversations.md). In the order they joined.
  const members: ChannelMember[] =
    (await pg.manyOrNone<ChannelMember>(
      `select m.user_id,
              m.status = 'left'                            as has_left,
              coalesce(m.notify_after_time > now(), false) as muted,
              u.name
       from private_user_message_channel_members m
                join users u on u.id = m.user_id
       where m.channel_id = $1
       order by m.id
      `,
      [channelId],
    )) ?? []
  const others = members.filter((member) => member.user_id !== creator.id)

  const textContent = parseJsonContentToText(content)
  const push = {
    url: `/messages/${channelId}`,
    collapseKey: messageNotificationTag(channelId),
    // Group this conversation's messages instead of replacing each with the next
    // (docs/push-notifications.md).
    conversation: true as const,
  }
  // A decline closes the conversation, so it cannot be answered.
  const reply = decline ? {} : {replyChannelId: channelId}

  // A group (docs/push-notifications.md, "Group conversations"): a push to every member still in it
  // who has not muted it, and no email. Until December 2026 a group message notified nobody, so it
  // reached only the members who had the app open.
  if (others.length > 1) {
    const present = members.filter((member) => !member.has_left)
    const senderName = getFirstName(creator.name)
    await Promise.all(
      present
        .filter((member) => member.user_id !== creator.id && !member.muted)
        .map((receiver) => {
          // What the receiver's app calls this conversation: the others still in it.
          const names = present
            .filter((member) => member.user_id !== receiver.user_id)
            .map((member) => getFirstName(member.name))
          // The notifications of a conversation are merged into one (on Android under one title and
          // one photo), so in a group the title is the group's name and each line says who wrote it,
          // with no photo. When everyone else has left, the sender is the whole conversation: their
          // name and photo, as in a 1:1.
          const payload: MessagePush =
            names.length > 1
              ? {
                  ...push,
                  title: groupChatName(names),
                  body: textContent ? `${senderName}: ${textContent}` : senderName,
                }
              : {...push, title: creator.name, body: textContent, avatarUrl: creator.avatarUrl}
          return sendMessagePush(pg, receiver.user_id, payload, reply)
        }),
    )
    return
  }

  // A 1:1 channel from here on.
  const other = first(others)
  if (!other || other.has_left) return
  const receiverId = other.user_id

  // The receiver muted this conversation: no push, no email. The message is still delivered to the
  // inbox, and the realtime broadcast is not sent from here. `notify_after_time` is when the mute
  // ends (set from the chat menu), and it used to be read only by the web client's unread badge, so
  // a muted conversation went quiet in the app and kept buzzing the phone.
  if (other.muted) return

  // TODO: notification only for active user

  const receiver = await getUser(receiverId)
  debug('receiver:', receiver)
  if (!receiver) return

  // Push notifs
  await sendMessagePush(
    pg,
    receiverId,
    {
      ...push,
      title: `${creator.name}`,
      body: textContent,
      // Shown as the sender's picture by the Android app (docs/push-notifications.md).
      avatarUrl: creator.avatarUrl,
    },
    {
      ...reply,
      ...(opener && creator.username ? {profilePath: `/${creator.username}`} : {}),
    },
  )
  const startOfDay = dayjs().tz('America/Los_Angeles').startOf('day').toISOString()
  // One pass over the channel answers both questions the email needs: the daily cap, and whether
  // the receiver has ever written back. The second picks the email's wording — an opener introduces
  // the sender to someone who has never spoken to them, a message in an ongoing conversation does
  // not need to.
  const {today_count: previousMessagesThisDayBetweenTheseUsers, receiver_replied: receiverReplied} =
    await pg.one<{today_count: string; receiver_replied: boolean}>(
      `select count(*) filter (where user_id = $2 and created_time > $3) as today_count,
              coalesce(bool_or(user_id = $4), false) as receiver_replied
       from private_user_messages
       where channel_id = $1
      `,
      [channelId, creator.id, startOfDay, receiverId],
    )
  log('previous messages this day', previousMessagesThisDayBetweenTheseUsers)
  if (Number(previousMessagesThisDayBetweenTheseUsers) > 1) return

  await createNewMessageNotification(
    creator,
    receiver,
    channelId,
    decline ? 'decline' : receiverReplied ? 'ongoing' : 'opener',
  )
}

const createNewMessageNotification = async (
  fromUser: User,
  toUser: User,
  channelId: number,
  stage: NewMessageStage,
) => {
  const privateUser = await getPrivateUser(toUser.id)
  debug('privateUser:', privateUser)
  if (!privateUser) return
  await sendNewMessageEmail(privateUser, fromUser, toUser, channelId, {stage})
}
