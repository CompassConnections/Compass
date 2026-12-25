import {ChevronLeftIcon} from '@heroicons/react/24/outline'
import {useRouter} from 'next/router'
import React, {useEffect, useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {pushWithSlide} from 'web/lib/conversation-slide'
import {useT} from 'web/lib/locale'
import {useLeavingPage} from 'web/lib/navigation-pending'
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
/**
 * Once pressed, it keeps its pressed look (the one a pointer gives it on hover) until the page it
 * leads to is drawn (`useLeavingPage`). A phone has no hover, so a tap changed nothing on screen,
 * and the line at the top shows only after 300ms: a return shorter than that, or not much longer
 * (the inbox, from a conversation), left the tap unanswered (2026-12-24).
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
  const {leaving, leave} = useLeavingPage(router.asPath)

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
    leave()
    if (canGoBack) router.back()
    else if (fallbackHref) pushWithSlide(fallbackHref)
  }

  if (variant === 'button')
    return (
      <button
        type="button"
        onClick={goBack}
        // Icon only, so the name is given here.
        aria-label={t('common.back', 'Back')}
        className={cn(
          buttonClass('sm', 'quiet'),
          'shrink-0 px-2',
          // The hover look of `quiet`, reached in 150ms and not the button's 500ms: it answers a tap.
          leaving && 'bg-accent-soft text-accent-fg ring-accent duration-(--duration-fast)',
          className,
        )}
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
        leaving && 'text-accent-fg',
        className,
      )}
    >
      <ChevronLeftIcon className="size-icon-sm" />
      <span className={'hidden sm:flex'}>{t('common.back', 'Back')}</span>
    </button>
  )
}
