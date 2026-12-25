import {
  ChatBubbleLeftRightIcon,
  EnvelopeIcon,
  GlobeAltIcon,
  HandThumbUpIcon,
  HomeIcon,
  InformationCircleIcon,
  LifebuoyIcon,
  NewspaperIcon,
  PencilSquareIcon,
  QuestionMarkCircleIcon,
  UserCircleIcon,
  UsersIcon,
  WrenchScrewdriverIcon,
} from '@heroicons/react/24/outline'
import {
  CogIcon,
  HomeIcon as SolidHomeIcon,
  QuestionMarkCircleIcon as SolidQuestionMarkCircleIcon,
  SparklesIcon,
  UserCircleIcon as SolidUserCircleIcon,
  UsersIcon as SolidUsersIcon,
} from '@heroicons/react/24/solid'
import {IS_MAINTENANCE} from 'common/constants'
import {isAdminId} from 'common/envs/constants'
import {Profile} from 'common/profiles/profile'
import {isRuleSpace, SPACES, type SpaceSlug} from 'common/spaces'
import {User} from 'common/user'
import {buildArray} from 'common/util/array'
import {HandHeart, Sprout, Wind} from 'lucide-react'
import {ReactNode, useState} from 'react'
import {Col} from 'web/components/layout/col'
import {PrivateMessagesIcon} from 'web/components/messaging/messages-icon'
import {BottomNavBar} from 'web/components/nav/bottom-nav-bar'
import {InviteNavLabel} from 'web/components/nav/invite-nav-label'
import {NewsNavLabel} from 'web/components/nav/news-nav-label'
import {Item, NavGroups} from 'web/components/nav/sidebar-item'
import {SiteFooter} from 'web/components/site-footer'
import {SkipLink} from 'web/components/skip-link'
import {spaceBarName, spaceName} from 'web/components/spaces/space-labels'
import {AppToaster} from 'web/components/widgets/app-toaster'
import {useIsMobile} from 'web/hooks/use-is-mobile'
import {useOnline} from 'web/hooks/use-online'
import {useProfile} from 'web/hooks/use-profile'
import {useSpaces} from 'web/hooks/use-spaces'
import {useTracking} from 'web/hooks/use-tracking'
import {useUser} from 'web/hooks/use-user'
import {GoogleOneTapLogin} from 'web/lib/firebase/google-onetap-login'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {isNativeApp} from 'web/lib/util/webview'

import Sidebar from './nav/sidebar'
import {NotificationsIcon, SolidNotificationsIcon} from './notifications-icon'

export function PageBase(props: {
  trackPageView?: string | false
  trackPageProps?: Record<string, any>
  className?: string
  children?: ReactNode
  hideSidebar?: boolean
  hideBottomBar?: boolean
  /**
   * For pages sized to the viewport (the chat, the home loading state): a footer under one of those
   * would make a page scroll that is built not to. The footer is already absent in the native apps.
   */
  hideFooter?: boolean
  /**
   * The footer's content as wide as the home page and the space landing pages (90rem), so its
   * columns line up with the blocks above it. Every other page keeps the narrower 72rem.
   */
  wideFooter?: boolean
  /**
   * `hideFooter`, done in CSS, on a device that is probably a member's and until Firebase says who
   * is there (`web/lib/member-hint.ts`). For the home page, whose served HTML is the visitor's page
   * with its footer, and which shows a member the loading state from the first paint, before React
   * can set `hideFooter`. Everything `hideFooter` changes below has its counterpart in
   * `MEMBER_PENDING`, so the two states are laid out alike and nothing moves when React takes over.
   */
  hideFooterWhileMemberPending?: boolean
}) {
  const {
    trackPageView,
    trackPageProps,
    children,
    className,
    hideSidebar,
    hideBottomBar,
    hideFooter,
    wideFooter,
    hideFooterWhileMemberPending,
  } = props
  const user = useUser()
  const isMobile = useIsMobile()
  const profile = useProfile()

  const t = useT()
  const spaceNav = useSpaceNav(t)
  const bottomNavOptions = user
    ? getBottomNavigation(user, profile, spaceNav)
    : getBottomSignedOutNavigation()
  // const [isModalOpen, setIsModalOpen] = useState(false)
  const desktopSidebarOptions = getDesktopNavigation(user, spaceNav)

  const mobileSidebarOptions = getMobileSidebar(user, () => setIsAddFundsModalOpen(true), spaceNav)

  // eslint-disable-next-line react-hooks/rules-of-hooks
  if (trackPageView) useTracking(`view ${trackPageView}`, trackPageProps)
  useOnline()
  const [_, setIsAddFundsModalOpen] = useState(false)

  const colSpan = className?.split(' ').find((c) => c.startsWith('col-span-')) ?? 'col-span-8'
  const restClassName = className
    ?.split(' ')
    .filter((c) => !c.startsWith('col-span-'))
    .join(' ')
  // Centre a narrower page in the ten page columns, the way the footer centres its content in the
  // same span: a `col-span-8` page starts at column 3, leaving one empty column on each side. Spelt
  // out as literals so Tailwind sees the class names. Odd spans can't centre on the grid and keep the
  // default (left-aligned) placement.
  // Always pinned to a page column: when the rail is collapsed it floats out of the grid, and an
  // auto-placed `main` would otherwise drop into the empty sidebar column.
  const colStart = COL_STARTS[colSpan] ?? 'lg:col-start-2'
  const pending = hideFooterWhileMemberPending ? MEMBER_PENDING : undefined

  return (
    <>
      <SkipLink />
      <GoogleOneTapLogin className="fixed bottom-12 right-4 z-1000" />
      <Col
        className={cn(
          'pb-page-base lg:pb-0', // bottom bar padding
          'text-fg mx-auto min-h-screen w-full lg:grid',
          // The sidebar column is sized by its own content (and collapses to a single button); the
          // remaining ten columns split the rest, so `col-span-8` / `col-span-10` keep their meaning.
          'lg:grid-cols-[auto_repeat(10,minmax(0,1fr))]',
        )}
      >
        <AppToaster
          position={isMobile ? 'bottom-center' : 'top-center'}
          containerClassName="bottom-17.5!"
        />
        {/* Maintenance banner */}
        {IS_MAINTENANCE && (
          <div className="lg:col-span-full w-full bg-warning text-fg-inverse text-center text-small py-2 px-3">
            Maintenance in progress: Some features may be broken for the next few hours.
          </div>
        )}
        {/* `lg:row-span-2` so the rail's grid area runs down past the footer row: a sticky element
            can't leave its own area, so without it the rail would slide up out of view just as the
            footer scrolled in.
            Only when there is a footer row to run past. Spanning two rows creates the second one
            whether or not anything sits in it, and the grid then hands an empty row its share of the
            viewport: a `hideFooter` page whose content has no height of its own (the constellation is
            absolutely positioned) was left with a sliver at the top. */}
        {hideSidebar ? (
          <div className={cn('lg:flex', !hideFooter && 'lg:row-span-2', pending?.rail)} />
        ) : (
          <Sidebar
            navigationOptions={desktopSidebarOptions}
            className={cn(
              'sticky top-0 hidden self-start px-2 lg:flex sidebar-nav bg-surface-nav dark:border-r dark:border-line',
              !hideFooter && 'lg:row-span-2',
              pending?.rail,
            )}
          />
        )}
        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'flex flex-1 flex-col lg:mt-6 xl:px-2',
            // At least one screen tall, so the footer starts below the fold: on a page with a few
            // lines of content (blog, leaderboard, members, notifications, contact) it used to rise
            // into the first screen and fill two thirds of it. Not in the native apps, which have no
            // footer: there it would only make a short page scroll past its end.
            !hideFooter && 'min-h-screen in-[.native-app]:min-h-0',
            pending?.main,
            colStart,
            colSpan,
            restClassName,
          )}
        >
          {children}
        </main>
        {/* Its own grid row, spanning the ten page columns whatever `col-span` the page asked for, so
            it is the same width on a `col-span-8` page as on the `col-span-10` home. */}
        {!hideFooter && (
          <SiteFooter
            className={cn('lg:col-start-2 lg:col-span-10', pending?.footer)}
            wide={wideFooter}
          />
        )}
      </Col>
      {!hideBottomBar && (
        <BottomNavBar
          sidebarNavigationOptions={mobileSidebarOptions}
          navigationOptions={bottomNavOptions}
        />
      )}
    </>
  )
}

// What `hideFooter` does, as classes that apply while `<html>` is marked as probably a member's
// (`hideFooterWhileMemberPending`): no footer, so no second row for the rail to span (an empty one
// is handed half the rail's height, and the page scrolls), and no screen-tall `<main>` to push a
// footer below the fold. Important, since each one undoes a class of the same element.
const MEMBER_PENDING = {
  rail: 'in-[.maybe-member]:lg:row-span-1!',
  main: 'in-[.maybe-member]:min-h-0!',
  footer: 'in-[.maybe-member]:hidden!',
}

// Column 1 is the sidebar; the page columns are 2–11.
const COL_STARTS: Record<string, string> = {
  'col-span-2': 'lg:col-start-6',
  'col-span-4': 'lg:col-start-5',
  'col-span-6': 'lg:col-start-4',
  'col-span-8': 'lg:col-start-3',
  'col-span-10': 'lg:col-start-2',
}

// Outline in the rail and on the bottom bar; solid on the bar for the page on screen (`activeIcon`)
// — same split as Messages and Notifs. Every tab of the bar was a filled glyph before.
const Profiles = {
  key: 'nav.people',
  name: 'People',
  href: '/',
  icon: UsersIcon,
  activeIcon: SolidUsersIcon,
}
const Home = {
  key: 'nav.home',
  name: 'Home',
  href: '/',
  icon: HomeIcon,
  activeIcon: SolidHomeIcon,
}
// Out of the rail: it is in the footer and linked from Help, and a thirteen-row rail hid the four
// rows that matter. Still defined for the native drawer's `appOnly` cluster below, since the apps
// have no footer.
const Faq = {
  key: 'nav.faq',
  name: 'FAQ',
  href: '/faq',
  icon: InformationCircleIcon,
}
const About = {
  key: 'nav.about',
  name: 'About',
  href: '/about',
  icon: QuestionMarkCircleIcon,
  activeIcon: SolidQuestionMarkCircleIcon,
}
const Signin = {
  key: 'nav.sign_in',
  name: 'Sign in',
  href: '/signin',
  icon: UserCircleIcon,
  activeIcon: SolidUserCircleIcon,
}
const Notifs = {
  key: 'nav.notifs',
  name: 'Notifs',
  href: `/notifications`,
  icon: NotificationsIcon,
  activeIcon: SolidNotificationsIcon,
}
// App drawer only (see `appOnly`): /contact also lists the channels the web footer shows as icons.
const Contact = {
  key: 'nav.contact',
  name: 'Contact',
  href: '/contact',
  icon: EnvelopeIcon,
}
// Out of the rail for the same reason as FAQ. The page is a hub of links the web footer already
// carries, so the web no longer links to it; the native drawer's `appOnly` cluster does, since the
// apps have no footer.
const Organization = {
  key: 'nav.organization',
  name: 'Organization',
  href: '/organization',
  icon: GlobeAltIcon,
}
const Vote = {
  key: 'nav.vote',
  name: 'Vote',
  href: '/vote',
  icon: HandThumbUpIcon,
}
// Hidden from the nav until there are testimonials to send people to — an empty wall is worse proof
// than no wall. Uncomment this and its entry in `base` below once the first stories are approved.
// const Testimonials = {
//   key: 'nav.testimonials',
//   name: 'Stories',
//   href: '/testimonials',
//   icon: ChatBubbleBottomCenterTextIcon,
// }
// "Help" rather than "Contact": the rail row is where someone goes when stuck, and /help answers
// that first (support, safety, security) with the contact form one link in. /contact itself stays
// in the footer under its own name.
const Help = {
  key: 'nav.help',
  name: 'Help',
  href: '/help',
  icon: LifebuoyIcon,
}
const Blog = {
  key: 'nav.blog',
  name: 'Blog',
  href: '/blog',
  icon: PencilSquareIcon,
}
const News = {
  key: 'nav.news',
  name: "What's new",
  href: '/news',
  icon: NewspaperIcon,
  children: <NewsNavLabel />,
}
const Settings = {
  key: 'nav.settings',
  name: 'Settings',
  href: '/settings',
  icon: CogIcon,
}
// Hidden from the nav for now; re-add to `base` below with the CalendarIcon import when unhiding.
// const Events = {
//   key: 'nav.events',
//   name: 'Events',
//   href: '/events',
//   icon: CalendarIcon,
// }
// Not translated on purpose: only admins ever see it, and it's an internal-tools index.
const Admin = {
  key: 'nav.admin',
  name: 'Admin',
  href: '/admin',
  icon: WrenchScrewdriverIcon,
}

// Members only, reading included (docs/forum.md), so a signed-out visitor gets no link to it: the
// page would only show them the sign-in prompt. Its place in the group: `secondaryFor` below.
const Forum = {
  key: 'nav.forum',
  name: 'Forum',
  href: '/forum',
  icon: ChatBubbleLeftRightIcon,
}

// The scrolling middle of the rail (see `NavGroups`), one cluster: a hairline around About alone
// read as a mistake. Split it into "what's happening" / "what Compass is" again once there is a
// second row for the latter — Testimonials belongs next to About because it answers the same
// question, "is this for me?", with the one kind of evidence we cannot write ourselves.
// const secondary = [[Vote, News, Blog, About]]
const secondaryFor = (user: User | null | undefined) => [
  buildArray<Item>(Vote, !!user && Forum, Blog, News, About),
]

// Stable components for the Messages icon to prevent re-mounting on every render. Outline in the
// rail, where the rows are line icons, and on the bottom bar; solid on the bar for the page on screen.
const MessagesIconOutline = (props: any) => <PrivateMessagesIcon {...props} />
const MessagesIconSolid = (props: any) => <PrivateMessagesIcon solid {...props} />

const Messages: Item = {
  key: 'nav.messages',
  name: 'Messages',
  href: '/messages',
  icon: MessagesIconOutline,
  activeIcon: MessagesIconSolid,
}

/**
 * The one nav entry that exists to be *noticed* rather than navigated to.
 *
 * Sits with the personal items above the reference links, because it is about this member and not
 * about the site. Points at `/referrals` rather than `/constellation`: the link is a standing
 * invitation to do something, and the page it opens should be the one with the thing to do on it —
 * the constellation is one click further, behind its own much louder button.
 */
const Invite = {
  key: 'nav.invite',
  name: 'Invite',
  href: '/referrals',
  icon: SparklesIcon,
  children: <InviteNavLabel />,
}

/**
 * The navigation of spaces (docs/spaces.md §7.2). There is no generic "Spaces" item: a member gets
 * one item per space they are in, named after it. A vegan who has not joined gets the Vegan space
 * too, leading to its page and the join prompt there. A member who chose "only my spaces" has no
 * "People": their spaces take its place.
 */
type SpaceNav = {
  items: Item[]
  /** The first item as the bottom bar names it: "Vegans", where the sidebar says "Vegan space". */
  barItem?: Item
  replacesPeople: boolean
  /** The pages of the member's spaces, where "People" is lit while they have no item of their own. */
  peopleAlsoOn: string[]
}

/**
 * Off for now (Martin, 2026-11-29): "People", "Vegan space" and "Impact space" as three equal items
 * read as three separate groups, when People already holds the members of the member's spaces. The
 * row of scopes at the top of each directory (`DirectoryScope`) is how a member moves between them.
 *
 * One item survives while this is off: a member who chose "only my spaces" has no People page, so
 * their first space still stands where People does. Their second space, if any, is in the row.
 * Turn this on to bring back one item per space, and the Vegan space for a vegan who has not joined.
 *
 * Narrowed the same day (Martin): the item is "People" for everyone but a member who is in one
 * space and found only inside it (`soleSpace`). That space is all of Compass to them, so its name
 * stands where People does, and the root page draws its directory. A space-only member of two
 * spaces has "People": their root holds everyone in at least one of their spaces (`ResolvedHome`
 * in `pages/index.tsx`), and each space is in the row of scopes.
 */
const SPACES_IN_NAVIGATION: boolean = false

// Air for the Covid-conscious space, not a shield: the space promises no safety
// (docs/covid-conscious-space.md §6.1).
const SPACE_ICONS: Record<SpaceSlug, Item['icon']> = {
  vegan: Sprout,
  impact: HandHeart,
  'covid-conscious': Wind,
}

function useSpaceNav(t: ReturnType<typeof useT>): SpaceNav {
  const {memberships, spaces, soleSpace} = useSpaces()
  const inSpaces = memberships.map((m) => m.space)
  // Only a space with a rule a profile can meet: everyone "can join" the Impact space, which is a
  // statement to confirm, and offering it to every member would be the generic item again.
  const eligible = spaces.filter((s) => s.canJoin && isRuleSpace(s.space)).map((s) => s.space)
  // const shown = SPACES_IN_NAVIGATION
  //   ? [...inSpaces, ...eligible]
  //   : isSpaceOnly
  //     ? inSpaces.slice(0, 1)
  //     : []
  const shown = SPACES_IN_NAVIGATION ? [...inSpaces, ...eligible] : soleSpace ? [soleSpace] : []
  const items: Item[] = shown.map((space) => ({
    // Not a translation key of `nav.*`: the name is already translated, and `SidebarItem` falls
    // back to `name` for a key it does not know.
    key: `nav.space.${space}`,
    name: spaceName(space, t),
    href: SPACES[space].href,
    icon: SPACE_ICONS[space],
    // The root page draws a sole space's directory, so its item is the current one there too.
    alsoCurrentOn: space === soleSpace ? ['/'] : undefined,
  }))
  return {
    items,
    barItem: items[0] && {...items[0], name: spaceBarName(shown[0], t)},
    // replacesPeople: isSpaceOnly,
    replacesPeople: !!soleSpace,
    peopleAlsoOn: SPACES_IN_NAVIGATION ? [] : inSpaces.map((space) => SPACES[space].href),
  }
}

function getBottomNavigation(user: User, profile: Profile | null | undefined, spaceNav: SpaceNav) {
  return buildArray<Item>(
    // One slot: a space-only member's first space stands where People does.
    spaceNav.replacesPeople && spaceNav.barItem
      ? spaceNav.barItem
      : {...Profiles, alsoCurrentOn: spaceNav.peopleAlsoOn},
    // Messages before Notifs, as in the rail (see `getDesktopNavigation`). The bar had Notifs
    // second and Messages fourth, with the profile between them.
    Messages,
    Notifs,
    {
      key: 'nav.profile',
      name: 'Profile',
      href: profile === null ? '/signup' : `/${user.username}`,
      icon: SolidHomeIcon,
    },
  )
}

const getBottomSignedOutNavigation = () => [Home, About, Signin]

// Messages above Notifs: messaging is the thing itself, notifications are about it.
const getDesktopNavigation = (user: User | null | undefined, spaceNav: SpaceNav): NavGroups => ({
  primary: user
    ? buildArray<Item>(
        !spaceNav.replacesPeople && {...Profiles, alsoCurrentOn: spaceNav.peopleAlsoOn},
        ...spaceNav.items,
        Messages,
        Notifs,
        Invite,
      )
    : [],
  secondary: secondaryFor(user),
  utility: user ? buildArray(Settings, Help, isAdminId(user.id) && Admin) : [Help],
})

// The rows the native apps would otherwise lose: on the web they live in the footer, which the apps
// don't render, and nothing else links to /organization or to the channels listed on /contact.
const appOnly = [Faq, Organization, Contact]

// The drawer behind the bottom bar's menu button. People, Messages, Notifs and Profile are already
// on the bar itself, so only Invite is left of the daily-use band. Reading `isNativeApp()` here is
// hydration-safe: the drawer only mounts once opened, long after the first client render.
const getMobileSidebar = (
  user: User | null | undefined,
  _toggleModal: () => void,
  spaceNav: SpaceNav,
): NavGroups => ({
  // The spaces that did not get the bar's People slot.
  primary: user
    ? [...(spaceNav.replacesPeople ? spaceNav.items.slice(1) : spaceNav.items), Invite]
    : [],
  secondary: isNativeApp() ? [...secondaryFor(user), appOnly] : secondaryFor(user),
  utility: user ? buildArray(Settings, Help, isAdminId(user.id) && Admin) : [Help],
})
