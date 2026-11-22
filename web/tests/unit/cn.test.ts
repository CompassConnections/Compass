/* eslint-disable no-restricted-syntax -- these are inputs to the merge function, not styling; it has to handle Tailwind's own class names too */
import {cn} from 'web/lib/util/cn'

describe('cn', () => {
  it('lets a later class replace an earlier one for the same property', () => {
    expect(cn('bg-primary px-4 py-2', 'bg-surface px-6')).toBe('py-2 bg-surface px-6')
    expect(cn('text-sm', 'text-lg')).toBe('text-lg')
  })

  it('keeps variants and unrelated classes', () => {
    expect(cn('bg-primary hover:bg-primary-hover', 'bg-surface')).toBe(
      'hover:bg-primary-hover bg-surface',
    )
    expect(cn('ring-1 ring-current', 'ring-line')).toBe('ring-1 ring-line')
  })

  // These names come from styles/tokens.css. tailwind-merge only knows them through the list in
  // lib/util/cn.ts; without it `text-small` would be read as a colour and removed by `text-fg`.
  it('treats the type scale as sizes, not colours', () => {
    expect(cn('text-small text-fg', 'text-body')).toBe('text-fg text-body')
    expect(cn('text-small text-fg', 'text-accent-fg')).toBe('text-small text-accent-fg')
    expect(cn('text-caption', 'text-headline')).toBe('text-headline')
  })

  it('knows the radius, shadow and font roles', () => {
    expect(cn('rounded-control', 'rounded-lg')).toBe('rounded-lg')
    expect(cn('rounded-card', 'rounded-full')).toBe('rounded-full')
    // An important class is kept alongside a plain one: it wins in the browser either way.
    expect(cn('rounded-card', 'rounded-full!')).toBe('rounded-card rounded-full!')
    expect(cn('shadow-overlay', 'shadow-none')).toBe('shadow-none')
    expect(cn('font-heading font-semibold', 'font-dm-sans')).toBe('font-semibold font-dm-sans')
  })

  it('accepts the same inputs as clsx', () => {
    expect(cn('a', false, null, undefined, ['b', {c: true, d: false}])).toBe('a b c')
  })
})
