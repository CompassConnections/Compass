// The curve of the slide: most of the way in the first third, so that the older messages are out of
// the new bubble's way while it is still small.
const EASING = 'cubic-bezier(0.2, 0.8, 0.3, 1)'

/** A CSS time in milliseconds. `300ms` in our tokens is served as `.3s`, the shorter way to write it. */
export function cssTimeToMs(time: string) {
  const value = parseFloat(time)
  if (isNaN(value)) return 0
  return time.trim().endsWith('ms') ? value : value * 1000
}

/**
 * Makes room for what has just come in at the bottom of a conversation: the list, already scrolled to
 * its end, slides up from where it was, while the new rows stand in their final place from the first
 * frame. Called before paint.
 *
 * A smooth scroll did this at first, and it hid the bubbles growing in: they start below the visible
 * part of the list, and had nearly finished by the time the scroll had brought them up.
 *
 * `slide` moves back by `distance`, and the new rows by as much the other way, with the same timing,
 * so for them the two cancel out. `translate` and not `transform`, which the bubbles use to grow.
 */
export function slideInMessages(slide: HTMLElement, newRows: HTMLElement[], distance: number) {
  if (distance <= 0 || !slide.animate) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const duration = cssTimeToMs(getComputedStyle(slide).getPropertyValue('--duration-base'))
  if (!duration) return
  const from = (y: number) => [{translate: `0 ${y}px`}, {translate: '0 0'}] as unknown as Keyframe[]
  slide.animate(from(distance), {duration, easing: EASING})
  newRows.forEach((row) => row.animate(from(-distance), {duration, easing: EASING}))
}
