import {ArchiveBoxIcon, EllipsisVerticalIcon} from '@heroicons/react/24/solid'
import {JSONContent} from '@tiptap/react'
import {DisplayUser} from 'common/api/user-types'
import {ChatMessage, groupChatName} from 'common/chat-message'
import {isDeclineOfferedFor} from 'common/closed-conversations'
import {isAdminUserId} from 'common/envs/constants'
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {User} from 'common/user'
import {buildArray, filterDefined} from 'common/util/array'
import {cleanDoc, concatJSONContent, richTextToString} from 'common/util/parse'
import {stripForeignMedia} from 'common/util/rich-text-media'
import {DECLINE_QUERY_PARAM} from 'common/waiting-answers'
import dayjs from 'dayjs'
import {isEqual, keyBy, last, sortBy, uniq} from 'lodash'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {Fragment, useCallback, useEffect, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {FaFlag, FaRegCopy, FaUserFriends, FaUserMinus, FaUserSlash} from 'react-icons/fa'
import {GiSpeaker, GiSpeakerOff} from 'react-icons/gi'
import {BackButton} from 'web/components/back-button'
import {ChatMessageItem, SystemChatMessageItem} from 'web/components/chat/chat-message'
import {DaySeparator} from 'web/components/chat/day-separator'
import {PendingOpenerBubble} from 'web/components/chat/pending-opener'
import {TypingIndicator} from 'web/components/chat/typing-indicator'
import {CommentInputTextArea} from 'web/components/comments/comment-input'
import DropdownMenu from 'web/components/comments/dropdown-menu'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {ChatMembersPanel} from 'web/components/messaging/chat-members-panel'
import {ChatProfilePanel} from 'web/components/messaging/chat-profile-panel'
import {ClosedConversationNotice} from 'web/components/messaging/closed-conversation-notice'
import {
  DeclineDraft,
  declineDraftDoc,
  declineTemplateText,
} from 'web/components/messaging/decline-draft'
import {DeclineOffer} from 'web/components/messaging/decline-offer'
import {LeaveChatModal} from 'web/components/messaging/leave-chat-modal'
import {ConversationSkeleton} from 'web/components/messaging/message-skeletons'
import {MuteChatModal, unmuteChat} from 'web/components/messaging/mute-chat-modal'
import {ShortNoWelcomeSwitch} from 'web/components/messaging/short-no-welcome-switch'
import {
  useStatedMismatches,
  useStatedMismatchLines,
} from 'web/components/messaging/stated-mismatches'
import {
  AccountOnHoldNotice,
  isAutoBanUnderReviewError,
} from 'web/components/moderation/account-on-hold'
import {
  firstMessageIssueOfError,
  openerAbuseOfError,
} from 'web/components/moderation/first-message-issue'
import {
  isFirstMessageRejectedError,
  isOpenerReviewRejection,
} from 'web/components/moderation/profile-incomplete'
import {MultipleOrSingleAvatars} from 'web/components/multiple-or-single-avatars'
import {PageBase} from 'web/components/page-base'
import {blockUser, unblockUser} from 'web/components/profile/block-user'
import {ReportUser} from 'web/components/profile/report-user'
import {ConversationSafetyTip} from 'web/components/safety-note'
import {SEO} from 'web/components/SEO'
import {Avatar} from 'web/components/widgets/avatar'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {useTextEditor} from 'web/components/widgets/editor'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {
  AdminBadge,
  BannedBadge,
  ClosedBadge,
  UserAvatarAndBadge,
} from 'web/components/widgets/user-link'
import {useApiSubscription} from 'web/hooks/use-api-subscription'
import {useElementSize} from 'web/hooks/use-element-size'
import {useEvent} from 'web/hooks/use-event'
import {useHideBottomNav} from 'web/hooks/use-hide-bottom-nav'
import {useIsMobile} from 'web/hooks/use-is-mobile'
import {useIsPageVisible} from 'web/hooks/use-page-visible'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {usePreserveScrollFromBottom} from 'web/hooks/use-preserve-scroll-from-bottom'
import {
  usePrivateMessages,
  useSortedPrivateMessageMemberships,
} from 'web/hooks/use-private-messages'
import {useRedirectIfSignedOut} from 'web/hooks/use-redirect-if-signed-out'
import {useReviewPromptOnConversationExit} from 'web/hooks/use-review-prompt'
import {useSharePromptOnConversationExit} from 'web/hooks/use-share-prompt'
import {useShortNoWelcome} from 'web/hooks/use-short-no-welcome'
import {useTypingIndicator} from 'web/hooks/use-typing-indicator'
import {isBlocked, usePrivateUser, useUser} from 'web/hooks/use-user'
import {useUsersInStore} from 'web/hooks/use-user-supabase'
import {useVisualViewportHeight} from 'web/hooks/use-visual-viewport-height'
import {api} from 'web/lib/api'
import {addChannelSeenTimes} from 'web/lib/channel-seen-times'
import {canOfferDecline, closedBy} from 'web/lib/closed-conversations'
import {isSlidingIn, pushWithSlide, useSlideOnHistoryChange} from 'web/lib/conversation-slide'
import {hapticSuccess, hapticWarning} from 'web/lib/haptics'
import {useT} from 'web/lib/locale'
import {
  noteStoredMessages,
  sendOutgoingMessage,
  takeFailedMessages,
  TranscriptMessage,
  useOutgoingMessages,
  withOutgoing,
} from 'web/lib/outgoing-messages'
import {clearPendingOpener, setPendingOpener, usePendingOpener} from 'web/lib/pending-openers'
import {track} from 'web/lib/service/analytics'
import {dismissMessageNotifications} from 'web/lib/service/message-notifications'
import {
  startsNewDay,
  useGroupedMessages,
  usePaginatedScrollingMessages,
} from 'web/lib/supabase/chat-messages'
import {cn} from 'web/lib/util/cn'
import {copyToClipboard} from 'web/lib/util/copy'
import {getFirstName} from 'web/lib/util/first-name'
import {promptSignIn} from 'web/lib/util/signup'

export default function PrivateMessagesPage() {
  const router = useRouter()
  const t = useT()
  const {channelId: channelIdString} = router.query as {channelId: string}
  const channelId = router.isReady ? parseInt(channelIdString) : undefined
  const user = useUser()
  useSlideOnHistoryChange()
  // Whether this page has drawn the outline by itself, before the conversation below could start.
  const outlineShown = useRef(false)
  const ready = !!(router.isReady && channelId && user)
  useEffect(() => {
    if (!ready) outlineShown.current = true
  }, [ready])
  if (user === null) {
    router.replace(`/signin?returnTo=${encodeURIComponent('/messages')}`)
    return <CompassLoadingIndicator />
  }
  return (
    <PageBase trackPageView={'private messages page'} className={'col-span-10 lg:mt-2!'} hideFooter>
      <SEO
        title={t('messages.title', 'Messages')}
        description={t('messages.seo.description', 'Messages')}
        url={`/messages/${channelIdString}`}
      />
      {router.isReady && channelId && user ? (
        <PrivateMessagesContent
          user={user}
          channelId={channelId}
          outlineShown={outlineShown.current}
        />
      ) : (
        <ConversationPageSkeleton />
      )}
    </PageBase>
  )
}

/**
 * The outline of the whole conversation screen, without the bottom nav bar, as the conversation
 * itself is (`useHideBottomNav` in `PrivateChat`): with the bar under the outline, the bottom of
 * the screen jumped when the conversation arrived and the composer took the bar's place.
 */
function ConversationPageSkeleton(props: {waitingSince?: number}) {
  useHideBottomNav()
  return <ConversationSkeleton page waitingSince={props.waitingSince} />
}

// More than an outline waits before it shows (`.skeleton` in globals.css): it is there at once.
const OUTLINE_DELAY_OVER_MS = 500

export function PrivateMessagesContent(props: {
  user: User
  channelId: number
  /** The outline of the conversation is on screen already. */
  outlineShown?: boolean
}) {
  useRedirectIfSignedOut()
  // One wait, whichever outline stands for it. It shows at once when it was on screen already, and
  // when the conversation slides in: the screen that came in was empty for the length of the slide.
  const [waitingSince] = useState(
    () => performance.now() - (props.outlineShown || isSlidingIn() ? OUTLINE_DELAY_OVER_MS : 0),
  )

  const {channelId, user} = props
  const t = useT()
  const channelMembership = useSortedPrivateMessageMemberships(user.id, 1, channelId)
  const {channels, memberIdsByChannelId, leftMemberIdsByChannelId} = channelMembership
  const thisChannel = channels?.find((c) => c.channel_id == channelId)
  const loaded = channels !== undefined && channelId
  const memberIds = (thisChannel ? memberIdsByChannelId?.[thisChannel.channel_id] : undefined) ?? []
  const leftMemberIds =
    (thisChannel ? leftMemberIdsByChannelId?.[thisChannel.channel_id] : undefined) ?? []

  return (
    <>
      {user && loaded ? (
        thisChannel ? (
          <PrivateChat
            channel={thisChannel}
            user={user}
            memberIds={memberIds}
            leftMemberIds={leftMemberIds}
            refreshChannel={channelMembership.refresh}
            waitingSince={waitingSince}
          />
        ) : (
          <div className="flex h-[50vh] flex-col items-center justify-center mx-4">
            <div className="bg-surface border border-line rounded-card p-8 text-center max-w-md">
              <p className="font-heading text-title font-medium text-fg mb-2">
                {t('messages.no_access', 'You do not have access to this conversation.')}
              </p>
              <p className="text-fg-subtle text-small">
                {t('messages.no_access_hint', 'You may have been removed from this chat.')}
              </p>
            </div>
          </div>
        )
      ) : (
        <ConversationPageSkeleton waitingSince={waitingSince} />
      )}
    </>
  )
}

/**
 * Renders the loaded messages as a plain-text transcript, oldest first:
 *   [2026-08-03 14:32] Martin (me): hello
 *
 *   [2026-08-03 14:35] Liz: hi
 * Timestamps are in the reader's local timezone. System status messages (joined/left the chat) are
 * left out.
 */
export const messagesToPlainText = (
  messages: ChatMessage[] | undefined,
  user: User,
  otherUsers: DisplayUser[] | undefined,
  t: ReturnType<typeof useT>,
) => {
  const usersById = keyBy(filterDefined(otherUsers ?? []), 'id')
  const nameOf = (userId: string) => {
    if (userId === user.id)
      return `${getFirstName(user.name)} ${t('messages.copy.me_suffix', '(me)')}`
    const name = usersById[userId]?.name
    return name ? getFirstName(name) : t('messages.deleted_user', 'Deleted user')
  }

  return (
    (messages ?? [])
      // usePrivateMessages returns newest first; a transcript reads oldest first.
      .slice()
      .reverse()
      .filter((m) => m.visibility !== 'system_status')
      .map(
        (m) =>
          `[${dayjs(m.createdTime).format('YYYY-MM-DD HH:mm')}] ${nameOf(m.userId)}: ${richTextToString(
            m.content,
          ).trim()}`,
      )
      .join('\n\n')
  )
}

export const PrivateChat = (props: {
  user: User
  channel: PrivateMessageChannel
  memberIds: string[]
  // Members who left the chat. Only displayed when nobody else is left, so a group chat names the
  // people you can still talk to rather than everyone who ever passed through.
  leftMemberIds?: string[]
  /** Refetch this channel's membership: closing, declining and reopening change it. */
  refreshChannel?: () => Promise<void>
  /** When the wait for the conversation began, for the outline of its messages. */
  waitingSince?: number
}) => {
  const {user, channel, memberIds, leftMemberIds = [], refreshChannel, waitingSince} = props
  const t = useT()
  useHideBottomNav()
  useVisualViewportHeight()
  const channelId = channel.channel_id
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent)
  const isMobile = useIsMobile()

  // No one else is still in the channel: either they left, or they deleted their account. The two
  // read very differently to the reader, so they're told apart below by whether the user still exists.
  const noOtherUser = memberIds.length === 0
  const displayedMemberIds = noOtherUser ? uniq(leftMemberIds) : memberIds

  const totalMessagesToLoad = 100
  const {
    messages: _messages,
    setMessages,
    fetchMessages,
    arrivedAt,
  } = usePrivateMessages(channelId, totalMessagesToLoad, user.id)

  const messages = _messages?.map(
    (m) =>
      ({
        ...m,
        id: m.id,
      }) as ChatMessage,
  )

  // What the transcript draws: `messages`, and after them the ones on their way
  // (web/lib/outgoing-messages.ts). Everything that is about stored messages (what was read, what can
  // be edited, whether the conversation has begun) goes on using `messages`.
  const outgoing = useOutgoingMessages(channelId)
  const transcript = withOutgoing(messages, outgoing, user.id, channelId)?.map(
    (m): TranscriptMessage => ({...m, enteredAt: m.enteredAt ?? arrivedAt.get(m.id)}),
  )
  useEffect(() => {
    if (transcript) noteStoredMessages(channelId, transcript)
  })

  // Someone else wrote in here, and it isn't a join/leave notice. The whole of what this page claims
  // to know: there was something in this thread worth feeling good about, and they have just read it.
  // Whether the exchange is two-way enough to earn an ask is decided server-side, against every
  // conversation rather than this one.
  const sawReply = (messages ?? []).some(
    (m) => m.userId !== user.id && m.visibility !== 'system_status',
  )
  useReviewPromptOnConversationExit(sawReply)
  // Same moment, every platform; in the app it waits for the review card to have its turn first.
  useSharePromptOnConversationExit(sawReply)

  const loadMoreMessages = useCallback(
    // Below 0 is a message on its way, so nothing is stored yet and nothing is older.
    async (beforeId: number) => (beforeId < 0 ? 0 : fetchMessages(undefined, beforeId)),
    [fetchMessages],
  )

  const [showUsers, setShowUsers] = useState(false)
  const [showReport, setShowReport] = useState(false)
  const [showMute, setShowMute] = useState(false)
  // When this member's mute of the conversation ends, in ms. Starts from what the server sent with
  // the channel and follows what the menu does afterwards, so the item flips without a refetch.
  const [mutedUntil, setMutedUntil] = useState(() =>
    channel.notify_after_time ? new Date(channel.notify_after_time).getTime() : 0,
  )
  const isMuted = mutedUntil > Date.now()
  const [showLeave, setShowLeave] = useState(false)
  const [reportTarget, setReportTarget] = useState<DisplayUser | null>(null)
  // The message "Report" was chosen on, when the form was opened from one rather than the menu.
  const [reportMessageId, setReportMessageId] = useState<number | undefined>(undefined)
  const maxUsersToGet = 100
  const messageUserIds = uniq(
    (messages ?? [])
      .filter((message) => message.userId !== user.id)
      .map((message) => message.userId),
  )

  // Note: we may have messages from users not in the channel, e.g., a system message
  const otherUsers = useUsersInStore(
    uniq(messageUserIds.concat(displayedMemberIds)),
    `${channelId}`,
    maxUsersToGet,
  )

  const members = filterDefined(
    otherUsers?.filter((user) => displayedMemberIds.includes(user.id)) ?? [],
  )
  // They left the chat but their account is still around, so we can name them.
  const leftMembers = members.filter((member) => leftMemberIds.includes(member.id))

  // Blocking leaves the thread readable but not writable. Hiding it outright would destroy the
  // evidence someone needs to file a report right after blocking, so the history stays and only the
  // composer is replaced. The server refuses the send either way — see
  // `backend/api/src/create-private-user-message.ts`.
  const privateUser = usePrivateUser()
  const blockedInChannel = (otherUsers ?? []).some((member) => isBlocked(privateUser, member.id))
  const router = useRouter()

  // Wide screens put the other person's profile beside a 1-on-1 chat, and the members of a group
  // beside theirs (`ChatMembersPanel`: the list, then the profile of whoever is picked from it).
  // Without it a group's chat column ran the full width of the window, the reader's own messages a
  // screen away from everyone else's. The chat column is at least
  // wide enough for an 80-character message plus a small gutter, and also wide enough that sidebar
  // plus chat fill half the window — this is the chat page, so the chat never becomes the minor
  // column. The panel takes the rest, and appears only once that rest reaches its minimum width.
  // Measured on the page area rather than the window so a collapsed sidebar counts, and decided in
  // JS rather than CSS so the panel's requests never fire on screens that wouldn't show it.
  const layoutRef = useRef<HTMLDivElement>(null)
  const layoutSize = useElementSize(layoutRef)
  const rootFontPx =
    typeof window === 'undefined'
      ? 16
      : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  const isOneOnOne = displayedMemberIds.length === 1
  // Everything left of the chat (sidebar, page gutter), re-read whenever the area resizes, which is
  // also what a sidebar collapse or a window resize does.
  const layoutLeft =
    layoutSize && layoutRef.current ? layoutRef.current.getBoundingClientRect().left : 0
  const chatColumnPx =
    typeof window === 'undefined'
      ? CHAT_COLUMN_REM * rootFontPx
      : Math.max(CHAT_COLUMN_REM * rootFontPx, window.innerWidth / 2 - layoutLeft)
  // "Name | Messages | Compass" in the tab once we know who this is with: first names only, as in
  // the header. Until then the page's plain "Messages" title stands.
  const memberNames = members.map((member) =>
    member.name ? getFirstName(member.name) : t('messages.deleted_user', 'Deleted user'),
  )
  const chatTitle =
    otherUsers === undefined
      ? undefined
      : memberNames.length === 0
        ? t('messages.deleted_user', 'Deleted user')
        : memberNames.length === 1
          ? memberNames[0]
          : groupChatName(memberNames)

  const showProfilePanel =
    displayedMemberIds.length > 0 &&
    !!layoutSize &&
    layoutSize.width >= chatColumnPx + (PANEL_GAP_REM + PROFILE_PANEL_MIN_REM) * rootFontPx
  // A group's panel: nobody's profile is open until the reader picks a member, so it starts on the
  // list of members. Kept per conversation, so coming back from someone's full profile finds the
  // panel as it was left.
  const isGroup = displayedMemberIds.length > 1
  const showMembersPanel = showProfilePanel && isGroup
  const [panelMemberId, setPanelMemberId] = usePersistentInMemoryState<string | null>(
    null,
    `chat-panel-member-${channelId}`,
  )
  // Looked up among everyone who wrote here, not only the current members: a message from someone
  // who has left still carries their avatar, and clicking it opens their profile like any other.
  const panelMember = showMembersPanel
    ? otherUsers?.find((other) => other.id === panelMemberId)
    : undefined

  // Check ban status for messaging restrictions
  const allUsersBanned = members.length > 0 && members.every((member) => member.isBannedFromPosting)
  // Nothing can arrive from a deleted or banned account, so muting it is moot, and there is nobody
  // left to report — the one case the moderators have already handled, the other no longer exists.
  const accountDeleted = noOtherUser && leftMembers.length === 0
  const otherSideGone = accountDeleted || allUsersBanned

  // Closed conversations (docs/closed-conversations.md). A 1:1 channel is the member and exactly one
  // other, whatever their status; there 'left' means "closed". Groups keep "left the chat".
  const isOneOnOneChannel = memberIds.length + leftMemberIds.length === 1
  const closed = closedBy({memberIds, leftMemberIds, myStatus: channel.status})
  const closedByMe = closed === 'me' || closed === 'both'
  const closedByOther = closed === 'other'
  const otherFirstName =
    members.length === 1 && members[0].name
      ? getFirstName(members[0].name)
      : t('messages.deleted_user', 'Deleted user')
  // The page follows the channel live: the other member closing, declining or reopening changes what
  // is drawn in place of the composer, and the membership is what says so.
  useApiSubscription({
    topics: ['private-user-messages/' + user.id],
    onBroadcast: () => {
      void refreshChannel?.()
    },
  })
  const [reopening, setReopening] = useState(false)
  const reopen = async () => {
    setReopening(true)
    try {
      await api('reopen-private-user-message-channel', {channelId})
      await refreshChannel?.()
    } catch (e) {
      toast.error(t('messages.reopen.error', "Couldn't reopen the conversation."))
      console.error(e)
    } finally {
      setReopening(false)
    }
  }

  const {showMessages, innerDiv, outerDiv, distanceFromBottom} = usePaginatedScrollingMessages(
    transcript,
    user?.id,
    loadMoreMessages,
  )

  // When the keyboard opens the list shrinks by the keyboard height; re-anchor to the bottom so the
  // messages the user was reading stay on screen instead of sliding under the composer.
  usePreserveScrollFromBottom(outerDiv, distanceFromBottom)

  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null)
  // console.log('editingMessage', editingMessage)
  // The composer's document just after the message being edited was put in it: what "Cancel"
  // compares against to tell whether anything was changed. The editor's own copy and not
  // `editingMessage.content`, which the editor may hold in a slightly different form.
  const editingBaseline = useRef<JSONContent | null>(null)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)

  // A first message sent from a profile, still being checked by the API (or just refused). Drawn
  // below the stored messages until the API answers — see `web/lib/pending-openers.ts`.
  const pendingOpener = usePendingOpener(channelId)
  useEffect(() => {
    if (pendingOpener?.status !== 'sent') return
    // Accepted: the stored message replaces the pending bubble once it is fetched.
    fetchMessages().then(() => clearPendingOpener(channelId))
  }, [pendingOpener?.status, channelId])

  // In a 1-on-1 the box names who you are writing to; a group chat, or someone whose name is not
  // known, keeps the generic line.
  const replyToName =
    isOneOnOne && members.length === 1 && members[0].name
      ? getFirstName(members[0].name)
      : undefined

  const editor = useTextEditor({
    key: `private-message-${channelId}-${user.id}`,
    size: 'sm',
    uploadFolder: 'messages',
    placeholder: replyToName
      ? t('messages.input_placeholder_reply', 'Reply to {name}', {name: replyToName})
      : t('messages.input_placeholder', 'Send a message'),
    // One line while empty, growing with the draft (the composer is `compact`, below).
    nRowsMin: 1,
    // 16px to match the sent bubble (chat-message.tsx), and because iOS Safari zooms into any
    // focused field under 16px. `sm` is kept for its tighter spacing.
    // `py-2.5`: one 26px line plus 10px above and below, which with the 1px border makes the
    // empty composer the 48px of a one-line field.
    className: 'text-body! py-2.5',
  })

  useEffect(() => {
    if (!editor) return
    if (editingMessage) {
      editor.commands.setContent(editingMessage.content)
      editingBaseline.current = editor.getJSON()
      editor.commands.focus('end')
    }
  }, [editor, editingMessage])

  // The first message of a 1:1 conversation, written here (a conversation opened from the inbox's
  // "New message", or "Edit and try again" after a refusal): it carries "Tell {name} a short "no" is
  // a fine answer" (docs/closed-conversations.md).
  const [shortNoWelcome, setShortNoWelcome] = useShortNoWelcome()
  const writingOpener =
    isOneOnOneChannel &&
    messages !== undefined &&
    messages.length === 0 &&
    !editingMessage &&
    (!pendingOpener || pendingOpener.status === 'rejected')
  // Not when an admin writes it: the kind decline is not offered under their first message
  // (`isDeclineOfferedFor`), so the switch would promise a line that is never shown.
  const offersShortNoSwitch = writingOpener && isDeclineOfferedFor(user.id)

  // The kind decline (docs/closed-conversations.md): "Not for me" fills the composer with a short no
  // and sends nothing. While it is up the composer's send becomes "Send and close".
  const [declining, setDeclining] = useState(false)
  const startDecline = () => {
    if (!editor) return
    // The ready-made answer thanks the sender for reading the profile closely only when the review
    // found that they did (`declineTemplateText`).
    editor.commands.setContent(
      declineDraftDoc(
        declineTemplateText(t, channel.opener_review_passed === true, otherFirstName),
      ),
    )
    // After the text: the member edits it or adds to it from there.
    editor.commands.focus('end')
    setDeclining(true)
  }
  const cancelDecline = () => {
    setDeclining(false)
    editor?.commands.clearContent(true)
  }
  const firstMessageUserId =
    channel.first_message_user_id !== undefined
      ? channel.first_message_user_id
      : // An API from before closed conversations: the oldest message loaded.
        ((messages ?? []).filter((m) => m.visibility !== 'system_status').at(-1)?.userId ?? null)
  const hasWritten =
    !!channel.has_written ||
    (transcript ?? []).some((m) => m.userId === user.id && m.visibility !== 'system_status')
  const offerDecline = canOfferDecline({
    closed,
    isOneOnOne: isOneOnOneChannel,
    myId: user.id,
    firstMessageUserId,
    hasWritten,
    composerReplaced:
      allUsersBanned || !!user.isBannedFromPosting || blockedInChannel || noOtherUser,
  })
  // What the sender's profile and the reader's differ on, among what each stated
  // (docs/first-messages.md, "Where the two profiles differ"), under the first message while it is
  // unanswered. The sender was shown the same list before writing.
  const mismatches = useStatedMismatches({
    reader: 'recipient',
    username: offerDecline ? members[0]?.username : undefined,
  })
  const mismatchLines = useStatedMismatchLines(mismatches, 'recipient', otherFirstName)
  // Answered, closed or blocked in the meantime: the draft has nothing left to close.
  useEffect(() => {
    if (!offerDecline && declining) setDeclining(false)
  }, [offerDecline])
  // Arriving through "Not for me" in the inbox or "Decline kindly" in the reminder email
  // (`?decline=1`, docs/waiting-answers.md): the short no is ready in the composer, as if the button
  // here had been pressed. Nothing is sent, and only where the decline is offered at all. The
  // parameter then leaves the address, so that coming back to the page does not fill the composer
  // again.
  const wantsDecline = router.query[DECLINE_QUERY_PARAM] === '1'
  useEffect(() => {
    if (!wantsDecline || !offerDecline || !editor) return
    startDecline()
    void router.replace(`/messages/${channelId}`, undefined, {shallow: true})
  }, [wantsDecline, offerDecline, !!editor])

  const typingUserIds = useTypingIndicator({
    channelId,
    userId: user.id,
    editor,
    messages,
    sendEnabled: !editingMessage,
  })
  const typers = filterDefined(typingUserIds.map((id) => otherUsers?.find((u) => u.id === id)))
  // Avatars beside messages, so a group: there each person typing has their own dots, with their
  // avatar (`TypingIndicator`).
  const showMessageAvatars = (otherUsers?.length ?? 0) >= 2

  // The dots join the bottom of the transcript; if the reader was already at the bottom, follow them
  // in, the way a new message is followed. Someone reading history further up is left where they are.
  // In a group a second person's dots are one more row under the first, followed the same way.
  const typingRows = showMessageAvatars ? typers.length : Math.min(typers.length, 1)
  useEffect(() => {
    const el = outerDiv.current
    if (!typingRows || !el) return
    const TYPING_BUBBLE_ALLOWANCE_PX = 80
    if (el.scrollHeight - el.clientHeight - el.scrollTop <= TYPING_BUBBLE_ALLOWANCE_PX) {
      el.scrollTo({top: el.scrollHeight, behavior: 'smooth'})
    }
  }, [typingRows])

  useEffect(() => {
    if (editor && !isMobile) {
      editor.commands.focus()
    }
  }, [editor])

  // Only mark the chat as read while it is actually on screen: messages that arrive in a background
  // tab stay unread (and show in the tab title) until the user comes back to it.
  const isPageVisible = useIsPageVisible()
  useEffect(() => {
    if (isPageVisible) setAsSeen(channelId, user.id, messages?.[0]?.createdTime)
  }, [JSON.stringify(messages), isPageVisible])

  const [isSubmitting, setIsSubmitting] = useState(false)

  // console.log('messages in privatechat', messages[0]?.reactions)
  const groupedMessages = useGroupedMessages(transcript)
  // Whose run of messages ends the transcript. If they are the first one typing, their dots are
  // drawn as the next bubble of that run, and the run's avatar moves down beside the dots.
  const lastRun = last(groupedMessages)
  const lastSenderId =
    lastRun && lastRun[0].visibility !== 'system_status' ? lastRun[0].userId : undefined
  const typingContinuesLastRun =
    showMessageAvatars && !!lastSenderId && typers[0]?.id === lastSenderId

  // console.log('groupedMessages', groupedMessages)

  /**
   * Tells the member that a message was not sent. Returns true when the message is shown as refused in
   * a bubble of its own, false when its text is still to be kept in the composer, or put back there.
   */
  const reportSendError = useEvent((e: unknown, content: JSONContent) => {
    console.error(e)
    // Refused by the model review: shown the same way as when the opener was sent from a
    // profile — the message in a refused bubble with the reason, "Edit and try again", and the
    // note that the decision can be contested (`OpenerReviewNote`).
    if (isOpenerReviewRejection(e)) {
      // Sent back to be rewritten: the "not yet" pattern. The other refusals are an error
      // toast, which has the error pattern of its own (`AppToaster`).
      hapticWarning()
      setPendingOpener(channelId, {
        content,
        status: 'rejected',
        reason: (e as Error).message,
        reviewed: true,
        abuse: openerAbuseOfError(e),
        shortNoWelcome,
      })
      return true
    }
    // Refused by a fixed rule: the same bubble, with the exact reason in the member's language and
    // the sentence saying the code checked it, not an AI (`first-message-issue.tsx`).
    const issue = firstMessageIssueOfError(e)
    if (issue) {
      hapticWarning()
      setPendingOpener(channelId, {content, status: 'rejected', issue, shortNoWelcome})
      return true
    }
    // A refused first message carries its reason — too short, nothing in it about the person,
    // or the account was just put on hold for a copy-pasted opener — and that reason is the
    // one thing the sender needs to read. Everything else gets the generic line.
    const explained = isFirstMessageRejectedError(e) || isAutoBanUnderReviewError(e)
    toast.error(
      explained
        ? (e as Error).message
        : t(
            'messages.toast.send_failed',
            "Couldn't send message. Please try again later or contact support if the problem persists.",
          ),
      explained ? {duration: 12000} : undefined,
    )
    return false
  })

  const submitMessage = useCallback(
    async (_type?: 'comment' | 'repost') => {
      if (!user) {
        track('sign in to comment')
        return await promptSignIn()
      }
      if (!editor || editor.isEmpty || isSubmitting || !channelId) return
      const content = cleanDoc(editor.getJSON())

      // In the transcript at once, the composer free for the next one (web/lib/outgoing-messages.ts).
      // Not the first message of a 1:1 conversation: the API reviews it, and may send it back.
      const mayBeReviewed = isOneOnOneChannel && !messages?.length
      if (!editingMessage && !mayBeReviewed) {
        // As the API stores it (`contentSchema`), so the stored message looks the same and is
        // recognised as this one.
        sendOutgoingMessage(channelId, stripForeignMedia(content), messages?.[0], {
          post: (content) => api('create-private-user-message', {channelId, content}),
          refresh: () => fetchMessages(),
          onError: reportSendError,
        })
        editor.commands.clearContent(true)
        editor.commands.focus()
        return
      }

      setIsSubmitting(true)
      try {
        // console.log('submitting message\n', JSON.stringify(editor.getJSON()), JSON.stringify(content))
        if (editingMessage) {
          // console.log('editingMessage edit-message', editingMessage)
          setMessages((prevMessages) =>
            prevMessages?.map((m) => (m.id === editingMessage.id ? {...m, content: content} : m)),
          )
          await api('edit-message', {
            messageId: editingMessage.id,
            content: content,
          })
          editor.commands.clearContent(true)
          editor.commands.focus()
        } else {
          await api('create-private-user-message', {
            channelId,
            content: content,
            ...(offersShortNoSwitch ? {shortNoWelcome} : {}),
          })
          // A first message accepted: felt in the native apps (lib/haptics.ts). Not every message.
          if (writingOpener) hapticSuccess()
          editor.commands.clearContent(true)
          editor.commands.focus()
          fetchMessages()
        }
      } catch (e) {
        if (editingMessage) {
          toast.error(t('messages.toast.edit_failed', "Couldn't edit message."))
          console.error(e)
        } else if (reportSendError(e, content)) {
          editor.commands.clearContent(true)
        }
      } finally {
        setIsSubmitting(false)
        setEditingMessage(null)
      }
    },
    [
      user,
      editor,
      isSubmitting,
      channelId,
      editingMessage,
      messages,
      isOneOnOneChannel,
      setMessages,
      fetchMessages,
      offersShortNoSwitch,
      shortNoWelcome,
      writingOpener,
    ],
  )

  // Messages that could not be sent go back in the composer, above whatever was written since. Not
  // while it holds an edit or a decline, which they would become part of: they wait until it is done.
  const someFailed = outgoing.some((m) => m.status === 'failed')
  useEffect(() => {
    if (!editor || !someFailed || editingMessage || declining) return
    const texts = takeFailedMessages(channelId)
    if (!texts.length) return
    const draft = editor.isEmpty ? [] : [editor.getJSON()]
    editor.commands.setContent([...texts, ...draft].reduce((a, b) => concatJSONContent(a, b)))
    // Only moves the caret: a keyboard that is down stays down.
    if (editor.isFocused) editor.commands.focus('end')
  }, [editor, someFailed, editingMessage, declining, channelId])

  const submitDecline = useCallback(async () => {
    if (!editor || isSubmitting || !editor.getText().trim()) return
    setIsSubmitting(true)
    try {
      await api('decline-first-message', {channelId, content: cleanDoc(editor.getJSON())})
      setDeclining(false)
      editor.commands.clearContent(true)
      await Promise.all([refreshChannel?.(), fetchMessages()])
    } catch (e) {
      toast.error(t('messages.decline.failed', "Couldn't send your answer. Please try again."))
      console.error(e)
    } finally {
      setIsSubmitting(false)
    }
  }, [editor, isSubmitting, channelId, refreshChannel, fetchMessages])

  const handleStartEdit = useCallback((chat: ChatMessage) => {
    setEditingMessage(chat)
  }, [])

  const discardEdit = useCallback(() => {
    setEditingMessage(null)
    editor?.commands.clearContent(true)
    editor?.commands.focus()
  }, [editor])

  // "Cancel" beside the composer: at once when the message is as it was, after a confirmation when
  // it was changed, since the changes are lost.
  const cancelEditing = useCallback(() => {
    if (editor && !isEqual(editor.getJSON(), editingBaseline.current)) setConfirmingDiscard(true)
    else discardEdit()
  }, [editor, discardEdit])

  // The up arrow in the empty composer: the same as "Edit" in the menu of the last message the
  // member sent (`messages` is newest first). Among the messages loaded, which always hold the
  // newest page.
  const editLastOwnMessage = useEvent(() => {
    if (editingMessage || declining || isSubmitting) return false
    // The last message is still on its way and has no id to edit yet. Not the one before it instead.
    if (transcript?.[0]?.sending) return false
    const lastOwn = messages?.find((m) => m.userId === user.id && m.visibility !== 'system_status')
    if (!lastOwn) return false
    handleStartEdit(lastOwn)
    return true
  })

  const [replyToUserInfo, setReplyToUserInfo] = useState<any>()

  return (
    // Sized to the visual viewport (see useVisualViewportHeight) so the keyboard can't push the header
    // off-screen: the header and composer are fixed rows, only the message list scrolls. `--vvo` is
    // added back because this page's document is locked, so the browser reveals the caret by panning
    // the visual viewport — without it the page stops that many px short of the keyboard.
    // With the profile beside it, the two columns are page structure: one straight hairline between
    // them (the panel's left edge) instead of a gap and a rounded card. The chat column carries the
    // spacing on its own side of the line (`PANEL_GAP_REM`, as right padding), and `lg:-mt-2` takes
    // back the page's 8px top margin so the line runs from the top of the page area to the bottom.
    <div
      ref={layoutRef}
      className={cn('w-full', showProfilePanel && 'grid lg:-mt-2')}
      style={
        showProfilePanel
          ? {
              gridTemplateColumns: `${Math.round(chatColumnPx + PANEL_GAP_REM * rootFontPx)}px minmax(0, 1fr)`,
            }
          : undefined
      }
    >
      {chatTitle && (
        <SEO
          title={`${chatTitle} | ${t('messages.title', 'Messages')}`}
          description={t('messages.seo.description', 'Messages')}
          url={`/messages/${channelId}`}
        />
      )}
      <Col
        className={cn(
          'w-full overflow-hidden h-[calc(var(--vvh,100dvh)+var(--vvo,0px)-var(--hloss)-var(--bnv))]',
          showProfilePanel
            ? // `pr-4` is PANEL_GAP_REM: the room between the chat and the dividing line.
              'pr-4 lg:h-[calc(100dvh-var(--hloss))]'
            : // From `xl` the page has 8px of padding on its right (`xl:px-2` on `<main>`). The column
              // takes it over as its own padding, so the feed's scrollbar can stand in it without
              // being cut off by `overflow-hidden` (see the scroller below); the header and the
              // composer keep the width they had.
              'lg:h-[calc(100dvh-var(--hloss)-0.5rem)] xl:w-[calc(100%+0.5rem)] xl:pr-2',
        )}
      >
        <Row
          className={cn(
            'h-14 shrink-0 items-center gap-2 px-2',
            // With the profile panel open the header holds only Back and the menu (the avatar and
            // name are hidden below), and a card around those two read as an empty box. A plain row
            // then; the card stays wherever it frames who the chat is with.
            // Below `lg` it is the top bar of the screen, edge to edge: page structure, so no
            // radius and no fill, only a hairline under it. As a rounded card there, the messages
            // scrolled up against its round corners. On the page's own ground it also meets the
            // native status bar, which is that colour, without a step.
            !showProfilePanel && 'border-b border-line lg:bg-surface lg:border lg:rounded-card',
          )}
        >
          {/* To the inbox when there is no history (the conversation opened from a link): on a
              phone the bottom nav bar is hidden here, so this is the way out. */}
          {/* On a phone it is the icon button (`variant="button"`), as on a profile: the bare
              chevron of the link, whose label is hidden there, was the faintest mark in the bar. */}
          <BackButton variant="button" className="mr-1 sm:hidden" fallbackHref="/messages" />
          {/* Not stretched to the bar's height, and `ml-0` takes back the link's negative left
              margin: stretched and pulled 8px out, its keyboard focus outline fell outside the bar,
              where the column clips it, and all that showed was one vertical line beside "Back". */}
          {/* `lg:ml-2`: in the card, 8px more keeps the outline's corners inside the card's round end. */}
          <BackButton className="mr-2 ml-0 max-sm:hidden lg:ml-2" fallbackHref="/messages" />
          {/* With the profile panel open beside the chat, the avatar and name here only repeat it. */}
          {showProfilePanel ? null : members && members.length > 0 ? (
            <MultipleOrSingleAvatars
              size="sm"
              spacing={0.5}
              startLeft={1}
              avatars={members}
              onClick={() => setShowUsers(true)}
            />
          ) : otherUsers === undefined ? null : (
            <Avatar size="sm" username="?" noLink />
          )}
          {showProfilePanel ? null : members && members.length > 0 ? (
            (() => {
              // Members here can include someone who left the chat — they're still a real person with a
              // real profile, so they're shown like any other member.
              const nameClassName =
                'ml-1 cursor-pointer hover:text-accent-fg transition-colors font-medium text-small text-fg'
              const nameContent = (
                <>
                  {members
                    .map((user) =>
                      user.name
                        ? getFirstName(user.name)
                        : t('messages.deleted_user', 'Deleted user'),
                    )
                    .slice(0, 2)
                    .join(', ')}
                  {members.length > 2 && ` & ${members.length - 2} more`}
                </>
              )
              // A real anchor for the 1-on-1 case so the browser context menu offers
              // "Copy link address" / "Open in new tab" instead of doing nothing.
              return members.length === 1 && members[0].username ? (
                <Link href={`/${members[0].username}`} className={nameClassName}>
                  {nameContent}
                </Link>
              ) : (
                <span className={nameClassName} onClick={() => setShowUsers(true)}>
                  {nameContent}
                </span>
              )
            })()
          ) : otherUsers === undefined ? null : (
            <span className={'ml-1 italic text-fg-subtle text-small'}>
              {t('messages.deleted_user', 'Deleted user')}
            </span>
          )}

          {/* Whoever is in the room, named on the header or not — see the same call in the messages
            list. Sits outside the name link so a tap on it can't navigate away. Hidden with the name
            when the profile panel is open: a badge with no name next to it reads as noise. */}
          {!showProfilePanel && members.some((member) => isAdminUserId(member.id)) && (
            <AdminBadge className="ml-1.5" />
          )}
          {!showProfilePanel && members?.length == 1 && members[0].isBannedFromPosting && (
            <BannedBadge />
          )}
          {!showProfilePanel && closed !== 'none' && <ClosedBadge />}
          <DropdownMenu
            className={'ml-auto [&_button]:p-4'}
            menuWidth={'w-60'}
            icon={<EllipsisVerticalIcon className="size-icon" />}
            items={buildArray(
              {
                icon: <FaUserFriends className={'size-icon'} />,
                name: t('messages.menu.see_members', 'See members'),
                onClick: () => {
                  // Beside a group the members are already listed in the panel: back to that list
                  // rather than a modal holding the same one.
                  if (showMembersPanel) setPanelMemberId(null)
                  else setShowUsers(true)
                },
              },
              // One item; the duration is picked in `MuteChatModal`. While the conversation is
              // muted the same slot offers the way back. Nothing to mute in one you closed.
              !otherSideGone &&
                !closedByMe &&
                (isMuted
                  ? {
                      icon: <GiSpeaker className="size-icon" />,
                      name: t('messages.menu.unmute', 'Unmute'),
                      onClick: async () => {
                        // The mute is a time to stay quiet until, so "now" ends it (`unmuteChat`).
                        await unmuteChat(channelId, t)
                          .then(setMutedUntil)
                          .catch(() => {})
                      },
                    }
                  : {
                      icon: <GiSpeakerOff className="size-icon" />,
                      name: t('messages.menu.mute', 'Mute'),
                      onClick: () => setShowMute(true),
                    }),
              !otherSideGone && {
                icon: <FaFlag className="size-icon" />,
                name: t('messages.menu.report', 'Report'),
                onClick: () => {
                  setReportTarget(members.length === 1 ? members[0] : null)
                  setReportMessageId(undefined)
                  setShowReport(true)
                },
              },
              // Blocking is a call about one person, so it's only offered where there's exactly one
              // other member. Same action as the profile page's more-options modal; the thread
              // stays readable afterwards, only the composer goes (see `blockedInChannel`).
              members.length === 1 && {
                icon: <FaUserSlash className="size-icon" />,
                name: isBlocked(privateUser, members[0].id)
                  ? `${t('block_user.unblock', 'Unblock')} ${getFirstName(members[0].name)}`
                  : `${t('block_user.block', 'Block')} ${getFirstName(members[0].name)}`,
                onClick: async () => {
                  if (isBlocked(privateUser, members[0].id)) await unblockUser(members[0].id, t)
                  else await blockUser(members[0].id, t)
                },
              },
              // In a 1:1 conversation leaving is closing it (docs/closed-conversations.md): the other
              // member can no longer write, and the thread stays readable under Closed
              // conversations. Not offered again once closed: the notice offers Reopen instead.
              isOneOnOneChannel
                ? !closedByMe && {
                    icon: <ArchiveBoxIcon className="size-icon" />,
                    name: t('messages.menu.close_conversation', 'Close conversation'),
                    onClick: () => setShowLeave(true),
                  }
                : {
                    icon: <FaUserMinus className="size-icon" />,
                    name: t('messages.menu.leave_chat', 'Leave chat'),
                    onClick: () => setShowLeave(true),
                  },
              {
                icon: <FaRegCopy className="size-icon" />,
                name: t('messages.menu.copy_plain_text', 'Copy as plain text'),
                onClick: () => {
                  const text = messagesToPlainText(messages, user, otherUsers, t)
                  if (!text) {
                    toast.error(t('messages.toast.copy_empty', 'No messages to copy'))
                    return
                  }
                  copyToClipboard(text)
                  toast.success(t('messages.toast.copy_success', 'Conversation copied'))
                },
              },
            )}
          />
          <MuteChatModal
            channelId={channelId}
            open={showMute}
            setOpen={setShowMute}
            onMuted={setMutedUntil}
          />
          {/* The question and the request live in `LeaveChatModal`, shared with the inbox row's menu. */}
          <LeaveChatModal
            channelId={channelId}
            isOneOnOne={isOneOnOneChannel}
            otherFirstName={otherFirstName}
            open={showLeave}
            setOpen={setShowLeave}
            onLeft={
              isOneOnOneChannel
                ? // Stays on the page, which turns to its closed state with Reopen beside it.
                  () => refreshChannel?.()
                : () => pushWithSlide('/messages')
            }
          />
          {showUsers && (
            <Modal open={showUsers} setOpen={setShowUsers} compact>
              <Col className={cn(MODAL_CLASS)}>
                <p className="font-heading text-title font-medium text-fg mb-4">
                  {t('messages.members', 'Members')}
                </p>
                {members?.map((user) => (
                  <div
                    key={user.id}
                    className="w-full bg-surface border border-line rounded-card p-3 mb-2 transition-all hover:border-accent"
                  >
                    <UserAvatarAndBadge user={user} />
                  </div>
                ))}
              </Col>
            </Modal>
          )}
          {showReport && (
            <Modal
              open={showReport}
              setOpen={(open) => {
                setShowReport(open)
                if (!open) {
                  setReportTarget(null)
                  setReportMessageId(undefined)
                }
              }}
              compact
            >
              {/* `pb-6`: the report form's pinned buttons reach down over exactly this padding
                  (see `ReportUser`). */}
              <Col className={cn(MODAL_CLASS, 'pb-6')}>
                {reportTarget ? (
                  <ReportUser
                    user={reportTarget}
                    // A 1:1 conversation can be attached for an administrator to read
                    // (docs/reported-conversations.md). Not a group: it holds the messages of
                    // people who reported nobody.
                    conversation={
                      isOneOnOneChannel
                        ? {channelId: Number(channelId), messageId: reportMessageId}
                        : undefined
                    }
                    closeModal={() => {
                      setShowReport(false)
                      setReportTarget(null)
                      setReportMessageId(undefined)
                    }}
                  />
                ) : members && members.length > 0 ? (
                  <>
                    <p className="font-heading text-title font-medium text-fg mb-4">
                      {t('messages.report.select_user', 'Select a user to report')}
                    </p>
                    {members.map((user) => (
                      <button
                        key={user.id}
                        onClick={() => setReportTarget(user)}
                        className="w-full text-left bg-surface border border-line rounded-card p-3 mb-2 transition-all hover:border-accent"
                      >
                        <UserAvatarAndBadge user={user} />
                      </button>
                    ))}
                  </>
                ) : (
                  <span>{t('messages.report.no_users', 'No users to report')}</span>
                )}
              </Col>
            </Modal>
          )}
        </Row>
        {/* `@container`: the messages below are given this column's width (`100cqw`) beside the
          profile panel, whatever room the scrollbar takes. */}
        <Col className="@container relative min-h-0 flex-1 xl:px-0">
          {/* The outline of a few messages while the real ones are fetched and placed: the list
              below stays invisible until it has been scrolled to its end (`showMessages`), and the
              room was blank until then. At the bottom, where the newest messages will be; it takes
              no clicks and is gone the moment the list shows. */}
          {!showMessages && (
            <ConversationSkeleton
              waitingSince={waitingSince}
              className="pointer-events-none absolute inset-x-0 bottom-0 px-1 pb-4"
            />
          )}
          {/* overscroll-contain: at the top of the feed, further upward scrolling stays here instead of
            chaining to the document and dragging the header/composer with it. */}
          {/* `scrollbar-subtle`: the browser's own bar was a wide grey stripe that swelled under the
            pointer, drawn over the right edge of the reader's own messages.
            Beside the profile panel the scroller also reaches 12px into the 16px between the chat and
            the dividing line (`-mr-3`), and the messages keep the column's width (`w-[100cqw]` on the
            inner div), so the bar has a strip of its own: 9px clear of the bubbles, 7px short of the
            line, whether the browser gives it a gutter or draws it over the content. Without the
            panel the column is `overflow-hidden` with nothing beside it to reach into, so the bar
            stays inside: its 10px gutter with a mouse, over the content on a touch screen. */}
          {/* Without the panel, from `xl`, there is something to reach into after all: the 8px the
            column takes over from the page (see the column above). The scroller reaches into those
            (`xl:-mr-2`) and the messages keep the column's width there too, so the reader's own
            bubbles end where the composer and the header card do instead of 10px short of them. Below
            `xl` the column ends at the window's edge and the bar keeps its gutter inside. */}
          <div
            ref={outerDiv}
            className={cn(
              'scrollbar-subtle relative h-full overflow-y-auto overscroll-contain',
              showProfilePanel ? '-mr-3' : 'xl:-mr-2',
              // Beside the profile panel the header is a plain row with no edge of its own, so a
              // message scrolling up under it was cut off mid-line. Fade the top 1.5rem out instead.
              // A mask rather than a gradient overlay: it needs no colour, so it holds on either theme.
              showProfilePanel && 'mask-t-from-[calc(100%-1.5rem)]',
            )}
            style={{
              transform: isSafari ? 'translate3d(0, 0, 0)' : 'none',
            }}
            data-testid="conversation"
          >
            <div
              className={cn(
                // `group/thread`: lets the other messages fade while one's press menu is open
                // (`THREAD_STEP_BACK` in chat-message.tsx).
                'group/thread relative px-1 pb-4 transition-all duration-(--duration-instant)',
                // As tall as the fade above, so the first message of a conversation rests clear of it.
                // `w-[100cqw]`: the column's width, see the scroller above.
                // Without the panel the strip is 8px and the bar's gutter 10px, hence the 2px less:
                // at the full width the messages would be 2px wider than the room left for them, and
                // the feed would scroll sideways.
                showProfilePanel ? 'w-[100cqw] pt-6' : 'pt-1 xl:w-[calc(100cqw-2px)]',
              )}
              ref={innerDiv}
              style={{
                transform: isSafari ? 'translate3d(0, 0, 0)' : 'none',
                opacity: showMessages ? 1 : 0,
              }}
            >
              {/* Nothing while they are fetched: the outline above stands for them. */}
              {groupedMessages && (
                <>
                  {groupedMessages.map((messages, i) => {
                    const firstMessage = messages[0]
                    // The day's row above the first messages of a day. A day also ends a run: the
                    // same person writing again the next morning starts a new one, with their name
                    // and the rounded corner, and their avatar closes the run of the day before.
                    const newDay = startsNewDay(groupedMessages[i - 1], messages)
                    const nextIsNewDay =
                      i < groupedMessages.length - 1 &&
                      startsNewDay(messages, groupedMessages[i + 1])
                    const day = newDay && <DaySeparator time={firstMessage.createdTime} />
                    if (firstMessage.visibility === 'system_status') {
                      return (
                        <Fragment key={firstMessage.id}>
                          {day}
                          <SystemChatMessageItem
                            chats={messages}
                            otherUsers={otherUsers
                              ?.concat([user])
                              .filter((user) => messages.some((m) => m.userId === user.id))}
                          />
                        </Fragment>
                      )
                    }
                    const otherUser = otherUsers?.find((user) => user.id === firstMessage.userId)
                    return (
                      <Fragment key={firstMessage.clientKey ?? firstMessage.id}>
                        {day}
                        <ChatMessageItem
                          chats={messages}
                          currentUser={user}
                          otherUser={otherUser}
                          hideAvatar={!showMessageAvatars}
                          // Shown by the item only where avatars are (a group), above the first
                          // message of a run: a 24px avatar alone does not tell two members apart.
                          senderName={otherUser?.name ? getFirstName(otherUser.name) : undefined}
                          onSelectSender={
                            showMembersPanel && otherUser
                              ? () => setPanelMemberId(otherUser.id)
                              : undefined
                          }
                          beforeSameUser={
                            i === groupedMessages.length - 1
                              ? typingContinuesLastRun
                              : !nextIsNewDay &&
                                groupedMessages[i + 1][0].userId === firstMessage.userId
                          }
                          firstOfUser={
                            newDay || groupedMessages[i - 1]?.[0].userId !== firstMessage.userId
                          }
                          setMessages={setMessages}
                          onRequestEdit={handleStartEdit}
                          onReport={
                            isOneOnOneChannel && !otherSideGone && otherUser
                              ? (chat) => {
                                  setReportTarget(otherUser)
                                  setReportMessageId(chat.id)
                                  setShowReport(true)
                                }
                              : undefined
                          }
                          onReplyClick={(chat) =>
                            setReplyToUserInfo({
                              id: chat.userId,
                              username: otherUser?.username ?? '',
                            })
                          }
                        />
                      </Fragment>
                    )
                  })}
                </>
              )}
              {pendingOpener && pendingOpener.status !== 'sent' && messages && (
                <PendingOpenerBubble
                  pending={pendingOpener}
                  onEdit={() => {
                    editor?.commands.setContent(pendingOpener.content)
                    editor?.commands.focus('end')
                    if (pendingOpener.shortNoWelcome !== undefined)
                      setShortNoWelcome(pendingOpener.shortNoWelcome)
                    clearPendingOpener(channelId)
                  }}
                />
              )}
              <TypingIndicator
                typers={typers}
                showAvatars={showMessageAvatars}
                lastSenderId={lastSenderId}
                onSelectMember={showMembersPanel ? setPanelMemberId : undefined}
              />
              {transcript && transcript.length === 0 && !pendingOpener && (
                <div className="bg-surface border border-line rounded-card p-8 text-center mt-4">
                  <p className="text-fg-subtle text-small">
                    {t('messages.empty', 'No messages yet.')}
                  </p>
                  <p className="text-fg-subtle text-caption mt-1">
                    {t('messages.empty_hint', 'Be the first to start the conversation!')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </Col>
        {/* relative z-10: the composer is a static box, so the positioned message bubbles above it would
          otherwise paint over its border / focus ring as they scroll past. */}
        <div className="relative z-10 shrink-0">
          {allUsersBanned ? (
            <div className="bg-surface border border-line rounded-card p-4 text-center m-2">
              <span className="text-fg-subtle text-small">
                {t(
                  'messages.cannot_message_banned',
                  "The profile was removed for suspicious activity; never send money to someone you haven't met.",
                )}
              </span>
            </div>
          ) : user.isBannedFromPosting ? (
            <AccountOnHoldNotice reason={user.banReason} className="m-2" compact />
          ) : blockedInChannel ? (
            <div className="bg-surface border border-line rounded-card p-4 text-center m-2">
              <span className="text-fg-subtle text-small">
                {t(
                  'messages.cannot_message_blocked',
                  "This conversation is blocked, so you can't reply. You can still read it and report it.",
                )}
              </span>
            </div>
          ) : closedByMe ? (
            <ClosedConversationNotice
              closedBy="me"
              name={otherFirstName}
              onReopen={reopen}
              reopening={reopening}
            />
          ) : closedByOther ? (
            <ClosedConversationNotice
              closedBy="other"
              name={otherFirstName}
              afterExchange={!!channel.closed_after_exchange}
            />
          ) : noOtherUser ? (
            <div className="bg-surface border border-line rounded-card p-4 text-center m-2">
              <span className="text-fg-subtle text-small">
                {leftMembers.length > 0
                  ? leftMembers.length === 1
                    ? t(
                        'messages.cannot_message_left',
                        "{name} left the chat, so you can't reply.",
                        {
                          name: getFirstName(leftMembers[0].name),
                        },
                      )
                    : t(
                        'messages.cannot_message_all_left',
                        "Everyone else left the chat, so you can't reply.",
                      )
                  : t(
                      'messages.cannot_message_deleted',
                      "You can't text them as they deleted their account.",
                    )}
              </span>
            </div>
          ) : (
            // `pb-2`: 8px under the composer and whatever follows it. The chat column is inset 8px
            // from the window at the top and the sides on a wide screen, and the composer sat 1px
            // from the bottom edge; on a phone it sat on the edge of the screen itself once the nav
            // bar was hidden here (`useHideBottomNav`).
            <div className="pb-2">
              {/* Only at the start of a conversation, and only until it is dismissed once: the two
                things this says (stay on the platform, never send money) are worth saying before the
                first reply, and worth nothing on the four-hundredth. */}
              {(messages?.length ?? 0) <= 3 && <ConversationSafetyTip className="mx-2 mb-2" />}
              {offerDecline && !declining && !editingMessage && (
                <DeclineOffer
                  name={otherFirstName}
                  reviewPassed={channel.opener_review_passed === true}
                  shortNoWelcome={channel.short_no_welcome}
                  mismatchLines={mismatchLines}
                  onReply={() => editor?.commands.focus()}
                  onDecline={startDecline}
                />
              )}
              {/* `p-px`: the composer's focus ring is drawn 1px outside its border, and the column it
                  sits flush against is `overflow-hidden`, which cut the ring off on the left, right
                  and bottom. */}
              {/* Below `lg` the column is the screen, so the sides take the 8px the bottom has
                  (`px-2`), as the notices that stand in for the composer do (`m-2`); from `lg` up
                  it keeps the header card's width. */}
              <div className="px-2 py-px lg:px-px">
                <CommentInputTextArea
                  editor={editor}
                  // Cap the composer at 40% of the *visible* viewport (the default max-h-[60vh] tracks the
                  // layout viewport, so with the keyboard up a long draft swallowed the whole feed).
                  maxHeight="max-h-[calc(var(--vvh)*0.4)]"
                  // A drag started in the composer stays in it rather than scrolling the transcript
                  // behind it.
                  overscrollContain
                  user={user}
                  submit={declining ? submitDecline : submitMessage}
                  // The decline has its own, worded send button below.
                  hideSubmitButton={declining}
                  isSubmitting={isSubmitting}
                  // Same as mobile: enter starts a new paragraph, sending goes through the send button
                  // (or ctrl/cmd+enter), so a multi-paragraph message never gets fired off half-written.
                  submitOnEnter={false}
                  // Bold, italic, quote, image and send in a row under the draft. On a touch
                  // device that is while the caret is in it (the keyboard up); otherwise the box
                  // is one 48px line, the draft cut to it, image and send on the right.
                  compact
                  // Focus is the edge in the focus colour, without the ring a form field adds to it.
                  // A form field holds focus for a moment, among others; the composer is the one
                  // field here and holds it for as long as the conversation is open, so the 2px
                  // edge, gold in the dark theme, was the heaviest mark on the screen throughout.
                  className="focus-within:ring-0"
                  replyTo={replyToUserInfo}
                  isEditing={!!editingMessage}
                  cancelEditing={cancelEditing}
                  onArrowUpWhenEmpty={editLastOwnMessage}
                />
              </div>
              <ConfirmModal
                open={confirmingDiscard}
                setOpen={setConfirmingDiscard}
                title={t('messages.edit.discard.title', 'Discard your changes?')}
                confirmLabel={t('messages.edit.discard.confirm', 'Discard')}
                cancelLabel={t('messages.edit.discard.keep', 'Keep editing')}
                tone="danger"
                onConfirm={discardEdit}
              >
                {t('messages.edit.discard.description', 'The message stays as it was.')}
              </ConfirmModal>
              {declining && (
                <DeclineDraft
                  name={otherFirstName}
                  editor={editor}
                  onCancel={cancelDecline}
                  onSend={submitDecline}
                  sending={isSubmitting}
                />
              )}
              {offersShortNoSwitch && (
                <ShortNoWelcomeSwitch
                  name={otherFirstName}
                  checked={shortNoWelcome}
                  onChange={setShortNoWelcome}
                  className="px-3 pt-1"
                />
              )}
            </div>
          )}
        </div>
      </Col>
      {showProfilePanel &&
        (isGroup ? (
          <ChatMembersPanel
            // In the channel's order, which holds from one visit to the next; the store hands the
            // users back in whatever order it fetched them.
            members={sortBy(members, (member) => displayedMemberIds.indexOf(member.id))}
            selected={panelMember}
            onSelect={setPanelMemberId}
            loadingCount={otherUsers === undefined ? displayedMemberIds.length : undefined}
            className="lg:h-[calc(100dvh-var(--hloss))]"
          />
        ) : (
          <ChatProfilePanel
            member={members[0]}
            loading={otherUsers === undefined}
            // Full height, like the chat column beside it: the page's top margin is taken back above.
            className="lg:h-[calc(100dvh-var(--hloss))]"
          />
        ))}
    </div>
  )
}

// Widths for the wide-screen profile panel, in rem so they follow zoom and font settings. The chat
// column is an 80-character bubble (~40rem of 16px text plus padding), the "…"/timestamp column
// beside it, and a ~3rem gutter so their messages stop short of the edge. That is the minimum: the
// column also grows until sidebar plus chat cover half the window (see chatColumnPx).
const CHAT_COLUMN_REM = 47
// Between the chat and the hairline that divides it from the panel: the chat column's right padding
// (`pr-4`), added to its grid track so the chat content keeps the width above. The panel's own
// content is inset from the line by its own padding.
const PANEL_GAP_REM = 1
const PROFILE_PANEL_MIN_REM = 20

const setAsSeen = async (channelId: number, userId: string, newestMessageTime?: number) => {
  // The conversation is read, so its push notifications have nothing left to say.
  void dismissMessageNotifications(channelId)
  // Read on this device too, without waiting for the inbox to ask the server: its rows and the
  // unread badge are drawn from the seen times kept here, and would show this conversation unread
  // on the way back. Up to the newest message loaded (newest first), a server time.
  if (newestMessageTime) addChannelSeenTimes(userId, [[channelId, new Date(newestMessageTime)]])
  return api('set-channel-seen-time', {channelId})
}
