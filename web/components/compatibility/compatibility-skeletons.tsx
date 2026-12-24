import {range} from 'lodash'
import {Skeleton, SkeletonBar} from 'web/components/widgets/skeleton'
import {cn} from 'web/lib/util/cn'

/**
 * The outlines of `/compatibility` while it loads (components/widgets/skeleton.tsx): the rows of
 * the question list, and the whole of the page under its title for the wait before the account is
 * known. Each takes the heights of what it stands for, so the questions arrive in place.
 */

const QUESTION_WIDTHS = ['w-1/2', 'w-2/5', 'w-3/5', 'w-1/2']

// One question with its answer: the category, the question with its importance at the end of the
// line, the answer, the other answers accepted, the numbers. The heights are those of the row's
// lines, with a bar in the middle of each.
function QuestionRows() {
  return (
    <>
      {range(4).map((i) => (
        <div key={i} className="border-line flex flex-col border-b py-6">
          <SkeletonBar className="h-6 w-28 rounded-full" />
          {/* On a phone the question runs to two lines and its importance goes under the answers. */}
          <div className="mt-2 flex items-center justify-between gap-4 sm:h-6">
            <div className="flex h-12 min-w-0 flex-1 flex-col justify-center gap-2.5 sm:h-6">
              <SkeletonBar className={cn('h-4', QUESTION_WIDTHS[i])} />
              <SkeletonBar className="h-4 w-1/3 sm:hidden" />
            </div>
            <SkeletonBar className="h-7 w-36 shrink-0 rounded-full max-sm:hidden" />
          </div>
          <div className="mt-4 flex h-6 items-center">
            <SkeletonBar className="h-4 w-40" />
          </div>
          <div className="mt-3 flex h-5 items-center">
            <SkeletonBar className="w-64 max-w-full" />
          </div>
          <div className="mt-1.5 flex h-7 items-center justify-end sm:hidden">
            <SkeletonBar className="h-7 w-36 rounded-full" />
          </div>
          <div className="mt-2 flex h-5 items-center">
            <SkeletonBar className="w-20" />
          </div>
        </div>
      ))}
    </>
  )
}

/** The questions of one tab, with the gutters of the list. */
export function CompatibilityQuestionsSkeleton() {
  return (
    <Skeleton className="px-4 py-2">
      <QuestionRows />
    </Skeleton>
  )
}

/**
 * Everything under the page's title and note: the row of search, filters and sort, the tabs, then
 * the questions. The page draws the real ones as soon as it knows the account.
 */
export function CompatibilityPageSkeleton() {
  return (
    <Skeleton>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <SkeletonBar className="h-12 w-full rounded-full sm:w-80 xl:w-100" />
        <SkeletonBar className="h-12 w-36 rounded-full" />
        <SkeletonBar className="h-12 w-36 rounded-full" />
        <SkeletonBar className="h-12 w-56 rounded-full sm:ml-auto" />
      </div>
      {/* On a phone each tab is two lines, its name over its count. */}
      <div className="border-line flex h-17 items-center gap-8 border-b px-1 sm:h-12">
        <SkeletonBar className="w-24" />
        <SkeletonBar className="w-20" />
        <SkeletonBar className="w-20" />
      </div>
      <div className="px-4 py-2">
        <QuestionRows />
      </div>
    </Skeleton>
  )
}
