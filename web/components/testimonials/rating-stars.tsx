import {StarIcon as StarOutline} from '@heroicons/react/24/outline'
import {StarIcon as StarSolid} from '@heroicons/react/24/solid'
import {useState} from 'react'
import {cn} from 'web/lib/util/cn'

// `xl` is the rating input's size. It is 28px, past the icon scale on purpose: there the star is the
// control itself, not an icon beside text, and it has to be easy to hit with a thumb.
const SIZES = {sm: 'size-icon-xs', md: 'size-icon', lg: 'size-icon-lg', xl: 'size-7'} as const

/** Read-only rating on a published testimonial. */
export function RatingStars({
  rating,
  size = 'sm',
  className,
}: {
  rating: number
  size?: keyof typeof SIZES
  className?: string
}) {
  return (
    // One label for the group rather than five icons the screen reader has to count.
    <div className={cn('flex gap-0.5', className)} role="img" aria-label={`${rating} out of 5`}>
      {/* An unfilled star is an outline in `fg-subtle`, as in the input: it carries meaning (four of
          five, not four of four), so it needs 3:1 against the page. */}
      {[1, 2, 3, 4, 5].map((n) => {
        const Icon = n <= rating ? StarSolid : StarOutline
        return (
          <Icon
            key={n}
            aria-hidden
            className={cn(SIZES[size], n <= rating ? 'text-accent-fg' : 'text-fg-subtle')}
          />
        )
      })}
    </div>
  )
}

/**
 * The rating input.
 *
 * Hover previews the value it would set, which is the only affordance that makes a row of stars read
 * as a control rather than a decoration. Clicking the current value clears it — the rating is optional
 * and there is otherwise no way back to "no rating" once a star has been touched.
 *
 * The preview is for a mouse only. A touch tap also fires the compatibility `mouseenter`, and then no
 * `mouseleave` until the next tap somewhere else, so a preview driven by mouse events stayed stuck on
 * a phone and hid the real value: tapping the selected star cleared it while the stars stayed filled.
 * Pointer events say which kind of pointer it is, so a tap or a pen never starts a preview.
 *
 * The preview ends when the pointer leaves the whole row, not each star, and the stars touch (their
 * spacing is padding, not a gap). Otherwise the preview dropped to the saved value for a frame on the
 * way from one star to the next, which flashed.
 */
export function RatingStarsInput({
  value,
  onChange,
  size = 'xl',
  label,
}: {
  value: number | null
  onChange: (rating: number | null) => void
  size?: keyof typeof SIZES
  label: string
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  const shown = hovered ?? value ?? 0

  return (
    // The negative margin takes back the stars' padding, so the row sits where a row of bare icons
    // would while each star keeps a 44px-tall tap target.
    <div
      className="-mx-1 -my-2 flex items-center self-start"
      role="radiogroup"
      aria-label={label}
      onPointerLeave={() => setHovered(null)}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= shown
        const Icon = filled ? StarSolid : StarOutline
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}`}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') setHovered(n)
            }}
            onClick={() => {
              // Drop the preview so the stars show what the click did, which matters most when it
              // cleared the rating. It comes back when the mouse reaches another star.
              setHovered(null)
              onChange(value === n ? null : n)
            }}
            className={cn(
              'group/star rounded-field flex min-h-11 items-center px-1',
              'focus-visible:ring-focus focus-visible:outline-hidden focus-visible:ring-2',
            )}
          >
            <Icon
              className={cn(
                SIZES[size],
                'transition-transform duration-(--duration-instant)',
                filled ? 'text-accent-fg scale-105' : 'text-fg-subtle group-hover/star:scale-105',
              )}
              aria-hidden
            />
          </button>
        )
      })}
    </div>
  )
}
