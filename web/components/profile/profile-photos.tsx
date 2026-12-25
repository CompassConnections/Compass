import {isVerifiedPhoto} from 'common/photo-verification'
import {Profile} from 'common/profiles/profile'
import {isIdentityOnlyProfile} from 'common/profiles/visibility'
import {buildArray} from 'common/util/array'
import {uniq} from 'lodash'
import Image from 'next/image'
import {CSSProperties, ReactNode, useState} from 'react'
import {MediaModal} from 'web/components/media-modal'
import {
  clampAspect,
  FALLBACK_ASPECT,
  packPhotoRows,
  PhotoRowItem,
} from 'web/components/profile/photo-layout'
import {usePhotoShapes} from 'web/hooks/use-photo-shapes'
import {useUser} from 'web/hooks/use-user'
import {isVideo} from 'web/lib/firebase/storage'
import {cn} from 'web/lib/util/cn'

export type ProfilePhotos = ReturnType<typeof useProfilePhotos>

/**
 * A photo as placed on the page: its url, its place in upload order, its (clamped) shape, and
 * whether it is one the photo verification matched (docs/photo-verification.md).
 */
export type PlacedPhoto = PhotoRowItem & {url: string; verified?: boolean}

/**
 * Shared state for the two places a profile's photos appear: the hero and the rows under the bio.
 *
 * They are one set, not two — clicking either opens the same lightbox, on the photo that was clicked
 * — so the urls, their shapes, the split between the two places and the lightbox live here, once, in
 * `ProfileInfo`, and both sides read the same split: no photo shows twice and none is dropped. The
 * hero decides how many it takes (`setHeroCount`, from what fits beside the text); the rest go under
 * the bio, in rows (`rows`).
 *
 * `embedded` (the panel beside a chat) keeps to one photo in the hero, and the rest go under the bio
 * as on the full page.
 */
export function useProfilePhotos(profile: Profile, options?: {embedded?: boolean}) {
  const embedded = !!options?.embedded
  const currentUser = useUser()
  const [index, setIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  // One until the hero has measured itself and every shape is known, on the server too: the first
  // photo is the one that is always in the hero.
  const [heroCount, setHeroCount] = useState(1)

  // `photo_urls` holds the full ordered list including the profile picture, so without the dedupe
  // the first photo showed up twice under the bio.
  const urls = uniq(buildArray(profile.pinned_url, profile.photo_urls))

  // A members-only profile shows a signed-out visitor its display name and nothing else, so there is
  // no teaser photo either. The row now arrives from the server already stripped of its urls (see
  // common/profiles/visibility), and this keeps the component right even when a cached full row from
  // an earlier session is still in memory.
  // "Stripped" is recognised by the row's shape rather than by `visibility`: a members-only profile
  // may still show its photos publicly if its owner set that field wider (docs/profile-visibility.md).
  const isLocked = !currentUser && isIdentityOnlyProfile(profile)
  const visibleUrls = isLocked ? [] : urls

  const shapes = usePhotoShapes(visibleUrls)
  const placed: PlacedPhoto[] = visibleUrls.map((url, i) => ({
    url,
    index: i,
    // Until the whole set is known everything under the bio is a placeholder at one shape, so the
    // placeholders hold still and the photos land once, in their final places.
    aspect: shapes.ready || i === 0 ? clampAspect(shapes.aspects[url]) : FALLBACK_ASPECT,
    verified: isVerifiedPhoto(profile, url),
  }))

  const shownInHero = Math.min(embedded ? 1 : heroCount, visibleUrls.length)
  const heroPhotos = placed.slice(0, shownInHero)
  // In the panel too: with only the hero photo and a count, the rest were one click away from a
  // reader who had them under the bio on the full page.
  const rows = packPhotoRows(placed.slice(shownInHero))
  // The order the lightbox pages in: as the photos are laid out on the page, hero first, then the
  // rows left to right, top to bottom.
  const pageOrder = [...heroPhotos, ...rows.flat()].map((p) => p.url)

  const safeIndex = Math.min(index, Math.max(0, pageOrder.length - 1))

  return {
    urls,
    visibleUrls,
    isLocked,
    /** Every shape is known (or given up on): the layout can commit to where photos go. */
    shapesReady: shapes.ready,
    /** Every visible photo with its shape, in upload order. */
    allPhotos: placed,
    heroPhotos,
    /** Set by the hero, from how many photos fit whole beside the text. */
    setHeroCount,
    /** The photos the hero did not take, grouped into rows for under the bio. */
    rows,
    /** Opens the lightbox on one photo of the set — same set from either component. */
    openUrl: (url: string) => {
      setIndex(Math.max(0, pageOrder.indexOf(url)))
      setLightboxOpen(true)
    },
    lightbox: (
      /* The whole set goes to the modal, not just the tile that was clicked, so it can page through
         them and show each one's description. */
      <MediaModal
        urls={pageOrder}
        index={safeIndex}
        setIndex={setIndex}
        descriptions={profile.image_descriptions as Record<string, string>}
        open={lightboxOpen}
        setOpen={setLightboxOpen}
      />
    ),
  }
}

/**
 * The box a profile photo is drawn in: a button when clicking it opens the lightbox, so the photo can
 * be reached and opened from the keyboard too (the click used to sit on the image alone, which never
 * takes focus); a plain box otherwise. The ring is for the keyboard only (`focus-visible`).
 */
export function PhotoFrame(props: {
  onClick?: () => void
  /** What the button says to a screen reader: the caption, or which photo it opens. */
  label: string
  className?: string
  style?: CSSProperties
  /** The page's main photo, found by this to be animated from the card it was opened from. */
  heroPhoto?: boolean
  children: ReactNode
}) {
  const {onClick, label, className, style, heroPhoto, children} = props
  const mark = heroPhoto ? {'data-profile-hero-photo': true} : {}
  if (!onClick) {
    return (
      <div className={className} style={style} {...mark}>
        {children}
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        // One solid edge on focus: the tile's hairline turns to the focus colour and a 1px ring sits
        // on it, rather than a ring drawn outside a hairline of another colour (two edges).
        'block cursor-pointer p-0 outline-hidden focus-visible:border-focus focus-visible:ring-1 focus-visible:ring-focus',
        className,
      )}
      style={style}
      {...mark}
    >
      {children}
    </button>
  )
}

/**
 * A photo filling its box, reporting its intrinsic aspect ratio once decoded.
 *
 * A caller may size the box from that ratio (the home page's photo strip), so the box starts at a
 * fallback shape and settles when the ratio arrives. The profile page reads every shape up front
 * instead (`usePhotoShapes`), so its tiles are placed once and do not move as photos load. `naturalWidth` is the intrinsic size, unaffected by the CSS stretching it here.
 */
export function MediaTile(props: {
  url: string
  priority?: boolean
  sizes?: string
  onAspect?: (aspect: number) => void
  onClick?: () => void
  className?: string
}) {
  const {url, priority, sizes, onAspect, onClick, className} = props

  if (isVideo(url)) {
    return (
      <video
        src={url}
        className={cn('h-full w-full object-cover object-center', className)}
        autoPlay
        muted
        loop
        playsInline
        onLoadedMetadata={(e) => {
          const {videoWidth, videoHeight} = e.currentTarget
          if (videoHeight) onAspect?.(videoWidth / videoHeight)
        }}
        onClick={onClick}
      />
    )
  }

  return (
    <Image
      priority={priority}
      src={url}
      fill
      sizes={sizes ?? '(max-width: 768px) 100vw, 40vw'}
      alt=""
      className={cn('object-cover object-center', className)}
      onLoad={(e) => {
        const {naturalWidth, naturalHeight} = e.currentTarget
        if (naturalHeight) onAspect?.(naturalWidth / naturalHeight)
      }}
      onClick={onClick}
    />
  )
}
