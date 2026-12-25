import Link from 'next/link'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

export type Item = {
  name: string
  key: string
  children?: React.ReactNode
  trackingEventName?: string
  href?: string
  /**
   * Other first path segments on which this item is the current one. "People" uses it for the
   * directories of the member's spaces while those have no item of their own: they are the same
   * directory at another width, and without it nothing in the navigation would be lit there.
   */
  alsoCurrentOn?: string[]
  dataId?: string
  onClick?: () => void
  icon?: React.ComponentType<{className?: string}>
  /**
   * The icon while this item is the page on screen, on the phone's bottom bar only: the filled
   * twin of `icon`, so the current tab differs by shape and not by colour alone. The rail ignores it.
   */
  activeIcon?: React.ComponentType<{className?: string}>
}

/**
 * The rail in three bands, so the eye finds the daily-use rows without reading the whole list and
 * so the top and bottom stay put on a short screen while only the middle scrolls.
 *
 * - `primary`: what a member opens every visit (people, messages, notifications, invite). Pinned
 *   under the profile chip, and the same four the mobile bottom bar shows, so the two agree.
 * - `secondary`: occasional reading, as clusters separated by a hairline — "what's happening"
 *   (vote, what's new, blog) and "what Compass is" (about). The only band that scrolls.
 * - `utility`: settings, help, admin tools. Pinned to the foot, where Slack, Linear and Discord
 *   keep theirs, away from content navigation.
 */
export type NavGroups = {
  primary: Item[]
  secondary: Item[][]
  utility: Item[]
}

export function SidebarItem(props: {item: Item; currentPage?: string}) {
  const {item, currentPage} = props

  const t = useT()

  // `currentPage` is `router.asPath`: without its query and hash, or `/forum?category=ideas` would
  // not mark Forum as the current page.
  const currentBasePath = '/' + (currentPage?.split(/[?#]/)[0].split('/')[1] ?? '')
  const isCurrentPage =
    item.href != null &&
    (currentBasePath === item.href.split('?')[0] || !!item.alsoCurrentOn?.includes(currentBasePath))

  const onClick = () => {
    item.onClick?.()
    track('sidebar: ' + item.name)
  }

  const sidebarClass = cn(
    'group relative flex items-center gap-3 rounded-control px-3 py-2 text-small font-medium',
    'outline-hidden transition-colors duration-(--duration-fast)',
    // Active is an accent-washed pill, not the same neutral fill as hover — the two used to be
    // near-identical, so the current page barely stood out. Hover is the rail's own text colour at
    // a tenth strength, which works whatever the inverse surface is.
    isCurrentPage ? 'bg-accent/15 text-accent' : 'text-fg-inverse hover:bg-fg-inverse/10',
    'focus-visible:bg-fg-inverse/10',
  )

  const sidebarItem = (
    <>
      {item.icon && (
        <item.icon
          className={cn(
            'size-icon shrink-0 transition',
            // Muted until active/hovered — modern icon hierarchy — but always full-accent when current.
            isCurrentPage ? 'text-accent' : 'text-fg-inverse opacity-70 group-hover:opacity-100',
          )}
          aria-hidden="true"
        />
      )}
      <span className="truncate">{item.children ?? t(item.key, item.name)}</span>
    </>
  )

  if (item.href) {
    return (
      <Link
        href={item.href}
        aria-current={isCurrentPage ? 'page' : undefined}
        onClick={onClick}
        className={sidebarClass}
      >
        {sidebarItem}
      </Link>
    )
  } else {
    return (
      <button onClick={onClick} className={sidebarClass}>
        {sidebarItem}
      </button>
    )
  }
}
