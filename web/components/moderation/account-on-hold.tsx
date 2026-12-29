import {APIError} from 'common/api/utils'
import {
  AUTO_BAN_REVIEW_HOURS,
  AUTO_BAN_UNDER_REVIEW_CODE,
  BanReason,
  BURST_WINDOW_MINUTES,
  HoldCause,
  isHoldCause,
  isPermanentBan,
  MAX_NEW_CHANNELS_PER_BURST,
  MAX_NEW_CHANNELS_PER_DAY,
} from 'common/moderation/ban'
import {PHOTO_VERIFICATION_PATH} from 'common/photo-verification'
import {ShieldCheck, ShieldX} from 'lucide-react'
import Link from 'next/link'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {usePrivateUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * True when an API error is an automatic hold — the new-conversation limits (burst or daily), a
 * copy-pasted opener or one the model review held — which the backend tags with
 * AUTO_BAN_UNDER_REVIEW_CODE. Anything else
 * (deliberate admin ban, unrelated 403) is not.
 */
export function isAutoBanUnderReviewError(e: unknown) {
  const details = (e as APIError)?.details
  const list = Array.isArray(details) ? details : details ? [details] : []
  return list.some((d) => d?.context === AUTO_BAN_UNDER_REVIEW_CODE)
}

/**
 * What tripped the hold, when the refusal that placed it says so (`holdCause` beside
 * AUTO_BAN_UNDER_REVIEW_CODE). Undefined for a refusal of a later attempt, which only knows the
 * account is on hold; the notice then reads the stored cause.
 */
export function holdCauseOfError(e: unknown): HoldCause | undefined {
  const details = (e as APIError)?.details
  const list = Array.isArray(details) ? details : details ? [details] : []
  const cause = list.find((d) => d?.context === AUTO_BAN_UNDER_REVIEW_CODE)?.holdCause
  return isHoldCause(cause) ? cause : undefined
}

/**
 * What a banned member is told, keyed on `users.ban_reason`.
 *
 * Two very different situations share this component:
 *
 * - A provisional hold (`auto_rate_limit`, `under_review`, or an unknown/legacy null). Nobody has
 *   judged them yet, so we explain what happened, promise a human review with a timeframe, and
 *   reassure them that nothing is lost — most people who trip the automatic limit are genuine.
 *   An automatic hold names the one thing that tripped it (`cause`, see HOLD_CAUSES): listing every
 *   rule that might have tells a member who wrote mostly about someone's looks that they started too
 *   many conversations. Only a scam-pattern hold stays vague, on purpose. A hold placed by
 *   reports is `under_review` with the cause `reports`, and says so without naming anyone.
 *   A signup under review (`signup_review`, a quiet hold: `isQuietHold`) reads this only when it
 *   tries to write: that some new accounts are checked by hand first, and nothing about the network
 *   that caused it.
 *   A required photo verification (`photo_verification`) is the one hold the member lifts alone:
 *   it says what a moderator asked for and carries the button to `/verify-photo`, with no promise
 *   of a review, since none is needed.
 * - A confirmed scam / spam / harassment ban (`confirmed_abuse`). That decision is final, so the
 *   copy is short and flat: no duration, no promise of a review that isn't coming, and no hint at
 *   what gave them away — naming the signal just teaches the next account to avoid it. The one line
 *   pointing at /contact is deliberate: it's the appeal route the DSA expects us to offer, without
 *   implying the outcome is in doubt.
 */
export function AccountOnHoldNotice(props: {
  reason?: BanReason | null
  /**
   * What tripped an automatic hold, when the caller has it from the refusal itself
   * (`holdCauseOfError`). Otherwise the one stored on the member's private user is used.
   */
  cause?: HoldCause | null
  className?: string
  compact?: boolean
}) {
  const {reason, className, compact} = props
  const t = useT()
  const privateUser = usePrivateUser()
  const cause = props.cause ?? privateUser?.holdCause
  const permanent = isPermanentBan(reason)
  const limits = {
    burstLimit: MAX_NEW_CHANNELS_PER_BURST,
    burstMinutes: BURST_WINDOW_MINUTES,
    dayLimit: MAX_NEW_CHANNELS_PER_DAY,
  }

  // One paragraph per cause, each saying what happened and then why that pauses an account. The
  // last one covers a hold placed before causes were recorded, and the moment before the private
  // user has loaded.
  const whyAutomatic =
    cause === 'conversation_limit'
      ? t(
          'account_on_hold.why_conversation_limit',
          "You started more than {burstLimit} new conversations within {burstMinutes} minutes or {dayLimit} within 24 hours. We pause accounts automatically when that happens: it's how we keep spam, scams and bulk messaging off Compass before anyone gets hurt.",
          limits,
        )
      : cause === 'duplicate_opener'
        ? t(
            'account_on_hold.why_duplicate_opener',
            "Your first message was nearly identical to one you had already sent someone else. A first message on Compass is written for the person it goes to, so we pause accounts automatically when one is reused: it's how we keep bulk messaging off Compass.",
          )
        : cause === 'opener_looks'
          ? t(
              'account_on_hold.why_opener_looks',
              "Your first message said more about the other person's looks than about what they wrote. A first message on Compass is about something the person wrote, such as a value, an interest or a prompt answer, and one mostly about appearance pauses the account automatically: it is what members report most.",
            )
          : cause === 'opener_review'
            ? t(
                'account_on_hold.why_opener_review',
                'Your first message was flagged by our automatic checks. We pause accounts automatically when that happens, so a person can look before anyone gets hurt.',
              )
            : t(
                'account_on_hold.why_automatic',
                "Our automatic checks paused your account, either for starting many new conversations in a short time or for a first message they flagged. It's how we keep spam, scams and bulk messaging off Compass before anyone gets hurt.",
              )

  // Held by reports (docs/automatic-moderation.md): stored as `under_review`, with this cause. Who
  // reported, and how many did, is not said.
  const whyReports = t(
    'account_on_hold.why_reports',
    "Other members reported your account, so it is paused until a person has read their reports. This happens automatically, before anyone has judged them: it's how we protect members in the hours when no moderator is looking. You won't be able to message others or post in the meantime.",
  )

  // A signup under review (docs/automatic-moderation.md, "The quiet hold of a VPN signup"). Checked
  // before the reason: the inbox composer passes `auto_rate_limit` whatever the hold is.
  const signupReview = !permanent && cause === 'signup_review'
  const whySignupReview = t(
    'account_on_hold.why_signup_review',
    'We check some new accounts by hand before they can write to other members or post, and yours is one of them. You can keep browsing and working on your profile in the meantime.',
  )

  // A moderator asked for a verified main photo (docs/photo-verification.md §5.1). Before the
  // reason too, for the same cause as above.
  const photoVerification = !permanent && cause === 'photo_verification'
  const whyPhotoVerification = t(
    'account_on_hold.why_photo_verification',
    'A moderator asked that your main photo be verified with a live selfie. Until it is, you can browse and edit your profile, but not write to other members or post. The hold is lifted as soon as your selfie matches, without waiting for anyone.',
  )

  const title = permanent
    ? t('account_banned.title', 'This account has been closed')
    : photoVerification
      ? t('account_on_hold.title_photo_verification', 'Please verify your main photo')
      : signupReview
        ? t('account_on_hold.title_signup_review', 'Your account is being reviewed')
        : reason === 'auto_rate_limit'
          ? t('account_on_hold.title_rate_limit', 'Your account is on hold while we take a look')
          : t('account_on_hold.title', 'Your account is on hold')

  const why = permanent
    ? t('account_banned.why', 'This account has been permanently closed for violating our terms.')
    : photoVerification
      ? whyPhotoVerification
      : signupReview
        ? whySignupReview
        : reason === 'auto_rate_limit'
          ? whyAutomatic
          : cause === 'reports'
            ? whyReports
            : t(
                'account_on_hold.why',
                "We pause accounts automatically when activity looks like spam, scams or harassment, so we can check before anyone gets hurt. You won't be able to message others.",
              )

  const reassurance = t(
    'account_on_hold.reassurance',
    'This is not a judgement on you. A real person reviews every paused account within {hours} hours, and if everything looks genuine, as it usually does, we lift the hold and you can carry on where you left off. Your profile, conversations and messages are all kept.',
    {hours: AUTO_BAN_REVIEW_HOURS},
  )

  const Icon = permanent ? ShieldX : ShieldCheck

  return (
    <Col
      className={cn('gap-3 rounded-card border border-line bg-surface p-4 text-left', className)}
    >
      <Row className="items-center gap-2">
        <Icon
          className={cn('size-icon shrink-0', permanent ? 'text-fg-subtle' : 'text-accent-fg')}
          aria-hidden="true"
        />
        <span className="font-semibold text-fg">{title}</span>
      </Row>
      <p className="text-small text-fg-muted">{why}</p>
      {/* The two holds a fixed rule places say so: a count of conversations and a comparison of
        words, made by the code. No AI reads anything for either. */}
      {!permanent &&
        reason === 'auto_rate_limit' &&
        (cause === 'conversation_limit' || cause === 'duplicate_opener') && (
          <p className="text-small text-fg-muted" data-testid="account-on-hold-checked-by-code">
            {t(
              'account_on_hold.checked_by_code',
              'This was checked by a fixed rule in our code, not by an AI.',
            )}
          </p>
        )}
      {!permanent && !compact && !photoVerification && (
        <p className="text-small text-fg-muted">{reassurance}</p>
      )}
      {photoVerification ? (
        <>
          <Link
            href={PHOTO_VERIFICATION_PATH}
            className={cn(buttonClass('sm', 'primary'), 'self-start')}
            data-testid="account-on-hold-verify-photo"
          >
            {t('account_on_hold.verify_photo', 'Verify my photos')}
          </Link>
          <p className="custom-link text-small text-fg-subtle">
            {t(
              'account_on_hold.photo_verification_contact_prefix',
              'This check is new and may get it wrong. If it does, or you would rather not take a selfie, ',
            )}
            <Link href="/contact">
              {t('account_on_hold.photo_verification_contact_link', 'tell us about it')}
            </Link>
            {t(
              'account_on_hold.photo_verification_contact_suffix',
              ' and a person will look at your account.',
            )}
          </p>
        </>
      ) : permanent ? (
        <p className="custom-link text-small text-fg-subtle">
          {t('account_banned.contact_prefix', 'If you believe this is a mistake, ')}
          <Link href="/contact">{t('account_banned.contact_link', 'contact us')}</Link>
          {t('account_banned.contact_suffix', '.')}
        </p>
      ) : (
        <p className="custom-link text-small text-fg-subtle">
          {t('account_on_hold.contact_prefix', 'Think this is a mistake or want to speed it up? ')}
          <Link href="/contact">{t('account_on_hold.contact_link', 'Tell us about it')}</Link>
          {t('account_on_hold.contact_suffix', ' and we’ll get back to you.')}
        </p>
      )}
    </Col>
  )
}
