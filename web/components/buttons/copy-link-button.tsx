import {CheckIcon, ClipboardIcon, DocumentDuplicateIcon} from '@heroicons/react/24/outline'
import {LinkIcon} from '@heroicons/react/24/solid'
import {getLinkedInShareProfileUrl, getXShareProfileUrl} from 'common/socials'
import {ComponentProps, ComponentType, SVGProps, useState} from 'react'
import toast from 'react-hot-toast'
import {Button, ColorType, IconButton, SizeType} from 'web/components/buttons/button'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'
import {copyToClipboard} from 'web/lib/util/copy'
import {nativeShare} from 'web/lib/util/share'

import {Tooltip} from '../widgets/tooltip'

export function CopyLinkOrShareButton(props: {
  url: string
  eventTrackingName?: string // was type ShareEventName — why??
  tooltip?: string
  className?: string
  iconClassName?: string
  size?: SizeType
  children?: React.ReactNode
  color?: ColorType
  /** Optional OS-share-sheet content. When omitted, `mobileShare` uses its generic profile copy. */
  shareData?: {title?: string; text?: string}
  /** Idle-state icon. Defaults to the link glyph; pass `ShareIcon` where the button reads as "share". */
  icon?: ComponentType<SVGProps<SVGSVGElement>>
  trackingInfo?: {
    contractId: string
  }
}) {
  const {url, size, children, className, iconClassName, tooltip, color, shareData} = props
  const Icon = props.icon ?? LinkIcon
  const [isSuccess, setIsSuccess] = useState(false)
  const t = useT()

  // Mirrors the /about "Share Compass" button: open the OS share sheet first, and only fall back to
  // copying the link (with the "Copied!" confirmation) when no sheet appeared — on desktop, or when the
  // user dismissed it. Firing both at once is what made this always say "Copied!" even after a real share.
  const onClick = async () => {
    if (!url) return
    const shared = await mobileShare(url, shareData)
    if (shared) return
    copyToClipboard(url)
    setIsSuccess(true)
    setTimeout(() => setIsSuccess(false), 2000) // Reset after 2 seconds
  }

  const content = isSuccess ? t('about.settings.copied', 'Copied!') : children

  return (
    <ToolTipOrDiv
      hasChildren={!!children}
      text={tooltip ?? t('copy_link_button.copy_link', 'Copy Link')}
      noTap
      placement="bottom"
    >
      <Button
        onClick={onClick}
        className={cn(
          'text-fg-subtle hover:text-accent-fg gap-2',
          isSuccess && 'duration-(--duration-instant)',
          className,
        )}
        disabled={!url}
        size={size}
        color={color ?? 'ghost'}
      >
        {isSuccess ? (
          <CheckIcon strokeWidth={'3'} className={cn('h-4.5', iconClassName)} aria-hidden="true" />
        ) : (
          <Icon strokeWidth={'2.5'} className={cn('h-4.5', iconClassName)} aria-hidden="true" />
        )}
        {content}
      </Button>
    </ToolTipOrDiv>
  )
}

const ToolTipOrDiv = (props: {hasChildren: boolean} & ComponentProps<typeof Tooltip>) =>
  props.hasChildren ? (
    <>{props.children}</>
  ) : (
    <Tooltip text={props.text} noTap placement="bottom">
      {' '}
      {props.children}
    </Tooltip>
  )

export const CopyLinkRow = (props: {
  url?: string // required if not loading
  eventTrackingName: string
  linkBoxClassName?: string
  linkButtonClassName?: string
  /** Fired after a successful copy — for tracking, or for closing whatever surface holds this row. */
  onCopied?: () => void
}) => {
  const {url, linkBoxClassName, linkButtonClassName, onCopied} = props

  // "copied" success state animations
  const [bgPressed, setBgPressed] = useState(false)
  const [iconPressed, setIconPressed] = useState(false)
  const t = useT()

  const onClick = () => {
    if (!url) return

    setBgPressed(true)
    setIconPressed(true)
    setTimeout(() => setBgPressed(false), 300)
    setTimeout(() => setIconPressed(false), 1000)
    copyToClipboard(url)
    toast.success(t('copy_link_button.link_copied', 'Link copied!'))
    onCopied?.()
  }

  // remove any http:// prefix
  const displayUrl = url?.replace(/^https?:\/\//, '') ?? ''

  return (
    <button
      className={cn(
        'border-line flex select-none items-center justify-between rounded-control border px-4 py-2 text-small transition-colors duration-(--duration-slow)',
        bgPressed ? 'bg-accent-soft text-accent-fg transition-none' : 'bg-surface text-fg-subtle',
        'disabled:h-9 disabled:animate-pulse',
        linkBoxClassName,
      )}
      disabled={!url}
      onClick={onClick}
    >
      <div className={'select-all truncate'}>{displayUrl}</div>
      {url && (
        <div className={linkButtonClassName}>
          {!iconPressed ? (
            <DocumentDuplicateIcon className="size-icon" />
          ) : (
            <CheckIcon className="size-icon" />
          )}
        </div>
      )}
    </button>
  )
}

export function SimpleCopyTextButton(props: {
  text: string
  eventTrackingName: string // was type ShareEventName — why??
  tooltip?: string
  className?: string
}) {
  const {text, eventTrackingName, className, tooltip} = props
  const t = useT()

  const onClick = () => {
    if (!text) return

    copyToClipboard(text)
    toast.success(t('copy_link_button.link_copied', 'Link copied!'))
    track(eventTrackingName, {text})
  }

  return (
    <IconButton onClick={onClick} className={className} disabled={!text}>
      <Tooltip
        text={tooltip ?? t('copy_link_button.copy_link', 'Copy Link')}
        noTap
        placement="bottom"
      >
        <ClipboardIcon className={'h-5'} aria-hidden="true" />
      </Tooltip>
    </IconButton>
  )
}
export async function mobileShare(url: string, shareData?: {title?: string; text?: string}) {
  return nativeShare({
    title: shareData?.title ?? 'My Compass profile',
    text: shareData?.text ?? 'Thoughtful connections > swiping.',
    url: url,
  })
}

export const share = async (url: string) => {
  const success = await mobileShare(url)
  if (!success) {
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}
export const shareOnX = (shareUrl: string) => {
  window.open(shareUrl, '_blank', 'noopener,noreferrer')
}
// Takes a finished intent URL, same as shareOnX — building it lives in common/socials next to the
// copy it carries, so the message and the endpoint that can actually carry it stay together.
export const shareOnLinkedIn = (shareUrl: string) => {
  window.open(shareUrl, '_blank', 'noopener,noreferrer')
}
export const shareOnFacebook = (shareUrl: string) => {
  window.open(shareUrl, '_blank', 'noopener,noreferrer')
}

export const ShareProfileOnXButton = (props: {username?: string; className?: string}) => {
  const {username, className} = props
  const t = useT()

  return (
    <Button className={className} onClick={() => shareOnX(getXShareProfileUrl(t, username))}>
      {t('share_profile.on_x', 'Share on X')}
    </Button>
  )
}

export const ShareProfileOnLinkedinButton = (props: {username: string; className?: string}) => {
  const {username, className} = props
  const t = useT()

  return (
    <Button
      className={className}
      onClick={() => shareOnLinkedIn(getLinkedInShareProfileUrl(t, username))}
    >
      {t('share_profile.on_linkedin', 'Share on LinkedIn')}
    </Button>
  )
}
