import {CheckIcon, ShareIcon} from '@heroicons/react/24/outline'
import {useState} from 'react'
import {cn} from 'web/lib/util/cn'
import {copyToClipboard} from 'web/lib/util/copy'
import {nativeShare} from 'web/lib/util/share'

/**
 * The filled amber CTA look, shared with `ShareCompassButton` — which wears it on a Headless UI
 * `PopoverButton` rather than a bare `<button>`, so the two must read as the same control without being
 * the same element.
 */
export const SHARE_CTA_BUTTON_CLASS = cn(
  // No border: on hover the fill turns gold, and a navy ring left around it would stop the button
  // reading as fully gold.
  // The metrics of `Button size="lg"` (48px, the medium control height): this is the main action
  // where it appears. It was `py-2.5 text-small`, 40px, a height no other control has.
  // Weight 500, like every other button label; at 600 it sat beside 500 buttons on /referrals.
  'inline-flex min-h-12 items-center gap-2 rounded-card px-6 py-2 text-body font-medium',
  'transition-all duration-(--duration-fast) ease-out',
  'bg-primary text-fg-on-primary hover:bg-primary-hover hover:text-fg-on-primary-hover transition-colors duration-(--duration-slow)',
  '',
)

/**
 * Primary-CTA share button, shared between the /about closing block and anywhere else a share action
 * should read as the loudest thing on screen rather than a secondary icon button.
 *
 * Opens the OS share sheet first (phones can pick WhatsApp, Messages, ...), falling back to copying the
 * link — with a "Copied!" confirmation — when no sheet appears: desktop, a browser without the Web Share
 * API, or the sheet being dismissed. `nativeShare` is probed at click time, so there's no SSR/first-paint
 * branch to get wrong, and it's what makes the Android app work: its WebView has no `navigator.share`, so
 * a bare Web Share API check would silently degrade the app to copy-the-link.
 */
export function ShareCTAButton(props: {
  url: string
  shareTitle: string
  shareText: string
  label: string
  copiedLabel: string
  className?: string
}) {
  const {url, shareTitle, shareText, label, copiedLabel, className} = props
  const [copied, setCopied] = useState(false)

  const onClick = async () => {
    // The user dismissing the share sheet also reports false; re-copying the link is a harmless outcome.
    const shared = await nativeShare({title: shareTitle, text: shareText, url})
    if (shared) return

    copyToClipboard(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button type="button" onClick={onClick} className={cn(SHARE_CTA_BUTTON_CLASS, className)}>
      {copied ? (
        <CheckIcon className="size-icon-sm" strokeWidth={2.5} aria-hidden="true" />
      ) : (
        <ShareIcon className="size-icon-sm" strokeWidth={2} aria-hidden="true" />
      )}
      {copied ? copiedLabel : label}
    </button>
  )
}
