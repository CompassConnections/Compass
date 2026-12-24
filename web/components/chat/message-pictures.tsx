import type {JSONContent} from '@tiptap/core'
import {isOwnMediaSrc} from 'common/util/rich-text-media'
import {RefObject, useState} from 'react'
import {MediaModal} from 'web/components/media-modal'
import {VideoThumbnail} from 'web/components/widgets/video-thumbnail'
import {cn} from 'web/lib/util/cn'

/**
 * A message that is nothing but pictures and videos (`mediaOnlyNodes`), shown without a bubble: the
 * picture is the message. Side alone says who sent it, and the picture takes the bubble's corner shape so it
 * still reads as a message in the thread.
 *
 * Also the pictures and videos at the start or the end of a message with text (`splitEdgeMedia`),
 * above its bubble or under it (`underText`): shown the same way, as if they were the previous or the
 * next message of the run.
 *
 * One picture keeps its natural aspect ratio, up to 20rem tall and the bubble's width. Several form
 * a grid two across, each tile a cropped square (the viewer shows them whole); an odd count ends on
 * one tile across both columns, so the grid stays a rectangle. Only the grid's four outer corners
 * take the bubble's shape; inner corners get the small radius pictures have inside a bubble.
 *
 * A tap opens the viewer on that picture, and it pages through the message's other pictures. A press
 * and hold opens the message's menu instead, as it does on a bubble: the pictures are the whole
 * message, so they must be holdable (`data-holdable`), and the click that ends the hold
 * (`longPressedRef`) does not open the viewer.
 *
 * A video is a tile like any other: its cover frame with the play mark, the same size, corners and
 * hairline, and a tap plays it in the viewer. Behind a bubble it read as a framed thumbnail of a
 * message, not as the message.
 */
export function MessagePictures(props: {
  /** The message's images and videos, in order. */
  media: JSONContent[]
  isMe: boolean
  longPressedRef?: RefObject<boolean>
  /**
   * Under the text bubble of the same message: the bubble is the top of the message, so the
   * sender-side top corner stays square, like the sender-side bottom one.
   */
  underText?: boolean
  /** The top of a run's first message: the sender-side top corner is rounded, as the bubble's is. */
  startsRun?: boolean
}) {
  const {media, isMe, longPressedRef, underText, startsRun} = props
  const [openIndex, setOpenIndex] = useState<number>()
  // Only the pictures and videos we host, as in `Content`: one on the sender's own server would be
  // requested when the conversation is opened, which tells the sender the reader's IP address and
  // when they read the message. The API takes them out of a message on write and on read; this is
  // for a message that reached the page another way.
  const images = media.filter((image) => isOwnMediaSrc(image.attrs?.src))
  const urls = images.map((image) => image.attrs?.src ?? '')
  const single = images.length === 1
  if (!images.length) return null

  return (
    <>
      <div className={cn(!single && 'grid w-80 max-w-full grid-cols-2 gap-1')}>
        {images.map((image, i) => {
          // The last of an odd count spans both columns.
          const wide = !single && i === images.length - 1 && images.length % 2 === 1
          const open = () => {
            if (!longPressedRef?.current) setOpenIndex(i)
          }
          const frame = cn(
            // The hairline gives a dark picture an edge on the dark page, and a light one on
            // the light page. On the button, not the picture, so the rounded corner clips both.
            'block overflow-hidden border border-line',
            single ? 'w-fit max-w-full' : 'w-full',
            wide && 'col-span-2',
            tileCorners(i, images.length, isMe, !!startsRun && !underText),
          )
          const fit = cn(
            'block',
            single
              ? // A maximum height and a maximum width, never a fixed height: a very wide
                // picture that reaches the bubble's width scales down whole, with no bands.
                'h-auto max-h-80 w-auto max-w-full'
              : cn('w-full object-cover', wide ? 'aspect-2/1' : 'aspect-square'),
          )
          if (image.type === 'video') {
            return (
              <VideoThumbnail
                key={i}
                src={image.attrs?.src ?? ''}
                onClick={open}
                holdable
                buttonClassName={frame}
                className={fit}
              />
            )
          }
          return (
            <button key={i} type="button" data-holdable onClick={open} className={frame}>
              <img
                src={image.attrs?.src}
                alt={image.attrs?.alt ?? ''}
                title={image.attrs?.title ?? undefined}
                className={fit}
              />
            </button>
          )
        })}
      </div>
      <MediaModal
        urls={urls}
        index={openIndex ?? 0}
        setIndex={setOpenIndex}
        open={openIndex !== undefined}
        setOpen={(open) => {
          if (!open) setOpenIndex(undefined)
        }}
      />
    </>
  )
}

/**
 * The bubble's corners, as `MessageBubble` draws them: rounded, and square on the sender's side
 * except the top one on a run's first message (`roundTop` below). Keep the two in step.
 */
const BUBBLE_CORNERS = {
  me: {
    tl: 'rounded-tl-field',
    tr: 'rounded-tr-none',
    br: 'rounded-br-none',
    bl: 'rounded-bl-field',
  },
  them: {
    tl: 'rounded-tl-none',
    tr: 'rounded-tr-field',
    br: 'rounded-br-field',
    bl: 'rounded-bl-none',
  },
}

/**
 * The corners of tile `i` of `count`: the bubble's on the grid's outside, small ones inside.
 * `roundTop` rounds the sender-side top corner: for the pictures at the top of a run's first
 * message, never for those under a text bubble (`underText`). It is passed in, where it was the
 * `group-first` variant: every message row has a `group` that is a first child (`ChatMessageRow`),
 * so `group-first` matched on every message, not only a run's first.
 */
function tileCorners(i: number, count: number, isMe: boolean, roundTop: boolean) {
  const corners = {
    ...BUBBLE_CORNERS[isMe ? 'me' : 'them'],
    ...(roundTop && (isMe ? {tr: 'rounded-tr-field'} : {tl: 'rounded-tl-field'})),
  }
  const last = count - 1
  const single = count === 1
  // Two across: the first row is tiles 0 and 1; the last row is the last two tiles, or the last tile
  // alone when the count is odd (it spans both columns).
  const bottomLeft = single || (count % 2 === 0 ? i === last - 1 : i === last)
  return cn(
    'rounded-detail',
    i === 0 && corners.tl,
    (single || i === 1) && corners.tr,
    bottomLeft && corners.bl,
    i === last && corners.br,
  )
}
