import {range} from 'lodash'
import {CSSProperties, ReactNode} from 'react'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The outline of a page while its data is on the way: grey bars where the lines of text will be, a
 * disc where a face will be, laid out as the real thing is. A spinner in the middle of an empty page
 * says "wait" and nothing else; the outline says what is coming, and the content arrives in place
 * instead of pushing a spinner out.
 *
 * Use it where a page waits for its own data (a list, a thread, a conversation). The spinner stays
 * for a wait with nothing to outline: an action in progress, a redirect on its way.
 *
 * Quiet, like every wait (docs/ui-guidelines.md §3):
 *   - shown only after 300ms (`.skeleton` in globals.css), so data that comes at once is not
 *     preceded by a flash of grey;
 *   - a slow pulse of the whole outline, and none with reduced motion;
 *   - announced once as "Loading…" to a screen reader; the bars are empty and say nothing.
 *
 * Build a page's outline from `SkeletonBar` (a line of text; give it a width and, for a heading, a
 * height) and `SkeletonDisc` (an avatar), with the spacing of the rows it stands for, inside one
 * `Skeleton`. `SkeletonRows` and `SkeletonLines` cover the two common cases.
 */
export function Skeleton(props: {
  quiet?: boolean
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const {quiet, className, style, children} = props
  const t = useT()
  // A page announces one wait. `quiet` is for a second outline on a page that has one already (a
  // part of the page with an outline of its own, away from the main one): the same delay and
  // pulse, hidden from a screen reader, so "Loading…" is read once.
  if (quiet)
    return (
      <div aria-hidden className={cn('skeleton', className)} style={style}>
        {children}
      </div>
    )
  return (
    // One element, so `className` lays the bars out directly (a column, a row, a height to fill).
    // The label comes last: first, it would be the `first:` child that a row's own class looks for.
    <div role="status" className={cn('skeleton', className)} style={style}>
      {children}
      <span className="sr-only">{t('profiles.loading', 'Loading…')}</span>
    </div>
  )
}

/** One line of text, or any block: `h-3` unless a height is given. */
export function SkeletonBar(props: {className?: string}) {
  return <div className={cn('bg-surface-sunken h-3 rounded-detail', props.className)} />
}

/** A face. `size-12` is the large avatar of a list row; pass another size for a smaller one. */
export function SkeletonDisc(props: {className?: string}) {
  return <div className={cn('bg-surface-sunken size-12 flex-none rounded-full', props.className)} />
}

// Not every line the same length: a block of equal bars reads as a table, not as text.
const LINE_WIDTHS = ['w-full', 'w-11/12', 'w-4/5', 'w-full', 'w-2/3']

/** A paragraph: `count` lines, the last one short. */
export function SkeletonLines(props: {count?: number; className?: string}) {
  const {count = 3, className} = props
  return (
    <div className={cn('flex flex-col gap-2.5', className)}>
      {range(count).map((i) => (
        <SkeletonBar
          key={i}
          className={i === count - 1 ? 'w-1/2' : LINE_WIDTHS[i % LINE_WIDTHS.length]}
        />
      ))}
    </div>
  )
}

const TITLE_WIDTHS = ['w-2/3', 'w-1/2', 'w-3/4', 'w-3/5', 'w-1/2', 'w-2/3']

/**
 * A list between hairlines: each row a heading and a line of details, with a face before them when
 * `avatar` is set. For the lists that are rows and not cards (news, proposals, the leaderboard).
 */
export function SkeletonRows(props: {count?: number; avatar?: boolean; className?: string}) {
  const {count = 6, avatar, className} = props
  return (
    <Skeleton className={className}>
      {range(count).map((i) => (
        <div key={i} className="border-line flex items-center gap-3 border-b py-4">
          {avatar && <SkeletonDisc className="size-10" />}
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <SkeletonBar className={cn('h-4', TITLE_WIDTHS[i % TITLE_WIDTHS.length])} />
            <SkeletonBar className="w-1/3" />
          </div>
        </div>
      ))}
    </Skeleton>
  )
}
