import {ArrowLeftIcon, ArrowPathIcon} from '@heroicons/react/24/outline'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {PageBase} from 'web/components/page-base'
import {Title} from 'web/components/widgets/title'
import {useT} from 'web/lib/locale'

/**
 * In place of a profile that could not be read. Apart from the not-found page on purpose: that one
 * says the member may have deleted their account, which nobody knows here.
 */
export function ProfileLoadFailed(props: {onRetry: () => void}) {
  const t = useT()
  const router = useRouter()
  const [canGoBack, setCanGoBack] = useState(false)
  // Read after mount, as on the not-found page: the server has no history.
  useEffect(() => {
    setCanGoBack(window.history.length > 1)
  }, [])

  return (
    <PageBase trackPageView={'profile load failed'}>
      <div
        role="alert"
        className="flex min-h-[60vh] flex-col items-center justify-center py-12"
        data-testid="profile-load-failed"
      >
        <Col className="mx-4 max-w-md items-center text-center">
          <Title className="mb-3 sm:mb-3">
            {t('userpage.loadFailed', 'This profile did not load')}
          </Title>
          <p className="text-fg-muted">
            {t(
              'userpage.loadFailed.hint',
              'We could not reach the server. Check your connection, then try again in a moment.',
            )}
          </p>
          <div className="mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:justify-center">
            <Button size="lg" className="gap-2" onClick={props.onRetry}>
              <ArrowPathIcon className="size-icon-sm" aria-hidden />
              {t('userpage.loadFailed.retry', 'Try again')}
            </Button>
            {canGoBack && (
              <Button size="lg" color="ghost" className="gap-2" onClick={() => router.back()}>
                <ArrowLeftIcon className="size-icon-sm" aria-hidden />
                {t('404.go_back', 'Go back')}
              </Button>
            )}
          </div>
        </Col>
      </div>
    </PageBase>
  )
}
