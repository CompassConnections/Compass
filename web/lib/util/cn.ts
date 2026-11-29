import clsx, {type ClassValue} from 'clsx'
import {extendTailwindMerge} from 'tailwind-merge'

/**
 * `clsx`, plus conflict resolution: when two classes set the same property, the later one wins and
 * the earlier one is dropped. `cn('bg-surface text-small', className)` lets a caller's
 * `bg-accent-soft` or `text-body` replace the component's own.
 *
 * Why plain `clsx` is not enough: with both classes on the element, the browser picks whichever rule
 * comes later in the stylesheet, and Tailwind 4 emits utilities in alphabetical order. So
 * `clsx('text-small', 'text-body')` renders small text ("body" sorts before "small"), and renaming a
 * class can flip which of two wins. Any component that merges a `className` prop into its own
 * classes should use this.
 *
 * tailwind-merge has to be told about the names defined in styles/tokens.css that it cannot infer,
 * or it would take `text-small` for a text colour and let it knock out `text-fg`. A new type size,
 * radius, shadow or font family added there goes in this list too. Colours need nothing.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        'caption',
        'small',
        'body',
        'lead',
        'title',
        'headline',
        'page-title',
        'hero',
        'display',
      ],
      spacing: ['icon-xs', 'icon-sm', 'icon', 'icon-lg'],
      radius: ['control', 'field', 'card', 'media', 'detail'],
      shadow: ['overlay'],
      font: ['major-mono', 'figtree', 'grenze-gotisch', 'heading', 'dm-sans', 'mana'],
      ease: ['standard'],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
