import {OG_DESCRIPTION} from 'common/constants'
import {debug} from 'common/logger'
import {SPACES} from 'common/spaces'
import {User} from 'common/user'
import {useRouter} from 'next/router'
import {useEffect, useLayoutEffect, useState} from 'react'
import {HomePage} from 'web/components/home/home'
import {HomeLoadingAnimation} from 'web/components/home/home-loading-animation'
import {Col} from 'web/components/layout/col'
import {OrganizationJsonLd} from 'web/components/organization-json-ld'
import {PageBase} from 'web/components/page-base'
import {ProfilesHome} from 'web/components/profiles/profiles-home'
import {SEO} from 'web/components/SEO'
import {homeWaitsForHero} from 'web/hooks/use-hero-wait'
import {useNativeSplashHold} from 'web/hooks/use-native-splash-hold'
import {getRememberedHomeSpace, rememberHomeSpace, useSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {EMPTY_HOME, getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'
import {useLocale, useT} from 'web/lib/locale'
import {MIN_MEMBERS_SHOWN, profileWordsShown} from 'web/lib/marketing-stats'
import {isMemberPending} from 'web/lib/member-hint'
import {cn} from 'web/lib/util/cn'

// To simulate downtime, you need the error to happen at runtime, not at build time.
// That means the page must be server-rendered, not statically generated.
// export async function getServerSideProps() {
//   throw new Error('500 - Test downtime');
// }

// The visitor's page is built on the server with the members and numbers it shows (see
// `web/lib/home/home-data.ts`), and rebuilt on a timer. A signed-in member gets the directory instead,
// decided in the browser as before.
//
// The mobile app's build removes this export (`SSG_PAGES` in `scripts/build_web_view.sh`), so the page
// gets no `home` there: it starts from `EMPTY_HOME` and the browser reads the members and numbers
// from the API (`useLiveHome`).
export const getStaticProps = getHomeStaticProps()

export default function ProfilesPage({home = EMPTY_HOME}: {home?: HomeData}) {
  const user = useUser()
  const t = useT()
  const {locale} = useLocale()
  // The average length of a profile, from the stats the page is built with (`getStaticProps`), so
  // the number is in the served HTML a search engine reads. The same path and the same conditions as
  // "Who you'd be joining" (`home-content.ts`) and About's opening (`useProfileWords`): over the
  // members floor and the words floor, or the description without it.
  const stats = home.stats
  const words =
    stats && stats.profiles >= MIN_MEMBERS_SHOWN
      ? profileWordsShown(stats.averageFreeTextChars)
      : undefined

  return (
    <>
      {/* The title a search result shows as its link. The site-wide default is "Compass" alone, a common
          word nobody finds us by, so the home page names what Compass is for. Only for a visitor (and so
          in the served HTML, where `user` is still undefined): a member's tab on the directory keeps the
          short default. */}
      {!user && (
        <SEO
          title={t('home.seo.title', 'Find a partner and close friends by shared values')}
          // A number is what the other results in a list of ten do not have (docs/positioning.md §6).
          // `.v2` keys: the site description changed on 2026-11-29.
          // New keys again on 2026-12-12: "a page" for "long profiles", and no "no investors".
          description={
            words !== undefined
              ? t(
                  'home.seo.description_words.v2',
                  'The free directory to find a life partner and close friends. Profiles run to {words} words on average, and a first message must be a paragraph. No ads.',
                  {words: words.toLocaleString(locale)},
                )
              : t('home.seo.description.v3', OG_DESCRIPTION)
          }
          url="/"
        />
      )}
      {/* Outside the auth branch on purpose. `useUser()` is `undefined` until Firebase resolves, which
          on the server is always — so anything rendered only in the resolved branch is absent from the
          served HTML, and this is the one thing on the page that exists for a crawler. It describes
          Compass rather than the visitor, so it is the same markup either way. */}
      <OrganizationJsonLd />
      {/* A visitor is the one case that must not wait for Firebase: the page is in the served HTML,
          for the reader and for a search engine. On a device where a member has signed in before
          (`useMaybeMember`), the loading mark is kept instead, so they do not see the visitor's
          page flash before their directory.
          The served HTML holds both, and a class set on `<html>` before the first paint picks one
          (`web/lib/member-hint.ts`): waiting for React to pick left the visitor's page on screen
          until the JavaScript had loaded, which on a phone is the flash itself. */}
      <Home user={user} home={home} />
    </>
  )
}

/**
 * Whether this device is probably a member's and Firebase has not said yet, read before the first
 * paint. False on the server and for the first render, so the served HTML and the hydrated page
 * agree; a layout effect then flips it before anything is drawn. The hint is the class the script in
 * `<head>` puts on `<html>` when a member was signed in at this device's last visit, the same one
 * the styles below are written against, so the two cannot disagree. Signing out removes it: a
 * returning visitor gets their page at once.
 *
 * Until it flips, the choice is made in CSS. Once it has, the visitor's page is taken out of the
 * tree rather than left hidden, so it does not keep running under the loading mark.
 */
function useMaybeMember() {
  const [maybeMember, setMaybeMember] = useState(false)
  useLayoutEffect(() => setMaybeMember(isMemberPending()), [])
  return maybeMember
}

// `<main>` with nothing but the loading mark in it: no top margin and no side padding, so the mark
// has the whole content area and, from `lg` up, the page does not scroll. (On a phone it still does,
// by the height the bottom bar reserves under the page.)
const LOADING_MAIN = 'lg:mt-0! xl:px-0!'
// The same, in the served HTML, for a device that is probably a member's: there the choice is the
// browser's, by the class on `<html>`, before React has run.
const MEMBER_PENDING_MAIN = 'in-[.maybe-member]:lg:mt-0! in-[.maybe-member]:xl:px-0!'

function Home(props: {
  /** `undefined` while Firebase has not answered, `null` once it has said nobody is signed in. */
  user: User | null | undefined
  home: HomeData
}) {
  const {user, home} = props
  const maybeMember = useMaybeMember()
  /**
   * Firebase has answered, and nobody is signed in. `!user` alone cannot say so: it is also true
   * while the answer is awaited, on a device with no hint that a member uses it.
   */
  const signedOut = user === null
  debug('user:', user)
  // A member who chose "only my spaces" gets their space's directory here, the one they joined
  // first, whatever brought them to `/` (docs/spaces.md §7.1). The page waits for the answer rather
  // than draw the general directory and swap it: after the first visit it comes from localStorage.
  // The server enforces the rule regardless; this only picks which directory to draw.
  //
  // Since 2026-11-29 (Martin) the root always holds all the people this member can find. For a
  // member who chose "only my spaces" and is in two, that is everyone in at least one of their
  // spaces, which is what the server already returns to them from the general list
  // (`findableBySql`): the page is "People", and says so under its title (`PeopleDirectoryHeader`).
  // Drawing their first space here hid the members of their second one behind a switch. With one
  // space, all they can find is that space, so its directory is still what is drawn (`soleSpace`).
  // `space` below is what this device remembers for a signed-out visit, as before.
  //
  // `settled` and not `loaded`: if the request for their spaces fails, the page stops waiting and
  // draws the general directory, where it used to keep the loading mark until a reload.
  const {loaded, settled, isSpaceOnly, memberships, soleSpace} = useSpaces()
  const space = user && isSpaceOnly ? memberships[0]?.space : undefined

  // Signed out, the root is the general home page, since the visitor is not known. On a device where
  // a member of a space was last signed in, it opens their space's page instead (§7.1).
  const router = useRouter()
  useEffect(() => {
    if (space) rememberHomeSpace(space)
    else if (user && loaded) rememberHomeSpace(undefined)
    // Only once Firebase has said nobody is signed in. Before that `user` is null for a member too,
    // and a member whose device remembered a space was sent to that space's page from `/` on every
    // load, before their own directory could be drawn.
    else if (signedOut) {
      const remembered = getRememberedHomeSpace()
      if (remembered) void router.replace(SPACES[remembered].href)
    }
  }, [user, signedOut, loaded, space])

  // Firebase has not answered. The page is the visitor's, unless the device is probably a member's.
  const awaiting = user === undefined
  // Nothing but the loading mark: a member is expected, or is here and their spaces are not.
  const loadingOnly = (awaiting && maybeMember) || (!!user && !settled)
  // The visitor's page is there and held back for its photo, in the mobile app (`useHeroWait`). It
  // starts from the same rule as the page, so the mark is in the app's HTML from the first paint.
  const [heroPending, setHeroPending] = useState(() => homeWaitsForHero(home))
  const visitorWaits = !user && !loadingOnly && heroPending
  // The mobile app's opening screen stays closed while the page is nothing but its loading mark
  // (`web/lib/native-splash.ts`): it opens on the page, not on a second wait.
  useNativeSplashHold('home', awaiting || loadingOnly || visitorWaits)

  // One `PageBase` and one loading mark for every state, at the same place in the tree. The mark in
  // the served HTML is then the one React keeps through hydration, through Firebase's answer and
  // through the wait for the member's spaces: it is drawn once and keeps turning, where a mark per
  // state started again from nothing each time (it fades in after 300ms).
  return (
    <PageBase
      trackPageView={loadingOnly ? 'loading' : 'user profiles'}
      className={cn(
        'col-span-10',
        visitorWaits ? LOADING_MAIN : awaiting ? MEMBER_PENDING_MAIN : loadingOnly && LOADING_MAIN,
      )}
      hideFooter={loadingOnly || visitorWaits}
      hideFooterWhileMemberPending
      wideFooter={!user}
    >
      {(awaiting || loadingOnly || visitorWaits) && (
        // While Firebase is awaited the mark shows only on a member's device, by the class on
        // `<html>`, or while the visitor's page waits for its photo. `contents`, so the mark is laid
        // out as a child of `<main>` as it expects.
        <div
          className={awaiting && !visitorWaits ? 'hidden in-[.maybe-member]:contents' : 'contents'}
        >
          <HomeLoadingAnimation withoutSlowNote={awaiting && !maybeMember && !visitorWaits} />
        </div>
      )}
      {!loadingOnly && (
        // Hidden on a member's device until Firebase answers, which is when the class goes.
        <Col className="items-center in-[.maybe-member]:hidden">
          <Col className={'w-full rounded-detail px-3 sm:px-4'}>
            {user ? (
              <ProfilesHome space={soleSpace} />
            ) : (
              <HomePage home={home} onWaitingChange={setHeroPending} />
            )}
          </Col>
        </Col>
      )}
    </PageBase>
  )
}
