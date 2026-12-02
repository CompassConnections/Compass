import type {AppPlatform} from 'common/app-version'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {screenTitle} from 'web/components/widgets/headings'
import {appStoreUrl} from 'web/hooks/use-app-update'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Shown instead of the whole app when it is older than the minimum the API allows
 * (docs/app-updates.md). It replaces the page tree rather than covering it, so there is nothing
 * behind it to reach: no navigation, no dialog opening over it, no link out of it but the store.
 * The Android back button minimises the app meanwhile (`pages/_app.tsx`), and every resume checks
 * again, so it lifts as soon as the minimum is lowered and stays however the member leaves and
 * returns.
 *
 * Laid out like the not-found page: one centred column on the page background, a title, one line
 * on why, and the one way forward.
 */
export function RequiredUpdateScreen(props: {platform?: AppPlatform; currentVersion?: string}) {
  const {platform, currentVersion} = props
  const t = useT()

  return (
    <main
      className={cn(
        'bg-page text-fg flex min-h-dvh flex-col items-center justify-center px-4',
        'pt-[calc(env(safe-area-inset-top)+3rem)] pb-[calc(env(safe-area-inset-bottom)+3rem)]',
      )}
    >
      <Col className="max-w-md items-center text-center">
        <h1 className={cn(screenTitle, 'mb-3')}>
          {t('app_update.required.title', 'Update Compass to continue')}
        </h1>
        <p className="text-fg-muted">
          {t(
            'app_update.required.text',
            'This version of the app is no longer supported. Install the latest one to keep using Compass.',
          )}
        </p>
        {/* A plain link off the app's origin: Capacitor hands it to the system, which opens the
            store app (see `handleAppLink` in pages/_app.tsx). It needs no native code, so it works
            on every build that has this screen. */}
        <a href={appStoreUrl(platform)} className={cn(buttonClass('lg', 'primary'), 'mt-8 w-full')}>
          {t('app_update.button', 'Update Compass')}
        </a>
        {currentVersion && (
          <p className="text-fg-muted mt-6 text-caption">
            {t('app_update.installed_version', 'Installed version: {version}', {
              version: currentVersion,
            })}
          </p>
        )}
      </Col>
    </main>
  )
}
