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
import {getRememberedHomeSpace, rememberHomeSpace, useSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {EMPTY_HOME, getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'
import {useLocale, useT} from 'web/lib/locale'
import {MIN_MEMBERS_SHOWN, profileWordsShown} from 'web/lib/marketing-stats'
import {getLastSignInMethod} from 'web/lib/util/signup'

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
  const maybeMember = useMaybeMember()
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
          description={
            words !== undefined
              ? t(
                  'home.seo.description_words',
                  'The free directory to find a life partner and close friends. Profiles run to {words} words on average, and a first message must be a paragraph. No ads, no investors.',
                  {words: words.toLocaleString(locale)},
                )
              : t('home.seo.description.v2', OG_DESCRIPTION)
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
          page flash before their directory. */}
      {user === undefined && maybeMember ? (
        <LoadingHome />
      ) : (
        <ResolvedHome user={user ?? null} signedOut={user === null} home={home} />
      )}
    </>
  )
}

/**
 * Whether this device has signed in before, read before the first paint. False on the server and for
 * the first render, so the served HTML and the hydrated page agree; a layout effect then flips it
 * before anything is drawn. The hint is the remembered sign-in method, which outlives signing out:
 * a returning visitor who is signed out sees the loading mark for the moment Firebase takes to say so.
 */
function useMaybeMember() {
  const [maybeMember, setMaybeMember] = useState(false)
  useLayoutEffect(() => setMaybeMember(!!getLastSignInMethod()), [])
  return maybeMember
}

function LoadingHome() {
  return (
    <PageBase trackPageView={'loading'} className={'col-span-10 lg:mt-0! xl:px-0!'} hideFooter>
      <HomeLoadingAnimation />
    </PageBase>
  )
}

function ResolvedHome(props: {
  user: User | null
  /**
   * Firebase has answered, and nobody is signed in. `user` alone cannot say so: it is also null
   * while the answer is awaited, on a device with no hint that a member uses it.
   */
  signedOut: boolean
  home: HomeData
}) {
  const {user, signedOut, home} = props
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
  const {loaded, isSpaceOnly, memberships, soleSpace} = useSpaces()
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

  if (user && !loaded) return <LoadingHome />

  return (
    <PageBase trackPageView={'user profiles'} className={'col-span-10'} wideFooter={!user}>
      <Col className="items-center">
        <Col className={'w-full rounded-detail px-3 sm:px-4'}>
          {user ? <ProfilesHome space={soleSpace} /> : <HomePage home={home} />}
        </Col>
      </Col>
    </PageBase>
  )
}
