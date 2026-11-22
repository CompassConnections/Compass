import {ShareIcon} from '@heroicons/react/24/outline'
import {ENV_CONFIG} from 'common/envs/constants'
import {
  getFacebookShareProfileUrl,
  getLinkedInShareProfileUrl,
  getXShareProfileUrl,
} from 'common/socials'
import {buttonClass} from 'web/components/buttons/button'
import {
  ShareProfileOnLinkedinButton,
  ShareProfileOnXButton,
} from 'web/components/buttons/copy-link-button'
import {Row} from 'web/components/layout/row'
import {SharePanel} from 'web/components/widgets/share-panel'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The link a share of `username`'s profile should carry: tagged with the sharer's `?referrer=` so the
 * share gets credited to them, bare when the sharer is signed out or is the profile's own owner.
 */
export const useProfileShareUrl = (username: string) => {
  const currentUser = useUser()
  return currentUser && currentUser.username !== username
    ? `https://${ENV_CONFIG.domain}/${username}?referrer=${currentUser.username}`
    : `https://${ENV_CONFIG.domain}/${username}`
}

export const ShareProfileButton = (props: {
  username: string
  className?: string
  /** Set false where X/LinkedIn already have their own buttons alongside, so the panel doesn't repeat them. */
  showSocials?: boolean
  /**
   * Replaces the outlined icon-button look entirely — pass `SHARE_CTA_BUTTON_CLASS` where the share
   * should be the loudest thing on screen (the end of onboarding). `className` is ignored when set.
   */
  triggerClassName?: string
  /** Trigger label. Defaults to "Share". */
  label?: string
  /** Which edge the phone sheet hangs from — see `SharePanel`. */
  mobileSheet?: 'top' | 'bottom'
}) => {
  const {username, className, showSocials = true, triggerClassName, label, mobileSheet} = props
  const t = useT()
  const shareUrl = useProfileShareUrl(username)

  return (
    <SharePanel
      triggerClassName={triggerClassName ?? cn(buttonClass('sm', 'quiet'), 'gap-1.5', className)}
      mobileSheet={mobileSheet}
      url={shareUrl}
      xShareUrl={showSocials ? getXShareProfileUrl(t, username, shareUrl) : undefined}
      linkedinUrl={showSocials ? getLinkedInShareProfileUrl(t, username, shareUrl) : undefined}
      facebookUrl={showSocials ? getFacebookShareProfileUrl(username, shareUrl) : undefined}
      eventTrackingName="shareprofile"
      trackingProps={{username}}
      // Same three-beat framing as the /about "Share Compass" message, trimmed to one line for a
      // single-profile share: what Compass is, and why this profile is worth a look.
      shareData={{
        title: t('share_profile.share.title', 'A profile worth seeing on Compass'),
        text: t(
          'share_profile.share.text',
          'Thought you might want to see this profile on Compass — a free directory for finding your people, searchable by values, interests, and demographics. No ads, no swiping, no dubious algorithm.',
        ),
      }}
    >
      {triggerClassName ? (
        <>
          <ShareIcon className="size-icon-sm" strokeWidth={2} aria-hidden="true" />
          {label ?? t('button.share.label', 'Share')}
        </>
      ) : (
        <>
          <ShareIcon strokeWidth={'2.5'} className="hidden h-4.5 sm:inline" aria-hidden="true" />
          <div className="text-small">{label ?? t('button.share.label', 'Share')}</div>
        </>
      )}
    </SharePanel>
  )
}

export const ShareProfileButtons = (props: {
  username: string | undefined
  className?: string
  buttonClassName?: string
}) => {
  const {username, className, buttonClassName} = props
  if (!username) return

  return (
    <Row className={cn('gap-4', className)}>
      <ShareProfileOnXButton username={username} className={buttonClassName} />
      <ShareProfileOnLinkedinButton username={username} className={buttonClassName} />
      <ShareProfileButton username={username} showSocials={false} className={buttonClassName} />
    </Row>
  )
}
