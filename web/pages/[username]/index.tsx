import {JSONContent} from '@tiptap/core'
import {OG_DESCRIPTION} from 'common/constants'
import {RESERVED_PATHS} from 'common/envs/constants'
import {debug} from 'common/logger'
import {getProfileOgImageUrl} from 'common/profiles/og-image'
import {Profile, ProfileRow} from 'common/profiles/profile'
import {isIdentityOnlyProfile} from 'common/profiles/visibility'
import {User} from 'common/user'
import {parseJsonContentToText} from 'common/util/parse'
import {GetStaticPropsContext} from 'next'
import Head from 'next/head'
import {useRouter} from 'next/router'
import {useEffect, useMemo, useRef, useState} from 'react'
import {HomeLoadingAnimation} from 'web/components/home/home-loading-animation'
import {Col} from 'web/components/layout/col'
import {BannedUserModBar} from 'web/components/moderation/banned-user-mod-bar'
import {PageBase} from 'web/components/page-base'
import {OpeningProfile} from 'web/components/profile/opening-profile'
import {
  ProfilePreview,
  type ViewAsAudience,
  ViewAsBar,
  ViewAsControlContext,
} from 'web/components/profile/profile-access'
import {ProfileBlockWall, useBlockWall} from 'web/components/profile/profile-block-wall'
import {ProfileInfo, ProfileInfoSkeleton} from 'web/components/profile/profile-info'
import {ProfileLoadFailed} from 'web/components/profile/profile-load-failed'
import {SEO} from 'web/components/SEO'
import {useAdminOrMod} from 'web/hooks/use-admin'
import {useProfileByUser} from 'web/hooks/use-profile'
import {cameFromNotification, useReviewPromptMoment} from 'web/hooks/use-review-prompt'
import {useSaveReferral} from 'web/hooks/use-save-referral'
import {useTracking} from 'web/hooks/use-tracking'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {loadProfilePage} from 'web/lib/load-profile-page'
import {useT} from 'web/lib/locale'
import {openedCard, useCloseOnHistoryChange, withCardFields} from 'web/lib/profile-opening'
import {useProfilePageRefresher} from 'web/lib/profile-page-refresh'
import {loadProfileForStaticPage} from 'web/lib/profile-static-props'
import {safeLocalStorage} from 'web/lib/util/local'
import {isNativeMobile} from 'web/lib/util/webview'

import Custom404 from '../404'

async function getUserAndProfile(username: string) {
  try {
    return await api('get-user-and-profile', {username})
  } catch (e) {
    console.error('Error in getUserAndProfile:', e)
  }
  return {profile: null, user: null}
}

// getServerSideProps is a Next.js function that can be used to fetch data and render the contents of a page at request time.
// export async function getServerSideProps(context: any) {}

// SSG: static site generation
// Next.js will pre-render this page at build time using the props returned by getStaticProps
export const getStaticProps = async (
  props: GetStaticPropsContext<{
    username: string
  }>,
) => {
  const {username} = props.params!

  // Skip DB lookup entirely for known non-user routes
  // Also block file extension requests — these are never valid usernames
  // Only for a reserved name as it is spelled (`/twitch`), which is what a crawler or a mistyped page
  // address asks for. Another casing (`/Twitch`) is looked up, because a member can hold it: signup
  // used to compare reserved names with their case, and a name can be reserved after it was chosen.
  // Their profile must open. Nobody can take such a name any more (`isReservedUsername`).
  if (RESERVED_PATHS.has(username) || username.includes('.')) {
    return {notFound: true}
  }

  debug('Starting getStaticProps in /[username]', username)

  // Not through `getUserAndProfile`, which answers "no such member" for any failure: a call the
  // API's rate limiter refused is thrown, so that Next keeps the page it already built.
  const {user, profile} = await loadProfileForStaticPage(username)

  debug('getStaticProps', {user, profile})

  if (!user) {
    console.warn('No user found from getStaticProps:', username)
    return {
      props: {
        notFoundCustomText: null,
        username,
      },
      revalidate: 1,
    }
  }

  if (user.username !== username) {
    debug('Found a case-insensitive match', username)
    // Found a case-insensitive match, redirect to correct casing
    return {
      redirect: {
        destination: `/${user.username}`,
        permanent: true,
      },
    }
  }

  if (user.userDeleted) {
    debug('User deleted', username)
    return {
      props: {
        username,
      },
      revalidate: 15,
    }
  }

  if (!profile) {
    debug('No profile', user.username)
    return {
      props: {
        notFoundCustomText: null,
        username,
      },
      revalidate: 1,
    }
  }
  // debug('profile', profile)
  return {
    props: {
      user,
      username,
      profile,
    },
    revalidate: 15,
  }
}

// Runs at build time for SSG (native mobile), or at runtime for ISR fallback in web
export const getStaticPaths = () => {
  // console.log('Starting getStaticPaths in /[username]', isNativeMobile())
  return {paths: [], fallback: 'blocking'}
}

type UserPageProps = Partial<ActiveUserPageProps> & {
  username: string // to override Partial’s optional
  notFoundCustomText?: string
}

type ActiveUserPageProps = {
  username: string
  user: User
  profile: ProfileRow
}

export default function UserPage(props: UserPageProps) {
  const nativeMobile = isNativeMobile()
  const router = useRouter()
  const t = useT()
  // Mods see banned profiles instead of the suspension wall: deciding whether to unban or confirm
  // the ban means reading the profile, which is exactly what the wall hides.
  const isMod = useAdminOrMod()
  const currentUser = useUser()
  const username = (props.username ?? router.query.username) as string
  const fromSignup = router?.query?.fromSignup === 'true'
  useCloseOnHistoryChange()
  // Opened from a card of the grid: what the card holds is shown while the profile loads.
  const card = useMemo(
    () => (currentUser ? openedCard(username) : undefined),
    [!!currentUser, username],
  )

  // Hydrate from localStorage if coming from registration,
  // before any null checks that would block UserPageInner
  const [fetchedProps, setFetchedProps] = useState<UserPageProps>(() => {
    if (fromSignup) {
      const fresh = safeLocalStorage?.getItem('freshSignup')
      if (fresh) {
        safeLocalStorage?.removeItem('freshSignup')
        const {user, profile} = JSON.parse(fresh)
        if (user && profile) {
          debug('Using fresh profile from signup')
          return {username: user.username, user, profile}
        }
      }
    }
    return props
  })

  const [loading, setLoading] = useState(!(fetchedProps.user && fetchedProps.profile))
  // Nobody answered: not the same as there being no such profile, and not shown as such.
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // An answer that comes after the page has moved on to another member is dropped.
    let current = true
    const load = async () => {
      setLoading(true)
      setFailed(false)

      // Native mobile — fetch from remote web server (ISR), then from the backend
      // ISR returned null — fetch directly from backend
      if (nativeMobile || props.notFoundCustomText === null) {
        const result = await loadProfilePage(username, {fromWebsite: nativeMobile})
        if (!current) return
        if (result.status === 'found') {
          setFetchedProps({username, user: result.user, profile: result.profile})
        } else if (result.status === 'missing') {
          // All fallbacks exhausted
          setFetchedProps({
            ...props,
            notFoundCustomText: 'profileNotFound',
          })
        } else if (fetchedProps.user?.username !== username || !fetchedProps.profile) {
          // Unless this very profile is already in hand (just after signing up), which is kept.
          setFailed(true)
        }
        setLoading(false)
        return
      }

      // Sync new SSR props on navigation
      setFetchedProps(props)
      setLoading(false)
    }

    load()
    return () => {
      current = false
    }
  }, [username, nativeMobile, attempt])

  // A ban, its lifting or its confirmation, made from this page, changes the member it shows. The
  // buttons ask for this (`refreshOpenProfilePage`), so the page shows the new state at once: the
  // moderator's bar appears or goes, and the profile is drawn as it now stands for this reader.
  useProfilePageRefresher(async () => {
    const {user, profile} = await getUserAndProfile(username)
    if (user && profile) setFetchedProps({username, user, profile})
  })

  debug(
    'UserPage state:',
    JSON.stringify(
      {
        username,
        fetchedProps,
        loading,
        nativeMobile,
      },
      null,
      2,
    ),
  )

  // Read once, on mount: the tap that brought them here happened before this page existed, and the
  // answer must not change under the effect while the profile is still loading.
  const [fromNotification] = useState(cameFromNotification)
  useReviewPromptMoment(
    'profile-from-notification',
    fromNotification && !loading && !!fetchedProps.profile,
  )

  if (loading) {
    return (
      <PageBase trackPageView={'user page'} className={'relative px-0! sm:pt-0 mt-0! col-span-10'}>
        {card ? <OpeningProfile profile={card} /> : <ProfileInfoSkeleton />}
      </PageBase>
    )
  }

  if (failed) {
    return <ProfileLoadFailed onRetry={() => setAttempt((n) => n + 1)} />
  }

  if (fetchedProps.notFoundCustomText) {
    return <Custom404 customText={fetchedProps.notFoundCustomText} />
  }

  // The wall is for other people.
  const isOwnProfile = !!currentUser && currentUser.id === fetchedProps.user?.id
  if (fetchedProps.user?.isBannedFromPosting && !isMod && !isOwnProfile) {
    return (
      <PageBase trackPageView={'user page'} className={'relative p-2 sm:pt-0'}>
        <Col className="items-center justify-center h-full">
          <div className="text-lead font-semibold text-center mt-8">
            {t('userpage.accountSuspended', 'This account has been suspended.')}
          </div>
        </Col>
      </PageBase>
    )
  }

  if (!fetchedProps.user || !fetchedProps.profile) {
    return <Custom404 customText={'profileNotFound'} />
  }

  // console.log('fetchedProps', fetchedProps)

  return <UserPageInner {...(fetchedProps as ActiveUserPageProps)} card={card} />
}

function UserPageInner(props: ActiveUserPageProps & {card?: Profile}) {
  debug('Starting UserPageInner in /[username]', props)
  const {user, username, card} = props
  const router = useRouter()
  const t = useT()
  const {query} = router
  const fromSignup = query.fromSignup === 'true'

  const currentUser = useUser()
  const isCurrentUser = currentUser?.id === user?.id
  const isMod = useAdminOrMod()

  useSaveReferral(currentUser, {defaultReferrerUsername: username})
  useTracking('view profile', {username: user?.username})

  // Recalculates on every props change
  const staticProfile = useMemo(
    () => (props.profile && user ? {...props.profile, user} : null),
    [props.profile, user],
  )

  const {profile: clientProfile, refreshProfile} = useProfileByUser(user, {withReplyStats: true})
  const [viewAs, setViewAs] = useState<ViewAsAudience | undefined>()
  const viewAsControl = useMemo(() => ({setViewAs}), [])
  const viewAsBar = <ViewAsBar value={viewAs} onChange={setViewAs} className="px-4 pb-6 sm:px-8" />

  // Show the previous profile while loading another one
  // The static one is the public copy, down to the name alone for a members-only profile. Opened from
  // a card of the grid, it is completed with what the card showed, so the photo does not go and come
  // back before the full profile is there.
  const profile =
    clientProfile ?? (card && staticProfile ? withCardFields(staticProfile, card) : staticProfile)
  const partial = !clientProfile && !!card && isIdentityOnlyProfile(staticProfile)

  // debug('profile:', user?.username, profile, clientProfile, staticProfile)

  // A block in either direction: the server sends the name and nothing else, and the page says so
  // in one line instead of laying a profile out over the empty row (see `blockWallFor`).
  const blockWall = useBlockWall(isCurrentUser ? undefined : user?.id)
  // The read made across the block is that empty row, and it is still what is held when the block
  // lifts (Unblock on the wall, or the other member's own), so the profile is asked for again.
  const hadBlockWall = useRef(false)
  useEffect(() => {
    if (hadBlockWall.current && !blockWall) refreshProfile()
    hadBlockWall.current = !!blockWall
  }, [blockWall])

  if (blockWall) {
    return (
      <PageBase trackPageView={'user page'} className={'relative p-2 sm:pt-0'}>
        <ProfileBlockWall wall={blockWall} user={user} />
      </PageBase>
    )
  }

  // Same exception as the ban wall above: a mod reviewing a case has to be able to read the profile,
  // and a banned account that also disabled itself would otherwise be unreviewable.
  if (!isCurrentUser && !isMod && profile?.disabled) {
    return (
      <PageBase trackPageView={'user page'} className={'relative p-2 sm:pt-0'}>
        <Col className="items-center justify-center h-full">
          <div className="text-lead font-semibold text-center mt-8">
            {t('userpage.profileDisabled', 'This member has paused their profile.')}
          </div>
        </Col>
      </PageBase>
    )
  }

  const seoImage = getProfileOgImageUrl(user, profile)
  debug('SEO image:', seoImage)
  return (
    <PageBase
      trackPageView={'user page'}
      trackPageProps={{username: user.username}}
      className={'relative px-0! sm:pt-0 mt-0! col-span-10'}
    >
      <SEO
        title={`${user.name}`}
        description={
          profile?.headline ||
          parseJsonContentToText(profile?.bio as JSONContent)?.slice(0, 250) ||
          OG_DESCRIPTION
        }
        url={`/${user.username}`}
        image={seoImage}
      />
      {(user.isBannedFromPosting || user.userDeleted || profile?.visibility === 'member') && (
        <Head>
          <meta name="robots" content="noindex, nofollow" />
        </Head>
      )}

      {currentUser !== undefined ? (
        <Col className={'gap-4'}>
          {isMod && user.isBannedFromPosting && <BannedUserModBar user={user} className="mx-2" />}
          {/* "View as", on your own profile: the same page as a visitor, a member or someone in your
              circle receives it (docs/profile-visibility.md). Started from the "..." menu in the top
              bar; while one is running, its controls sit just under that bar — under, not above,
              because the bar has to stay first on the page to clear the native status bar. */}
          {isCurrentUser && profile && viewAs ? (
            <ProfilePreview
              username={user.username}
              ownProfile={profile}
              viewAs={viewAs}
              fallback={viewAsBar}
            >
              {(preview) => (
                <ProfileInfo
                  key={`${preview.profile.user_id}-${viewAs}`}
                  profile={preview.profile}
                  user={preview.user}
                  refreshProfile={() => {}}
                  previewBar={viewAsBar}
                />
              )}
            </ProfilePreview>
          ) : profile ? (
            <ViewAsControlContext.Provider value={isCurrentUser ? viewAsControl : undefined}>
              <ProfileInfo
                key={profile.user_id}
                profile={profile}
                user={user}
                refreshProfile={refreshProfile}
                fromSignup={fromSignup}
                partial={partial}
                appear={!card}
              />
            </ViewAsControlContext.Provider>
          ) : (
            <ProfileInfoSkeleton />
          )}
        </Col>
      ) : (
        <HomeLoadingAnimation />
      )}
    </PageBase>
  )
}
