import {ENV_CONFIG} from 'common/envs/constants'
import {IS_DEPLOYED} from 'common/hosting/constants'
import {Head, Html, Main, NextScript} from 'next/document'
import Script from 'next/script'
import {INIT_THEME_SCRIPT} from 'web/lib/init-theme'
import {MEMBER_HINT_SCRIPT} from 'web/lib/member-hint'
import {
  NATIVE_SPLASH_HEAD_SCRIPT,
  NATIVE_SPLASH_ID,
  NATIVE_SPLASH_PAINTED_SCRIPT,
  NATIVE_SPLASH_STYLE,
  SPLASH_MARK_BOX,
  SPLASH_MARK_HEART_ONLY,
  SPLASH_MARK_NEEDLE,
  SPLASH_MARK_ROSE,
  SPLASH_MARK_SCALE,
  SPLASH_MARK_TRANSLATE,
} from 'web/lib/native-splash'
import {cn} from 'web/lib/util/cn'

declare global {
  interface Window {
    AndroidBridge?: {
      downloadFile: (filename: string, content: string) => void
      // Absent from builds older than CompassMessagingService. See web/lib/service/native-push.ts.
      rendersMessageNotifications?: () => boolean
      // Absent from builds older than the conversation shortcuts. See message-notifications.ts.
      clearConversations?: () => void
      // Absent from builds older than the APK on GitHub Releases. See web/hooks/use-app-update.ts.
      installerPackage?: () => string
      // The three below are absent from builds older than the opening screen. See native-splash.ts.
      splashOffsetY?: () => number
      splashPainted?: () => void
      splashOpened?: () => void
    }
  }
}

/**
 * The mobile app's opening screen: two navy halves, each with the whole mark cut at its edge, and the
 * line between them. In the HTML of every page and not displayed, except in the app at its first page
 * (see `web/lib/native-splash.ts`). Plain markup with no state, outside React's root.
 */
function NativeSplashMarkup() {
  const box = `0 0 ${SPLASH_MARK_BOX} ${SPLASH_MARK_BOX}`
  const place = `translate(${SPLASH_MARK_TRANSLATE.join(' ')}) scale(${SPLASH_MARK_SCALE})`
  // The whole mark, once in each half: the compass, and the heart on a layer of its own, to beat.
  const mark = (
    <span>
      <svg viewBox={box}>
        <g transform={place}>
          <path fillRule="evenodd" d={SPLASH_MARK_ROSE} />
          <path d={SPLASH_MARK_NEEDLE} />
        </g>
      </svg>
      <svg className="ns-h" viewBox={box}>
        <path transform={place} d={SPLASH_MARK_HEART_ONLY} />
      </svg>
    </span>
  )
  return (
    <div id={NATIVE_SPLASH_ID} aria-hidden>
      <i className="ns-l">{mark}</i>
      <i className="ns-r">{mark}</i>
      <b />
    </div>
  )
}

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        {/* The PNG is for Google Search, which shows a site's icon beside its results and reads no SVG
            (BMP, GIF, ICO, PNG, JPEG, PPM and TIFF only). Browsers take the SVG, which comes last. */}
        <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192x192.png" />
        <link rel="icon" type="image/svg+xml" href={ENV_CONFIG.faviconPath} />
        <link
          // href="https://fonts.googleapis.com/css2?family=Crimson+Pro:wght@400;500;600;700&display=swap"
          href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:wght@400;500;600;700&display=swap"
          // href="https://fonts.googleapis.com/css2?family=Merriweather:wght@400;500;600;700&display=swap"
          // href="https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;1,9..40,300&display=swap"
          rel="stylesheet"
        />
        {/* Newsreader is the heading face (see the h1–h6 rule in globals.css and the `heading` family
            in styles/tokens.css). Cormorant Garamond above is kept only for the wordmark `.logo`,
            which is brand identity rather than a heading. */}
        <link
          href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;0,6..72,700;0,6..72,800;1,6..72,400&display=swap"
          rel="stylesheet"
        />

        {/* Geist, regular: the face of the profile card. The card's image is drawn in it (it is the
            font Next's copy of `@vercel/og` carries), so the card drawn in the page
            (`ProfileCardViewer`) uses it too. The file itself is fetched only by a page that shows a card. */}
        <link
          href="https://fonts.googleapis.com/css2?family=Geist:wght@400&display=swap"
          rel="stylesheet"
        />

        {/* PWA primary color */}
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5f5f5" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0c" />

        {/*/!* Link to your manifest *!/*/}
        <link rel="manifest" href="/manifest.json" />
        {/*/!* App icons *!/*/}
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />

        {/* Marks the page as probably a member's before anything is drawn, so the home page shows
            its loading mark and not the visitor's page (see `web/lib/member-hint.ts`). A plain
            inline script: it has to run before the first paint. */}
        <script dangerouslySetInnerHTML={{__html: MEMBER_HINT_SCRIPT}} />
        {/* The theme, inline for the same reason (see `web/lib/init-theme.ts`). */}
        <script dangerouslySetInnerHTML={{__html: INIT_THEME_SCRIPT}} />
        {/* The mobile app's opening screen, shown from the first paint in the app and never on the
            website (see `web/lib/native-splash.ts`). */}
        <style dangerouslySetInnerHTML={{__html: NATIVE_SPLASH_STYLE}} />
        <script dangerouslySetInnerHTML={{__html: NATIVE_SPLASH_HEAD_SCRIPT}} />
        {IS_DEPLOYED && (
          <Script
            id="devtools-warning"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `(() => { try {
            const title = 'Hold Up!';
            const msg1 = "If someone told you to copy/paste something here you have an 11/10 chance you're being scammed.";
            const msg2 = 'Pasting anything in here could give attackers access to your Compass account.';
            const msg3 = 'Unless you understand exactly what you are doing, close this window and stay safe.';
            const styleText = 'font-size:24px;font-weight:700;padding:8px 12px;border-radius:4px;';
            const styleTitle = 'color:#d32f2f;font-size:28px;font-weight:700;padding:8px 12px;border-radius:4px;';
            console.log('%c' + title, styleTitle);
            console.log('%c' + msg1, styleText);
            console.log('%c' + msg2, styleTitle);
            console.log('%c' + msg3, styleText);
          } catch(e){} })();`,
            }}
          />
        )}
      </Head>
      <body className={cn('bg-page text-fg', 'safe-top')}>
        <NativeSplashMarkup />
        <script dangerouslySetInnerHTML={{__html: NATIVE_SPLASH_PAINTED_SCRIPT}} />
        <Main />
        {/* Where Headless UI renders dialogs and menus. Declared here, as a sibling of the app root
            and not inside it, so a dialog opened from another dialog is not frozen along with the
            app (see the note in `_app.tsx`). The empty child keeps React from treating the root as
            its own. */}
        <div id="headlessui-portal-root">
          <div />
        </div>
        <NextScript />
      </body>
    </Html>
  )
}
