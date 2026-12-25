import {PhotoIcon} from '@heroicons/react/24/outline'
import {clamp} from 'lodash'
import {useState} from 'react'
import {fitHeroPhotos} from 'web/components/profile/photo-layout'
import {VerifiedPhotoMark} from 'web/components/profile/verified-photo-mark'
import {useSafeLayoutEffect} from 'web/hooks/use-safe-layout-effect'
import {useT} from 'web/lib/locale'
import {openedCardPhoto} from 'web/lib/profile-opening'
import {cn} from 'web/lib/util/cn'

import {MediaTile, PhotoFrame, PlacedPhoto} from './profile-photos'

const MIN_SIZE = 200
/** A first photo as tall as a long text column would leave nothing beside it. */
const MAX_WIDTH_RATIO = 0.46
const FALLBACK_SIZE = 300
/**
 * Deadband on the measured size. Widening the photo narrows the text, which can make the text
 * taller, which widens the photo again — so a threshold too small to swallow one line of text lets
 * the two chase each other forever. Anything under this is left alone.
 */
const SETTLE_PX = 8

/**
 * The single hero photo, square, sized to the height of the text beside it. Only in the panel beside
 * a chat (`embedded`), where it stands in for the whole set; the profile page itself uses
 * `ProfileHeroPhotos`, which keeps each photo's own shape.
 *
 * Square rather than the photo's own shape: it makes the band the same at every profile regardless
 * of what people upload, and the crop is centred, which is where faces are.
 */
export default function ProfileHeroPhoto(props: {
  url: string
  /** Measured height of the text column — what the photo is matched to. */
  textHeight: number | undefined
  /** Measured width of the whole hero row, so a tall text column cannot crowd it out. */
  bandWidth: number | undefined
  onClick?: () => void
  className?: string
  /** Above the text rather than beside it; undefined leaves it to the `md` breakpoint. */
  stacked?: boolean
  /**
   * How many photos the set holds. Above one, a label over the corner says so and opens the set
   * (`onClick`): where this photo stands in for a strip there is no room for (the panel beside a
   * chat), the count is what says there are more.
   */
  count?: number
  /** The photo is one the photo verification matched: it carries the mark. */
  verified?: boolean
}) {
  const {url, textHeight, bandWidth, onClick, className, stacked, count, verified} = props
  const t = useT()

  const size = useHeroPhotoSize(textHeight, bandWidth)

  return (
    <div
      className={cn(
        'border-line relative aspect-square flex-none overflow-hidden rounded-card border',
        // Stacked above the text, a full-width square is as tall as the screen is wide, which on a
        // phone pushes everything that says who this is below the fold. Capping the width caps the
        // height with it (the square follows), so the photo never takes more than 40% of the
        // viewport. Lifted at `md`, where the width is driven by the text column instead.
        // Each branch carries its own width: an unprefixed `w-[…]` next to a base `w-full` is a tie
        // that `w-full` wins (stylesheet order), which stretched the square across the whole band.
        stacked === undefined
          ? 'w-full max-w-[40dvh] md:max-w-none md:w-(--hero-photo-size) md:self-start'
          : stacked
            ? 'w-full max-w-[40dvh]'
            : 'w-(--hero-photo-size) self-start',
        onClick && 'cursor-pointer',
        className,
      )}
      style={{['--hero-photo-size' as string]: `${size ?? FALLBACK_SIZE}px`}}
    >
      <MediaTile url={url} priority sizes="(max-width: 768px) 100vw, 40vw" onClick={onClick} />
      {verified && <VerifiedPhotoMark label />}
      {onClick && count != null && count > 1 && (
        <button
          type="button"
          onClick={onClick}
          data-testid="profile-hero-photo-count"
          // A scrim and label for a control over a photo, legible on any picture, in either theme.
          className={cn(
            'absolute bottom-3 right-3 z-10 flex items-center gap-1.5 rounded-control px-3 py-1.5',
            'bg-surface-inverse/70 text-fg-inverse text-caption font-medium hover:bg-surface-inverse/90',
            'transition-colors duration-(--duration-fast) outline-hidden focus-visible:ring-2 focus-visible:ring-focus',
          )}
        >
          <PhotoIcon className="size-icon-xs" aria-hidden="true" />
          {t('profile.photos.count', '{count} photos', {count})}
        </button>
      )}
    </div>
  )
}

/**
 * The height of the hero's photos beside the text: the height of the text, within bounds. The first
 * photo's width (`height × firstAspect`) stays under `MAX_WIDTH_RATIO` of the band; a shape that would
 * pass it lowers the row rather than being cropped further. A square (`firstAspect` 1) is the size of
 * the panel's single photo.
 */
function useHeroPhotoSize(
  textHeight: number | undefined,
  bandWidth: number | undefined,
  firstAspect = 1,
) {
  const [size, setSize] = useState<number | null>(null)

  useSafeLayoutEffect(() => {
    if (!textHeight || !bandWidth) return
    const target = clamp(textHeight, MIN_SIZE, (bandWidth * MAX_WIDTH_RATIO) / firstAspect)
    setSize((prev) => (prev != null && Math.abs(prev - target) < SETTLE_PX ? prev : target))
  }, [textHeight, bandWidth, firstAspect])

  return size
}

/**
 * The photos in the hero, whole and in upload order, in one row at a fixed height.
 *
 * Beside the text the row is as tall as the text column (see `useHeroFit`); above it, stacked, it is
 * the stacked height. Each tile keeps its own shape within the 4:5–16:9 limits, so nothing is cropped
 * more than a trim, and only as many photos show as fit whole: the rest go under the bio. Nothing
 * scrolls sideways, and no photo is cut off at the edge (the strip this replaced did both, and only
 * on very wide windows showed more than one photo).
 */
export function ProfileHeroPhotos(props: {
  photos: PlacedPhoto[]
  /** From `useHeroFit`; undefined until the band is measured, when CSS sizes the one photo. */
  height: number | undefined
  /** Above the text rather than beside it; undefined leaves it to the `md` breakpoint. */
  stacked?: boolean
  onSelect?: (url: string) => void
  className?: string
}) {
  const {photos, height, stacked, onSelect, className} = props
  const t = useT()
  if (photos.length === 0) return null

  // Two or more beside the text sit against the band's right edge, in line with the Details rail
  // below; the leftover width opens between the text and the photos. A lone photo follows the text
  // directly, as it always has: pinned to the far margin it read as a second column with a gutter of
  // dead space between the two. Stacked, the row starts at the left like the text under it.
  const alignEnd = stacked === false && photos.length > 1

  return (
    <div
      className={cn(
        'flex flex-none gap-3 self-start',
        stacked === undefined && 'max-w-full',
        alignEnd && 'ml-auto',
        className,
      )}
      data-testid="profile-hero-photos"
      style={{['--hero-photo-size' as string]: `${height ?? FALLBACK_SIZE}px`}}
    >
      {photos.map((photo) => (
        <PhotoFrame
          key={photo.url}
          onClick={onSelect && (() => onSelect(photo.url))}
          // The hero opens the page's order, so its photos are 1, 2, ... as in the lightbox.
          label={t('profile.photos.open', 'Open photo {n}', {n: photo.index + 1})}
          className={cn(
            // `rounded-media`, the radius for photos, as in the rows under the bio. (The panel's
            // single square keeps the card radius it has always had.)
            'border-line relative flex-none overflow-hidden rounded-media border',
            // Before the band is measured (and on the server) only the first photo is here: stacked
            // on a phone at the stacked height, beside the text from `md` at the fallback size.
            height == null && 'h-[min(40dvh,22rem)] max-w-full md:h-(--hero-photo-size)',
          )}
          style={{
            ...(height == null
              ? {aspectRatio: photo.aspect}
              : {height, width: height * photo.aspect}),
            ...(photo.index === 0 && cardPhotoBehind(photo.url)),
          }}
          // What the photo of the card grows into (`lib/profile-opening.ts`).
          heroPhoto={photo.index === 0}
        >
          <MediaTile
            url={photo.url}
            // The first photo is the one the page opens on, and its place never changes.
            priority={photo.index === 0}
            sizes={
              height == null
                ? '(max-width: 768px) 100vw, 40vw'
                : `${Math.round(height * photo.aspect)}px`
            }
          />
          {/* In words on the main photo, the icon alone on the others. */}
          {photo.verified && <VerifiedPhotoMark label={photo.index === 0} />}
        </PhotoFrame>
      ))}
    </div>
  )
}

/** The small picture the card showed, already in the browser, under the large one until it loads. */
function cardPhotoBehind(url: string) {
  const src = openedCardPhoto(url)
  return src
    ? {backgroundImage: `url("${src}")`, backgroundSize: 'cover', backgroundPosition: 'center'}
    : undefined
}

/**
 * Height of the hero's photo row, and how many photos fit in it whole.
 *
 * Beside the text: the row is the text column's height (within `MIN_SIZE` and the 46% cap on the
 * first photo's width, see `useHeroPhotoSize`). The first photo takes its width out of the text's,
 * as the single square always did; the others only use what the text does not want once it is at
 * its `max-w-3xl` cap. So the text column's width never depends on how many photos fit, and adding
 * one cannot make the text taller and the row with it.
 *
 * Stacked: the row is `min(40dvh, 22rem)` tall and may fill the band's width.
 *
 * The count stays at one until every shape is known (`ready`), so photos do not hop between the hero
 * and the rows under the bio as their shapes arrive one at a time.
 */
export function useHeroFit(p: {
  photos: PlacedPhoto[]
  ready: boolean
  textHeight: number | undefined
  /** Only read when `split`: the text column is then the name alone, at its own width. */
  textWidth: number | undefined
  bandWidth: number | undefined
  stacked: boolean | undefined
  split: boolean
  /** The gap between the text and the photos, in px. */
  textGap: number
}): {height: number | undefined; count: number} {
  const {photos, ready, textHeight, textWidth, bandWidth, stacked, split, textGap} = p
  const firstAspect = photos[0]?.aspect ?? 1
  const besideText = useHeroPhotoSize(textHeight, bandWidth, firstAspect)
  const stackedHeight = useStackedHeight(bandWidth)

  if (photos.length === 0 || stacked === undefined || !bandWidth) {
    return {height: undefined, count: photos.length ? 1 : 0}
  }

  const aspects = (ready ? photos : photos.slice(0, 1)).map((photo) => photo.aspect)
  const fit = stacked
    ? fitHeroPhotos({
        aspects,
        height: stackedHeight ?? FALLBACK_SIZE,
        firstMaxWidth: bandWidth,
        rowWidth: () => bandWidth,
      })
    : fitHeroPhotos({
        aspects,
        height: besideText ?? FALLBACK_SIZE,
        firstMaxWidth: bandWidth * MAX_WIDTH_RATIO,
        rowWidth: (firstWidth) => {
          // What the text column takes: split, the name at its own measured width; otherwise all it
          // can get beside the first photo, up to `max-w-3xl`.
          const textColumn = split
            ? (textWidth ?? bandWidth)
            : Math.min(TEXT_MAX_REM * rootFontPx(), bandWidth - textGap - firstWidth)
          return bandWidth - textGap - textColumn
        },
      })
  return fit
}

/** The text column's cap (`max-w-3xl`). */
const TEXT_MAX_REM = 48

const rootFontPx = () =>
  typeof window === 'undefined'
    ? 16
    : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16

/**
 * `min(40dvh, 22rem)` in px, for the stacked row: as tall as a photo above the text can be without
 * pushing everything that says who this is below the fold on a phone, and capped so a tall window
 * doesn't make it a wall of photo.
 *
 * Read again only when the band's width changes (a rotation, a resize), not on every change of the
 * window's height: on a phone that changes as the address bar slides away while scrolling, and the
 * row would resize, or drop a photo, under the reader's thumb.
 */
function useStackedHeight(bandWidth: number | undefined) {
  const [height, setHeight] = useState<number | null>(null)
  useSafeLayoutEffect(() => {
    if (!bandWidth) return
    setHeight(Math.min(window.innerHeight * 0.4, 22 * rootFontPx()))
  }, [bandWidth])
  return height
}
