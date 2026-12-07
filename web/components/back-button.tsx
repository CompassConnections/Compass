import {ChevronLeftIcon} from '@heroicons/react/24/outline'
import {useRouter} from 'next/router'
import React, {useEffect, useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * `variant="button"` draws it as an icon button of the bar it sits in (the `quiet` control, the
 * shape of the "…" beside it), for a phone, where the label does not fit. As a bare 16px chevron in
 * the subtle grey it was the faintest thing in the profile's bar, next to four outlined controls,
 * and it is the way out (2026-12-07).
 */
export function BackButton(props: {className?: string; variant?: 'link' | 'button'}) {
  const {className, variant = 'link'} = props
  const router = useRouter()
  const t = useT()
  const [canGoBack, setCanGoBack] = useState(false)

  // Can't put this in a useMemo to avoid the page jump else we'll get hydration errors.
  useEffect(() => {
    setCanGoBack(typeof window !== 'undefined' && window.history.length > 1)
  }, [])

  if (!canGoBack) return null

  if (variant === 'button')
    return (
      <button
        type="button"
        onClick={() => router.back()}
        // Icon only, so the name is given here.
        aria-label={t('common.back', 'Back')}
        className={cn(buttonClass('sm', 'quiet'), 'shrink-0 px-2', className)}
      >
        <ChevronLeftIcon className="size-icon-sm" aria-hidden="true" />
      </button>
    )

  return (
    <button
      type="button"
      onClick={() => router.back()}
      className={cn(
        // `-m-2 p-2` is hit area only: on mobile the label is hidden and the button was the 16px
        // chevron itself, well under a thumb's worth of target. The negative margin cancels the
        // padding, so the chevron stays exactly where every caller already positions it.
        'text-fg-subtle hover:text-accent-fg -m-2 inline-flex items-center gap-1 p-2 text-small transition-all',
        className,
      )}
    >
      <ChevronLeftIcon className="size-icon-sm" />
      <span className={'hidden sm:flex'}>{t('common.back', 'Back')}</span>
    </button>
  )
}
