import {
  ArchiveBoxIcon,
  ArrowRightStartOnRectangleIcon,
  ArrowUturnLeftIcon,
  BellIcon,
  BellSlashIcon,
  EnvelopeOpenIcon,
  NoSymbolIcon,
  UserIcon,
} from '@heroicons/react/24/outline'
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import Router from 'next/router'
import {ReactNode, useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import {DropdownItem} from 'web/components/comments/dropdown-menu'
import {LeaveChatModal} from 'web/components/messaging/leave-chat-modal'
import {MuteChatModal, unmuteChat} from 'web/components/messaging/mute-chat-modal'
import {blockUser, unblockUser} from 'web/components/profile/block-user'
import {usePrivateUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {addChannelSeenTimes} from 'web/lib/channel-seen-times'
import {InboxRowAction, inboxRowActions} from 'web/lib/inbox-row-actions'
import {useT} from 'web/lib/locale'
import {dismissMessageNotifications} from 'web/lib/service/message-notifications'
import {DisplayUser} from 'web/lib/supabase/users'

/**
 * The menu of a conversation's row in the inbox: what a press and hold opens on a phone
 * (`PressMenu`) and what the "..." shown on hover opens with a mouse (`DropdownMenu`). One list for
 * both, and the dialogs two of its entries open.
 *
 * Which entries a row gets is decided in `inboxRowActions` (web/lib/inbox-row-actions.ts), with the
 * reasons; each one does what the same entry of the conversation's own menu does, through the same
 * helpers (`MuteChatModal`, `LeaveChatModal`, `blockUser`).
 *
 * `onChanged` is called when the channel itself changed (muted, closed, left, reopened): the lists
 * the inbox draws from are fetched, not pushed, so the row moves or flips once they are asked again.
 * A block and a reading reach the page by themselves (the private user, the seen times).
 */
export function useInboxRowMenu(props: {
  channel: PrivateMessageChannel
  /** Other members still in the channel, and the ones whose status is 'left'. */
  memberIds: string[]
  leftMemberIds: string[]
  /** The members the row names, as fetched; undefined while that fetch is in flight. */
  otherUsers: DisplayUser[] | undefined
  unread: boolean
  /** When someone else last wrote, in ms: what Mark as read reads up to. */
  lastOtherMessageTime: number
  onChanged?: () => void | Promise<unknown>
}): {items: DropdownItem[]; dialogs: ReactNode} {
  const {channel, memberIds, leftMemberIds, otherUsers, unread, lastOtherMessageTime, onChanged} =
    props
  const channelId = channel.channel_id
  const t = useT()
  const privateUser = usePrivateUser()
  const [showMute, setShowMute] = useState(false)
  const [showLeave, setShowLeave] = useState(false)

  // When the mute ends, in ms: what the channel list says, or what this menu just did, so the entry
  // flips without waiting for the list. The list wins again as soon as it says something new.
  const [mutedUntilHere, setMutedUntilHere] = useState<number>()
  useEffect(() => setMutedUntilHere(undefined), [channel.notify_after_time])
  const mutedUntil =
    mutedUntilHere ??
    (channel.notify_after_time ? new Date(channel.notify_after_time).getTime() : 0)

  const person = otherUsers?.length === 1 ? otherUsers[0] : undefined
  const firstName = person?.name?.split(' ')[0].trim() ?? ''

  const entries: Record<InboxRowAction, () => DropdownItem> = {
    profile: () => ({
      name: t('messages.row_menu.view_profile', 'View profile'),
      icon: <UserIcon className="size-icon-sm" aria-hidden />,
      onClick: () => {
        void Router.push(`/${person?.username}`)
      },
    }),
    read: () => ({
      name: t('messages.row_menu.mark_read', 'Mark as read'),
      icon: <EnvelopeOpenIcon className="size-icon-sm" aria-hidden />,
      onClick: async () => {
        try {
          await api('set-channel-seen-time', {channelId})
        } catch {
          toast.error(
            t('messages.row_menu.mark_read_error', "Couldn't mark the conversation as read."),
          )
          return
        }
        // What opening the conversation does (`setAsSeen` on its page): its push notifications have
        // nothing left to say, and the row and the badge on the messages icon are drawn from the
        // seen times kept on the device. Read up to the last message of someone else, a server time.
        void dismissMessageNotifications(channelId)
        if (privateUser)
          addChannelSeenTimes(privateUser.id, [[channelId, new Date(lastOtherMessageTime)]])
      },
    }),
    mute: () => ({
      name: t('messages.menu.mute', 'Mute'),
      icon: <BellSlashIcon className="size-icon-sm" aria-hidden />,
      onClick: () => setShowMute(true),
    }),
    unmute: () => ({
      name: t('messages.menu.unmute', 'Unmute'),
      icon: <BellIcon className="size-icon-sm" aria-hidden />,
      onClick: async () => {
        await unmuteChat(channelId, t)
          .then((until) => {
            setMutedUntilHere(until)
            void onChanged?.()
          })
          .catch(() => {})
      },
    }),
    close: () => ({
      name: t('messages.menu.close_conversation', 'Close conversation'),
      icon: <ArchiveBoxIcon className="size-icon-sm" aria-hidden />,
      onClick: () => setShowLeave(true),
    }),
    reopen: () => ({
      name: t('messages.row_menu.reopen', 'Reopen conversation'),
      icon: <ArrowUturnLeftIcon className="size-icon-sm" aria-hidden />,
      onClick: async () => {
        try {
          await api('reopen-private-user-message-channel', {channelId})
        } catch {
          toast.error(t('messages.reopen.error', "Couldn't reopen the conversation."))
          return
        }
        await onChanged?.()
      },
    }),
    leave: () => ({
      name: t('messages.menu.leave_chat', 'Leave chat'),
      icon: <ArrowRightStartOnRectangleIcon className="size-icon-sm" aria-hidden />,
      onClick: () => setShowLeave(true),
    }),
    // The toast says how it went either way (`blockUser`), and the row changes list by itself: the
    // private user carries the block.
    block: () => ({
      name: `${t('block_user.block', 'Block')} ${firstName}`,
      icon: <NoSymbolIcon className="size-icon-sm" aria-hidden />,
      onClick: async () => {
        if (person) await blockUser(person.id, t).catch(() => {})
      },
    }),
    unblock: () => ({
      name: `${t('block_user.unblock', 'Unblock')} ${firstName}`,
      icon: <NoSymbolIcon className="size-icon-sm" aria-hidden />,
      onClick: async () => {
        if (person) await unblockUser(person.id, t).catch(() => {})
      },
    }),
  }

  const items = inboxRowActions({
    memberIds,
    leftMemberIds,
    myStatus: channel.status,
    otherUsers,
    blockedUserIds: privateUser?.blockedUserIds ?? [],
    blockedByUserIds: privateUser?.blockedByUserIds ?? [],
    unread,
    mutedUntil,
  }).map((action) => entries[action]())

  const dialogs = (
    <>
      <MuteChatModal
        channelId={channelId}
        open={showMute}
        setOpen={setShowMute}
        onMuted={(until) => {
          setMutedUntilHere(until)
          void onChanged?.()
        }}
      />
      <LeaveChatModal
        channelId={channelId}
        isOneOnOne={memberIds.length + leftMemberIds.length === 1}
        otherFirstName={firstName || t('messages.deleted_user', 'Deleted user')}
        open={showLeave}
        setOpen={setShowLeave}
        // Awaited by the dialog: it closes with the row already in its new list.
        onLeft={onChanged}
      />
    </>
  )

  return {items, dialogs}
}
