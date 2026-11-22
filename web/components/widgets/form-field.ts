/**
 * The one spec for a form field: label, help text, sub-label, control widths. Used by the profile
 * form (the longest form in the app) and by anything else that wants to look like it.
 *
 * A field reads top to bottom as: label (what this is), help (how to answer), control. The label is
 * the strongest of the three and the help the quietest, so a fifty-field page can be scanned by its
 * labels alone.
 */

/** Wraps one field. The rhythm between fields comes from the parent's gap, not from here. */
export const fieldCol = 'items-start gap-1.5 w-full'

/** Names the field. */
export const fieldLabel = 'text-small font-medium text-fg'

/** Explains how to answer. Same as the global `.guidance` class. */
export const fieldHelp = 'text-small text-fg-muted'

/** A label inside a field: "Min" / "Max", "Feet" / "Inches", "Details". */
export const fieldSubLabel = 'text-caption text-fg-muted mb-1'

/**
 * Three widths, chosen by what the control holds, not by how the row happened to lay out:
 * a number, a single choice or search, or free text.
 */
export const fieldWidth = {
  short: 'w-24',
  medium: 'w-full sm:w-80',
  full: 'w-full',
}

/** A multi-line text control, styled to match `Input`. */
export const fieldTextarea =
  'text-fg w-full bg-surface border border-line rounded-field p-3 transition-all duration-150 placeholder:text-fg-subtle hover:border-accent focus:border-focus focus:outline-hidden focus:ring-2 focus:ring-focus/25'
