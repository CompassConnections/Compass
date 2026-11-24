import {ReactNode} from 'react'
import {Col} from 'web/components/layout/col'
import {sectionTitle} from 'web/components/widgets/headings'
import {cn} from 'web/lib/util/cn'

/**
 * The settings page's two building blocks.
 *
 * The General tab used to be a flat run of `<h3>` + control in a single `gap-2` column: eight
 * sections at identical visual weight, so nothing could read as more or less important, and the
 * container's `max-w-fit` collapsed the whole thing to ~400px against a full-width page. The
 * Notifications tab, meanwhile, already grouped its rows into bordered cards — the same page
 * disagreeing with itself about what a settings section looks like.
 *
 * These two components are that card treatment, generalised. `SettingsCard` inherits `surface` from
 * `widgets/surface` — the vocabulary `/about` and `/home` already use — rather than inventing a
 * third elevation.
 */

/**
 * One group of related settings: a heading, then a list of rows divided by hairlines.
 *
 * It was a bordered card with an icon in a tinted circle, a title and a one-line tagline, six of
 * them down the page, entering one after another with a fade: every section its own card, an icon
 * chip on each, and a staggered entrance, three things on the guidelines' "looks generated" list
 * (docs/ui-guidelines.md §7). The title was also stuck at 16px, because it had to fit a card header.
 * It is `sectionTitle` now, the size of a section anywhere else, and the rows sit on the page.
 *
 * Still called `SettingsCard` so the callers and the history line up; it draws no card.
 *
 * `data-form-section` is what the section index reads to build itself (see `ProfileFormNav`), so the
 * markup stays the source of truth for what sections exist and in what order. (The settings page no
 * longer shows that index: with three short sections it repeated the headings. The attribute stays
 * for anything else that wants the list.)
 */
export function SettingsCard(props: {
  id: string
  title: string
  description?: string
  className?: string
  children: ReactNode
}) {
  const {id, title, description, className, children} = props

  return (
    <section id={id} data-form-section={title} className={cn('scroll-mt-24', className)}>
      <h2 className={cn(sectionTitle, 'mt-0 mb-1')}>{title}</h2>
      {description && <p className="text-fg-muted mb-1 text-small">{description}</p>}
      <Col className="divide-line border-line divide-y border-b">{children}</Col>
    </section>
  )
}

/**
 * One setting: what it is on the left, the control that changes it on the right.
 *
 * The pattern is lifted from `ConnectionPreferencesSettings`, which was already the only part of the
 * General tab that explained its own options. Applying it to language/theme/font/units turns four
 * orphaned headings into four rows of one card.
 *
 * Below `sm` the control drops under the label rather than squeezing beside it — a `<select>` and a
 * three-way pill group have no useful narrow form.
 */
export function SettingsRow(props: {
  label: ReactNode
  description?: ReactNode
  /** Renders the label as a `<label for=...>` when the control is a real form element. */
  htmlFor?: string
  /** Stacks the control under the label at every width. For controls that need the room. */
  stacked?: boolean
  className?: string
  children: ReactNode
}) {
  const {label, description, htmlFor, stacked, className, children} = props
  const Label = htmlFor ? 'label' : 'div'

  return (
    <div
      className={cn(
        // No side padding: the row sits on the page now, on the section heading's left edge.
        'flex flex-col gap-3 py-4',
        !stacked && 'sm:flex-row sm:items-center sm:justify-between sm:gap-6',
        className,
      )}
    >
      <div className="min-w-0">
        <Label
          htmlFor={htmlFor}
          className={cn('text-fg block text-small font-medium', htmlFor && 'cursor-pointer')}
        >
          {label}
        </Label>
        {description && (
          <p className="text-fg-subtle mt-1 text-small leading-snug">{description}</p>
        )}
      </div>
      <div className={cn('min-w-0', !stacked && 'sm:flex-none')}>{children}</div>
    </div>
  )
}
