import '../styles/globals.css'
import 'web/lib/dayjs'

import {App} from '@capacitor/app'
import {Capacitor} from '@capacitor/core'
import {Keyboard} from '@capacitor/keyboard'
import {StatusBar} from '@capacitor/status-bar'
import * as Sentry from '@sentry/nextjs'
import {defaultLocale, OG_DESCRIPTION} from 'common/constants'
import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {getExternalRedirect} from 'common/external-redirects'
import {IS_VERCEL, IS_WEBVIEW, OG_CARD} from 'common/hosting/constants'
import {debug} from 'common/logger'
import {isUrl} from 'common/parsing'
import type {AppProps} from 'next/app'
import {Major_Mono_Display} from 'next/font/google'
import Head from 'next/head'
import {Router, useRouter} from 'next/router'
import posthog from 'posthog-js'
import {PostHogProvider} from 'posthog-js/react'
import {useEffect, useLayoutEffect, useState} from 'react'
import {AppUpdateProvider} from 'web/components/app-update/app-update-provider'
import {AuthProvider, AuthUser} from 'web/components/auth-context'
import {ConsentBanner} from 'web/components/consent-banner'
import {ErrorBoundary} from 'web/components/error-boundary'
import {LiveRegionProvider} from 'web/components/live-region'
import {UnseenMessageChannelsProvider} from 'web/components/messaging/messages-icon'
import {PrivateMessageMembershipsProvider} from 'web/components/messaging/private-message-memberships-context'
import {RouteProgress} from 'web/components/nav/route-progress'
import {ReviewPrompts} from 'web/components/review-prompts'
import {SaveReferral} from 'web/components/save-referral'
import {SharePrompts} from 'web/components/share-prompt'
import {isAppUpdateRequired} from 'web/hooks/use-app-update'
import {ChoicesProvider} from 'web/hooks/use-choices'
import {useFontPreferenceManager} from 'web/hooks/use-font-preference'
import {useHasLoaded} from 'web/hooks/use-has-loaded'
import {HiddenProfilesProvider} from 'web/hooks/use-hidden-profiles'
import {PinnedQuestionIdsProvider} from 'web/hooks/use-pinned-question-ids'
import {ProfileProvider} from 'web/hooks/use-profile'
import {markNotificationOpened} from 'web/hooks/use-review-prompt'
import {markBackNavigation, useScrollRestoration} from 'web/hooks/use-scroll-restoration'
import {useSuppressLinkLongPress} from 'web/hooks/use-suppress-link-long-press'
import {updateStatusBar} from 'web/hooks/use-theme'
import {useUnknownNativeRoute} from 'web/hooks/use-unknown-native-route'
import {useVisualViewportVars} from 'web/hooks/use-visual-viewport-height'
import {updateBackendLocale} from 'web/lib/api'
import {getConsent} from 'web/lib/consent'
import {pushWithSlide} from 'web/lib/conversation-slide'
import {DAYJS_LOCALE_IMPORTS} from 'web/lib/dayjs'
import {I18nContext} from 'web/lib/locale'
import {getLocale, resetCachedLocale, setLocaleCookie} from 'web/lib/locale-cookie'
import {
  isNativeSplashUp,
  onNativeSplashParting,
  releaseNativeSplash,
  SPLASH_NAVY,
} from 'web/lib/native-splash'
import {closeToCard} from 'web/lib/profile-opening'
import {initTracking, trackPageView} from 'web/lib/service/analytics'
import NativePush from 'web/lib/service/native-push'
import WebPush from 'web/lib/service/web-push'
import {cn} from 'web/lib/util/cn'
import {isKnownRoute} from 'web/lib/util/known-routes'
import {safeSessionStorage} from 'web/lib/util/local'
import {isNativeApp, nativePlatform} from 'web/lib/util/webview'
import {installImageFallback} from 'web/lib/webview-image-fallback'

import Custom404 from './404'

if (Capacitor.isNativePlatform()) {
  // Only runs on iOS/Android native
  // Note sure it's doing anything, though. Need to check
  // While the app's opening screen is up, the status bar is its navy (`web/lib/native-splash.ts`).
  // Said before the call below, which puts back the last colour the plugin was given: black.
  if (isNativeSplashUp()) StatusBar.setBackgroundColor({color: SPLASH_NAVY}).catch(console.warn)
  StatusBar.setOverlaysWebView({overlay: false}).catch(console.warn)

  // NOTE: don't use the event's `canGoBack` — it reflects the native WebView's
  // history (webView.canGoBack()), which stays false because we navigate via
  // history.pushState inside a single document. The handler decides instead.
  App.addListener('backButton', () => {
    window.dispatchEvent(new CustomEvent('appBackButton'))
  })
}

// Before the first render, so that no picture can fail unseen. Not on the website, whose pictures come
// from itself: when it does not answer, there is no page to show them on.
if (IS_WEBVIEW && typeof window !== 'undefined') installImageFallback()

// See https://nextjs.org/docs/basic-features/font-optimization#google-fonts
// and if you add a font, you must add it to styles/tokens.css (`--font-*`) as well for it to work.

function firstLine(msg: string) {
  return msg.replace(/\r?\n[\s\S]*/, '')
}

const logoFont = Major_Mono_Display({
  weight: ['400'],
  variable: '--font-logo',
  subsets: ['latin'],
})

function printBuildInfo() {
  if (IS_VERCEL) {
    const env = process.env.NEXT_PUBLIC_VERCEL_ENV
    const msg = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_MESSAGE
    const owner = process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER
    const repo = process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG
    const sha = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA
    const url = `https://github.com/${owner}/${repo}/commit/${sha}`
    console.info(`Build: ${env} / ${firstLine(msg || '???')} / ${url}`)
  }
}

const navigationHistory: string[] = []

// The launch link already followed in this WebView session (see the `getLaunchUrl` effect).
const LAUNCH_URL_KEY = 'app-launch-url-followed'

function useTrackedHistory() {
  // asPath includes the query string, so back restores the previous page
  // *with* its filters/search state (unlike usePathname, which drops it).
  const {asPath} = useRouter()
  useEffect(() => {
    if (!asPath) return
    navigationHistory.push(asPath)
  }, [asPath])
  return navigationHistory
}

function updateHistoryBack() {
  navigationHistory.pop()
  navigationHistory.pop()
}

// specially treated props that may be present in the server/static props
type PageProps = {auth?: AuthUser}

function MyApp(props: AppProps<PageProps>) {
  const {Component, pageProps} = props
  useEffect(printBuildInfo, [])
  useHasLoaded()
  useFontPreferenceManager()

  // Dialogs, menus and toasts render outside the app root (see the note beside the old
  // `headlessui-portal-root` below), so the logo font variable has to be on an element they are
  // inside of too.
  useEffect(() => {
    document.body.classList.add(logoFont.variable)
  }, [])
  const router = useRouter()

  // The first render is in the default language, because the served HTML is: the server knows no
  // reader (no cookie, no `navigator`), and hydration compares the two. The reader's own language is
  // put in by the layout effect, so before anything is drawn.
  //
  // It used to start from `getLocale()`. In German or French the first render then differed from
  // the HTML wherever the language shows without a translation file: a number ("1.078" for
  // "1,078" on the home page), a date, the language picker in the footer. React answers a failed
  // hydration by throwing the served page away and drawing it again from nothing, so those readers
  // got every such page built twice, and the home page's loading mark started over
  // (`pages/index.tsx` keeps the served one).
  const [locale, setLocaleState] = useState<string>(defaultLocale)
  useLayoutEffect(() => setLocaleState(getLocale()), [])
  // console.log('_app locale', locale)
  const setLocale = (newLocale: string) => {
    debug('setLocale', newLocale)
    setLocaleCookie(newLocale)
    setLocaleState(newLocale)
    resetCachedLocale()
    DAYJS_LOCALE_IMPORTS[newLocale]?.()
    updateBackendLocale(newLocale)
  }

  // Publishes `--vvh` / `--vvo` for every page: anything that has to stay clear of the keyboard
  // (the chat page's layout, the text editors' max height) sizes itself off the visible viewport.
  useVisualViewportVars()

  useSuppressLinkLongPress()

  useEffect(() => {
    debug('native app:', isNativeApp(), nativePlatform())
    const onShow = () => document.body.classList.add('keyboard-open')
    const onHide = () => document.body.classList.remove('keyboard-open')

    if (Capacitor.isNativePlatform()) {
      Keyboard.addListener('keyboardWillShow', onShow)
      Keyboard.addListener('keyboardWillHide', onHide)

      return () => {
        Keyboard.removeAllListeners()
      }
    }

    // Mobile browsers have no keyboard events, so infer the keyboard from the visual viewport: it
    // shrinks by the keyboard's height while the layout viewport (window.innerHeight) stays put.
    // Without this, `keyboard-open` never fires outside the app and the page keeps reserving the
    // bottom nav's height, leaving a gap between the composer and the keyboard.
    const vv = window.visualViewport
    if (!vv) return
    // Comfortably above the ~60px the collapsing URL bar accounts for, well below any keyboard.
    const KEYBOARD_MIN_PX = 150
    const update = () => {
      // Height only, never `offsetTop`: the keyboard's height is the difference between the layout
      // and visual viewports, and panning does not change it. On a page whose document cannot scroll
      // (private messages locks it — see useVisualViewportHeight) the browser reveals the caret by
      // panning the visual viewport instead, so tapping into the middle of a draft pushes `offsetTop`
      // up towards the keyboard's own height. Subtracting it made `hidden` collapse to ~0 and the
      // keyboard read as closed mid-typing, which put `--bnv` (the bottom nav's 61px) and the bottom
      // safe-area inset back into the page height — the band of empty page above the keyboard.
      const hidden = window.innerHeight - vv.height
      if (hidden > KEYBOARD_MIN_PX) onShow()
      else onHide()
    }

    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)

    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      onHide()
    }
  }, [])

  useEffect(() => {
    updateStatusBar()
    // The app's opening screen (`web/lib/native-splash.ts`): the status bar takes the page's colours
    // when the screen parts, and the app lets go of its own hold now that the first render is done.
    // An effect here runs after those of everything below, so the pages' holds are already in.
    onNativeSplashParting(updateStatusBar)
    releaseNativeSplash('boot')
  }, [])

  useEffect(() => {
    // Only for visitors who have already said yes. Everyone else gets PostHog started by the consent
    // banner instead, or never — see web/lib/consent.ts.
    if (getConsent() === 'granted') initTracking()

    const handleRouteChange = () => trackPageView()
    Router.events.on('routeChangeComplete', handleRouteChange)

    return () => {
      Router.events.off('routeChangeComplete', handleRouteChange)
    }
  }, [])

  useEffect(() => {
    // Next could not change page (the code or the data of the page did not load) and loads the
    // address as a whole new page instead: the page being left is lost, with its scroll and what it
    // had loaded. Reported, to learn what fails: seen on the live site and never reproduced.
    const reportFailedPageChange = (
      error: {cancelled?: boolean; message?: string},
      url: string,
    ) => {
      // Given up for a newer page change, which is not a failure.
      if (error?.cancelled) return
      Sentry.captureMessage('A page change failed, the page is loaded whole', {
        level: 'warning',
        tags: {flow: 'page-change'},
        extra: {
          from: window.location.pathname,
          to: url,
          error: error?.message,
          online: navigator.onLine,
        },
      })
    }
    Router.events.on('routeChangeError', reportFailedPageChange)
    return () => Router.events.off('routeChangeError', reportFailedPageChange)
  }, [])

  useTrackedHistory()
  useScrollRestoration()
  // An address from a newer release, which this app has no page for: shown as not found, or as
  // "update to see this" when the app is behind (docs/app-updates.md).
  const unknownRoute = useUnknownNativeRoute()
  useEffect(() => {
    // All this is to handle the back button on mobile when returning to the startup page
    // (router.back() does not go back to the startup / home page)
    const handleBack = () => {
      debug('handleBack:', navigationHistory)
      // The app is replaced by the "update to continue" screen: there is nothing to go back to, and
      // navigating would only change the page hidden behind it (docs/app-updates.md).
      if (Capacitor.isNativePlatform() && isAppUpdateRequired()) {
        App.minimizeApp()
        return
      }
      // An entry the page pushed on its own URL (a sign-up step, the bio guide over the form): one
      // step back in history, which the page handles. The route does not change, so the list of
      // routes is left as it is; taking the branches below would shorten it, or leave the page and
      // the unsaved form on it.
      if (window.history.state?.inPageEntry) {
        window.history.back()
        return
      }
      if (navigationHistory.length > 2) {
        updateHistoryBack()
        router.back()
      } else if (navigationHistory.length === 2) {
        const path = navigationHistory[0]
        updateHistoryBack()
        // A push is a forward navigation, so nothing would restore the scroll position of the page we're
        // going back to — useScrollRestoration needs to be told this one counts as a back.
        markBackNavigation()
        if (!closeToCard(path, () => router.push(path))) pushWithSlide(path)
      } else if (Capacitor.isNativePlatform()) {
        App.minimizeApp()
      }
    }

    window.addEventListener('appBackButton', handleBack)
    return () => window.removeEventListener('appBackButton', handleBack)
  }, [router])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const handleAppLink = (payload: any) => {
      debug('handleAppLink', payload)
      const {endpoint} = payload
      if (!endpoint) return
      // Every notification tap on either platform arrives here — push, email link, universal/app
      // link — which makes this the one place that can tell a profile view that was opened from a
      // notification apart from one they navigated to. See web/hooks/use-review-prompt.ts.
      markNotificationOpened()
      // `/discord`, `/paypal` and friends are redirects to other sites, served by next.config.ts —
      // which the app never runs, being a static export. Android hands us the path anyway (an email
      // link to compassmeet.com/discord opens the app, not the browser), and routing it in-app would
      // land on the [username] catch-all and look up a profile called "discord". Send it out of the
      // WebView instead: Capacitor turns a navigation off our origin into a system-browser intent.
      const externalUrl = getExternalRedirect(endpoint)
      if (externalUrl) {
        debug('handleAppLink: external redirect', externalUrl)
        window.location.href = externalUrl
        return
      }
      if (endpoint !== window.location.pathname) {
        // A page this build does not have (a push or link from a newer release): render the
        // not-found page under that address now. Left to Next, it fails to load the page and reloads
        // the WebView at the address, which the shell answers with the home page, and the reload then
        // replays the launch link below (docs/app-updates.md, "Forward compatibility: routes").
        const pages = (window as any).__BUILD_MANIFEST?.sortedPages
        if (isKnownRoute(endpoint, pages) === false) {
          router.push('/404', endpoint)
          return
        }
        router.push(endpoint)
      }
    }
    ;(window as any).handleAppLink = handleAppLink

    const openLink = (link: string | null | undefined) => {
      if (!link) return
      handleAppLink({endpoint: isUrl(link) ? new URL(link).pathname : link})
    }

    // Cross-platform deep links: Universal Links on iOS, App Links on Android. `getLaunchUrl` covers
    // the cold-start case, the listener covers a link arriving while the app is already running.
    // This is the only path on either platform — Android's MainActivity used to push the same links
    // in through a hand-written `AndroidBridge`, which was redundant with these two and, running
    // from `onCreate`, fired before `handleAppLink` was even defined on `window`.
    const listener = App.addListener('appUrlOpen', ({url}) => openLink(url))
    // Once per WebView session: a reload (a hard navigation) runs this effect again, and Capacitor
    // keeps answering with a link the app already followed, which sent the reloaded page back there.
    // sessionStorage lives as long as the WebView, so a cold start still follows its link.
    App.getLaunchUrl()
      .then((res) => {
        const url = res?.url
        if (!url || safeSessionStorage?.getItem(LAUNCH_URL_KEY) === url) return
        safeSessionStorage?.setItem(LAUNCH_URL_KEY, url)
        openLink(url)
      })
      .catch((e) => debug('No launch url', e))

    return () => {
      listener.then((l) => l.remove()).catch(() => {})
    }
  }, [])

  useEffect(() => {
    const fetchAppInfo = async () => {
      if (!Capacitor.isNativePlatform()) return
      const appInfo = await App.getInfo().catch((e) => debug('Could not load native app info:', e))
      const appVersion = appInfo?.version
      if (appVersion) {
        Sentry.setTag('nativeApp.platform', nativePlatform())
        Sentry.setTag('nativeApp.version', appVersion)
        Sentry.setTag('nativeApp.buildNumber', appInfo?.build)
      }
    }
    fetchAppInfo()
  }, [])

  const title = 'Compass'

  return (
    <>
      <Head>
        <title>{title}</title>

        <meta name="description" content={OG_DESCRIPTION} key="description" />

        {/*Feed autodiscovery: this tag is how readers, and the RSS→ActivityPub bridges, find
           /feed.xml from any page of the site.*/}
        <link
          rel="alternate"
          type="application/rss+xml"
          title="New Compass profiles"
          href={`${DEPLOYED_WEB_URL}/feed.xml`}
          key="rss-feed"
        />

        {/*OG tags (WhatsApp, Facebook, etc.). These are the site-wide default: any page that
           renders <SEO> overrides them by `key`, and pages that don't (the home page among them)
           are previewed with the card below.
           Declaring width/height matters — several clients, WhatsApp in particular, are far more
           reliable about rendering the large layout when they don't have to fetch the image to
           learn its shape.*/}
        <meta property="og:site_name" content="Compass" />
        <meta property="og:type" content="website" key="og-type" />
        <meta property="og:title" content={title} key="og-title" />
        <meta property="og:description" content={OG_DESCRIPTION} key="og-description" />
        <meta property="og:url" content={DEPLOYED_WEB_URL} key="og-url" />
        <meta property="og:image" content={OG_CARD.url} key="og-image" />
        <meta property="og:image:secure_url" content={OG_CARD.url} key="og-image-secure-url" />
        <meta property="og:image:type" content={OG_CARD.type} key="og-image-type" />
        <meta property="og:image:width" content={OG_CARD.width} key="og-image-width" />
        <meta property="og:image:height" content={OG_CARD.height} key="og-image-height" />
        <meta property="og:image:alt" content={OG_CARD.alt} key="og-image-alt" />

        {/*Twitter/X tags — separate!*/}
        <meta name="twitter:title" content={title} key="twitter-title" />
        <meta name="twitter:description" content={OG_DESCRIPTION} key="twitter-description" />
        {/*`summary_large_image`, not `summary`: the latter renders the small square thumbnail,
           which is what a 512×512 app icon used to force here.*/}
        <meta name="twitter:card" content="summary_large_image" key="twitter-card" />
        <meta name="twitter:image" content={OG_CARD.url} key="twitter-image" />
        <meta name="twitter:image:alt" content={OG_CARD.alt} key="twitter-image-alt" />

        {/*<meta name="twitter:site" content="@compassmeet"/>*/}

        <meta
          name="viewport"
          content="width=device-width, initial-scale=1,maximum-scale=1, user-scalable=no, viewport-fit=cover"
        />
      </Head>
      <PostHogProvider client={posthog}>
        <LiveRegionProvider>
          <div
            className={cn(
              'contents font-normal',
              logoFont.variable,
              // mainFont.variable
            )}
          >
            <I18nContext.Provider value={{locale, setLocale}}>
              {/* Outside the error boundary and every other provider: a version too old to run
                  replaces all of them, signed in or not (docs/app-updates.md). */}
              <AppUpdateProvider>
                <ErrorBoundary>
                  <AuthProvider serverUser={pageProps.auth}>
                    <ProfileProvider>
                      <ChoicesProvider>
                        <PinnedQuestionIdsProvider>
                          <HiddenProfilesProvider>
                            <UnseenMessageChannelsProvider>
                              <PrivateMessageMembershipsProvider>
                                <RouteProgress />
                                <ConsentBanner />
                                <WebPush />
                                <NativePush />
                                <ReviewPrompts />
                                <SharePrompts />
                                <SaveReferral />
                                {unknownRoute ? <Custom404 /> : <Component {...pageProps} />}
                              </PrivateMessageMembershipsProvider>
                            </UnseenMessageChannelsProvider>
                          </HiddenProfilesProvider>
                        </PinnedQuestionIdsProvider>
                      </ChoicesProvider>
                    </ProfileProvider>
                  </AuthProvider>
                </ErrorBoundary>
              </AppUpdateProvider>
            </I18nContext.Provider>
            {/* Workaround for https://github.com/tailwindlabs/headlessui/discussions/666, to allow font CSS variable */}
            {/* The portal root itself now lives in `_document.tsx`, directly under <body>. It used to
                be a div here, inside the app root. Headless UI freezes the app root (`inert`) when a
                dialog opens from inside another dialog, and with the portal root in there the inner
                dialog was frozen with it: a confirmation over the saved-searches modal could be seen
                and not clicked. The font variable this div existed for is put on <body> instead, in
                the effect above. */}
          </div>
        </LiveRegionProvider>
      </PostHogProvider>
    </>
  )
}

export default MyApp
