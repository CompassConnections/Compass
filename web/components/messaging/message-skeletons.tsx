import {range} from 'lodash'
import {useState} from 'react'
import {Skeleton, SkeletonBar, SkeletonDisc} from 'web/components/widgets/skeleton'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The outlines of the inbox and of a conversation while they load (components/widgets/skeleton.tsx).
 */

const NAME_WIDTHS = ['w-28', 'w-36', 'w-24', 'w-32', 'w-40', 'w-28']
const PREVIEW_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-5/6', 'w-1/3', 'w-3/5']

/**
 * The rows of `/messages`: a face, a name over a line of the last message, the time at the end,
 * under the outline of the search field, which the page draws only once it knows there are
 * conversations to search.
 */
export function InboxSkeleton(props: {className?: string}) {
  return (
    <Skeleton className={props.className}>
      <SkeletonBar className="mb-4 h-12 rounded-full" />
      {range(6).map((i) => (
        // The heights of a row's lines, a bar in the middle of each: the name, then the two lines
        // most previews run to.
        <div key={i} className="border-line flex items-start gap-3 border-b py-3.5">
          <SkeletonDisc />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-6 items-center">
              <SkeletonBar className={cn('h-4', NAME_WIDTHS[i])} />
            </div>
            <div className="flex h-5 items-center">
              <SkeletonBar className="w-full" />
            </div>
            <div className="flex h-5 items-center">
              <SkeletonBar className={PREVIEW_WIDTHS[i]} />
            </div>
          </div>
          <div className="flex h-6 items-center">
            <SkeletonBar className="w-8" />
          </div>
        </div>
      ))}
    </Skeleton>
  )
}

// Theirs on the left, the reader's on the right, in the uneven run of a real exchange.
const BUBBLES: {own: boolean; size: string}[] = [
  {own: false, size: 'h-10 w-3/5'},
  {own: false, size: 'h-16 w-2/3'},
  {own: true, size: 'h-10 w-1/2'},
  {own: false, size: 'h-10 w-2/5'},
  {own: true, size: 'h-20 w-2/3'},
  {own: true, size: 'h-10 w-1/3'},
]

/**
 * The messages of a conversation, at the bottom of the room they are given, where the newest ones
 * will be. `page` is the whole screen of a conversation, for the moments when the page has nothing
 * of it yet: the conversation's bar at the top, with its shape (a line under it on a phone, a card
 * from `lg`), the column's height, and room left under the messages for the composer.
 *
 * A conversation draws two of these in turn, the whole screen and then its messages alone under the
 * real bar. `waitingSince` (`performance.now()`) is when the wait began, for the second to go on from
 * the first: each has the 300ms before an outline shows, so the second left the screen blank again.
 */
export function ConversationSkeleton(props: {
  page?: boolean
  waitingSince?: number
  className?: string
}) {
  const {page, waitingSince, className} = props
  const t = useT()
  // Read once: a delay that changes while the animation runs makes it jump.
  const [waited] = useState(() =>
    waitingSince === undefined ? undefined : Math.round(performance.now() - waitingSince),
  )
  return (
    <Skeleton
      // The two animations of `.skeleton`, the fade and then the pulse, moved back by that much.
      style={
        waited === undefined
          ? undefined
          : {
              animationDelay: `calc(var(--duration-base) - ${waited}ms), calc(var(--duration-base) + var(--duration-fast) - ${waited}ms)`,
            }
      }
      className={cn(
        'flex flex-col justify-between',
        // The height of the conversation's own column (`PrivateChat`).
        page &&
          'h-[calc(var(--vvh,100dvh)+var(--vvo,0px)-var(--hloss)-var(--bnv))] w-full pb-28 lg:h-[calc(100dvh-var(--hloss)-0.5rem)]',
        className,
      )}
    >
      {page && (
        <div className="border-line lg:bg-surface flex h-14 shrink-0 items-center gap-2 border-b px-2 lg:rounded-card lg:border">
          {/* Back as it is at each width: a round button on a phone, then an arrow and a word. */}
          <SkeletonDisc className="mr-1 size-8 sm:hidden" />
          {/* As wide as the word is in the reader's language, so the face after it is in its place. */}
          <div className="bg-surface-sunken mr-2 h-3 overflow-hidden rounded-detail pr-2 pl-7 text-small max-sm:hidden lg:ml-2">
            <span className="invisible">{t('common.back', 'Back')}</span>
          </div>
          <SkeletonDisc className="size-8" />
          <SkeletonBar className="ml-1 h-4 w-28" />
        </div>
      )}
      <div className={cn('flex flex-col gap-3', page && 'px-1')}>
        {BUBBLES.map(({own, size}, i) => (
          <SkeletonBar
            key={i}
            className={cn(
              'max-w-160 rounded-field',
              size,
              own ? 'self-end rounded-br-none' : 'self-start rounded-bl-none',
            )}
          />
        ))}
      </div>
    </Skeleton>
  )
}
