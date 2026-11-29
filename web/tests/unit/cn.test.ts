/* eslint-disable no-restricted-syntax -- these are inputs to the merge function, not styling; it has to handle Tailwind's own class names too */
import {readFileSync} from 'fs'
import {uniq} from 'lodash'
import {join} from 'path'
import {displayTitle} from 'web/components/widgets/headings'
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

  // The home page's title lost its size this way: `text-hero` was added to tokens.css but not to
  // the list in cn.ts, so the first time the heading's classes went through `cn()`, `text-fg` took
  // it for a colour and removed it, and the title fell back to the 2rem every h1 gets.
  it('keeps the size of the home page title when a margin is merged in', () => {
    expect(cn(displayTitle, 'mt-0')).toContain('text-hero')
    expect(cn(displayTitle, 'mt-0')).toContain('text-fg')
  })

  // Every size in tokens.css, read from the file, so a size added there and forgotten in cn.ts
  // fails here and not on a page.
  it('knows every type size defined in tokens.css', () => {
    const css = readFileSync(join(__dirname, '../../styles/tokens.css'), 'utf8')
    const sizes = uniq(
      [...css.matchAll(/^\s*--text-([a-z-]+?):/gm)]
        .map((m) => m[1])
        // Not the line heights that go with them (`--text-body--line-height`).
        .filter((name) => !name.includes('--') && !name.startsWith('shadow')),
    )
    expect(sizes).toContain('hero')
    for (const size of sizes) {
      expect(cn(`text-${size} text-fg`)).toBe(`text-${size} text-fg`)
    }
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
