import {PlayIcon} from '@heroicons/react/24/solid'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * A video shown as a still cover frame with a play affordance.
 *
 * Nothing plays in place here, so the element paints only what the browser has decoded:
 * `preload="metadata"` on its own leaves Chrome and the Android WebView with an empty grey box.
 * The `#t=` media fragment asks for the frame at that timestamp, and the seek on loadedmetadata
 * covers the browsers that load the metadata but ignore the fragment.
 */
export function VideoThumbnail(props: {
  src: string
  className?: string
  onClick?: () => void
  /** Classes for the button around the frame, which is what a border or a radius has to sit on. */
  buttonClassName?: string
  /** Lets a press and hold on it open the menu of what it sits in (`useLongPressReveal`). */
  holdable?: boolean
}) {
  const {src, className, onClick, buttonClassName, holdable} = props
  const t = useT()

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('media.play_video', 'Play video')}
      data-holdable={holdable || undefined}
      className={cn(
        'relative inline-block cursor-pointer align-middle leading-none',
        buttonClassName,
      )}
    >
      <video
        src={firstFrameSrc(src)}
        muted
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => {
          const el = e.currentTarget
          // Only nudge a video parked at the very start: a fragment the browser did honour has
          // already moved it, and re-seeking would throw that frame away.
          if (el.currentTime === 0) el.currentTime = FIRST_FRAME_TIME
        }}
        className={cn('object-contain', className)}
      />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="flex size-10 items-center justify-center rounded-full bg-black/50 ring-1 ring-fg-inverse/50">
          <PlayIcon className="ml-0.5 size-icon text-fg-inverse" />
        </span>
      </span>
    </button>
  )
}

/** Not 0: a request for exactly the start is what a browser showing a blank poster already did. */
const FIRST_FRAME_TIME = 0.001

/** Media fragment asking the browser to show the opening frame rather than an empty box. */
export function firstFrameSrc(src: string) {
  return src.includes('#') ? src : `${src}#t=${FIRST_FRAME_TIME}`
}
