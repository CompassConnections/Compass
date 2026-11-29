/**
 * The pill: one choice among several, single-select (`ChoicesToggleGroup`) or multi-select
 * (`MultiCheckbox`). Both are built from these classes so the two read as the same control.
 *
 * `pillBase` is the shape, motion and focus ring. The selected and unselected colours key off
 * `aria-checked`, so any control using them must set that attribute.
 */
export const pillBase =
  'inline-flex min-h-9 cursor-pointer select-none items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-small font-medium outline-hidden transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1 focus-visible:ring-offset-surface has-focus-visible:ring-2 has-focus-visible:ring-focus has-focus-visible:ring-offset-1 has-focus-visible:ring-offset-surface'

export const pillUnselected =
  'border-line-control bg-surface text-fg-muted hover:border-fg-subtle hover:text-fg'

/** Filled: the committed answer. */
export const pillSelected = 'border-primary bg-primary text-fg-on-primary'

/** Tinted: a lighter "on", for a modifier next to a filled choice. */
export const pillSelectedSoft = 'border-accent bg-accent-soft text-accent-fg'

export const pillDisabled = 'border-line bg-page text-fg-subtle cursor-not-allowed!'

/**
 * The same two "on" looks, applied through `aria-checked` for controls that carry the state as an
 * attribute rather than choosing a class. Written out in full: Tailwind only emits classes it can
 * read as whole strings in the source, so these cannot be built from the constants above.
 */
export const pillSelectedWhenChecked =
  'aria-checked:border-primary aria-checked:bg-primary aria-checked:text-fg-on-primary'
export const pillSelectedSoftWhenChecked =
  'aria-checked:border-accent aria-checked:bg-accent-soft aria-checked:text-accent-fg'

/**
 * A tag: a keyword, an interest or a cause shown on someone's card. Read, never pressed, so it is
 * quieter than a choice pill: caption size, a hairline, muted text.
 */
export const tag =
  'rounded-full border border-line bg-page px-2.5 py-0.5 text-caption text-fg-muted'
