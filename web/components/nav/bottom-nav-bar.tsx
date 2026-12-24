import {Dialog, Transition} from '@headlessui/react'
import {Bars3Icon} from '@heroicons/react/24/solid'
import {User} from 'common/user'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {Fragment, useEffect, useRef, useState} from 'react'
import {Col} from 'web/components/layout/col'
import {Avatar} from 'web/components/widgets/avatar'
import {useHideBottomNavOnScroll} from 'web/hooks/use-hide-bottom-nav-on-scroll'
import {useIsIframe} from 'web/hooks/use-is-iframe'
import {useProfile} from 'web/hooks/use-profile'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {pathOf, usePendingNavigation} from 'web/lib/navigation-pending'
import {trackCallback} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

import Sidebar from './sidebar'
import {Item, NavGroups} from './sidebar-item'

const itemClass =
  'sm:hover:bg-surface-sunken block w-full py-1 px-3 text-center sm:hover:text-accent-fg transition-colors'
const selectedItemClass = 'bg-page text-accent-fg'
const touchItemClass = 'bg-accent-soft'

/**
 * The press on an item of the bar: lit while the finger is down, and for a moment after it lifts.
 *
 * The moment is what joins the press to the page change it starts (`usePendingNavigation`), which
 * keeps the item lit until the page is there. The item used to go dark as the finger lifted and
 * the page arrived up to two seconds later, with nothing on screen saying the tap was taken.
 */
function usePress() {
  const [touched, setTouched] = useState(false)
  const release = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(release.current), [])
  return {
    touched,
    handlers: {
      onTouchStart: () => {
        clearTimeout(release.current)
        setTouched(true)
      },
      // The click, and the page change with it, come just after the finger lifts.
      onTouchEnd: () => {
        clearTimeout(release.current)
        release.current = setTimeout(() => setTouched(false), 150)
      },
      // A press that became a scroll or was taken over by the system: let go at once.
      onTouchCancel: () => {
        clearTimeout(release.current)
        setTouched(false)
      },
    },
  }
}

/** The first segment of the page being opened (`/messages` for `/messages/12`), if one is. */
function usePendingBasePath() {
  const pending = usePendingNavigation()
  return pending ? '/' + (pathOf(pending.url).split('/')[1] ?? '') : undefined
}

// From https://codepen.io/chris__sev/pen/QWGvYbL
export function BottomNavBar(props: {
  navigationOptions: Item[]
  sidebarNavigationOptions: NavGroups
}) {
  const {navigationOptions, sidebarNavigationOptions} = props
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const router = useRouter()
  const currentPage = router.pathname

  const user = useUser()
  const t = useT()

  useHideBottomNavOnScroll()

  const isIframe = useIsIframe()
  if (isIframe) {
    return null
  }

  return (
    <nav
      className={cn(
        'border-line text-fg-muted bg-surface fixed inset-x-0 bottom-0 z-50 flex select-none items-center justify-between border-t text-caption lg:hidden sidebar-nav bottom-nav',
        'safe-bottom',
        // On a device that is probably a member's, until Firebase says who is there
        // (`web/lib/member-hint.ts`): the tabs are a visitor's (Home, About, Sign in), in the served
        // HTML and for as long as the account takes to load, and a member saw them swap for their
        // own. Their places are kept empty instead, as the rail keeps the profile's. "More" stays:
        // it is on both bars, and is the way out if the account is slow to arrive.
        'in-[.maybe-member]:[&>a]:invisible',
      )}
    >
      {navigationOptions.map((item) => (
        <NavBarItem
          key={item.key} // Remove, as no key prop?
          item={item}
          currentPage={currentPage}
          user={user}
        />
      ))}
      <div
        className={cn('relative', sidebarOpen ? selectedItemClass : '', itemClass)}
        onClick={() => setSidebarOpen(true)}
      >
        <Bars3Icon className="mx-auto my-1 size-icon-lg" aria-hidden="true" />
        {t('nav.more', 'More')}
      </div>
      <MobileSidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        sidebarNavigationOptions={sidebarNavigationOptions}
      />
    </nav>
  )
}

function ProfileItem(props: {user: User; item: Item; currentPage: string; track: () => void}) {
  const {user, item, currentPage, track} = props
  const {touched, handlers} = usePress()
  // Their own profile is on its way: the item stays lit until it is there.
  const opening = usePendingBasePath()?.toLowerCase() === `/${user.username.toLowerCase()}`
  const profile = useProfile()
  const router = useRouter()
  // Lit on the member's own profile only. It was lit on `/[username]`, the route every profile is
  // drawn by, so reading someone else's profile marked this item as the page you were on.
  const viewed = router.query.username
  const onOwnProfile =
    currentPage === '/[username]' &&
    typeof viewed === 'string' &&
    viewed.toLowerCase() === user.username.toLowerCase()
  return (
    <Link
      href={item.href ?? '#'}
      className={cn(
        (touched || opening) && touchItemClass,
        onOwnProfile && selectedItemClass,
        itemClass,
      )}
      onClick={track}
      {...handlers}
    >
      <Col>
        <div className="mx-auto my-1">
          <Avatar
            size={'md'}
            username={user.username}
            avatarUrl={profile?.pinned_url ?? user.avatarUrl}
            noLink
          />
        </div>
      </Col>
    </Link>
  )
}

function NavBarItem(props: {
  item: Item
  currentPage: string
  children?: any
  user?: User | null
  className?: string
}) {
  const {item, currentPage, children, user} = props
  const t = useT()
  const track = trackCallback(`navbar: ${item.trackingEventName ?? item.name}`)
  const {touched, handlers} = usePress()
  const pendingBasePath = usePendingBasePath()
  if (item.name === 'Profile' && user) {
    return <ProfileItem user={user} item={item} currentPage={currentPage} track={track} />
  }

  const element = (
    <>
      {item.icon && <item.icon className="mx-auto my-1 size-icon-lg" />}
      {children}
      {t(item.key, item.name)}
    </>
  )

  if (!item.href) {
    return (
      <button
        className={cn(touched && touchItemClass, itemClass)}
        onClick={() => {
          track()
          item.onClick?.()
        }}
        {...handlers}
      >
        {element}
      </button>
    )
  }

  const itemPath = item.href.split('?')[0]
  const currentBasePath = '/' + (currentPage?.split('/')[1] ?? '')
  const isCurrentPage =
    currentBasePath === itemPath || !!item.alsoCurrentOn?.includes(currentBasePath)
  // The page this item leads to is on its way: it stays lit, as under the finger, until it is
  // there. Not for the page already on screen (a tap on its own item, a change of filters).
  const opening = pendingBasePath === itemPath && !isCurrentPage

  return (
    <Link
      href={item.href}
      className={cn(
        (touched || opening) && touchItemClass,
        isCurrentPage && selectedItemClass,
        itemClass,
      )}
      onClick={track}
      {...handlers}
    >
      {element}
    </Link>
  )
}

// Sidebar that slides out on mobile
export function MobileSidebar(props: {
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  sidebarNavigationOptions: NavGroups
}) {
  const {sidebarOpen, sidebarNavigationOptions, setSidebarOpen} = props

  // TODO: before uncommenting, prevent sidebar from opening for some horizontal swipe like slider filters (age, etc.) and move around stats plot
  // Touch gesture handlers to open/close the mobile sidebar on any page
  // const touchStartX = useRef<number | null>(null)
  // const touchStartY = useRef<number | null>(null)
  // const gestureHandled = useRef(false)
  // const isMobile = useIsMobile(1024) // for lg threshold, like in BottomNavBar vs Sidebar
  //
  // const HORIZONTAL_THRESHOLD = 50 // px required to count as swipe
  // // const EDGE_START_MAX = 30 // px from left edge to allow open gesture
  //
  // // Prefer global pointer events so gestures work even if a child intercepts touches
  // useEffect(() => {
  //   if (!isMobile) return
  //
  //   const onPointerDown = (e: PointerEvent) => {
  //     // console.log("onPointerDown")
  //     if (!['touch', 'mouse'].includes(e.pointerType)) return
  //     touchStartX.current = e.clientX
  //     touchStartY.current = e.clientY
  //     gestureHandled.current = false
  //   }
  //
  //   const onPointerMove = (e: PointerEvent) => {
  //     // console.log("onPointerMove")
  //     if (!['touch', 'mouse'].includes(e.pointerType)) return
  //     if (gestureHandled.current) return
  //     if (touchStartX.current == null) return
  //     const deltaX = e.clientX - touchStartX.current
  //     const deltaY = e.clientY - (touchStartY.current ?? 0)
  //
  //     // Ignore primarily vertical gestures
  //     if (Math.abs(deltaY) > Math.abs(deltaX)) return
  //
  //     if (!sidebarOpen) {
  //       // console.log("checking opening")
  //       // Open gesture: swipe right starting from the very left edge
  //       if (deltaX > HORIZONTAL_THRESHOLD) {
  //         e.preventDefault()
  //         gestureHandled.current = true
  //         setSidebarOpen(true)
  //       }
  //     } else {
  //       // Close gesture: swipe left anywhere
  //       if (deltaX < -HORIZONTAL_THRESHOLD) {
  //         e.preventDefault()
  //         gestureHandled.current = true
  //         setSidebarOpen(false)
  //       }
  //     }
  //   }
  //
  //   const onPointerUp = (_e: PointerEvent) => {
  //     // console.log("onPointerUp")
  //     touchStartX.current = null
  //     touchStartY.current = null
  //     gestureHandled.current = false
  //   }
  //
  //   const target = document.body
  //   target.addEventListener('pointerdown', onPointerDown, {passive: false})
  //   target.addEventListener('pointermove', onPointerMove, {passive: false})
  //   target.addEventListener('pointerup', onPointerUp, {passive: false})
  //
  //
  //   return () => {
  //     target.removeEventListener('pointerdown', onPointerDown)
  //     target.removeEventListener('pointermove', onPointerMove)
  //     target.removeEventListener('pointerup', onPointerUp)
  //   }
  // }, [isMobile, sidebarOpen])

  return (
    <div>
      <Transition.Root show={sidebarOpen} as={Fragment}>
        <Dialog as="div" className="fixed inset-0 z-50 flex" onClose={setSidebarOpen}>
          <Transition.Child
            as={Fragment}
            enter="transition-opacity ease-linear duration-(--duration-base)"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity ease-linear duration-(--duration-base)"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            {/* background cover */}
            <div className="bg-page/75 fixed inset-0" onClick={() => setSidebarOpen(false)} />
          </Transition.Child>
          <Transition.Child
            as={Fragment}
            enter="transition ease-in-out duration-(--duration-base) transform"
            enterFrom="-translate-x-full"
            enterTo="translate-x-0"
            leave="transition ease-in-out duration-(--duration-base) transform"
            leaveFrom="translate-x-0"
            leaveTo="-translate-x-full"
          >
            <div className="bg-surface-nav dark:border-line relative flex w-full max-w-50 dark:border-r flex-1 flex-col">
              <div className="mx-2 h-0 flex-1 overflow-y-auto">
                <Sidebar navigationOptions={sidebarNavigationOptions} isMobile />
              </div>
            </div>
          </Transition.Child>
          <div className="w-14 shrink-0" aria-hidden="true">
            {/* Dummy element to force sidebar to shrink to fit close icon */}
          </div>
        </Dialog>
      </Transition.Root>
    </div>
  )
}
