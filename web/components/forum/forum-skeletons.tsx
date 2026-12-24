import {range} from 'lodash'
import {Skeleton, SkeletonBar, SkeletonDisc, SkeletonLines} from 'web/components/widgets/skeleton'
import {useIsMobile} from 'web/hooks/use-is-mobile'
import {cn} from 'web/lib/util/cn'

/**
 * The outlines of the forum while it loads, in place of a spinner (components/widgets/skeleton.tsx).
 * Each takes the spacing of what it stands for, so the list or the thread arrives in place.
 */

const TITLE_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/6', 'w-3/5', 'w-2/3']

// How many categories the guide lists for a member of no space: its outline's rows by default.
const FORUM_GUIDE_DEFAULT_ROWS = 5
// The heights of the outline, in pixels: its title with the gap under it, and one more row (a line
// from `sm`, where the name and what it holds are side by side; two lines on a phone).
const FORUM_GUIDE_TITLE_PX = 36
const FORUM_GUIDE_ROW_PX = {wide: 26, narrow: 56}

/**
 * The guide to the categories (`ForumCategoryGuide`), which lists the categories the server says
 * this member reads: its title, then lines of a name and what it holds, in the guide's own grid
 * (side by side from `sm`, stacked on a phone). `height` is the guide's height in pixels at the
 * member's last visit, when the page has it: a member of a space has more lines than another, and
 * on a phone the lines wrap, so only the guide itself says how tall it is. The outline takes that
 * height and draws the whole rows that fit in it: cut at the height instead, the last row showed
 * as a sliver. Without it, the lines of a member of no space. Quiet: the outline of the threads,
 * under it, is the one that says the page is loading.
 */
export function ForumGuideSkeleton(props: {height?: number; className?: string}) {
  const {height, className} = props
  const isMobile = useIsMobile()
  const rowPx = isMobile ? FORUM_GUIDE_ROW_PX.narrow : FORUM_GUIDE_ROW_PX.wide
  const rows = height
    ? Math.max(1, Math.floor((height - FORUM_GUIDE_TITLE_PX) / rowPx))
    : FORUM_GUIDE_DEFAULT_ROWS
  return (
    <Skeleton
      quiet
      className={cn('flex flex-col gap-2', className)}
      style={height ? {height} : undefined}
    >
      <div className="flex h-7 items-center">
        <SkeletonBar className="h-4 w-52" />
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-[11rem_minmax(0,1fr)]">
        {range(rows).map((i) => (
          <div key={i} className="contents">
            <div className="flex h-5 items-center max-sm:mt-1">
              <SkeletonBar className={i % 2 ? 'w-24' : 'w-32'} />
            </div>
            <div className="flex h-5 items-center">
              <SkeletonBar className={i % 2 ? 'w-64 max-w-full' : 'w-52 max-w-full'} />
            </div>
          </div>
        ))}
      </div>
    </Skeleton>
  )
}

/**
 * The rows of the list (`ForumThreadRow`): a title, then the category, the author and the activity.
 * `filterRow` puts the outline of the "Category" filter over them, for as long as the page does not
 * know its categories and has no filter of its own: the rows then stand where the threads will.
 * `rulesLine` adds, over that, the folded "Rules of the forum" line, for the wait before the
 * account is known, when the page does not draw it yet.
 */
export function ForumThreadRowsSkeleton(props: {
  filterRow?: boolean
  rulesLine?: boolean
  className?: string
}) {
  const {filterRow, rulesLine, className} = props
  return (
    <Skeleton className={className}>
      {rulesLine && (
        <div className="flex h-5 items-center">
          <SkeletonBar className="w-36" />
        </div>
      )}
      {filterRow && (
        <div className={cn('mb-4 flex justify-end', rulesLine && 'mt-4')}>
          <SkeletonBar className="h-8 w-44 rounded-full" />
        </div>
      )}
      {range(6).map((i) => (
        <div key={i} className="border-line flex flex-col gap-3 border-b py-4 first:pt-2">
          <SkeletonBar className={cn('h-5', TITLE_WIDTHS[i])} />
          <div className="flex items-center gap-4">
            <SkeletonBar className="h-5 w-16 rounded-full" />
            <SkeletonBar className="w-24" />
            <SkeletonBar className="w-14" />
          </div>
        </div>
      ))}
    </Skeleton>
  )
}

/** A thread (`ThreadView`): the category, the title, the first post, then a few replies. */
export function ForumThreadSkeleton() {
  return (
    <Skeleton className="mx-auto w-full max-w-3xl px-2 pb-10">
      <SkeletonBar className="w-36" />
      <div className="border-line mt-6 flex flex-col gap-4 border-b pb-6">
        <SkeletonBar className="h-5 w-20 rounded-full" />
        <SkeletonBar className="h-8 w-4/5" />
        <div className="flex items-center gap-3">
          <SkeletonDisc className="size-6" />
          <SkeletonBar className="w-28" />
        </div>
        <SkeletonLines count={5} className="mt-2" />
      </div>
      {range(3).map((i) => (
        <div key={i} className="border-line flex flex-col gap-3 border-b py-5">
          <div className="flex items-center gap-3">
            <SkeletonDisc className="size-6" />
            <SkeletonBar className="w-28" />
          </div>
          <SkeletonLines count={i === 1 ? 2 : 3} />
        </div>
      ))}
    </Skeleton>
  )
}
