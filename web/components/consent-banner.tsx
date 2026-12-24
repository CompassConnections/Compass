'use client'

import Link from 'next/link'
import {useEffect, useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {Consent, getConsent, recordConsent} from 'web/lib/consent'
import {useT} from 'web/lib/locale'
import {consentRequired, startConsentedTracking} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

/**
 * The analytics consent prompt.
 *
 * Deliberately a small corner card rather than the full-width bar the pattern usually gets: nothing
 * here is blocking, the page underneath stays entirely usable, and a policy of "no ads, no selling
 * data" does not need a modal to explain itself. It is also the only honest way to run PostHog — see
 * `/privacy#cookies-and-local-storage`, which is what this replaced the admission in.
 *
 * **Both answers are one click, side by side.** "Allow" is the primary CTA and "No thanks" a visible
 * secondary button next to it — weighted differently, but never hidden. Declining used to sit behind
 * an "Other options" disclosure; that asymmetry (accept in one click, refuse in more) is the specific
 * thing the EDPB's dark-pattern guidance names, and the CNIL's €150M/€60M fines against Google and
 * Meta in 2022 were for exactly that shape.
 *
 * Shown in the Android shell too. The app is this same web bundle in a WebView, so PostHog stores the
 * same ids on the same device there; skipping the prompt would leave the exact gap it exists to
 * close. Only Sentry's replay differs, and that is already off natively (see `sentry-config.ts`).
 *
 * **Not shown in the iOS shell**, where `consentRequired()` is false because PostHog is switched off
 * there entirely — App Review read this card as a custom prompt asking permission to track and
 * rejected 1.42.0 under guideline 5.1.2(i). Suppressing the banner while leaving PostHog running would
 * have been the worst of both: it would trade the App Store problem for a GDPR one, since the cookie
 * would then be set with no consent behind it. So the collection goes, and the question goes with it.
 */
export function ConsentBanner() {
  const t = useT()
  // Starts hidden and is only revealed from an effect: the cookie it depends on is unreadable during
  // the static render, so rendering it directly would either flash the banner at people who already
  // answered or trip a hydration mismatch.
  const [show, setShow] = useState(false)

  useEffect(() => {
    // `consentRequired()` is checked here rather than in the render body for the same reason `show`
    // starts false: it reads the Capacitor platform, which is not known during the static render.
    if (consentRequired() && !getConsent()) setShow(true)
  }, [])

  const choose = (consent: Consent) => {
    recordConsent(consent)
    if (consent === 'granted') startConsentedTracking()
    setShow(false)
  }

  if (!show) return null

  return (
    <section
      aria-label={t('consent.label', 'Analytics consent')}
      className={cn(
        // `--fa-clear` and `--fa-clear-right` are set only on a page with a floating action in this
        // corner (the profile form's submit button, see useFloatingAction()): the banner then sits
        // just above that button and lines up with its right edge, with the same margin on the left
        // of a phone. Under the button, "Allow" was covered. Anywhere else the fallbacks apply.
        // `consent-banner`: named while a step card changes (globals.css), so it stays drawn over
        // the card as it is the rest of the time.
        'consent-banner fixed right-(--fa-clear-right,0.75rem) z-40',
        'w-[min(21rem,calc(100vw-2*var(--fa-clear-right,0.75rem)))]',
        // Clears the mobile bottom nav (`--bnv`) and the device's own home indicator; on `lg` the nav
        // is gone, so it sits at the corner proper.
        'bottom-[var(--fa-clear,calc(var(--bnv)+env(safe-area-inset-bottom)+0.75rem))]',
        'lg:bottom-(--fa-clear,1rem) follows-bottom-nav',
        'rounded-card bg-surface p-4 ring-1 ring-line',
        'shadow-overlay',
        // Slides up rather than appearing: at this size an element that simply exists on the next
        // frame reads as a rendering glitch in the corner of the eye.
        'motion-safe:animate-[consent-in_240ms_ease-out]',
      )}
    >
      <p className="m-0 text-small leading-relaxed text-fg-muted">
        {t('consent.text', 'We use optional cookies for analytics only. No ads, and nothing sold.')}{' '}
        <Link
          href="/privacy#cookies-and-local-storage"
          className="font-medium text-accent-fg underline decoration-accent/35 underline-offset-2 transition-colors hover:decoration-accent"
        >
          {t('consent.details', 'View our privacy policy')}
        </Link>
      </p>
      {/* One row: the CTA takes the space it can, "No thanks" sits beside it at the same height.
          `shrink-0` on the decline and `min-w-0` on the CTA so a longer translation shortens the CTA
          rather than wrapping the decline under it. */}
      <div className="mt-3 flex items-stretch gap-2">
        <button
          type="button"
          onClick={() => choose('granted')}
          className={cn(buttonClass('md', 'primary'), 'min-w-0 flex-1')}
        >
          {t('consent.accept', 'Allow')}
        </button>

        <button
          type="button"
          onClick={() => choose('denied')}
          className={cn(buttonClass('md', 'secondary'), 'shrink-0')}
        >
          {t('consent.no_thanks', 'No thanks')}
        </button>
      </div>
    </section>
  )
}
