import {HomeIcon} from '@heroicons/react/24/outline'
import Link from 'next/link'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Title} from 'web/components/widgets/title'
import {appStoreUrl, useAppUpdate} from 'web/hooks/use-app-update'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The not-found page's content in an app older than the latest release, for an address that a
 * newer version has a page for (`useNeedsUpdateToSee`, docs/app-updates.md): the way forward is the
 * store, not the address bar. Same frame as `Custom404Content`, with the store as the filled button and home as
 * the way back.
 */
export function UpdateToSeeThis() {
  const t = useT()
  const {platform} = useAppUpdate()

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center py-12">
      <Col className="mx-4 max-w-md items-center text-center">
        <Title className="mb-3 sm:mb-3">
          {t('app_update.unknown_route.title', 'Update Compass to see this')}
        </Title>
        <p className="text-fg-muted">
          {t(
            'app_update.unknown_route.text',
            'This page needs a newer version of the app. Update it, then open the link again.',
          )}
        </p>

        <div className="mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
          <a href={appStoreUrl(platform)} className={buttonClass('lg', 'primary')}>
            {t('app_update.button', 'Update Compass')}
          </a>
          <Link href="/" className={cn(buttonClass('lg', 'secondary'), 'gap-2')}>
            <HomeIcon className="size-icon-sm" aria-hidden />
            {t('404.go_home', 'Go to the home page')}
          </Link>
        </div>
      </Col>
    </div>
  )
}
