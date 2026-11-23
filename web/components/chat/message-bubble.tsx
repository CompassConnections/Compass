import {flip, offset, shift, useFloating} from '@floating-ui/react'
import {CursorArrowRaysIcon} from '@heroicons/react/24/outline'
import {FaceSmileIcon} from '@heroicons/react/24/solid'
import {ChatMessage} from 'common/chat-message'
import {useState} from 'react'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS} from 'web/components/layout/modal'
import {Content} from 'web/components/widgets/editor'
import {overlay} from 'web/components/widgets/surface'
import {useLongPressReveal} from 'web/hooks/use-long-press-reveal'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {MESSAGE_REACTIONS_ENABLED} from 'web/lib/util/message-reactions'

const MENU_ITEM_CLASS =
  'text-fg flex w-full items-center gap-2 px-3 py-2 text-left text-small rounded-control hover:bg-surface-sunken'

/**
 * One message's bubble. On a touch screen, a press and hold opens a small menu under it.
 *
 * The menu exists for "Select text": the hold is ours, so the bubble's text is not selectable in
 * place on touch, and the option opens the message in a dialog where it is. That keeps copying a
 * fragment possible. With a mouse nothing changes: text selects by dragging, as anywhere.
 *
 * `onAddReaction` is the second menu entry, shown only while reactions are enabled
 * (docs/message-reactions.md).
 */
export function MessageBubble(props: {
  chat: ChatMessage
  isMe: boolean
  onAddReaction?: () => void
}) {
  const {chat, isMe, onAddReaction} = props
  const t = useT()
  const {containerRef, revealed, setRevealed, handlers} = useLongPressReveal<HTMLDivElement>()
  const [selectingText, setSelectingText] = useState(false)
  // Fixed, flipping and shifting: the last message sits right above the composer, where a menu
  // placed in the scroll container would be clipped.
  const {refs, floatingStyles} = useFloating({
    placement: isMe ? 'bottom-end' : 'bottom-start',
    strategy: 'fixed',
    middleware: [offset(4), flip({padding: 8}), shift({padding: 8})],
  })

  return (
    <>
      <div ref={containerRef} className="flex" {...handlers}>
        <div
          ref={refs.setReference}
          className={cn(
            // ~80 characters of the 16px message text, plus padding. The chat column on
            // /messages/[channelId] is sized from this (CHAT_COLUMN_REM).
            'rounded-media px-3 py-2 max-w-160',
            // Touch only: without these the hold also starts the browser's own text selection (and, on
            // iOS, its callout) underneath the menu.
            '[@media(pointer:coarse)]:select-none [@media(pointer:coarse)]:[-webkit-touch-callout:none]',
            chat.visibility !== 'system_status' && '',
            chat.visibility === 'system_status'
              ? 'bg-surface italic'
              : isMe
                ? 'bg-accent-soft items-end self-end rounded-r-none group-first:rounded-tr-media'
                : 'bg-surface items-start self-start rounded-l-none group-first:rounded-tl-media',
          )}
          data-testid="conversation-message"
        >
          <Content
            size={'sm'}
            content={chat.content}
            key={chat.id}
            // 16px rather than the 14px `sm` prose gives; `sm` is kept for its tighter
            // spacing and shorter inline images. Font size only, so the line height
            // stays the prose one.
            className={cn('text-body!', isMe ? 'text-fg!' : 'text-fg-muted!')}
          />
        </div>
        {revealed && (
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            role="menu"
            className={cn(overlay, 'z-30 w-44 p-1.5')}
            data-testid="message-press-menu"
          >
            <button
              role="menuitem"
              className={MENU_ITEM_CLASS}
              onClick={() => {
                setRevealed(false)
                setSelectingText(true)
              }}
            >
              <CursorArrowRaysIcon className="size-icon-sm" aria-hidden />
              {t('messages.action.select_text', 'Select text')}
            </button>
            {MESSAGE_REACTIONS_ENABLED && onAddReaction && (
              <button
                role="menuitem"
                className={MENU_ITEM_CLASS}
                onClick={() => {
                  setRevealed(false)
                  onAddReaction()
                }}
              >
                <FaceSmileIcon className="size-icon-sm" aria-hidden />
                {t('messages.action.add_reaction', 'Add Reaction')}
              </button>
            )}
          </div>
        )}
      </div>
      {/* Outside the press container: React events bubble through portals, so a hold on the text in
          here would otherwise count as a hold on the bubble and reopen the menu. */}
      <Modal open={selectingText} setOpen={setSelectingText}>
        <Col className={cn(MODAL_CLASS, 'items-stretch pb-6')}>
          <p className="text-fg-muted text-small">
            {t('messages.select_text.hint', 'Press and hold the text to select part of it.')}
          </p>
          <Content size={'sm'} content={chat.content} className="text-body! text-fg! select-text" />
        </Col>
      </Modal>
    </>
  )
}
