import {ArrowLeftOnRectangleIcon, ArrowRightOnRectangleIcon} from '@heroicons/react/24/outline'
import {StarIcon} from '@heroicons/react/24/solid'
import Router, {useRouter} from 'next/router'
import {Fragment} from 'react'
import {LuPanelLeft} from 'react-icons/lu'
import {Button, ColorType, SizeType} from 'web/components/buttons/button'
import DropdownMenu from 'web/components/comments/dropdown-menu'
import {LanguagePicker} from 'web/components/language/language-picker'
import {useAppDownload} from 'web/hooks/use-app-download'
import {useIsNativeApp} from 'web/hooks/use-is-native-app'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {useProfile} from 'web/hooks/use-profile'
import {useStoreReviewUrl} from 'web/hooks/use-review-prompt'
import {useIsSignUpCtaVisible} from 'web/hooks/use-signup-cta-visible'
import {useUser} from 'web/hooks/use-user'
import {firebaseLogout} from 'web/lib/firebase/users'
import {useT} from 'web/lib/locale'
import {withTracking} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'
import {startSignup} from 'web/lib/util/signup'

import SiteLogo from '../site-logo'
import {ProfileSummary} from './profile-summary'
import {NavGroups, SidebarItem} from './sidebar-item'

export default function Sidebar(props: {
  className?: string
  isMobile?: boolean
  style?: React.CSSProperties
  navigationOptions: NavGroups
}) {
  const {className, isMobile, style} = props
  const router = useRouter()
  const currentPage = router.asPath
  // console.log(router)

  const user = useUser()
  const profile = useProfile()

  const navOptions = props.navigationOptions

  const t = useT()
  const pageCtaVisible = useIsSignUpCtaVisible()
  // Already on the sign-up page, where "Write your profile" would only link back to itself.
  const onRegisterPage = router.pathname === '/register'

  // Desktop only: the mobile sidebar is already a slide-out drawer with its own close gesture.
  const [storedCollapsed, setCollapsed] = usePersistentLocalState(false, 'sidebar-collapsed-v1')
  const collapsed = !isMobile && storedCollapsed

  // After mount, not during render: in dev mode the shell loads pages the server rendered for a
  // browser, and reading Capacitor here made every page fail hydration (web/hooks/use-is-native-app.ts).
  const isApp = useIsNativeApp()

  // Resolved per device, so an iPhone gets the App Store and a Pixel gets Play without a
  // disambiguation page in between. Falls back to /download — which asks the question properly —
  // on desktop, before hydration, and while the iOS listing is still a placeholder.
  const appDownload = useAppDownload()

  // The counterpart inside the app, and the only place linking out to a store listing is right: it is
  // member-initiated. On iOS it is also the only *permitted* mechanism for a button — Apple's HIG
  // forbids calling requestReview from a tap. Null until the App Store listing exists.
  const reviewUrl = useStoreReviewUrl()

  const toggleButton = !isMobile && (
    <button
      type="button"
      onClick={() => setCollapsed(!collapsed)}
      aria-label={
        collapsed
          ? t('nav.expand_sidebar', 'Open sidebar')
          : t('nav.collapse_sidebar', 'Close sidebar')
      }
      aria-expanded={!collapsed}
      aria-controls="main-navigation"
      className={cn(
        'shrink-0 rounded-control p-2 transition',
        // Collapsed, it floats bare over the page, so it takes the page's ink rather than the
        // always-light rail text.
        // That did not hold in the light theme: the `nav` around it still carries `bg-surface-nav`,
        // which turns `text-fg` white for everything inside it (tokens.css), whatever background is
        // then forced on it. So the icon was white on the white page. The button now has a surface
        // of its own, which is what restores the page's ink inside the rail's scope, and a hairline:
        // a control floating over whatever scrolls under it needs an edge in both themes anyway.
        collapsed
          ? 'bg-surface text-fg ring-1 ring-line-control hover:bg-surface-sunken'
          : 'text-fg-inverse opacity-70 hover:bg-fg-inverse/10 hover:opacity-100',
      )}
    >
      <LuPanelLeft className="size-icon" aria-hidden="true" />
    </button>
  )

  if (collapsed) {
    // Floats over the top-left corner instead of sitting in the grid, so the sidebar's `auto`
    // column shrinks to nothing and the page gets the full screen width. The `!` overrides beat the
    // rail's own `sticky` / padding / background passed in from page-base.
    return (
      <nav
        id="main-navigation"
        aria-label="Sidebar"
        data-testid="sidebar"
        className={cn(
          'flex flex-col',
          className,
          // `border-0!`: the rail's right-hand hairline in the dark theme (`dark:border-r`, from
          // page-base) came along too, and stood as a short stroke beside the button.
          'fixed! left-2 top-[calc(var(--tnh)+0.5rem)] sm:top-[calc(var(--tnh)+1.5rem)] z-40 p-0! bg-transparent! border-0!',
        )}
        style={style}
      >
        {toggleButton}
      </nav>
    )
  }

  return (
    <nav
      id="main-navigation"
      aria-label="Sidebar"
      data-testid="sidebar"
      className={cn(
        // Sized to its widest row rather than to a grid fraction, so wide screens give the extra room
        // to the page. Capped so one long member name cannot stretch the rail.
        'flex flex-col h-[calc(100dvh-var(--hloss))] mb-[calc(var(--bnh))] mt-[calc(var(--tnh))]',
        !isMobile && 'w-max max-w-64',
        className,
      )}
      style={style}
    >
      {/* The drawer has no collapse toggle before the name, so the name is inset by the rows' own
          padding and starts on the column of their icons. */}
      <div className={cn('flex items-center gap-1 pb-2 pt-2 sm:pt-6', isMobile && 'pl-3')}>
        {toggleButton}
        <SiteLogo hideIcon className={'text-black invert pb-0! pt-0! sm:pt-0!'} />
      </div>

      <div className="h-px bg-fg-inverse/10 mb-3" />

      {/* Sign in / out lives up here rather than at the foot of the rail, which saves a row. */}
      {user === undefined && <div className="h-11 mb-3" />}
      {user && (
        <div className="mb-3 flex items-center gap-1">
          <ProfileSummary
            user={user}
            className="min-w-0 flex-1 text-fg-inverse transition-colors hover:bg-fg-inverse/10"
            currentPage={currentPage}
          />
          <DropdownMenu
            withinOverflowContainer
            testId="sidebar-user-menu"
            closeOnClick
            menuWidth="w-40"
            buttonClass={
              'text-fg-inverse rounded-control p-2 opacity-70 hover:bg-fg-inverse/10 hover:opacity-100'
            }
            items={[
              {
                name: t('nav.sign_out', 'Sign out'),
                icon: <ArrowRightOnRectangleIcon className="size-icon" aria-hidden="true" />,
                onClick: logout,
              },
            ]}
          />
        </div>
      )}
      {user === null && (
        <div className="mb-3 flex flex-col">
          <SidebarItem
            item={{
              key: 'nav.sign_in',
              name: 'Sign in',
              icon: ArrowLeftOnRectangleIcon,
              href: '/signin',
            }}
            currentPage={currentPage}
          />
        </div>
      )}

      <div className="h-px bg-fg-inverse/10 mb-4" />

      {/* Daily-use rows, pinned: never scroll out from under the profile chip. */}
      {navOptions.primary.length > 0 && (
        <>
          <div className="flex flex-col gap-1">
            {navOptions.primary.map((item) => (
              <SidebarItem key={item.key} item={item} currentPage={currentPage} />
            ))}
          </div>
          <div className="h-px bg-fg-inverse/10 my-4" />
        </>
      )}

      {/* The one band that scrolls. `min-h-0` lets it shrink inside the flex column instead of
          pushing the utility band off the bottom of a short screen. */}
      <div className="mb-4 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden">
        {navOptions.secondary.map((cluster, i) => (
          <Fragment key={i}>
            {i > 0 && <div className="h-px bg-fg-inverse/10 my-3" />}
            {cluster.map((item) => (
              <SidebarItem key={item.key} item={item} currentPage={currentPage} />
            ))}
          </Fragment>
        ))}

        {/* `py-3` matches the hero's "Write your profile", so the two read as the same button. Same label
            too: one action, one verb, on the page and in the sidebar (ui-guidelines §5).
            Faded out while the page shows its own sign-up button, so the CTA is never on screen twice,
            and on /register itself.
            `invisible` rather than unmounting, so the rows below do not jump. */}
        {user === null && (
          <SignUpButton
            className={cn(
              'mt-4 py-3! transition-[opacity,visibility] duration-(--duration-fast)',
              (pageCtaVisible || onRegisterPage) && 'invisible opacity-0',
            )}
            text={t('home.cta.write_profile', 'Write your profile')}
          />
        )}

        {user && profile === null && (
          <Button className="mt-2" onClick={() => router.push('signup')}>
            Create a profile
          </Button>
        )}
      </div>
      {/* Utility band, pinned to the foot: settings, help, admin tools, then the app row. */}
      <div className="mb-3 mt-auto flex flex-col gap-1">
        <div className="h-px bg-fg-inverse/10 mb-1" />
        {navOptions.utility.map((item) => (
          <SidebarItem key={item.key} item={item} currentPage={currentPage} />
        ))}
        {/* Hidden inside the shell for the obvious reason, and because an "install the app" row in
            the app is the kind of thing App Review notices. */}
        {!isApp && (
          <SidebarItem
            item={{
              key: appDownload.key,
              name: appDownload.label,
              icon: appDownload.icon,
              href: appDownload.href,
            }}
            currentPage={currentPage}
          />
        )}
        {/* Shown only inside the app, where the row can actually reach a store. It earns its place
            because of the quota: a member who wants to say something after their three system
            prompts are spent has no other route. See docs/app-store-reviews.md §7. */}
        {isApp && reviewUrl && (
          <SidebarItem
            item={{
              key: 'nav.rate_app',
              name: 'Rate Compass',
              icon: StarIcon,
              href: reviewUrl,
            }}
            currentPage={currentPage}
          />
        )}
        {/* Signed out, in the native app only. On the web the footer has the language picker, and
            here it sat under the Next.js dev badge and repeated it. The app has no footer. */}
        {user === null && isApp && (
          <LanguagePicker
            className={'w-fit mx-3 mt-2 mb-2 bg-transparent border-fg-inverse/20 text-fg-inverse'}
          />
        )}
      </div>
    </nav>
  )
}

const logout = async () => {
  // log out, then go home: nearly every page a member is on (their profile, messages, settings,
  // other members-only profiles) was rendered for them and is a wall or an error once signed out,
  // and no page redirects signed-out visitors on its own.
  await withTracking(firebaseLogout, 'sign out')()
  await Router.replace('/')
}

export const SignUpButton = (props: {
  text?: string
  className?: string
  color?: ColorType
  size?: SizeType
}) => {
  const {className, text, color, size} = props
  const t = useT()

  return (
    <Button
      color={color ?? 'signup'}
      size={size ?? 'xl'}
      onClick={startSignup}
      className={cn('w-full', className)}
    >
      {text ?? t('home.cta.write_profile', 'Write your profile')}
    </Button>
  )
}

// export const SignUpAsMatchmaker = (props: {
//   className?: string
//   size?: SizeType
// }) => {
//   const {className, size} = props
//
//   return (
//     <Button
//       color={'indigo-outline'}
//       size={size ?? 'md'}
//       onClick={firebaseLogin}
//       className={cn('w-full', className)}
//     >
//       Sign up as matchmaker
//     </Button>
//   )
// }
