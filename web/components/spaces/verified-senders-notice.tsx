import {APIError} from 'common/api/utils'
import {SPACE_ONLY_CODE, SPACES, VERIFIED_SENDERS_ONLY_CODE} from 'common/spaces'
import Link from 'next/link'
import {useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {GetVerifiedModal} from 'web/components/spaces/get-verified'
import {linkClass} from 'web/components/widgets/site-link'
import {useSpaces} from 'web/hooks/use-spaces'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * True when the API refused a new conversation because a recipient takes first messages only from
 * verified members of the Impact space (docs/spaces.md §5.3).
 */
export function isVerifiedSendersOnlyError(e: unknown) {
  const details = (e as APIError)?.details
  const list = Array.isArray(details) ? details : details ? [details] : []
  return list.some((d) => d?.context === VERIFIED_SENDERS_ONLY_CODE)
}

/**
 * True when the API refused a write because the two members cannot reach each other: one of them
 * is only open to people in their space (docs/spaces.md §6).
 */
export function isSpaceOnlyError(e: unknown) {
  const details = (e as APIError)?.details
  const list = Array.isArray(details) ? details : details ? [details] : []
  return list.some((d) => d?.context === SPACE_ONLY_CODE)
}

/**
 * What a member reads in the place of the composer's editor when the person they want to write to
 * takes first messages only from verified members of the Impact space and they are not one
 * (docs/spaces.md §5.3). The message button itself is shown as for anyone else (Martin,
 * 2026-12-09): the rule is said once the composer is open, not by taking the button away.
 *
 * It says the rule, then the reader's own way past it, which depends on where they stand: in the
 * space and not verified (the request form, the same one as in the settings), a request already
 * waiting, or outside the space, where verification starts with joining it.
 */
export function VerifiedSendersNotice(props: {
  /** The member who asks for it, as the sentence names them. */
  name: string
  className?: string
}) {
  const {name, className} = props
  const t = useT()
  const {statusOf, refresh} = useSpaces()
  const [verifying, setVerifying] = useState(false)

  const status = statusOf('impact')
  const membership = status?.membership
  // The server sent the notice, so the reader was not verified when it answered. A store that says
  // otherwise is ahead of it (a badge given a moment ago): the rule is stated, with no way offered.
  const verified = !!membership?.verifiedPaths.length

  return (
    <Col
      className={cn('text-fg-muted items-start gap-3 text-small', className)}
      data-testid="verified-senders-notice"
    >
      <p className="text-fg">
        {t(
          'profile.connect.verified_only',
          '{name} only takes first messages from verified members of the Impact space.',
          {name},
        )}
      </p>
      {verified ? null : !membership ? (
        <>
          <p>
            {t(
              'profile.connect.verified_only.outside',
              'Verification is for members of the Impact space: people who give their work, their money or their time to others.',
            )}
          </p>
          <Link href={SPACES.impact.href} className={cn('text-accent-fg', linkClass)}>
            {t('profile.connect.verified_only.see_space', 'See the Impact space')}
          </Link>
        </>
      ) : status?.verificationPending ? (
        <p data-testid="verified-senders-notice-pending">
          {t(
            'profile.connect.verified_only.pending',
            'Your verification request is waiting for an answer. Once it is approved, you can write to {name}.',
            {name},
          )}
        </p>
      ) : (
        <>
          <p>
            {t(
              'profile.connect.verified_only.get',
              'Once you are verified, you can write to {name}.',
              {name},
            )}
          </p>
          <Button
            color="secondary"
            onClick={() => setVerifying(true)}
            data-testid="verified-senders-notice-get-verified"
          >
            {t('spaces.verify.title', 'Get verified')}
          </Button>
        </>
      )}
      {membership && (
        <GetVerifiedModal
          open={verifying}
          setOpen={setVerifying}
          paths={membership.paths}
          onSent={refresh}
        />
      )}
    </Col>
  )
}
