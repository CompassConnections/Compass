import {PaperAirplaneIcon} from '@heroicons/react/24/solid'
import {Editor, useEditorState} from '@tiptap/react'
import {MAX_COMMENT_LENGTH, ReplyToUserInfo} from 'common/comment'
import {User} from 'common/user'
import {useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import {BiRepost} from 'react-icons/bi'
import {baseButtonClasses} from 'web/components/buttons/button'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useEvent} from 'web/hooks/use-event'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'
import {safeLocalStorage} from 'web/lib/util/local'
import {promptSignIn} from 'web/lib/util/signup'

import {linkifyUrls} from '../editor/autolink'
import {Row} from '../layout/row'
import {Avatar} from '../widgets/avatar'
import {TextEditor, useTextEditor} from '../widgets/editor'
import {LoadingIndicator} from '../widgets/loading-indicator'

export function CommentInput(props: {
  replyToUserInfo?: ReplyToUserInfo
  // Reply to another comment
  parentCommentId?: string
  onSubmitComment: (editor: Editor, type: CommentType) => Promise<void>
  // unique id for autosave
  pageId: string
  className?: string
  blocked?: boolean
  placeholder?: string
  commentTypes: CommentType[]
  onClearInput?: () => void
}) {
  const {
    parentCommentId,
    replyToUserInfo,
    onSubmitComment,
    pageId,
    className,
    blocked,
    placeholder = 'Write a comment...',
    commentTypes,
    onClearInput,
  } = props
  const user = useUser()

  const key = `comment ${pageId} ${parentCommentId ?? ''}`
  const [isSubmitting, setIsSubmitting] = useState(false)

  const editor = useTextEditor({
    key,
    size: 'sm',
    max: MAX_COMMENT_LENGTH,
    placeholder,
    className: isSubmitting ? 'text-fg-subtle!' : '',
  })

  const submitComment = useEvent(async (type: CommentType) => {
    if (!editor || editor.isEmpty || isSubmitting) return
    setIsSubmitting(true)
    if (!user) {
      track('sign in to comment')
      await promptSignIn()
      setIsSubmitting(false)
      return
    }
    editor.commands.focus('end')

    try {
      await onSubmitComment?.(editor, type)
      editor.commands.clearContent(true)
      // force clear save, because it can fail if editor unrenders
      safeLocalStorage?.removeItem(`text ${key}`)
      onClearInput?.()
    } catch (e) {
      console.error(e)
      toast.error('Error submitting. Try again?')
    } finally {
      setIsSubmitting(false)
    }
  })

  if (user?.isBannedFromPosting) return <></>

  return blocked ? (
    <div className={'text-fg-subtle mb-3 text-small'}>
      You blocked the creator or they blocked you, so you can't comment.
    </div>
  ) : (
    <Row className={cn('mb-2 w-full gap-1 sm:gap-2', className)}>
      <Avatar avatarUrl={user?.avatarUrl} username={user?.username} size="sm" />
      <CommentInputTextArea
        editor={editor}
        replyTo={replyToUserInfo}
        user={user}
        submit={submitComment}
        isSubmitting={isSubmitting}
        commentTypes={commentTypes}
      />
    </Row>
  )
}

const emojiMenuActive = (view: {state: any}) => {
  const regex = /^emoji\$.*$/ // emoji$ can have random numbers following it....❤️ tiptap
  let active = false

  for (const key in view.state) {
    if (regex.test(key)) {
      active = (view.state as any)[key].active
      if (active) break
    }
  }

  return active
}

export type CommentType = 'comment' | 'repost'
export function CommentInputTextArea(props: {
  user: User | undefined | null
  replyTo?: {id: string; username: string}
  editor: Editor | null
  submit?: (type: CommentType) => void
  cancelEditing?: () => void
  isSubmitting: boolean
  submitOnEnter?: boolean
  isDisabled?: boolean
  /** Suppress the built-in send arrow so the caller can place its own send control. */
  hideSubmitButton?: boolean
  /** Passed through to TextEditor's outer shell, for callers that need a different frame. */
  className?: string
  isEditing?: boolean
  commentTypes?: CommentType[]
  maxHeight?: string
  /** Passed through to TextEditor — see its own doc comment. */
  overscrollContain?: boolean
  /**
   * The row under the text has bold, italic and quote before the image button, and on a touch
   * device the box folds while it is without focus: one line, the draft cut to it, with the image
   * and send buttons on the right of the text (TextEditor's `inlineToolbar`). Pair with
   * `nRowsMin: 1` on the editor. The chat composer only.
   */
  compact?: boolean
  /**
   * The up arrow pressed in an empty box, with no modifier key. Return true when it did something
   * (the chat composer opens the member's last message for editing), false to leave the key alone.
   */
  onArrowUpWhenEmpty?: () => boolean
}) {
  const {
    user,
    submitOnEnter,
    hideSubmitButton,
    className,
    editor,
    submit,
    isSubmitting,
    isEditing,
    replyTo,
    commentTypes = ['comment'],
    cancelEditing,
    isDisabled,
    maxHeight,
    overscrollContain,
    compact,
    onArrowUpWhenEmpty,
  } = props
  const t = useT()

  // Every way to submit from here — the enter/ctrl+enter handler below and the two buttons — goes
  // through this, so a message ending in a URL gets that URL linked whichever one you used. TipTap's
  // autolink can't do it itself: it only fires once you type a separator *after* the URL.
  const submitWithTrailingLink = useEvent((type: CommentType) => {
    if (editor) linkifyUrls(editor)
    submit?.(type)
  })

  const arrowUpWhenEmpty = useEvent(() => onArrowUpWhenEmpty?.() ?? false)

  // The editor no longer re-renders this component on every keystroke (see editor.tsx), so subscribe
  // to just the emptiness of the doc — that's all the send buttons below need to enable/disable.
  const isEmpty =
    useEditorState({
      editor,
      selector: ({editor}) => editor?.isEmpty ?? true,
    }) ?? true

  useEffect(() => {
    editor?.setEditable(!isSubmitting)
  }, [isSubmitting, editor])

  useEffect(() => {
    if (!editor) return

    // Submit on ctrl+enter or mod+enter key
    editor.setOptions({
      editorProps: {
        handleKeyDown: (view, event) => {
          if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            (!submitOnEnter ? event.ctrlKey || event.metaKey : true) &&
            // mention list is closed
            !(view.state as any).mention$.active &&
            // emoji list is closed
            !emojiMenuActive(view) &&
            !isDisabled
          ) {
            // console.log('handleKeyDown')
            submitWithTrailingLink(commentTypes[0])
            event.preventDefault()
            return true
          }
          if (
            event.key === 'ArrowUp' &&
            !event.shiftKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            // An input method showing its candidates uses the arrows to pick one.
            !event.isComposing &&
            editor.isEmpty &&
            arrowUpWhenEmpty()
          ) {
            event.preventDefault()
            return true
          }
          return false
        },
      },
    })
  }, [editor, submitWithTrailingLink, arrowUpWhenEmpty, submitOnEnter, commentTypes])

  useEffect(() => {
    if (!editor) return
    // insert at mention and focus
    if (replyTo && editor.isEmpty) {
      editor
        .chain()
        .setContent({
          type: 'mention',
          attrs: {label: replyTo.username, id: replyTo.id},
        })
        .insertContent(' ')
        .focus(undefined, {scrollIntoView: false})
        .run()
    }
  }, [replyTo, editor])

  return (
    <TextEditor
      editor={editor}
      maxHeight={maxHeight}
      overscrollContain={overscrollContain}
      className={className}
      hideEmbed
      inlineToolbar={compact}
    >
      {(inline) => (
        <Row className={''}>
          {user && !isSubmitting && submit && commentTypes.includes('repost') && (
            <Tooltip text={'Post question & comment to your followers'} className={'mt-2'}>
              <button
                disabled={isDisabled || !editor || isEmpty}
                className="text-fg-subtle hover:text-fg-muted active:bg-surface-sunken disabled:text-fg-subtle px-2 transition-colors"
                onClick={() => submitWithTrailingLink('repost')}
              >
                <BiRepost className="size-icon-lg" />
              </button>
            </Tooltip>
          )}
          {isEditing && (
            <Row
              className={cn(
                'text-fg-muted items-center justify-between gap-2 text-small',
                // Inline there is no row of its own to rule off: it is one more control beside send.
                compact ? 'px-2' : 'border-line bg-surface border-t px-3 py-2',
              )}
            >
              {/*<span>Editing message</span>*/}
              <button
                type="button"
                className="text-accent-fg hover:underline"
                onClick={cancelEditing}
              >
                {t('comment.cancel', 'Cancel')}
              </button>
            </Row>
          )}
          {/* hideSubmitButton lets a caller render its own send control outside the editor (the message
              composer does, per its design) without losing keyboard submit, which also depends on
              `submit` being passed. */}
          {!hideSubmitButton &&
            !isSubmitting &&
            !isDisabled &&
            submit &&
            commentTypes.includes('comment') && (
              <button
                data-testid="conversation-message-submit"
                aria-label={t('comment.send', 'Send')}
                className={cn(
                  // A round icon button: quiet while there is nothing to send, the primary fill once
                  // there is, so typing visibly arms it. Before, it was the same grey either way.
                  baseButtonClasses,
                  'shrink-0 p-0',
                  // The 36px control step beside a one-line field; the 28px compact step in the
                  // 36px toolbar row under a comment box, and under the chat composer unless it
                  // is folded to one line (`inline`).
                  // In the toolbar row, as far in from the right edge as the image button's icon is
                  // from the left, so the filled circle clears the field's rounded corner.
                  inline ? 'size-9' : 'ml-2 mr-3 size-7',
                  isDisabled || !editor || isEmpty
                    ? 'text-fg-subtle'
                    : 'bg-primary text-fg-on-primary hover:bg-primary-hover hover:text-fg-on-primary-hover',
                )}
                disabled={isDisabled || !editor || isEmpty}
                onClick={() => submitWithTrailingLink('comment')}
              >
                <PaperAirplaneIcon
                  className={inline ? 'size-icon-sm' : 'size-icon-xs'}
                  aria-hidden="true"
                />
              </button>
            )}

          {submit && isSubmitting && (
            <LoadingIndicator
              size={'md'}
              className={inline ? 'px-2' : 'px-4'}
              spinnerClassName="border-line-strong"
            />
          )}
        </Row>
      )}
    </TextEditor>
  )
}
