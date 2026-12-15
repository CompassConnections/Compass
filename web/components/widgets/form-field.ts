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

/**
 * The one look for anything you type into or pick a value from in a form: `Input`, a textarea, the
 * rich-text editor, a form-sized `Select`. They are all built from the four constants below, so a
 * single-line field, a multi-line one and the bio editor sitting in one column are the same object.
 *
 * They used to be four recipes that had drifted: a pill beside a 16px-cornered box, 14px text beside
 * 16px, a gold hover on one and none on the next, and a focus edge that was gold on the input and
 * white on the editor. (docs/ui-guidelines.md, "Form fields".)
 */

// Hover darkens the edge a step; focus takes it the rest of the way to the focus colour. One
// direction, two steps. Hover used to be gold and focus navy: two unrelated colours for two stages
// of the same gesture, with the accent spent on a field you had merely passed the pointer over.
/** Surface, edge, corner and hover. The corner is `rounded-field` whether the field holds one line
 *  or twenty: a pill cannot hold a second line, so the multi-line fields set the shape. */
// The transition names `box-shadow`: the focus ring is one (`fieldFocus`), and under
// `transition-colors` it snapped to the focus colour while the border faded to it, so for 150ms a
// focused field showed a pale edge inside a ring (docs/ui-guidelines.md, section 4).
export const fieldBox =
  'bg-surface text-fg border border-line-control rounded-field transition-[color,background-color,border-color,box-shadow] duration-(--duration-fast) hover:border-fg-subtle disabled:cursor-not-allowed disabled:opacity-50'

/** Focus, on the control itself. One solid edge, and it beats hover. */
export const fieldFocus =
  'focus:outline-hidden focus:border-focus focus:hover:border-focus focus:ring-1 focus:ring-focus'

/** The same focus for a wrapper whose child holds the caret (search input, editor). */
export const fieldFocusWithin =
  'focus-within:border-focus focus-within:hover:border-focus focus-within:ring-1 focus-within:ring-focus'

/** Typed text and placeholder: one size (16px, which also stops iOS zooming the page on focus) and
 *  the placeholder one step quieter than an answer, never the accent. */
export const fieldText = 'text-body placeholder:text-fg-subtle placeholder:opacity-100'

// Same side padding as `Input` (16px), so text in a textarea starts on the same vertical line as
// text in the input under it. At least three lines tall: a textarea that opens one line high looks
// like an input, and it clipped any placeholder longer than a line (the browser sizes a textarea to
// its content, never to its placeholder).
const fieldTextareaBase = `w-full min-h-24 px-4 py-3 leading-relaxed ${fieldBox} ${fieldFocus} ${fieldText}`

/** A multi-line text control, styled to match `Input`. The reader can drag it taller. */
export const fieldTextarea = `${fieldTextareaBase} resize-y`

/** The same, for a textarea that grows with what is typed (`react-expanding-textarea`). No drag
 *  handle: it would fight the auto-sizing, and there is nothing left for it to do. */
export const fieldTextareaAuto = `${fieldTextareaBase} resize-none`

/**
 * How tall a field that grows with its text may get before it scrolls inside itself: 60% of the
 * visible height, so what is under it (the editor's format bar, the next field) stays on screen and
 * the box fits above the on-screen keyboard. The one cap for the rich-text editor (the bio) and for
 * a long plain textarea (`LongTextarea`); why this height and why `--vvh` is told where the editor
 * takes it as its default (`maxHeight` in editor.tsx).
 */
export const fieldMaxHeight = 'max-h-[calc(var(--vvh,100dvh)*0.6)]'

/** A single-line native `<input>` where the `Input` component cannot be used (a date picker's own
 *  input, for instance). Same box, at the single-line height. */
export const fieldInput = `w-full h-12 px-4 ${fieldBox} ${fieldFocus} ${fieldText}`
