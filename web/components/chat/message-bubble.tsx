import {flip, FloatingPortal, offset, shift, useFloating} from '@floating-ui/react'
import {ClipboardDocumentIcon, CursorArrowRaysIcon} from '@heroicons/react/24/outline'
import {FaceSmileIcon} from '@heroicons/react/24/solid'
import {richTextToString} from 'common/util/parse'
import {ReactNode, useRef, useState} from 'react'
import {toast} from 'react-hot-toast'
import {MessagePictures} from 'web/components/chat/message-pictures'
import {mediaOnlyNodes, splitEdgeMedia} from 'web/components/chat/picture-only'
import {DropdownItem} from 'web/components/comments/dropdown-menu'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS} from 'web/components/layout/modal'
import {Content} from 'web/components/widgets/editor'
import {overlay} from 'web/components/widgets/surface'
import {useLongPressReveal} from 'web/hooks/use-long-press-reveal'
import {useT} from 'web/lib/locale'
import {TranscriptMessage} from 'web/lib/outgoing-messages'
import {cn} from 'web/lib/util/cn'
import {copyToClipboard} from 'web/lib/util/copy'
import {MESSAGE_REACTIONS_ENABLED} from 'web/lib/util/message-reactions'

// The bubbles that have grown in, so that none does it twice: the list can draw a message again (a run
// splits in two). Noted when the growth ends and not after a set time: on a slow device the page can
// take over a second to draw a message, and the class came off before the browser had started.
const grown = new Set<string>()
const growthKey = (chat: TranscriptMessage) => `${chat.clientKey ?? chat.id}-${chat.enteredAt}`
export const isEntering = (chat: TranscriptMessage) =>
  chat.enteredAt !== undefined && !grown.has(growthKey(chat))

const MENU_ITEM_CLASS =
  'text-fg flex w-full items-center gap-2 px-3 py-2 text-left text-small rounded-control hover:bg-surface-sunken'

/**
 * One message's bubble, and its press-and-hold menu.
 *
 * On a touch screen a press and hold opens a menu under the bubble: Copy text and Select text on any
 * message, then `ownerItems` (Edit and Delete, on your own) or `otherItems` (Report, on the other
 * person's in a 1:1 conversation). With a mouse the same items are behind the "..." that
 * `ChatMessageRow` shows beside the bubble on hover, and this menu never opens.
 *
 * "Select text" exists because the hold is ours, so the bubble's text is not selectable in place on
 * touch: the option opens the message in a dialog where it is, which keeps copying a fragment
 * possible.
 *
 * `onAddReaction` is one more entry, shown only while reactions are enabled
 * (docs/message-reactions.md).
 *
 * A message of text that starts or ends on pictures or videos (`splitEdgeMedia`) shows the text in
 * the bubble and those media above or under it with no bubble (`MessagePictures`), as other messaging
 * apps do. It is still one message: its blocks sit in the one press container, so a hold on any of
 * them opens this menu, and the row around them has one "...", one timestamp and one set of reactions.
 *
 * In that case the blocks differ in width, so the row cannot place its "..." and its timestamp
 * around them: `corner` goes across the top-right edge of the first block (the pictures at the start,
 * or the bubble) and `aside` beside the last (the pictures at the end, or the bubble), on its free
 * side. `ChatMessageRow` works `split` out, since it decides where those two go.
 */
export function MessageBubble(props: {
  chat: TranscriptMessage
  isMe: boolean
  ownerItems?: DropdownItem[]
  otherItems?: DropdownItem[]
  onAddReaction?: () => void
  /** The message cut into its text and the media at its start and end (`splitEdgeMedia`). */
  split?: ReturnType<typeof splitEdgeMedia>
  /** With `split` only: the hover "...", anchored to the message's first block. */
  corner?: ReactNode
  /** With `split` only: the timestamp, beside the message's last block. */
  aside?: ReactNode
  /** The first message of a run from one person: its sender-side top corner is rounded. Every
   *  message after it in the run has both sender-side corners square. */
  startsRun?: boolean
}) {
  const {
    chat,
    isMe,
    ownerItems = [],
    otherItems = [],
    onAddReaction,
    split,
    corner,
    aside,
    startsRun,
  } = props
  const t = useT()
  const {containerRef, revealed, setRevealed, handlers, longPressedRef} =
    useLongPressReveal<HTMLDivElement>()
  const [selectingText, setSelectingText] = useState(false)
  const entering = isEntering(chat)
  // Set when the message is nothing but pictures and videos; a system notice always keeps its bubble.
  const pictures = chat.visibility === 'system_status' ? null : mediaOnlyNodes(chat.content)
  // `split` is set when the message is text with pictures or videos before or after it: the text
  // keeps the bubble and the media go above or under it. Never with `pictures`, which takes a message
  // with no text.
  const picturesAbove = !!split?.before.length
  const picturesBelow = !!split?.after.length
  // The bubble's sender-side top corner is rounded only where the bubble is the top of a run: on
  // the run's first message, and not under pictures of that same message (they are its top then).
  // It was `group-first:rounded-t*-field`, which matched the row's inner `group`, a first child on
  // every message, so every bubble of a run had the rounded corner of its first.
  const squareTop = !startsRun || picturesAbove

  const touchItems: DropdownItem[] = [
    {
      name: t('messages.action.copy_text', 'Copy text'),
      icon: <ClipboardDocumentIcon className="size-icon-sm" aria-hidden />,
      onClick: () => {
        copyToClipboard(richTextToString(chat.content))
        toast.success(t('messages.toast.message_copied', 'Message copied'))
      },
    },
    {
      name: t('messages.action.select_text', 'Select text'),
      icon: <CursorArrowRaysIcon className="size-icon-sm" aria-hidden />,
      onClick: () => setSelectingText(true),
    },
    ...ownerItems,
    ...otherItems,
    ...(MESSAGE_REACTIONS_ENABLED && onAddReaction
      ? [
          {
            name: t('messages.action.add_reaction', 'Add Reaction'),
            icon: <FaceSmileIcon className="size-icon-sm" aria-hidden />,
            onClick: onAddReaction,
          },
        ]
      : []),
  ]

  // Where the finger went down, in viewport coordinates. The menu is anchored to this point, not to
  // the bubble (a long message would put it a screen away from the finger), and grows out of it.
  const pressRef = useRef({x: 0, y: 0})
  // Fixed, flipping and shifting, and portalled to the body (below): the message list is a scroll
  // container and each run of messages a container-query box, either of which clips or re-anchors a
  // fixed child. Left inside, the menu of the last message opened behind the composer, out of sight.
  const {
    refs,
    floatingStyles,
    x: menuX,
    y: menuY,
    isPositioned,
  } = useFloating({
    // Just under the finger, opening toward the middle of the screen; above it when there is no
    // room below.
    placement: isMe ? 'bottom-end' : 'bottom-start',
    strategy: 'fixed',
    middleware: [offset(12), flip({padding: 8}), shift({padding: 8})],
  })

  // The bubble: the whole message, or its text alone when the media at its start or end go outside
  // it (`split`).
  // The one element per message with `conversation-message`, holding all of its text.
  const bubble = (
    <div
      className={cn(
        // ~80 characters of the 16px message text, plus padding. The chat column on
        // /messages/[channelId] is sized from this (CHAT_COLUMN_REM).
        // `rounded-field`, the radius the guidelines give a chat bubble (it was `rounded-media`, the
        // photo radius, twice as round).
        'max-w-160',
        // A message of pictures or videos only has no bubble: no ground, no padding, and they
        // take the bubble's corners themselves (`MessagePictures`).
        !pictures && 'rounded-field px-3 py-2',
        // Touch only: without these the hold also starts the browser's own text selection (and, on
        // iOS, its callout) underneath the menu.
        '[@media(pointer:coarse)]:select-none [@media(pointer:coarse)]:[-webkit-touch-callout:none]',
        chat.visibility !== 'system_status' && '',
        chat.visibility === 'system_status'
          ? 'bg-surface italic'
          : pictures
            ? // Side alone says whose pictures they are.
              isMe
              ? 'items-end self-end'
              : 'items-start self-start'
            : isMe
              ? // Your own messages: the dark band (slate, light text), so sent and received differ by
                // more than side. It was a gold tint, which over the grey page came out beige.
                // `bg-surface-inverse` also remaps the roles inside it, so links stay readable.
                // Now `bg-bubble-own`: the same slate and the same remap, in both themes. Dark mode
                // used `surface-sunken`, a shade off the other person's bubble (1.17:1).
                // Under the pictures of the same message (`picturesAbove`) they are its top, so the
                // sender-side top corner stays square, as theirs does under a bubble.
                cn(
                  'bg-bubble-own items-end self-end rounded-br-none',
                  squareTop && 'rounded-tr-none',
                )
              : // Their messages: `surface` on the `page` ground is close to invisible in dark mode,
                // so a hairline gives the bubble its edge.
                cn(
                  'bg-surface border border-line items-start self-start rounded-bl-none',
                  squareTop && 'rounded-tl-none',
                ),
      )}
      data-testid="conversation-message"
    >
      {pictures ? (
        <MessagePictures
          media={pictures}
          isMe={isMe}
          longPressedRef={longPressedRef}
          startsRun={startsRun}
        />
      ) : (
        <Content
          size={'sm'}
          content={split?.text ?? chat.content}
          key={chat.id}
          // 16px rather than the 14px `sm` prose gives; `sm` is kept for its tighter
          // spacing and shorter inline images. Font size only, so the line height
          // stays the prose one.
          // Not any more: the prose ratio on 16px gave lines of 26px, loose for a few lines in a
          // narrow bubble. `leading-normal` is 24px, which also puts the text 12px from every edge
          // (8px of padding and half the leading).
          className={cn('text-body!', 'leading-normal!', 'text-fg!')}
          // Pictures and videos as a message shows them: bigger, framed, evenly padded.
          chat
        />
      )}
    </div>
  )

  // With `split`, one block of the message: the pictures at its start, the bubble, or the pictures
  // at its end. The first has the "..." across its top-right edge, as the row puts it on a whole
  // message, and is no wider than the bubble's maximum, so the "..." stays on that edge however wide
  // the other blocks are. The last has the timestamp beside it, the last thing the message shows, as
  // the row puts it beside a bubble: at the bottom, on the free side. The others keep the
  // timestamp's room on that side, unseen, so on a narrow screen every block stops at the same
  // distance from the far edge and none of them reaches across to the other person's side.
  const block = (content: ReactNode, place: {first?: boolean; last?: boolean}) => (
    <div className={cn('flex max-w-full items-end gap-1', isMe && 'flex-row-reverse')}>
      <div className="relative max-w-160 min-w-0">
        {content}
        {place.first && corner}
      </div>
      {place.last ? (
        aside
      ) : (
        <div className="invisible" aria-hidden>
          {aside}
        </div>
      )}
    </div>
  )

  return (
    <>
      <div
        ref={containerRef}
        className={cn(
          'flex',
          // The whole message, its pictures included, out of the corner on its sender's side.
          entering && 'bubble-in',
          entering && (isMe ? 'origin-bottom-right' : 'origin-bottom-left'),
        )}
        onAnimationEnd={(e) => {
          if (e.animationName === 'bubble-in' && e.target === e.currentTarget)
            grown.add(growthKey(chat))
        }}
        // Marks the held message, so the rest of the thread can step back (`THREAD_STEP_BACK`).
        data-press-open={revealed || undefined}
        {...handlers}
        onPointerDown={(e) => {
          // A press on the bubble while its menu is open puts the menu away, like a press anywhere
          // else (the hook only handles presses outside this container). Holding again reopens it
          // at the new spot. The menu itself is portalled and stops its own presses, so tapping an
          // item does not pass through here.
          if (revealed) setRevealed(false)
          const {clientX: x, clientY: y} = e
          pressRef.current = {x, y}
          // A zero-size box at the press point stands in for a reference element.
          refs.setPositionReference({
            getBoundingClientRect: () => new DOMRect(x, y, 0, 0),
          })
          handlers.onPointerDown(e)
        }}
      >
        {split ? (
          // The message's blocks in a column, a run's gap apart (`ChatMessageItem`), on the sender's
          // side: the media at its start, the text bubble, the media at its end. The bubble and the
          // pictures each keep the bubble's maximum width; the column has none, since the timestamp
          // sits beside the last block.
          <div
            className={cn(
              'flex min-w-0 flex-col gap-1',
              '[@media(pointer:coarse)]:select-none [@media(pointer:coarse)]:[-webkit-touch-callout:none]',
              isMe ? 'items-end' : 'items-start',
            )}
          >
            {picturesAbove &&
              block(
                <MessagePictures
                  media={split.before}
                  isMe={isMe}
                  longPressedRef={longPressedRef}
                  startsRun={startsRun}
                />,
                {first: true},
              )}
            {block(bubble, {first: !picturesAbove, last: !picturesBelow})}
            {picturesBelow &&
              block(
                <MessagePictures
                  media={split.after}
                  isMe={isMe}
                  longPressedRef={longPressedRef}
                  underText
                />,
                {last: true},
              )}
          </div>
        ) : (
          bubble
        )}
        {revealed && (
          <FloatingPortal>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              // Unselectable, as in `PressMenu`: the finger is still down when the menu opens under
              // it, and on iOS the rest of the hold would select the label it landed on.
              className="z-50 select-none [-webkit-touch-callout:none]"
              // The portal puts the menu outside the container in the DOM, so the hook's
              // dismiss-on-outside-press would close it before a tap on an item lands. Stopping the
              // event here keeps it from reaching that document listener.
              onPointerDown={(e) => e.stopPropagation()}
            >
              {/* Always mounted, so the menu has its size when the position is worked out, but invisible
                  until then: the animation class goes on once the origin is right. */}
              <div
                role="menu"
                className={cn(overlay, 'w-44 p-1.5', isPositioned ? 'press-menu' : 'invisible')}
                style={{
                  transformOrigin: `${pressRef.current.x - menuX}px ${pressRef.current.y - menuY}px`,
                }}
                data-testid="message-press-menu"
              >
                {touchItems.map((item) => (
                  <button
                    key={item.name}
                    role="menuitem"
                    className={MENU_ITEM_CLASS}
                    onClick={() => {
                      setRevealed(false)
                      void item.onClick()
                    }}
                  >
                    {item.icon}
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          </FloatingPortal>
        )}
      </div>
      {/* Outside the press container: React events bubble through portals, so a hold on the text in
          here would otherwise count as a hold on the bubble and reopen the menu. */}
      <Modal open={selectingText} setOpen={setSelectingText} compact>
        <Col className={cn(MODAL_CLASS, 'items-stretch pb-6')}>
          <p className="text-fg-muted text-small">
            {t('messages.select_text.hint', 'Press and hold the text to select part of it.')}
          </p>
          <Content
            size={'sm'}
            content={chat.content}
            className="text-body! leading-normal! text-fg! select-text"
          />
        </Col>
      </Modal>
    </>
  )
}
