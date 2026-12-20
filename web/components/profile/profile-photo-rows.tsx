import {sumBy} from 'lodash'
import type {CSSProperties} from 'react'
import {Col} from 'web/components/layout/col'
import {isLonePortraitRow, PHOTO_GAP_PX, rowShare} from 'web/components/profile/photo-layout'
import {SectionHeading} from 'web/components/profile/section'
import {VerifiedPhotoMark} from 'web/components/profile/verified-photo-mark'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {MediaTile, PhotoFrame, PlacedPhoto} from './profile-photos'

/**
 * The tallest a row may be: a photo is always seen whole on the screen, never taller than it.
 * `dvh` like the hero's stacked height, so a phone's sliding address bar is accounted for.
 */
const ROW_MAX_HEIGHT = '70dvh'

/**
 * The photos the hero did not take, under the bio, in rows that each span the column.
 *
 * A thumbnail rail next to the hero made every photo but one a 64px afterthought. Down here each
 * one is shown at a size worth looking at, and with its description as a caption — the one place
 * descriptions are legible without opening anything.
 *
 * Rows rather than the sideways strip this replaces: the strip cut the last photo in view off at the
 * edge and hid the rest behind a scroll. Each row fills the column exactly, its photos sharing one
 * height, so nothing is cut off and nothing scrolls. Which photos share a row is decided once the
 * shapes are known (`packPhotoRows`); until then the tiles are placeholders at one shape.
 *
 * The geometry is CSS: each tile grows in proportion to its shape (`flex-grow` = width / height from
 * a zero basis), which gives every tile in the row the same height, width / sum of shapes. A row
 * taller than `ROW_MAX_HEIGHT` is held there instead, each tile capped at that height times its
 * shape, and sits left-aligned.
 */
export function ProfilePhotoRows(props: {
  rows: PlacedPhoto[][]
  /** Every shape is known: show the photos rather than placeholders. */
  ready: boolean
  /**
   * Where the first photo here falls in the page's order (after the hero's), counting from 1: the
   * number a tile's label gives, so it matches the lightbox's "n / total".
   */
  firstPosition: number
  descriptions?: Record<string, string>
  onSelect?: (url: string) => void
  className?: string
}) {
  const {rows, ready, firstPosition, descriptions, onSelect, className} = props
  const t = useT()

  if (rows.length === 0) return null

  return (
    // No gap of its own: the heading brings the space above and below it, as in every other section.
    <Col className={className} data-testid="profile-photo-rows">
      {/* The same heading as the sections around it (2026-12-05). It was an `h2` with `m-0`, which
          dropped the 24px every other heading of this column has above it: Photos sat 56px under
          the section before it where the others sit 80px apart, and 16px over its rows where the
          others have 20px. */}
      <SectionHeading>{t('profile.photos', 'Photos')}</SectionHeading>

      <Col className="gap-3">
        {rows.map((row, r) => (
          <div key={row.map((p) => p.url).join(' ')} className="flex items-start gap-3">
            {row.map((photo, i) => (
              <PhotoTile
                position={firstPosition + sumBy(rows.slice(0, r), 'length') + i}
                key={photo.url}
                photo={photo}
                ready={ready}
                caption={descriptions?.[photo.url]}
                onClick={onSelect && (() => onSelect(photo.url))}
                style={
                  isLonePortraitRow(row)
                    ? // Half the column, the width it would have beside a partner, left-aligned.
                      {
                        flex: 'none',
                        width: `calc((100% - ${PHOTO_GAP_PX}px) / 2)`,
                        maxWidth: `calc(${ROW_MAX_HEIGHT} * ${photo.aspect})`,
                      }
                    : {
                        flex: `${photo.aspect} 1 0%`,
                        maxWidth: `calc(${ROW_MAX_HEIGHT} * ${photo.aspect})`,
                      }
                }
                share={isLonePortraitRow(row) ? 0.5 : rowShare(row, photo)}
              />
            ))}
          </div>
        ))}
      </Col>
    </Col>
  )
}

function PhotoTile(props: {
  photo: PlacedPhoto
  position: number
  ready: boolean
  caption?: string
  onClick?: () => void
  style: CSSProperties
  /** Its share of the column's width, for the image's `sizes`. */
  share: number
}) {
  const {photo, position, ready, caption, onClick, style, share} = props
  const t = useT()

  return (
    // `min-w-0`: a long caption must not widen its tile past its share of the row.
    <Col className="min-w-0 gap-2" style={style}>
      {/* `rounded-media`, the radius for photos, as in the hero above. */}
      <PhotoFrame
        onClick={ready ? onClick : undefined}
        label={caption || t('profile.photos.open', 'Open photo {n}', {n: position})}
        className={cn(
          'border-line relative w-full overflow-hidden rounded-media border',
          !ready && 'bg-surface-sunken',
        )}
        style={{aspectRatio: photo.aspect}}
      >
        {ready && (
          <MediaTile
            url={photo.url}
            sizes={`(max-width: 768px) ${Math.ceil(share * 100)}vw, ${Math.ceil(share * BIO_COLUMN_MAX_PX)}px`}
          />
        )}
        {ready && photo.verified && <VerifiedPhotoMark />}
      </PhotoFrame>
      {/* Secondary text in the caption role, not the accent: gold is for the one highlighted
          element on a page, and a caption under every photo would make it a tint. */}
      {ready && caption && (
        <div className="text-fg-muted max-w-xs self-center text-center text-small leading-snug">
          {caption}
        </div>
      )}
    </Col>
  )
}

/** About the widest the bio column gets (it grows to half a wide window), for `sizes`. */
const BIO_COLUMN_MAX_PX = 900
