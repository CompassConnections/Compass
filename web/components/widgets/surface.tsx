import {ComponentType, ReactNode, SVGProps} from 'react'
import {cn} from 'web/lib/util/cn'

/**
 * The shared surface vocabulary for the marketing pages (`/about`, `/home`).
 *
 * It lives in `widgets/` rather than beside either page because both use it, and a landing page
 * importing its card treatment from `components/about/` would be the kind of dependency that quietly
 * becomes load-bearing.
 */

/**
 * The one card treatment: a surface and a hairline.
 *
 * It used to add a two-layer drop shadow in light mode and an inset highlight in dark, to give a run
 * of identical rectangles some depth. The design system now separates surfaces by contrast and a 1px
 * edge (docs/ui-guidelines.md §3), and keeps shadows for things that actually float: see `overlay`.
 */
export const surface = 'rounded-card bg-surface ring-1 ring-line'

/**
 * Anything that floats above the page: dropdown menus, popovers, the modal panel.
 *
 * One recipe so they all read as the same layer. This is the only place a real drop shadow belongs
 * (docs/ui-guidelines.md §3); the hairline ring keeps the edge visible in dark mode, where a shadow
 * on a near-black page does nothing.
 */
export const overlay = 'bg-surface rounded-card shadow-overlay ring-1 ring-line'

/**
 * Hover for cards that are themselves links or contain one.
 *
 * Only the edge changes, to the accent. The card used to lift 2px and deepen its shadow as well;
 * hover-lift on every card is on the guidelines' list of things that make a page look generated,
 * and with no shadow there is nothing left to deepen.
 */
export const surfaceHover =
  'transition-[color,background-color,border-color,box-shadow] duration-(--duration-fast) ease-out hover:ring-accent'

/** The one spec for the small uppercase labels. There used to be several, at 11/11/12px and
 *  1.1/1.2/1.5px tracking, which is close enough to look like a mistake rather than a distinction.
 *  Pair it with `text-fg` or `text-accent-fg` — at 11px the lighter ramp steps fail AA. */
export const eyebrow = 'text-caption font-bold uppercase tracking-[1.2px]'

/**
 * Vertical rhythm between sections.
 *
 * These pages used to run `gap-4` inside blocks against `my-10`/`mb-14` between sections — a 2.5x
 * ratio, which is not enough separation for the eye to group anything, so the whole page read as one
 * undifferentiated run of cards. At `py-14`/`py-20` against a 16-20px inner gap the ratio is 5-6x and
 * the sections separate on their own, which is also why the gradient dividers are no longer needed
 * between them.
 */
export function Section({children, className}: {children: ReactNode; className?: string}) {
  return <section className={cn('py-14 sm:py-20 first:pt-0', className)}>{children}</section>
}

/**
 * The amber tile a section icon sits in.
 *
 * Lived in `/about` and was re-typed inline by every page that wanted the same thing — which is how
 * three slightly different chips end up on three pages. Same reasoning as `eyebrow` above: if two
 * pages must agree on a token, the token has to have one home.
 */
export function IconChip({
  icon: Icon,
  large,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>
  large?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-card bg-accent-soft ring-1 ring-accent/30 flex items-center justify-center shrink-0',
        large ? 'size-14' : 'size-11',
      )}
    >
      <Icon
        className={cn('text-accent-fg', large ? 'size-icon-lg' : 'size-icon')}
        strokeWidth={1.8}
      />
    </div>
  )
}
