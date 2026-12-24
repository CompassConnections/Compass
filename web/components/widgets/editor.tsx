import CharacterCount from '@tiptap/extension-character-count'
import {Link} from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import Table from '@tiptap/extension-table'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TableRow from '@tiptap/extension-table-row'
import Underline from '@tiptap/extension-underline'
import {TextSelection} from '@tiptap/pm/state'
import type {Content, JSONContent} from '@tiptap/react'
import {Editor, EditorContent, Extensions, mergeAttributes, useEditor} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {richTextToString} from 'common/util/parse'
import {isOwnMediaSrc} from 'common/util/rich-text-media'
import Iframe from 'common/util/tiptap-iframe'
import {debounce} from 'lodash'
import {
  createElement,
  ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {CustomLink} from 'web/components/links'
import {MediaModal} from 'web/components/media-modal'
import {fieldBox, fieldFocusWithin, fieldMaxHeight} from 'web/components/widgets/form-field'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {cn} from 'web/lib/util/cn'
import {safeLocalStorage} from 'web/lib/util/local'

import {DEFAULT_PROTOCOL, SyncAutolink} from '../editor/autolink'
import {EMOJI_ENABLED} from '../editor/emoji/emoji-enabled'
import {EmojiExtension} from '../editor/emoji/emoji-extension'
import {FloatingFormatMenu} from '../editor/floating-format-menu'
import {FootnoteBackLink, FootnoteRef} from '../editor/footnote-link'
import {
  buildFootnoteIndex,
  footnoteDefId,
  footnoteDefinitionPrefix,
  FootnoteIndex,
  footnoteLabelOf,
  isGoogleCommentAnchor,
} from '../editor/footnotes'
import {BasicImage, DisplayImage} from '../editor/image'
import {nodeViewMiddleware} from '../editor/nodeview-middleware'
import {limitPastedSlice} from '../editor/paste-limit'
import {markdownPasteHtml} from '../editor/paste-markdown'
import {dropForeignMedia} from '../editor/paste-own-media'
import {StickyFormatMenu} from '../editor/sticky-format-menu'
import {Upload, useUploadMutation} from '../editor/upload-extension'
import {DisplayMention} from '../editor/user-mention/mention-extension'
import {BasicVideo, DisplayVideo} from '../editor/video'
import {Linkify} from './linkify'
import {linkClass} from './site-link'
import {VideoThumbnail} from './video-thumbnail'

const DisplayLink = Link.extend({
  renderHTML({HTMLAttributes}) {
    HTMLAttributes.target = HTMLAttributes.href.includes('manifold.markets') ? '_self' : '_blank'
    delete HTMLAttributes.class // only use our classes (don't duplicate on paste)
    return ['a', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },
}).configure({
  openOnClick: false, // stop link opening twice (browser still opens)
  defaultProtocol: DEFAULT_PROTOCOL,
  HTMLAttributes: {
    rel: 'noopener ugc',
    class: linkClass,
  },
})

const editorExtensions = (simple = false): Extensions =>
  nodeViewMiddleware([
    StarterKit.configure({
      heading: simple ? false : {levels: [1, 2, 3]},
      horizontalRule: simple ? false : {},
    }),
    simple ? DisplayImage : BasicImage,
    simple ? DisplayVideo : BasicVideo,
    ...(EMOJI_ENABLED ? [EmojiExtension] : []),
    DisplayLink,
    SyncAutolink,
    DisplayMention,
    Iframe,
    Upload,
    Table.configure({resizable: false}),
    TableRow,
    TableCell,
    TableHeader,
    Underline,
  ])

/** Wrapper class on every image node — the hook the side-by-side rules below select on. */
export const IMAGE_NODE_CLASS = 'image'

/**
 * Every image gets the same height — a fraction of the viewport, so a picture is never so tall it
 * pushes the text off screen — and keeps its natural width at that height. The nodes are inline
 * blocks, so a run of images uploaded together fills the first line with as many as fit side by
 * side and wraps the rest onto the next line, the way a line of text does. Nothing is cropped and
 * nothing is stretched: a wide banner simply takes more of the line than a portrait photo.
 *
 * A run only flows this way when the images are adjacent siblings — a paragraph between two of them
 * still breaks the line (see the batch insert in `upload-extension`).
 *
 * The same rules serve the editor and the read-only renderer, so what you type is what gets shown.
 * In the editor there is one more element to flatten: tiptap wraps every React node view in its own
 * `div.react-renderer.node-image`, and that div being block-level is enough to put each image on its
 * own line no matter how the `.image` wrapper inside it is displayed.
 */
const imageRunClass = (size: 'sm' | 'md' | 'lg', chat?: boolean) =>
  cn(
    '[&_.node-image]:my-0 [&_.node-image]:inline-block [&_.node-image]:align-top',
    '[&_.image]:my-0 [&_.image]:mb-1 [&_.image]:mr-1 [&_.image]:inline-block [&_.image]:align-top',
    '[&_.image>button]:cursor-pointer',
    '[&_.image_img]:my-0 [&_.image_img]:w-auto [&_.image_img]:max-w-full',
    '[&_.image_img]:object-contain',
    // The one place the height is set. Chat bubbles are narrow, so their images run shorter.
    chat ? chatMediaClass : size === 'sm' ? '[&_.image_img]:h-[15vh]' : '[&_.image_img]:h-[30vh]',
  )

/**
 * Pictures and videos inside a chat bubble that also holds text: those between its paragraphs (a
 * message of pictures or videos only has no bubble at all, and those at the start or the end of a
 * message with text go above or under its bubble: `MessagePictures`). Chat messages only; the composer and
 * every other `Content` keep the run above.
 *
 * - A maximum height, not a fixed one: a picture keeps its natural size up to 20rem tall and the
 *   bubble's width, and one wide enough to reach the bubble's edge scales down whole instead of
 *   keeping its height with `object-contain` bands either side. The picture, not a short caption,
 *   sets the bubble's width.
 * - `rounded-detail` with a hairline: the bubble's 1rem radius less its 0.75rem side padding, so the
 *   two corners run parallel, and an edge for a dark screenshot on your dark bubble (where
 *   `border-line` is the band's light hairline) or a light one on theirs.
 * - Even padding: 0.25rem above and below each picture on top of the bubble's 0.5rem, so a picture
 *   sits 0.75rem from every edge, like the text does (padding plus half its leading). The button is a
 *   block so it no longer rests on a text baseline, whose descender added half a line under every
 *   picture; and an empty paragraph left at the end of an older message is not drawn.
 */
const chatMediaClass = cn(
  '[&_.image]:my-1 [&_.image]:mr-1 [&_.image:not(:has(+.image))]:mr-0',
  '[&_.image>button]:block',
  '[&_.image_img]:h-auto [&_.image_img]:max-h-80',
  '[&_.image_img]:rounded-detail [&_.image_img]:border [&_.image_img]:border-line',
  // A video beside text keeps its size; it takes the pictures' frame, spacing and block button,
  // and drops the typography plugin's own video margins (1.7em above and below).
  '[&_button:has(>video)]:block [&_button:has(>video)]:my-1',
  '[&_video]:my-0 [&_video]:rounded-detail [&_video]:border [&_video]:border-line',
  '[&>p:empty:last-child]:hidden',
)

const proseClass = (size: 'sm' | 'md' | 'lg', chat?: boolean) =>
  cn(
    'prose dark:prose-invert max-w-none leading-relaxed',
    'prose-a:text-accent-fg prose-a:no-underline',
    // `prose-base`, not `text-md` — the latter is not a Tailwind class and silently did nothing.
    // Sizing here has to go through the typography size modifiers: the plugin sets font-size on this
    // element itself, so a `text-*` class collides with it at equal specificity.
    size === 'sm' ? 'prose-sm' : 'prose-base',
    size !== 'lg' && 'prose-p:my-0 prose-ul:my-0 prose-ol:my-0 prose-li:my-0',
    // ...but keep a gap between consecutive paragraphs, else multi-paragraph content
    // (e.g. pasted text) collapses into what reads as single line breaks.
    // 0.75rem: unmistakably more than a line break (0), still tighter than the full blank line a
    // double Shift+Enter used to render as.
    size !== 'lg' && '[&_p+p]:mt-3',
    'prose-li:[&>p]:my-0',
    // Headings sit a notch below full contrast: `ink-900` renders near-white in dark mode, which
    // read as harsh against the body text around it.
    'prose-h1:text-fg prose-h2:text-fg prose-h3:text-fg',
    'prose-strong:font-bold prose-strong:text-fg-muted',
    // The quote is body-coloured: the plugin would otherwise give it its own grey.
    'text-fg-muted prose-blockquote:text-fg-muted',
    'break-anywhere',
    imageRunClass(size, chat),
  )

export const getEditorLocalStorageKey = (key: string) => `text ${key}`

/** Whether the paste was made with Shift held. ProseMirror tracks it, but doesn't declare it. */
type PasteModifiers = {input?: {shiftKey?: boolean}}

export function useTextEditor(props: {
  placeholder?: string
  max?: number
  defaultValue?: Content
  size?: 'sm' | 'md' | 'lg'
  key?: string // unique key for autosave. If set, plz call `editor.commands.clearContent(true)` on submit to clear autosave
  extensions?: Extensions
  className?: string
  onChange?: () => void
  nRowsMin?: number
  /**
   * Subfolder of the uploader's own `user-images/<uid>/` that pasted and dropped media lands in —
   * `messages` for the chat composers. Unset, it goes straight into the uid folder, which is where
   * bio and comment media stays.
   */
  uploadFolder?: string
}) {
  const {placeholder, className, max, defaultValue, size = 'md', key, onChange, nRowsMin} = props
  const simple = size === 'sm'
  const minRows = nRowsMin ?? (simple ? 2 : 3)

  // Read through a ref so a placeholder that changes after the editor is built (the chat's "Reply to
  // {name}", known only once the other member has loaded) still shows: the extension is configured
  // once, at creation.
  const placeholderRef = useRef(placeholder)
  placeholderRef.current = placeholder

  const [content, setContent] = usePersistentLocalState<JSONContent | undefined>(
    undefined,
    getEditorLocalStorageKey(key ?? ''),
  )

  const save = useCallback(
    debounce((newContent: JSONContent) => {
      const oldText = richTextToString(content)
      const newText = richTextToString(newContent)
      if (oldText.length === 0 && newText.length === 0) {
        safeLocalStorage?.removeItem(getEditorLocalStorageKey(key ?? ''))
      } else {
        setContent(newContent)
      }
    }, 500),
    [],
  )

  const getEditorProps = () => ({
    attributes: {
      class: cn(
        proseClass(size),
        // Typed text in the ink colour, as in every other field. (`proseClass` is shared with the
        // read-only rendering, which is one step quieter.)
        'text-fg outline-hidden py-[.5em] px-4',
        'prose-img:select-auto',
        // Image sizing and the side-by-side flow come from `proseClass` above, so the editor and the
        // read-only rendering can't drift apart.
        '[&_.ProseMirror-selectednode]:outline-dotted **:outline-focus', // selected img, embeds
        'dark:[&_.ProseMirror-gapcursor]:after:border-white', // gap cursor
        className,
      ),
      style: `min-height: ${1 + 1.625 * minRows}em`, // 1em padding + 1.625 lines per row
    },
  })

  const editor = useEditor({
    editorProps: {
      ...getEditorProps(),
      handleDOMEvents: {},
      transformPastedHTML: (html) => html,
    },
    immediatelyRender: false,
    // Don't re-render the whole host component on every transaction. Otherwise every keystroke
    // re-renders whatever renders this editor — on the messages page that's the entire conversation
    // (all ChatMessageItems), which is what made typing lag. Components that display editor-derived
    // state (send-button enabled-ness, char counts, the format menu's active marks) subscribe to just
    // what they need via `useEditorState` instead, so only those tiny components re-render.
    shouldRerenderOnTransaction: false,
    onUpdate: ({editor}) => {
      if (key) {
        save(editor.getJSON())
      }
      onChange?.()
    },
    onTransaction({transaction, editor}) {
      const {selection} = transaction
      // If CellSelection sneaks through, convert to TextSelection
      if ('$anchorCell' in selection) {
        const {$anchorCell} = selection as any
        const tr = editor.state.tr.setSelection(
          TextSelection.create(editor.state.doc, $anchorCell.pos),
        )
        editor.view.dispatch(tr)
      }
    },
    extensions: [
      ...editorExtensions(simple),
      Placeholder.configure({
        placeholder: () => placeholderRef.current ?? '',
        emptyEditorClass:
          'before:content-[attr(data-placeholder)] before:text-fg-subtle before:float-left before:h-0 cursor-text',
      }),
      CharacterCount.configure({limit: max}),
      ...(props.extensions ?? []),
    ],
    content: defaultValue ?? (key && content ? content : ''),
  })

  useEffect(() => {
    // Using a dep array in the useEditor hook doesn't work, so we have to use a useEffect
    editor?.setOptions({
      editorProps: getEditorProps(),
    })
  }, [className])

  useEffect(() => {
    // An empty transaction, so the placeholder decoration is drawn again with the new text. Not a
    // change to the draft: nothing is saved and nothing goes into the undo history.
    if (!editor || editor.isDestroyed) return
    editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false))
  }, [placeholder, editor])

  const upload = useUploadMutation(editor, props.uploadFolder)
  if (!editor) return null
  editor.storage.upload.mutation = upload

  editor.setOptions({
    editorProps: {
      handlePaste(view, event) {
        const mediaFiles = getMediaFiles(event.clipboardData)
        if (mediaFiles.length) {
          event.preventDefault()
          upload.mutate(mediaFiles)
          return true // Prevent image in text/html from getting pasted again
        }

        // Shift+paste is the "give it to me literally" gesture; don't read Markdown into it.
        const literal = (view as unknown as PasteModifiers).input?.shiftKey
        const markdown = literal ? null : markdownPasteHtml(event.clipboardData)
        if (markdown) {
          event.preventDefault()
          // Back through the editor's own paste pipeline, so this stays a paste as far as the rest
          // of it is concerned: `transformPasted` still applies `max`, and the linkify-on-paste
          // plugin still sees it. Called without an event, so this handler no-ops on the way round.
          view.pasteHTML(markdown)
          return true
        }

        // Otherwise, use default paste handler: it parses `text/html` off the clipboard, so bullet
        // and numbered lists, headings, bold/italic, links and tables survive the trip. `max` is
        // enforced on the parsed slice in `transformPasted` below rather than by cropping the
        // clipboard's plain text, which is what used to flatten every paste into unformatted text.
      },
      // Pictures and videos hosted elsewhere are left out of a paste (`dropForeignMedia`), before
      // the count: what is dropped takes none of `max`.
      transformPasted: (pasted) => {
        const slice = dropForeignMedia(pasted)
        return max ? limitPastedSlice(editor, slice, max) : slice
      },
      handleDrop(_view, event, _slice, moved) {
        // if dragged from outside
        if (!moved) {
          event.preventDefault()
          upload.mutate(getMediaFiles(event.dataTransfer))
        }
      },
    },
  })

  return editor
}

const getMediaFiles = (data: DataTransfer | null) =>
  Array.from(data?.files ?? []).filter(
    (file) => file.type.startsWith('image') || file.type.startsWith('video'),
  )

/** Breathing room left below the format toolbar when we scroll it back into view. */
const TOOLBAR_VIEWPORT_GAP = 16

/** Same, between the caret's line and the edges of the editor's scroll box. */
const CARET_VIEWPORT_GAP = 8

/**
 * Whether the device puts a keyboard over the bottom of the screen. Proxied by the pointer being
 * coarse, which is what the platform reports for phones, tablets and the native shells' WebViews.
 */
const hasOnScreenKeyboard = () => window.matchMedia?.('(pointer: coarse)').matches ?? false

/**
 * The lowest y coordinate that is actually *visible*, which is not the same as the viewport bottom.
 *
 * On mobile the bottom nav bar is `fixed inset-x-0 bottom-0 z-50`, so it sits on top of the page —
 * scrolling something to `innerHeight - gap` parks it underneath the nav, which is exactly as hidden
 * as being off-screen. Measuring the obstruction rather than hardcoding its height keeps this correct
 * on the pages that render no bottom nav (signup), across the `lg` breakpoint where it disappears, and
 * over the safe-area inset on notched devices.
 *
 * `nav` covers the bottom bar; `[data-bottom-overlay]` is an opt-in for any other fixed bottom
 * furniture that gets added later. Both are cheap to query on each keystroke.
 */
function getUsableViewportBottom(): number {
  const vv = window.visualViewport
  // `+ offsetTop` because element rects are measured from the *layout* viewport's origin, while a
  // browser that cannot scroll the document any further reveals the caret by panning the visual
  // viewport down inside it. Without the pan the comparison below is off by exactly that much.
  const viewportBottom = vv ? vv.height + vv.offsetTop : window.innerHeight
  let usable = viewportBottom
  document.querySelectorAll<HTMLElement>('nav, [data-bottom-overlay]').forEach((el) => {
    if (getComputedStyle(el).position !== 'fixed') return
    const r = el.getBoundingClientRect()
    if (r.height === 0 || r.width === 0) return // `lg:hidden` etc.
    // Anchored to the bottom edge and covering it.
    if (r.bottom >= viewportBottom - 2 && r.top < usable) usable = r.top
  })
  return usable
}

/**
 * Nearest ancestor that actually scrolls vertically, or null when the page itself is the scroller.
 *
 * Needed because this editor is used both inline on a page and inside a modal, and a modal is its own
 * scroll container with the page behind it locked — so scrolling the window there does nothing at all.
 * The editor's own content area is a *sibling* of the toolbar, not an ancestor, so it is never picked
 * up by this walk.
 */
function getScrollParent(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null
  while (node && node !== document.body && node !== document.documentElement) {
    const {overflowY} = getComputedStyle(node)
    const scrolls = overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay'
    if (scrolls && node.scrollHeight > node.clientHeight) return node
    node = node.parentElement
  }
  return null
}

export function TextEditor(props: {
  editor: Editor | null
  hideEmbed?: boolean // hide toolbar
  /**
   * `minimal` (default) — media buttons only; formatting lives in the bubble menu on selection.
   * Right for chat and comments, where the composer should stay small and rich text is rare.
   * `full` — also show block formatting (headings, lists, quote), for long-form fields like the bio.
   */
  toolbar?: 'minimal' | 'full'
  // additional toolbar buttons. As a function it is told whether the toolbar is drawn beside the
  // text just now (`inlineToolbar`, while the field is without focus), for buttons that are sized
  // differently there.
  children?: ReactNode | ((inline: boolean) => ReactNode)
  className?: string
  onBlur?: () => void
  onChange?: () => void
  maxHeight?: string
  /**
   * Stop a scroll that reaches the end of the content box from chaining out to whatever is behind it.
   * For the chat composer, where the thing behind it is the conversation and dragging the composer
   * must not drag the transcript with it. Off everywhere else: on a normal page it means a wheel with
   * the pointer over the box scrolls nothing at all once the box is at its end (and, in Chrome, even
   * when the box is too short to scroll), which reads as the page being stuck.
   */
  overscrollContain?: boolean
  /**
   * The chat composer's toolbar: a row under the text, as in a comment box, with bold, italic and
   * quote before the image button (`StickyFormatMenu`'s `basic`).
   *
   * On a touch device, where the keyboard takes half the screen, that is only while the field has
   * focus. Without focus it is one 48px line, like an input: the draft cut to its first line with
   * an ellipsis, and the toolbar (image button, the caller's send button) on the right of it. Pair
   * with `nRowsMin: 1`. So the composer takes as little of the conversation's height as it can
   * while the conversation is being read; the bio and comment boxes keep their row throughout.
   */
  inlineToolbar?: boolean
}) {
  const {
    editor,
    hideEmbed,
    toolbar = 'minimal',
    children,
    className,
    onBlur,
    onChange,
    // The content area scrolls internally once it hits this; below it, the box just grows. At the
    // previous 69vh the box could become two-thirds of the viewport tall before anything scrolled,
    // which pushed the format toolbar (image / embed / emoji) off the bottom of the screen as soon as
    // you typed a few lines — the toolbar sits *after* the content in flow, so its position is
    // whatever the content height puts it at. Capping lower means new lines scroll within the box
    // instead of growing it, and the toolbar stays a fixed ~32px below wherever you are typing.
    // `vh` tracks the *layout* viewport, which the on-screen keyboard does not shrink, so a `60vh`
    // box could be taller than everything still visible once the keyboard was up — the bio is the
    // case that bites, since it is long enough to actually reach the cap. `--vvh` is the visible
    // height (see useVisualViewportVars), so the box always fits above the keyboard and the
    // overflow scrolls inside it instead.
    // The class itself is `fieldMaxHeight`, shared with the long plain textareas (`LongTextarea`).
    maxHeight = fieldMaxHeight,
    overscrollContain,
    inlineToolbar,
  } = props

  const toolbarRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  /**
   * With `inlineToolbar`, whether focus is in the field: the caret in the text, or a toolbar button
   * reached with Tab. On a touch device the toolbar is beside the text without it and a row under
   * the text with it.
   *
   * Where the toolbar goes depended on the draft before, not on focus: beside a one-line draft, and
   * from the second line on in a row of its own under the text (beside a multi-line draft it was a
   * column the whole height of the box, which on a phone took a third of the width from every line).
   * That row held two buttons at its right end and nothing else, so it read as an empty line at the
   * end of the draft. And any placement that follows the draft moves the buttons, or the lines, at
   * the moment a line is added, under the eyes of the person writing. Focus changes when they
   * start or stop writing, never while they write.
   */
  const [focusWithin, setFocusWithin] = useState(false)
  // Only where a keyboard comes up over the screen, which is where the room is short. With a mouse
  // the row stays under the text whether or not the field has focus: the box grows upwards, so on
  // a click into it the row arrived under the pointer, and the tooltip of whichever button landed
  // there opened over the first words typed. Before paint, so a phone never shows the row first.
  const [foldsWithoutFocus, setFoldsWithoutFocus] = useState(false)
  useLayoutEffect(() => {
    if (inlineToolbar) setFoldsWithoutFocus(hasOnScreenKeyboard())
  }, [inlineToolbar])
  const toolbarBeside = !!inlineToolbar && foldsWithoutFocus && !focusWithin
  // When the toolbar last went from beside the text to under it.
  const expandedAt = useRef(0)
  // Whether a mouse button is held, or a tap is being turned into its mouse events.
  const mouseDown = useRef(false)
  useEffect(() => {
    if (!inlineToolbar) return
    const down = () => (mouseDown.current = true)
    const up = () => (mouseDown.current = false)
    window.addEventListener('mousedown', down, true)
    window.addEventListener('mouseup', up, true)
    return () => {
      window.removeEventListener('mousedown', down, true)
      window.removeEventListener('mouseup', up, true)
    }
  }, [inlineToolbar])

  const enterField = () => {
    if (toolbarBeside) expandedAt.current = Date.now()
    setFocusWithin(true)
  }
  /**
   * The box is shorter without focus (one line, no row under it), and it sits under the
   * conversation, which moves down by the difference when it is scrolled to its end. A press on a
   * link or a button of the conversation is what takes focus away, so folding at once moved that
   * link from under the pointer between the press and the release, and the click was lost. The box
   * folds when the button is released instead.
   */
  const leaveField = (root: HTMLElement) => {
    const fold = () => {
      // Focus came back in the meantime.
      if (root.contains(document.activeElement)) return
      setFocusWithin(false)
    }
    if (!mouseDown.current) return fold()
    window.addEventListener('mouseup', () => setTimeout(fold, 0), {once: true, capture: true})
  }

  /**
   * Keep what the user is looking at on screen while they type: the caret first, inside the editor's
   * own scroll box and then in the viewport, and only after that — and only on touch — the format
   * toolbar. Each step is documented at its definition below.
   *
   * Everything here scrolls by the minimum needed and does nothing when there is nothing to fix, so it
   * neither fights the reader's own scrolling nor jumps the page, and it walks whatever scrollable
   * ancestor actually exists rather than assuming the window scrolls.
   *
   * Guarded on `isFocused` so that programmatic content changes (loading an existing bio, the
   * auto-fill extraction writing its result) cannot yank the page around while the user is elsewhere.
   */
  useEffect(() => {
    if (!editor) return

    /** Viewport-relative rect of the caret, or null while its position is not rendered. */
    const getCaretRect = () => {
      // `coordsAtPos` throws when the position is not laid out yet (mid-update).
      try {
        return editor.view.coordsAtPos(editor.state.selection.head)
      } catch {
        return null
      }
    }

    /**
     * Keep the caret inside the editor's own scroll box.
     *
     * The box is capped (see `maxHeight`), so once the content outgrows the cap the caret is only
     * visible if the box is scrolled to it. Two things move it out of view: tapping into the middle of
     * a long draft — the browser scrolls the *page* to the tap, but the box keeps whatever scrollTop it
     * had, so with a bio long enough to overflow, the line you tapped can sit outside the visible slice
     * — and the keyboard opening, which shrinks the cap under a caret that was until then near the
     * bottom of the box.
     */
    const scrollCaretIntoView = () => {
      const box = contentRef.current
      if (!box || box.scrollHeight <= box.clientHeight) return
      const caret = getCaretRect()
      if (!caret) return
      const rect = box.getBoundingClientRect()
      const below = caret.bottom + CARET_VIEWPORT_GAP - rect.bottom
      const above = rect.top + CARET_VIEWPORT_GAP - caret.top
      if (below > 0) box.scrollTop += below
      else if (above > 0) box.scrollTop -= above
    }

    /**
     * Then the page, but only for the caret itself — never merely because the toolbar is out of sight.
     *
     * The browser already keeps the caret visible in the *layout* viewport; what it does not know
     * about is the on-screen keyboard and the fixed bottom nav sitting over the bottom of it, which is
     * what `getUsableViewportBottom` measures.
     */
    const scrollCaretIntoViewport = () => {
      const caret = getCaretRect()
      if (!caret) return
      const hidden = caret.bottom + CARET_VIEWPORT_GAP - getUsableViewportBottom()
      if (hidden > 0) window.scrollBy(0, hidden)
      else if (caret.top < 0) window.scrollBy(0, caret.top - CARET_VIEWPORT_GAP)
    }

    /**
     * Keep the format toolbar on screen, on touch devices only.
     *
     * Capping the content area's height is not sufficient on its own: the box grows *downwards*, so an
     * editor that starts near the bottom of the viewport pushes its toolbar past the bottom edge long
     * before the content ever reaches the height cap. The bio editor at the end of the signup form is
     * the worst case — it is the last thing on the page, so it always starts there.
     *
     * Touch only, because the thing this is fighting is the on-screen keyboard eating the bottom half
     * of the screen. With a mouse the toolbar being below the fold is just ordinary page scrolling that
     * the reader can undo — and doing it there meant every click into a long bio (a `selectionUpdate`
     * like any other) yanked the page down to reveal a toolbar nobody had asked for.
     */
    const revealToolbar = () => {
      const el = toolbarRef.current
      if (!el) return

      // Scrolling the toolbar up moves the caret up by exactly as much, so this can never spend more
      // than the room above the caret: revealing the toolbar must not hide what is being typed.
      const caret = getCaretRect()
      let allowance = caret ? Math.max(0, caret.top - CARET_VIEWPORT_GAP) : Infinity

      // Explicit rather than `scrollIntoView({block: 'nearest'})`. 'nearest' considers an element
      // that is flush with the edge to be already visible and does nothing — and in that no-op case
      // Chrome does not apply `scroll-margin` either, so the toolbar ends up hard against the bottom
      // edge with its border clipped. Computing the overshoot ourselves guarantees the gap.

      // The containing scroller first (a modal body, say). Inside a modal this is the only thing that
      // moves: the page behind it is locked, so the window branch below is a no-op there.
      const scroller = getScrollParent(el)
      if (scroller) {
        const overshoot = Math.min(
          el.getBoundingClientRect().bottom +
            TOOLBAR_VIEWPORT_GAP -
            scroller.getBoundingClientRect().bottom,
          allowance,
        )
        if (overshoot > 0) {
          scroller.scrollTop += overshoot
          allowance -= overshoot
        }
      }

      // Then the window, for the inline case — and for a modal that is itself taller than the screen.
      // Re-measure: the scroller above may already have moved it.
      const rect = el.getBoundingClientRect()
      const overshoot = Math.min(
        rect.bottom + TOOLBAR_VIEWPORT_GAP - getUsableViewportBottom(),
        allowance,
      )
      if (overshoot > 0) window.scrollBy(0, overshoot)
      else if (rect.top < 0) el.scrollIntoView({block: 'nearest'})
    }

    const measureAndScroll = () => {
      if (!editor.isFocused) return
      scrollCaretIntoView()
      scrollCaretIntoViewport()
      if (hasOnScreenKeyboard()) revealToolbar()
    }

    // Coalesce the measurement into a single animation frame. TipTap fires `update` *and*
    // `selectionUpdate` for every keystroke, and `measureAndScroll` reads layout
    // (getBoundingClientRect / getComputedStyle / a document-wide querySelectorAll), which forces a
    // synchronous reflow — so running it inline made every character pay for two full-page reflows on
    // the input's critical path, which is what made typing lag on large DOMs (e.g. a message channel).
    // Deferring to rAF collapses the bursts into at most one measurement per frame, off the keystroke
    // path, so typing stays smooth while the toolbar still gets nudged back into view.
    let frame = 0
    const keepToolbarInView = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        measureAndScroll()
      })
    }
    editor.on('update', keepToolbarInView)
    editor.on('selectionUpdate', keepToolbarInView)
    // The keyboard opening is a resize, not an edit: it shrinks both the usable viewport and the box's
    // own cap, so the toolbar and the caret have to be re-measured even though nothing was typed.
    const vv = window.visualViewport
    vv?.addEventListener('resize', keepToolbarInView)
    return () => {
      editor.off('update', keepToolbarInView)
      editor.off('selectionUpdate', keepToolbarInView)
      vv?.removeEventListener('resize', keepToolbarInView)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [editor])

  return (
    // matches input styling
    <div
      className={cn(
        // A hairline at rest and the ink outline on focus, like every other field. It was gold at
        // rest, with a focus ring that `overflow-hidden` cut off at the corners.
        // The shared field look (`form-field.ts`): same hover and focus edge as an input.
        fieldBox,
        fieldFocusWithin,
        'w-full overflow-hidden',
        // Text and toolbar side by side while the field is without focus, the draft on one line
        // (`editor-one-line`, globals.css); with focus the toolbar is the row under the text
        // (see `focusWithin`).
        toolbarBeside && 'editor-one-line flex items-end',
        className,
      )}
      onFocus={inlineToolbar ? enterField : undefined}
      onBlur={
        inlineToolbar
          ? (e) => {
              // Focus moved to a toolbar button: still in the field.
              if (e.currentTarget.contains(e.relatedTarget)) return
              // The window lost focus (another tab, the file picker the image button opens), not
              // the field: it has it again when the window does.
              if (!document.hasFocus()) return
              leaveField(e.currentTarget)
            }
          : undefined
      }
    >
      {/* Only where the bar has no formatting of its own — see FloatingFormatMenu's doc comment. */}
      {toolbar === 'minimal' && <FloatingFormatMenu editor={editor} />}
      <div
        ref={contentRef}
        className={cn(
          'overflow-auto',
          toolbarBeside && 'min-w-0 flex-1 self-stretch',
          overscrollContain && 'overscroll-contain',
          maxHeight,
        )}
      >
        <EditorContent editor={editor} onBlur={onBlur} onChange={onChange} />
      </div>

      <div
        ref={toolbarRef}
        className={cn(toolbarBeside && 'shrink-0')}
        // A press on the toolbar leaves the caret where it is. Without this, pressing the image or
        // send button took focus out of the text, the toolbar went back beside it, and the button
        // was no longer under the pointer when the press ended.
        onMouseDown={
          inlineToolbar
            ? (e) => {
                if (!(e.target as HTMLElement).closest('input, textarea')) e.preventDefault()
              }
            : undefined
        }
        // The box grows upwards when it gets focus, so the row arrives where the text was, under
        // the pointer that has just clicked it: the second click of a double click (to select a
        // word) landed on a button, the image one included. The row takes no click for the length
        // of a double click after it appears.
        onClickCapture={
          inlineToolbar
            ? (e) => {
                if (Date.now() - expandedAt.current > 400) return
                e.preventDefault()
                e.stopPropagation()
              }
            : undefined
        }
      >
        <StickyFormatMenu
          editor={editor}
          hideEmbed={hideEmbed}
          full={toolbar === 'full'}
          basic={inlineToolbar && !toolbarBeside}
          inline={toolbarBeside}
        >
          {typeof children === 'function' ? children(toolbarBeside) : children}
        </StickyFormatMenu>
      </div>
    </div>
  )
}

function RichContent(props: {
  content: JSONContent
  className?: string
  size?: 'sm' | 'md' | 'lg'
  footnotes?: boolean
  chat?: boolean
}) {
  const {className, content, size = 'md', footnotes, chat} = props
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState('')

  const jsxContent = useMemo(() => {
    try {
      return renderJSONContent(content, {
        size,
        footnotes: footnotes ? buildFootnoteIndex(content) : undefined,
        anchored: new Set(),
        onMediaClick: (url) => {
          setLightboxUrl(url)
          setLightboxOpen(true)
        },
      })
    } catch (e) {
      console.error('Error generating react', e, 'for content', content)
      return ''
    }
  }, [content, size, footnotes])

  if (!content) return null

  return (
    <>
      <div
        className={cn(
          'ProseMirror custom-link',
          className,
          proseClass(size, chat),
          String.raw`prose-p:empty:after:content-["\00a0"]`, // make empty paragraphs have height
        )}
      >
        {jsxContent}
      </div>
      <MediaModal url={lightboxUrl} open={lightboxOpen} setOpen={setLightboxOpen} />
    </>
  )
}

type RenderCtx = {
  size: 'sm' | 'md' | 'lg'
  onMediaClick?: (url: string) => void
  /** set only where footnote rendering is enabled and the document actually has footnotes */
  footnotes?: FootnoteIndex
  /** label of the footnote definition currently being rendered, if we're inside one */
  defLabel?: string
  /** labels whose first in-body reference has already claimed the anchor to scroll back to */
  anchored: Set<string>
}

function renderJSONContent(doc: JSONContent, ctx: RenderCtx): ReactNode {
  return recurse(doc, 0, ctx)
}

/**
 * A top-level node, wrapped in an anchor when it's the start of a footnote definition so the markers in the
 * body have somewhere to scroll to. Google Docs' own `#cmnt…` names ride along as aliases, which keeps
 * already-shared links like `/RichardNicholson#cmnt_ref2` pointing at the footnote they meant.
 */
function renderTopLevel(node: JSONContent, key: number, ctx: RenderCtx): ReactNode {
  const label = ctx.footnotes?.definitionAt.get(key)
  if (!label) return recurse(node, key, ctx)

  const footnote = ctx.footnotes?.byLabel[label]
  return (
    <div key={key} id={footnoteDefId(label)} className="scroll-mt-24 rounded-detail">
      {footnote?.aliases.map((alias) => (
        <span key={alias} id={alias} className="block scroll-mt-24" />
      ))}
      {recurse(node, key, {...ctx, defLabel: label})}
    </div>
  )
}

function recurse(node: JSONContent, key: number, ctx: RenderCtx): ReactNode {
  // Top-level children are handled separately so footnote definitions can be given a scroll target.
  if (node.type === 'doc') return <>{node.content?.map((n, i) => renderTopLevel(n, i, ctx))}</>

  const children = node.content?.map((n, i) => recurse(n, i, ctx))

  switch (node.type) {
    case 'paragraph':
      return <p key={key}>{children}</p>
    case 'heading':
      return createElement(`h${node.attrs?.level ?? 1}`, {key}, children)
    case 'bulletList':
      return <ul key={key}>{children}</ul>
    case 'orderedList':
      return (
        <ol key={key} start={node.attrs?.start ?? 1}>
          {children}
        </ol>
      )
    case 'listItem':
      return <li key={key}>{children}</li>
    case 'blockquote':
      return <blockquote key={key}>{children}</blockquote>
    case 'codeBlock':
      return (
        <pre key={key}>
          <code>{children}</code>
        </pre>
      )
    case 'horizontalRule':
      return <hr key={key} />
    case 'hardBreak':
      return <br key={key} />
    case 'image':
      // Only a picture we host (`isOwnMediaSrc`): one on its author's own server would be requested
      // by every reader's browser, which tells its author their IP address and when they read this.
      // Nothing is written to such a node any more (`contentSchema`), but text stored before that
      // can hold one, and it is not drawn.
      if (!isOwnMediaSrc(node.attrs?.src)) return null
      // The wrapper (not the button) is what `imageRunClass` matches on, so a run of images has to
      // be a run of `.image` siblings here exactly as it is in the editor. Sizing lives there too.
      return (
        <span key={key} className={IMAGE_NODE_CLASS}>
          <button
            type="button"
            onClick={() => ctx.onMediaClick?.(node.attrs?.src ?? '')}
            className="cursor-pointer"
          >
            <img
              src={node.attrs?.src}
              alt={node.attrs?.alt ?? ''}
              title={node.attrs?.title ?? undefined}
            />
          </button>
        </span>
      )
    case 'video':
      // As for a picture: the cover frame alone is a request to wherever the video is.
      if (!isOwnMediaSrc(node.attrs?.src)) return null
      return (
        <VideoThumbnail
          key={key}
          src={node.attrs?.src ?? ''}
          onClick={() => ctx.onMediaClick?.(node.attrs?.src ?? '')}
          className={ctx.size === 'sm' ? 'max-h-32' : ctx.size === 'md' ? 'max-h-64' : undefined}
        />
      )
    case 'table':
      return (
        <table key={key}>
          <tbody>{children}</tbody>
        </table>
      )
    case 'tableRow':
      return <tr key={key}>{children}</tr>
    case 'tableHeader':
      return (
        <th key={key} colSpan={node.attrs?.colspan ?? 1} rowSpan={node.attrs?.rowspan ?? 1}>
          {children}
        </th>
      )
    case 'tableCell':
      return (
        <td key={key} colSpan={node.attrs?.colspan ?? 1} rowSpan={node.attrs?.rowspan ?? 1}>
          {children}
        </td>
      )
    case 'text':
      return renderText(node.text ?? '', node.marks ?? [], key, ctx)
    default:
      return null
  }
}

/**
 * A run of text. Footnote markers (`[a]`) are swapped for interactive ones — their own link mark is
 * dropped, since it points at an anchor that didn't survive the paste.
 */
function renderText(text: string, marks: JSONContent[], key: number, ctx: RenderCtx): ReactNode {
  if (!ctx.footnotes) return applyMarks(text, marks, key)

  // The marker heading a definition, which the paste may have merged into the footnote's own text run.
  if (ctx.defLabel) {
    const prefix = footnoteDefinitionPrefix(text, ctx.defLabel)
    if (prefix)
      return (
        <span key={key}>
          <FootnoteBackLink label={ctx.defLabel} text={prefix} />
          {applyMarks(text.slice(prefix.length).trimStart(), marks, key)}
        </span>
      )
  }

  const label = footnoteLabelOf(text, ctx.footnotes)
  if (!label) return applyMarks(text, marks, key)

  const anchor = !ctx.anchored.has(label)
  ctx.anchored.add(label)
  return (
    <FootnoteRef key={key} footnote={ctx.footnotes.byLabel[label]} text={text} anchor={anchor} />
  )
}

function applyMarks(text: string, marks: JSONContent[], key: number): ReactNode {
  return marks.reduce(
    (node, mark) => {
      switch (mark.type) {
        case 'bold':
          return <strong>{node}</strong>
        case 'italic':
          return <em>{node}</em>
        case 'underline':
          return <u>{node}</u>
        case 'strike':
          return <s>{node}</s>
        case 'code':
          return <code>{node}</code>
        case 'highlight':
          return <mark>{node}</mark>
        case 'link':
          // A leftover Google Docs comment anchor points at an id that no paste preserves — render the
          // text rather than a link that goes nowhere (in a new tab, no less).
          return isGoogleCommentAnchor(mark.attrs?.href) ? (
            node
          ) : (
            <CustomLink href={mark.attrs?.href}>{node}</CustomLink>
          )
        default:
          return node
      }
    },
    (<span key={key}>{text}</span>) as ReactNode,
  )
}

// backwards compatibility: we used to store content as strings
export function Content(props: {
  content: JSONContent | string
  /** font/spacing */
  size?: 'sm' | 'md' | 'lg'
  className?: string
  /** pair up `[a]`-style markers with the footnote block at the bottom (see editor/footnotes.ts) */
  footnotes?: boolean
  /** pictures and videos as a chat message shows them (`chatMediaClass`) */
  chat?: boolean
}) {
  const {className, size = 'md', content} = props
  return typeof content === 'string' ? (
    <Linkify
      className={cn('whitespace-pre-line', proseClass(size), className)}
      text={content || ''}
    />
  ) : (
    <RichContent {...(props as any)} />
  )
}
