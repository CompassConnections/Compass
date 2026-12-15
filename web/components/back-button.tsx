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
/**
 * `fallbackHref` is where it leads when there is no page to go back to (the page was opened from a
 * link, in a new tab). Without it the button is absent then. Give it on a page where Back is the
 * only way out: a conversation on a phone, which hides the bottom nav bar (`useHideBottomNav`).
 */
export function BackButton(props: {
  className?: string
  variant?: 'link' | 'button'
  fallbackHref?: string
}) {
  const {className, variant = 'link', fallbackHref} = props
  const router = useRouter()
  const t = useT()
  const [canGoBack, setCanGoBack] = useState(false)

  // Can't put this in a useMemo to avoid the page jump else we'll get hydration errors.
  // `navigation.canGoBack` where the browser has it (Chromium, so the Android app too, and recent
  // Safari and Firefox): it says whether there is an entry behind this one. The length of the
  // history does not: it also counts the entries ahead, so on the first page of a tab that someone
  // went back to, the button was there and did nothing.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const navigation = (window as {navigation?: {canGoBack?: boolean}}).navigation
    setCanGoBack(navigation?.canGoBack ?? window.history.length > 1)
  }, [])

  if (!canGoBack && !fallbackHref) return null

  const goBack = () => {
    if (canGoBack) router.back()
    else if (fallbackHref) void router.push(fallbackHref)
  }

  if (variant === 'button')
    return (
      <button
        type="button"
        onClick={goBack}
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
      onClick={goBack}
      // The label is hidden below `sm`, where the button is the chevron alone: named here so it is
      // never an unnamed button.
      aria-label={t('common.back', 'Back')}
      className={cn(
        // `-m-2 p-2` is hit area only: on mobile the label is hidden and the button was the 16px
        // chevron itself, well under a thumb's worth of target. The negative margin cancels the
        // padding, so the chevron stays exactly where every caller already positions it.
        // `rounded-detail`: the radius of a focus outline, which follows the button's own corners.
        'text-fg-subtle hover:text-accent-fg -m-2 inline-flex items-center gap-1 rounded-detail p-2 text-small transition-all',
        className,
      )}
    >
      <ChevronLeftIcon className="size-icon-sm" />
      <span className={'hidden sm:flex'}>{t('common.back', 'Back')}</span>
    </button>
  )
}
