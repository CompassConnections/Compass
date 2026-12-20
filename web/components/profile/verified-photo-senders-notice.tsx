import {APIError} from 'common/api/utils'
import {PHOTO_VERIFICATION_PATH, VERIFIED_PHOTO_SENDERS_ONLY_CODE} from 'common/photo-verification'
import Link from 'next/link'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * True when the API refused a new conversation because a recipient takes first messages only from
 * members whose main photo is verified (docs/photo-verification.md §5.2).
 */
export function isVerifiedPhotoSendersOnlyError(e: unknown) {
  const details = (e as APIError)?.details
  const list = Array.isArray(details) ? details : details ? [details] : []
  return list.some((d) => d?.context === VERIFIED_PHOTO_SENDERS_ONLY_CODE)
}

/**
 * What a member reads in the place of the composer's editor when the person they want to write to
 * takes first messages only from members whose main photo is verified, and theirs is not
 * (docs/photo-verification.md §5.2). The rule, then the way past it. Without `name` it speaks of
 * one member of a group.
 */
export function VerifiedPhotoSendersNotice(props: {name?: string; className?: string}) {
  const {name, className} = props
  const t = useT()
  return (
    <Col
      className={cn('text-fg-muted items-start gap-3 text-small', className)}
      data-testid="verified-photo-senders-notice"
    >
      <p className="text-fg">
        {name
          ? t(
              'profile.connect.verified_photo_only',
              '{name} only takes first messages from members whose main photo is verified.',
              {name},
            )
          : t(
              'messages.verified_photo_only_group',
              'One of these members only takes first messages from members whose main photo is verified.',
            )}
      </p>
      <p>
        {t('profile.connect.verified_photo_only.how', 'It takes a live selfie and about a minute.')}
      </p>
      <Link
        href={PHOTO_VERIFICATION_PATH}
        className={buttonClass('sm', 'secondary')}
        data-testid="verified-photo-senders-notice-verify"
      >
        {t('profile.connect.verified_photo_only.verify', 'Verify my photos')}
      </Link>
    </Col>
  )
}
