import {FaceSmileIcon} from '@heroicons/react/24/outline'
import {CheckIcon, CodeBracketIcon, LinkIcon, PhotoIcon, XMarkIcon} from '@heroicons/react/24/solid'
import {Editor, useEditorState} from '@tiptap/react'
import {getUrl} from 'common/util/parse'
import {Bold, Heading, Heading1, Heading2, Italic, List, ListOrdered, Quote} from 'lucide-react'
import {MouseEventHandler, useState} from 'react'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {FileUploadButton} from '../buttons/file-upload-button'
import {LoadingIndicator} from '../widgets/loading-indicator'
import {Tooltip} from '../widgets/tooltip'
import {EmbedModal} from './embed-modal'
import {EMOJI_ENABLED} from './emoji/emoji-enabled'
import type {UploadMutation} from './upload-extension'

/* Toolbar, with buttons for images and embeds */
export function StickyFormatMenu(props: {
  editor: Editor | null
  hideEmbed?: boolean
  /** also show block-level formatting (headings, lists, quote) — for long-form fields like the bio */
  full?: boolean
  /**
   * Bold, italic and quote only, before the image button: the row under the chat composer
   * (`TextEditor`'s `inlineToolbar`). A message has no use for headings, and lists and links write
   * themselves there ("- ", a pasted address).
   */
  basic?: boolean
  /**
   * Drawn beside the text rather than under it (`TextEditor`'s `inlineToolbar`, on a touch device
   * while the field is without focus): no hairline or fill of its own, and as tall as a one-line
   * field so its buttons centre on that line.
   */
  inline?: boolean
  children?: React.ReactNode
}) {
  const {editor, hideEmbed, full, basic, inline, children} = props
  const upload = editor?.storage.upload.mutation
  const t = useT()

  const [iframeOpen, setIframeOpen] = useState(false)

  return (
    // Two rows, so that only the format buttons scroll: `children` (a composer's send button, the
    // bio's Save and Cancel) stay pinned at the right end, and the buttons scroll up to them, never
    // under them.
    <Row
      className={cn(
        'text-fg-muted shrink-0 items-center px-1',
        // 46px: with the field's 1px border above and below, the box stays at the 48px of a
        // one-line field.
        inline ? 'h-11.5 gap-0.5 pr-1.5' : 'h-9 border-t border-line bg-surface',
        // The chat composer's row starts on the draft's left edge: the bold icon 16px in, under the
        // first letter of the text, as the send button ends 16px from the right. It also keeps the
        // first button's keyboard ring off the field's rounded corner.
        basic && !inline && 'pl-2',
      )}
    >
      <Row className="scrollbar-hide h-full min-w-0 flex-1 items-center overflow-x-auto">
        {(full || basic) && <FormatButtons editor={editor} basic={basic && !full} />}
        <UploadButton
          key={'upload-button'}
          upload={upload}
          inline={inline}
          evenPadding={basic && !full}
        />
        {!hideEmbed && (
          <ToolbarButton
            key={'embed-button'}
            label={t('sticky_format_menu.add_embed', 'Add embed')}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
              e.stopPropagation()
              e.preventDefault()
              setIframeOpen(true)
            }}
          >
            <CodeBracketIcon className="size-icon" aria-hidden="true" />
          </ToolbarButton>
        )}
        {EMOJI_ENABLED && (
          <ToolbarButton
            key={'emoji-button'}
            label={t('sticky_format_menu.add_emoji', 'Add emoji')}
            onClick={() => insertEmoji(editor)}
          >
            <FaceSmileIcon className="size-icon" />
          </ToolbarButton>
        )}

        <EmbedModal editor={editor} open={iframeOpen} setOpen={setIframeOpen} />
      </Row>
      {children}
    </Row>
  )
}

/**
 * Bold/italic, headings, lists, quote and link.
 *
 * Block commands (headings, lists, quote) *have* to live here: they act on an empty selection, and the
 * bubble menu only exists once text is selected. Marks are here too even though the bubble menu also
 * offers them, and that duplication is deliberate — the bar is the discoverable surface (a user who
 * never selects text otherwise never learns the field is rich text, and a bar showing lists but no bold
 * reads as "no bold here"), and on touch it is the reliable one, since the bubble menu collides with
 * iOS's own selection callout. The bubble stays as the fast path when the hand is already on the
 * selection.
 *
 * Deliberately omitted: underline, which on the web reads as a broken link — and dropping it plus
 * folding H1/H2 into one cycling button is what keeps the row inside a 320px screen without scrolling.
 */
function FormatButtons(props: {editor: Editor | null; basic?: boolean}) {
  const {editor, basic} = props
  const t = useT()

  const [url, setUrl] = useState<string | null>(null)

  // The editor doesn't re-render this component per transaction (see editor.tsx), so subscribe to
  // just the active marks/blocks. Only this row re-renders when the cursor moves between them.
  const active = useEditorState({
    editor,
    selector: ({editor}) =>
      editor
        ? {
            bold: editor.isActive('bold'),
            italic: editor.isActive('italic'),
            h1: editor.isActive('heading', {level: 1}),
            h2: editor.isActive('heading', {level: 2}),
            bulletList: editor.isActive('bulletList'),
            orderedList: editor.isActive('orderedList'),
            blockquote: editor.isActive('blockquote'),
            link: editor.isActive('link'),
          }
        : null,
  })

  if (!editor || !active) return null

  // `simple` editors (size 'sm' — chat, comments) are built without the heading node.
  const hasHeadings = !!editor.schema.nodes.heading

  /** One button for both levels: H1 → H2 → back to body text. */
  const cycleHeading = () => {
    const chain = editor.chain().focus()
    if (active.h1) chain.toggleHeading({level: 2}).run()
    else if (active.h2) chain.setParagraph().run()
    else chain.toggleHeading({level: 1}).run()
  }

  const setLink = () => {
    const href = url && getUrl(url)
    if (!href) return
    // With text selected, mark it. With none (the whole point of having this in the bar), there is
    // nothing to mark, so insert the URL itself as the link text.
    if (editor.state.selection.empty) {
      editor
        .chain()
        .focus()
        .insertContent({type: 'text', text: href, marks: [{type: 'link', attrs: {href}}]})
        .run()
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({href}).run()
    }
  }

  if (url !== null) {
    return (
      <Row className="min-w-0 grow items-center gap-1 pl-2">
        <input
          type="text"
          inputMode="url"
          autoFocus
          className="text-fg h-6 min-w-0 grow border-0 bg-transparent p-0 text-small shadow-none! ring-0!"
          placeholder={t('sticky_format_menu.link_placeholder', 'Type or paste a link')}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              setLink()
              setUrl(null)
            } else if (e.key === 'Escape') {
              setUrl(null)
              editor.commands.focus()
            }
          }}
        />
        <ToolbarButton
          label={t('sticky_format_menu.apply_link', 'Apply link')}
          onClick={() => (setLink(), setUrl(null))}
        >
          <CheckIcon className="size-icon" aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label={t('sticky_format_menu.cancel_link', 'Cancel')}
          onClick={() => (setUrl(null), editor.commands.focus())}
        >
          <XMarkIcon className="size-icon" aria-hidden="true" />
        </ToolbarButton>
      </Row>
    )
  }

  return (
    <>
      <ToolbarButton
        label={t('sticky_format_menu.bold', 'Bold')}
        noTapLabel={basic}
        isActive={active.bold}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="size-icon" aria-hidden="true" />
      </ToolbarButton>
      <ToolbarButton
        label={t('sticky_format_menu.italic', 'Italic')}
        noTapLabel={basic}
        isActive={active.italic}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="size-icon" aria-hidden="true" />
      </ToolbarButton>
      {!basic && <Divider />}
      {!basic && hasHeadings && (
        <ToolbarButton
          label={t('sticky_format_menu.heading', 'Heading')}
          isActive={active.h1 || active.h2}
          onClick={cycleHeading}
        >
          {/* Icon reflects the level you are currently in, so the cycle is legible. */}
          {active.h1 ? (
            <Heading1 className="size-icon" aria-hidden="true" />
          ) : active.h2 ? (
            <Heading2 className="size-icon" aria-hidden="true" />
          ) : (
            <Heading className="size-icon" aria-hidden="true" />
          )}
        </ToolbarButton>
      )}
      {!basic && (
        <>
          <ToolbarButton
            label={t('sticky_format_menu.bullet_list', 'Bulleted list')}
            isActive={active.bulletList}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List className="size-icon" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label={t('sticky_format_menu.ordered_list', 'Numbered list')}
            isActive={active.orderedList}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="size-icon" aria-hidden="true" />
          </ToolbarButton>
        </>
      )}
      <ToolbarButton
        label={t('sticky_format_menu.quote', 'Quote')}
        noTapLabel={basic}
        isActive={active.blockquote}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <Quote className="size-icon" aria-hidden="true" />
      </ToolbarButton>
      {!basic && (
        <ToolbarButton
          label={t('sticky_format_menu.link', 'Link')}
          isActive={active.link}
          onClick={() => (active.link ? editor.chain().focus().unsetLink().run() : setUrl(''))}
        >
          <LinkIcon className="size-icon" aria-hidden="true" />
        </ToolbarButton>
      )}
      <Divider />
    </>
  )
}

const Divider = () => <div className="bg-surface-sunken mx-1 h-5 w-px shrink-0" />

function UploadButton(props: {upload: UploadMutation; inline?: boolean; evenPadding?: boolean}) {
  const {upload, inline, evenPadding} = props
  const t = useT()

  return (
    <Tooltip
      text={t('sticky_format_menu.upload_image', 'Upload photo or video')}
      className="flex shrink-0 items-stretch"
      placement="bottom"
    >
      <FileUploadButton
        onFiles={(files) => upload?.mutate(files)}
        className={cn(
          'hover:text-fg-muted disabled:text-fg-subtle active:text-fg text-fg-subtle relative flex rounded-full py-1 transition-colors',
          // The keyboard ring inside the button, as on the format buttons (`ToolbarButton`).
          'focus-visible:-outline-offset-2',
          // Beside the send button there is no row edge to keep clear of, so the even padding of a
          // toolbar button. The same after the format buttons of the chat composer's row
          // (`evenPadding`): the wider padding is for the button that starts the row.
          inline || evenPadding ? 'px-2' : 'px-3 pl-4',
        )}
      >
        <Row className={'items-center justify-start gap-2'}>
          <PhotoIcon className="size-icon" aria-hidden="true" />
          {upload?.isLoading && (
            <LoadingIndicator
              className="absolute bottom-0 left-0 right-0 top-0"
              spinnerClassName="size-icon-lg! border-2!"
            />
          )}
        </Row>
      </FileUploadButton>
    </Tooltip>
  )
}

function ToolbarButton(props: {
  label: string
  onClick: MouseEventHandler
  isActive?: boolean
  /**
   * A tap presses the button without opening its label, and a click closes the label that hover
   * opened (`Tooltip`'s `noTap` and `closeOnPress`). For the chat composer's row: the label opened
   * over the line being written and stayed there, until a tap somewhere else on a touch screen and
   * until the pointer moved with a mouse.
   */
  noTapLabel?: boolean
  children: React.ReactNode
}) {
  const {label, onClick, isActive, noTapLabel, children} = props

  return (
    <Tooltip
      text={label}
      className="flex shrink-0 items-stretch"
      placement="bottom"
      noTap={noTapLabel}
      closeOnPress={noTapLabel}
    >
      <button
        type="button"
        // The button holds an icon alone, and the tooltip names it only while it is open.
        aria-label={label}
        onClick={onClick}
        // Keep the caret in the document: without this the mousedown blurs the editor, which both
        // loses the selection the command applies to and fires the editor's onBlur (a bio save).
        onMouseDown={(e) => e.preventDefault()}
        aria-pressed={isActive}
        className={cn(
          // A pill, as every toggle is: the fill of a button that is on shows its shape (it did not
          // while that fill was the row's own colour, and the corners were `rounded-detail`).
          'active:text-fg disabled:text-fg-subtle flex rounded-full px-2 py-1 transition-colors',
          // The keyboard ring inside the button: drawn outside it, 4px out, it ran into the field's
          // border under the row and was cut by the field's rounded corner.
          'focus-visible:-outline-offset-2',
          // On: full ink on a fill that shows on the row (it was `bg-surface`, the row's own
          // colour), and hover leaves both alone. The hover colour was on every button, the one
          // that is on included, which it made lighter: the pointer resting on Bold after a click
          // showed it as off.
          isActive ? 'text-fg bg-surface-sunken' : 'text-fg-subtle hover:text-fg-muted',
        )}
      >
        {children}
      </button>
    </Tooltip>
  )
}

/** insert a colon, and a space if necessary, to bring up emoji selector */
const insertEmoji = (editor: Editor | null) => {
  if (!editor) return

  const textBefore = editor.view.state.selection.$from.nodeBefore?.text
  const addSpace = textBefore && !textBefore.endsWith(' ')

  editor
    .chain()
    .focus()
    .createParagraphNear()
    .insertContent(addSpace ? ' :' : ':')
    .run()
}
