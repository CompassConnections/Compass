import {ArrowLeftIcon, HomeIcon, LifebuoyIcon} from '@heroicons/react/24/outline'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import {UpdateToSeeThis} from 'web/components/app-update/update-to-see-this'
import {Button, buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {Title} from 'web/components/widgets/title'
import {useNeedsUpdateToSee} from 'web/hooks/use-needs-update-to-see'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export const NOT_FOUND_TEXTS = {
  profileNotFound:
    'Check the address for a typo. If you followed a link to a profile, that member may have deleted their account.',
} as const

export default function Custom404(props: {customText?: string}) {
  // console.log('props:', props)
  return (
    <PageBase trackPageView={'404'}>
      <SEO title={'Not Found'} description={'Not Found'} url={`/404`} />
      <Custom404Content customText={props.customText} />
    </PageBase>
  )
}

export function Custom404Content(props: {customText?: string}) {
  const {customText} = props
  const t = useT()
  const router = useRouter()
  const [canGoBack, setCanGoBack] = useState(false)

  // Read after mount, like BackButton: the server has no history, so reading it during render
  // would be a hydration mismatch.
  useEffect(() => {
    setCanGoBack(window.history.length > 1)
  }, [])

  // In an app older than the latest release, the address may belong to a page added since: a push
  // or a link about something new (docs/app-updates.md). Only then, and only in the native apps, is
  // the member told to update. A typo, a deleted profile or a missing post, which no version shows,
  // keeps the not-found wording, as does an up-to-date app and the web.
  const needsUpdate = useNeedsUpdateToSee()
  if (needsUpdate) return <UpdateToSeeThis />

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center py-12">
      <Col className="mx-4 max-w-md items-center text-center">
        <Title className="mb-3 sm:mb-3">{t('404.heading', 'Page not found')}</Title>
        <p className="text-fg-muted">
          {customText
            ? t(
                `custom404.${customText}`,
                NOT_FOUND_TEXTS[customText as keyof typeof NOT_FOUND_TEXTS] ?? customText,
              )
            : t(
                '404.hint',
                'Check the address for a typo. If a link on Compass brought you here, let us know and we will fix it.',
              )}
        </p>

        {/* One filled button: going home is the way out for most people. Help is offered beside it
            as an outline, and "Go back" stays a quiet third because it only undoes the last step. */}
        <div className="mt-8 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center">
          <Link href="/" className={cn(buttonClass('lg', 'primary'), 'gap-2')}>
            <HomeIcon className="size-icon-sm" aria-hidden />
            {t('404.go_home', 'Go to the home page')}
          </Link>
          <Link href="/help" className={cn(buttonClass('lg', 'secondary'), 'gap-2')}>
            <LifebuoyIcon className="size-icon-sm" aria-hidden />
            {t('404.get_help', 'Get help')}
          </Link>
          {canGoBack && (
            <Button size="lg" color="ghost" className="gap-2" onClick={() => router.back()}>
              <ArrowLeftIcon className="size-icon-sm" aria-hidden />
              {t('404.go_back', 'Go back')}
            </Button>
          )}
        </div>

        {/*<Link href="/">*/}
        {/*  <Button className="mt-6">Go home</Button>*/}
        {/*</Link>*/}
      </Col>
    </div>
  )
}
