import {
  PHOTO_VERIFICATION_PROVIDER_NAME,
  type PhotoVerificationFailure,
  type PhotoVerificationState,
} from 'common/photo-verification'
import {CircleAlert, CircleCheck, Clock} from 'lucide-react'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import {Button, buttonClass} from 'web/components/buttons/button'
import {docFrame} from 'web/components/doc/doc-header'
import {NoSEO} from 'web/components/NoSEO'
import {PageBase} from 'web/components/page-base'
import {Checkbox} from 'web/components/widgets/checkbox'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useIsPageVisible} from 'web/hooks/use-page-visible'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {isNativeApp} from 'web/lib/util/webview'

const inlineLink = 'font-medium text-fg underline decoration-fg-subtle/60 underline-offset-4'

/**
 * Photo verification (docs/photo-verification.md): where a member verifies their photos with a live
 * selfie, by choice or because a moderator asked, and where the provider sends them back.
 *
 * The selfie is taken on the provider's own page: in the same tab on the web, in the system
 * browser from the apps (the Android shell has no camera permission). So this page is read twice:
 * before, to say what happens and take the consent, and after, to show the result. It asks for the
 * result when it loads and each time it comes back to the front.
 *
 * A visitor who is not signed in and arrives with the provider's parameters is someone the system
 * browser brought back from the app's check: they are told to return to the app, not to sign in.
 */
export default function VerifyPhotoPage() {
  const t = useT()
  const user = useUser()
  const router = useRouter()
  const fromProvider = !!router.query.verificationSessionId

  useEffect(() => {
    if (user !== null || !router.isReady || fromProvider) return
    router.replace(`/signin?redirect=${encodeURIComponent('/verify-photo')}`)
  }, [user, router.isReady, fromProvider])

  return (
    <PageBase trackPageView="verify-photo" className="col-span-8">
      <NoSEO title={t('verify_photo.title', 'Verify your photos')} />
      <div className={cn(docFrame, 'max-w-2xl')} data-testid="verify-photo-page">
        <h1 className={cn(pageTitle, 'mb-5')}>{t('verify_photo.title', 'Verify your photos')}</h1>
        {user ? (
          <Verification />
        ) : user === null && fromProvider ? (
          <p className="text-lead/8 text-fg" data-testid="verify-photo-back-to-app">
            {t(
              'verify_photo.back_to_app',
              'Your selfie was received. Go back to the Compass app to see the result.',
            )}
          </p>
        ) : (
          <CompassLoadingIndicator />
        )}
      </div>
    </PageBase>
  )
}

function Verification() {
  const t = useT()
  const {data: state, error, refresh} = useAPIGetter('get-photo-verification', {})
  // Back from the provider's page in another tab or in the system browser: ask again.
  const visible = useIsPageVisible()
  useEffect(() => {
    if (visible) refresh()
  }, [visible])

  if (!state) {
    return error ? (
      <p className="text-fg-muted">
        {t('verify_photo.load_failed', 'The page could not be loaded. Check your connection.')}
      </p>
    ) : (
      <CompassLoadingIndicator />
    )
  }

  if (!state.configured) {
    return (
      <p className="text-lead/8 text-fg" data-testid="verify-photo-unavailable">
        {t('verify_photo.unavailable', 'Photo verification is not available yet.')}
      </p>
    )
  }

  const verified = !!state.verifiedAt
  const pending = state.latest?.status === 'pending'
  const failed =
    !verified && (state.latest?.status === 'failed' || state.latest?.status === 'expired')
  // The selfie matched, and the main photo is no longer the one it matched (or was never matched).
  const passedOtherPhoto = !verified && state.latest?.status === 'passed'

  return (
    <div className="flex flex-col gap-8">
      {verified ? (
        <Verified state={state} />
      ) : (
        <>
          {/* The result of the last selfie comes first, above everything else: it is what a member
              back from the provider's page is looking for. */}
          {pending && <Pending refresh={refresh} />}
          {failed && <Failed failure={state.latest?.failure ?? null} />}
          {passedOtherPhoto && (
            <Notice testId="verify-photo-other-photo">
              <Result tone="failed">{t('verify_photo.failed.title', 'Not verified')}</Result>
              <p className="m-0 mt-2">
                {t(
                  'verify_photo.other_photo',
                  'Your selfie matched the photo that was your main photo at the time, but your current main photo could not be matched with it. Put a photo that shows your face clearly first, or take the selfie again.',
                )}
              </p>
            </Notice>
          )}
          {state.required && <Required />}
          <p className="text-lead/8 text-fg">
            {t(
              'verify_photo.lede',
              'Take a live selfie, and it is compared with your main photo. If it matches, your photos carry a mark that says so. It takes about a minute.',
            )}
          </p>
          <Start state={state} />
        </>
      )}
      <WhatItMeans />
    </div>
  )
}

/** A moderator asked for it: said first, with what is on hold and what is not. */
function Required() {
  const t = useT()
  return (
    <Notice testId="verify-photo-required">
      {t(
        'verify_photo.required',
        'A moderator asked that your main photo be verified. Until it is, you can browse and edit your profile, but not write to other members or post. The hold is lifted as soon as your selfie matches, without waiting for anyone.',
      )}
    </Notice>
  )
}

function Notice(props: {children: React.ReactNode; testId?: string}) {
  return (
    <div
      className="rounded-card border border-line bg-surface p-4 text-body text-fg"
      data-testid={props.testId}
    >
      {props.children}
    </div>
  )
}

/**
 * The result in three words, read before anything else on the page: a flat line icon in its role
 * colour and a strong line, the way a toast says it (docs/ui-guidelines.md). No tinted box, no
 * coloured bar. The sentences under it say the rest.
 */
function Result(props: {tone: 'verified' | 'failed' | 'waiting'; children: React.ReactNode}) {
  const {tone, children} = props
  const Icon = tone === 'verified' ? CircleCheck : tone === 'failed' ? CircleAlert : Clock
  return (
    <p
      className="m-0 flex items-center gap-2.5 text-lead font-semibold text-fg"
      data-testid={`verify-photo-result-${tone}`}
    >
      <Icon
        className={cn(
          'size-icon-lg shrink-0',
          tone === 'verified'
            ? 'text-success-fg'
            : tone === 'failed'
              ? 'text-danger-fg'
              : 'text-fg-muted',
        )}
        aria-hidden
      />
      {children}
    </p>
  )
}

function Pending(props: {refresh: () => void}) {
  const t = useT()
  return (
    <Notice testId="verify-photo-pending">
      <Result tone="waiting">{t('verify_photo.pending.title', 'Waiting for the result')}</Result>
      <p className="m-0 mt-2">
        {t(
          'verify_photo.pending',
          'We are waiting for the result of your selfie. If you have finished it, the result is usually here within a minute.',
        )}
      </p>
      <Button color="secondary" size="sm" className="mt-3" onClick={props.refresh}>
        {t('verify_photo.check_again', 'Check again')}
      </Button>
    </Notice>
  )
}

/**
 * A check that did not pass. What happened, what may help, and the sentence Martin asked for
 * (2026-12-20): the check is new, it may be wrong, and a person will look if the member writes.
 */
function Failed(props: {failure: PhotoVerificationFailure | null}) {
  const t = useT()
  const {failure} = props
  const what =
    failure === 'no_match'
      ? t('verify_photo.failed.no_match', 'The selfie did not match your main photo.')
      : failure === 'not_live'
        ? t(
            'verify_photo.failed.not_live',
            'The check could not confirm that the selfie was taken live.',
          )
        : failure === 'abandoned'
          ? t('verify_photo.failed.abandoned', 'The selfie was not finished.')
          : t('verify_photo.failed.unclear', 'The check could not reach a result.')
  const tip =
    failure === 'no_match'
      ? t(
          'verify_photo.failed.no_match_tip',
          'It works best when your main photo shows your face from the front, alone, without sunglasses.',
        )
      : failure === 'abandoned'
        ? null
        : t(
            'verify_photo.failed.light_tip',
            'It works best in good light, with the phone at eye level, without a hat or sunglasses.',
          )
  return (
    <Notice testId="verify-photo-failed">
      <Result tone="failed">{t('verify_photo.failed.title', 'Not verified')}</Result>
      <p className="m-0 mt-2">{what}</p>
      {tip && <p className="m-0 mt-2 text-fg-muted">{tip}</p>}
      <p className="m-0 mt-2 text-fg-muted" data-testid="verify-photo-new-feature">
        {t(
          'verify_photo.failed.new_feature',
          'This check is new, and we may not have everything right. If you think the result is wrong, do not hesitate to',
        )}{' '}
        <Link href="/contact" className={inlineLink}>
          {t('verify_photo.failed.contact', 'contact us')}
        </Link>
        {t('verify_photo.failed.contact_end', ': a person will look at it.')}
      </p>
    </Notice>
  )
}

/** What happens, the consent, and the one button. */
function Start(props: {state: PhotoVerificationState}) {
  const {state} = props
  const t = useT()
  const [consent, setConsent] = useState(false)
  const [starting, setStarting] = useState(false)

  if (!state.hasMainPhoto) {
    return (
      <div data-testid="verify-photo-no-photo">
        <p className="mb-4 text-fg">
          {t(
            'verify_photo.no_photo',
            'The selfie is compared with your main photo, so your profile needs one first.',
          )}
        </p>
        <Link href="/profile" className={buttonClass('md', 'primary')}>
          {t('verify_photo.add_photo', 'Add a photo')}
        </Link>
      </div>
    )
  }

  if (state.attemptsLeft <= 0) {
    return (
      <p className="text-fg" data-testid="verify-photo-no-attempts">
        {t(
          'verify_photo.no_attempts',
          'You have used your tries for today. You can try again tomorrow.',
        )}
      </p>
    )
  }

  const start = async () => {
    setStarting(true)
    try {
      const {url} = await api('start-photo-verification', {consent: true})
      // The apps hand an outside address to the system browser, which has the camera. On the web
      // the same tab goes there and comes back, so no pop-up is needed.
      if (isNativeApp()) {
        window.open(url, '_blank', 'noopener,noreferrer')
        setStarting(false)
      } else {
        window.location.assign(url)
      }
    } catch (e) {
      toast.error(
        (e as Error)?.message ||
          t('verify_photo.start_failed', 'The check could not be started. Try again later.'),
      )
      setStarting(false)
    }
  }

  return (
    <section>
      {/* The numbers take a role colour here: the global `ol > li::marker` rule (globals.css) is a
          fixed grey, unreadable on the dark surface. */}
      <ol className="m-0 mb-6 flex list-decimal flex-col gap-2 pl-5 text-fg marker:text-fg-muted">
        <li>
          {t(
            'verify_photo.step.selfie',
            'You are taken to {provider}, the company that runs the check, and take a selfie with your camera.',
            {provider: PHOTO_VERIFICATION_PROVIDER_NAME},
          )}
        </li>
        <li>
          {t(
            'verify_photo.step.compare',
            'The selfie is compared with your main photo, then your other photos with your main photo.',
          )}
        </li>
        <li>
          {t(
            'verify_photo.step.delete',
            'The selfie is deleted once the result is known. It is never shown on Compass, and we never see it.',
          )}
        </li>
      </ol>
      <Checkbox
        wrap
        className="px-0"
        label={t(
          'verify_photo.consent',
          'I agree that my selfie and my profile photos are sent to {provider} to compare the faces.',
          {provider: PHOTO_VERIFICATION_PROVIDER_NAME},
        )}
        checked={consent}
        toggle={setConsent}
      />
      <Button
        color="primary"
        size="md"
        className="mt-4"
        disabled={!consent}
        loading={starting}
        onClick={start}
        data-testid="verify-photo-start"
      >
        {t('verify_photo.start', 'Take the selfie')}
      </Button>
    </section>
  )
}

function Verified(props: {state: PhotoVerificationState}) {
  const {state} = props
  const t = useT()
  const unmatched = state.photoCount - state.verifiedPhotoCount
  return (
    <section data-testid="verify-photo-verified">
      <Result tone="verified">
        {t('verify_photo.verified.title', 'Your main photo is verified')}
      </Result>
      <p className="mt-3 text-fg">
        {t(
          'verify_photo.verified.mark',
          'Your profile carries the mark, on each photo that matched.',
        )}
      </p>
      {unmatched > 0 && (
        <p className="mt-4 text-fg-muted" data-testid="verify-photo-unmatched">
          {unmatched === 1
            ? t(
                'verify_photo.unmatched_one',
                'One of your photos could not be matched with your main photo and carries no mark. This is usual for a photo without your face, or where it is small, turned away or covered.',
              )
            : t(
                'verify_photo.unmatched_many',
                '{count} of your photos could not be matched with your main photo and carry no mark. This is usual for photos without your face, or where it is small, turned away or covered.',
                {count: unmatched},
              )}
        </p>
      )}
      <p className="mt-4 text-fg-muted">
        {t(
          'verify_photo.verified_later',
          'You can reorder your photos freely. A photo you add later is compared with your verified photos when you save, with no new selfie. Only a new main photo that cannot be matched asks for one.',
        )}
      </p>
    </section>
  )
}

/** What the mark says, and what it does not. On the page in every state. */
function WhatItMeans() {
  const t = useT()
  return (
    <section className="border-t border-line pt-8">
      <h2 className={cn(sectionTitle, 'mb-3 mt-0')}>
        {t('verify_photo.means.title', 'What the mark says')}
      </h2>
      <p className="text-fg-muted">
        {t(
          'verify_photo.means.text',
          'The mark says one fact: the person in the marked photos took a live selfie, and it matched. It says nothing about their name, their age or what they wrote. It is optional, and a profile without it is not suspect.',
        )}{' '}
        <Link href="/safety#checking-that-someone-is-who-they-say-they-are" className={inlineLink}>
          {t('verify_photo.means.safety', 'More in the safety guide')}
        </Link>
      </p>
    </section>
  )
}
