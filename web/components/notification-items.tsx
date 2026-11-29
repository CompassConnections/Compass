import {
  BellIcon,
  ChatBubbleLeftIcon,
  CheckBadgeIcon,
  HandThumbUpIcon,
  HeartIcon,
  SparklesIcon,
  StarIcon,
  UserGroupIcon,
} from '@heroicons/react/24/solid'
import {ENV_CONFIG} from 'common/envs/constants'
import {Notification} from 'common/notifications'
import {
  IMPACT_PATHS,
  type ImpactPath,
  isSpaceSlug,
  SPACE_REJOIN_BLOCK_MONTHS,
  SPACES,
} from 'common/spaces'
import {sortBy} from 'lodash'
import Link from 'next/link'
import {ReactNode, useState} from 'react'
import {useIsMobile} from 'web/hooks/use-is-mobile'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {Col} from './layout/col'
import {Row} from './layout/row'
import {MultiUserReactionModal} from './multi-user-reaction-link'
import {RelativeTimestampNoTooltip} from './relative-timestamp'
import {Avatar} from './widgets/avatar'
import {Linkify} from './widgets/linkify'
import {linkClass} from './widgets/site-link'
import {UserLink} from './widgets/user-link'

export function NotificationItem(props: {notification: Notification}) {
  const {notification} = props
  const {sourceType, reason} = notification

  const [highlighted, setHighlighted] = useState(!notification.isSeen)

  const params = {
    notification,
    highlighted,
    setHighlighted,
  }

  if (sourceType === 'comment_on_profile') {
    return <CommentOnProfileNotification {...params} />
  } else if (sourceType === 'comment_on_proposal') {
    return <CommentOnProposalNotification {...params} />
  } else if (sourceType === 'new_match') {
    return <NewMatchNotification {...params} />
  } else if (reason === 'new_profile_like') {
    return <ProfileLikeNotification {...params} />
  } else if (reason === 'new_profile_ship') {
    return <ProfileShipNotification {...params} />
  } else if (reason === 'new_search_alerts') {
    return <SearchAlertNotification {...params} />
  } else if (reason === 'connection_interest_match') {
    return <ConnectionInterestMatchNotification {...params} />
  } else if (reason === 'referred_member_joined') {
    return <ReferralJoinedNotification {...params} />
  } else if (reason === 'space_added') {
    return <SpaceAddedNotification {...params} />
  } else if (reason === 'space_removed') {
    return <SpaceRemovedNotification {...params} />
  } else if (reason === 'space_verification_approved' || reason === 'space_verification_declined') {
    return <SpaceVerificationNotification {...params} />
  } else {
    return <BaseNotification {...params} />
  }
}

export function BaseNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
}) {
  const {notification, highlighted, setHighlighted} = props
  return (
    <NotificationFrame
      notification={notification}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={<AvatarNotificationIcon notification={notification} />}
      subtitle={
        <div className="line-clamp-5">
          <Linkify text={notification.sourceText} />
        </div>
      }
      link={notification.sourceSlug}
    >
      <div className="line-clamp-3">
        <span>{notification.title}</span>
      </div>
    </NotificationFrame>
  )
}

export function CommentOnProfileNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, isChildOfGroup, highlighted, setHighlighted} = props
  const {sourceUserName, sourceUserUsername, sourceText} = notification
  const t = useT()
  const reasonText = t('notifications.comment.commented', `commented `)
  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        <AvatarNotificationIcon
          notification={notification}
          symbol={<ChatBubbleLeftIcon className="text-accent-fg size-icon-xs" aria-hidden />}
        />
      }
      subtitle={
        <div className="line-clamp-2">
          <Linkify text={sourceText} />
        </div>
      }
      link={notification.sourceSlug}
    >
      <div className="line-clamp-3">
        <NotificationUserLink name={sourceUserName} username={sourceUserUsername} /> {reasonText}
        {!isChildOfGroup && (
          <span>{t('notifications.comment.on_your_profile', 'on your profile')}</span>
        )}
      </div>
    </NotificationFrame>
  )
}

export function CommentOnProposalNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, isChildOfGroup, highlighted, setHighlighted} = props
  const {sourceUserName, sourceUserUsername, sourceText, sourceTitle, data} = notification
  const t = useT()

  // The stance is the whole reason this notification is worth interrupting someone for: "argued
  // against a proposal you voted for" is a reason to go back and re-read; "commented" is not.
  const stance = data?.stance as string | undefined
  const action =
    stance === 'against'
      ? t('notifications.proposal.argued_against', 'argued against')
      : stance === 'for'
        ? t('notifications.proposal.argued_for', 'argued for')
        : stance === 'both'
          ? t('notifications.proposal.argued_both', 'argued both sides of')
          : stance === 'question'
            ? t('notifications.proposal.asked_about', 'asked about')
            : stance === 'answer'
              ? t('notifications.proposal.answered_on', 'answered a question on')
              : t('notifications.proposal.commented_on', 'commented on')

  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        <AvatarNotificationIcon
          notification={notification}
          symbol={<HandThumbUpIcon className="text-accent-fg size-icon-xs" aria-hidden />}
        />
      }
      subtitle={
        <div className="line-clamp-2">
          <Linkify text={sourceText} />
        </div>
      }
      link={notification.sourceSlug}
    >
      <div className="line-clamp-3">
        <NotificationUserLink name={sourceUserName} username={sourceUserUsername} /> {action}{' '}
        <span className="font-semibold">{sourceTitle}</span>
        {t('notifications.proposal.suffix', ', which you voted on')}
      </div>
    </NotificationFrame>
  )
}

export function NewMatchNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, isChildOfGroup, highlighted, setHighlighted} = props
  const {sourceContractTitle, sourceText, sourceUserName, sourceUserUsername} = notification
  const t = useT()
  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        <AvatarNotificationIcon
          notification={notification}
          symbol={<StarIcon className="text-accent-fg size-icon-xs" aria-hidden />}
        />
      }
      link={getSourceUrl(notification)}
      subtitle={
        <div className="line-clamp-2">
          <Linkify text={sourceText} />
        </div>
      }
    >
      <div className="line-clamp-3">
        <NotificationUserLink name={sourceUserName} username={sourceUserUsername} />{' '}
        <span>
          {t('notifications.match.proposed_new_match', 'proposed a new match:')}
          <PrimaryNotificationLink text={sourceContractTitle} />
        </span>
      </div>
    </NotificationFrame>
  )
}

function ProfileLikeNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const [open, setOpen] = useState(false)
  const t = useT()
  const {sourceUserName, sourceUserUsername} = notification
  const relatedNotifications: Notification[] = notification.data?.relatedNotifications ?? [
    notification,
  ]
  const reactorsText =
    relatedNotifications.length > 1
      ? `${sourceUserName} & ${relatedNotifications.length - 1} other${
          relatedNotifications.length > 2 ? 's' : ''
        }`
      : sourceUserName
  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        <MultipleAvatarIcons
          notification={notification}
          symbol={<HeartIcon className="text-accent-fg size-icon-xs" aria-hidden />}
          setOpen={setOpen}
        />
      }
      link={`https://${ENV_CONFIG.domain}/${sourceUserUsername}`}
      subtitle={<></>}
    >
      {reactorsText && <PrimaryNotificationLink text={reactorsText} />}{' '}
      {t('notifications.profile.liked_you', 'liked you!')}
      <MultiUserReactionModal
        similarNotifications={relatedNotifications}
        modalLabel={t('notifications.who_liked_it', 'Who liked it?')}
        open={open}
        setOpen={setOpen}
      />
    </NotificationFrame>
  )
}

function ProfileShipNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const [open, setOpen] = useState(false)
  const t = useT()
  const {sourceUserName, sourceUserUsername} = notification
  const relatedNotifications: Notification[] = notification.data?.relatedNotifications ?? [
    notification,
  ]
  const reactorsText =
    relatedNotifications.length > 1
      ? `${sourceUserName} & ${relatedNotifications.length - 1} other${
          relatedNotifications.length > 2 ? 's' : ''
        }`
      : sourceUserName
  const {creatorId, creatorName, creatorUsername} = notification.data ?? {}

  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        <MultipleAvatarIcons
          notification={notification}
          symbol={<HeartIcon className="text-accent-fg size-icon-xs" aria-hidden />}
          setOpen={setOpen}
        />
      }
      link={`https://${ENV_CONFIG.domain}/${sourceUserUsername}`}
      subtitle={<></>}
    >
      You and {reactorsText && <PrimaryNotificationLink text={reactorsText} />}{' '}
      {t('notifications.profile.are_being_shipped_by', 'are being shipped by')}{' '}
      <NotificationUserLink
        name={creatorName}
        username={creatorUsername}
        userId={creatorId}
        hideBadge
      />
      !
      <MultiUserReactionModal
        similarNotifications={relatedNotifications}
        modalLabel={t('notifications.who_liked_it', 'Who liked it?')}
        open={open}
        setOpen={setOpen}
      />
    </NotificationFrame>
  )
}

export function ConnectionInterestMatchNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const {sourceUserName, sourceUserUsername, sourceText} = notification
  const t = useT()
  const connectionType = notification.data?.connectionType || sourceText
  const type = t(`profile.relationship.${connectionType}`, connectionType).toLowerCase()

  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={<AvatarNotificationIcon notification={notification} />}
      link={`/${sourceUserUsername}`}
      subtitle={<></>}
    >
      <NotificationUserLink name={sourceUserName} username={sourceUserUsername} />{' '}
      {t('notifications.connection.interested_in_you', 'is interested in a {type} with you', {
        type,
      })}
      !
    </NotificationFrame>
  )
}

/**
 * A saved-search alert. `sourceSlug` is the profile itself when the alert named one person, and the
 * alert's own page when it named several — the same destination the push notification opens.
 */
export function SearchAlertNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const {sourceUserName, sourceUserUsername, sourceText} = notification
  const t = useT()
  const count = Number(notification.data?.count ?? 1)

  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        <AvatarNotificationIcon
          notification={notification}
          symbol={<BellIcon className="text-accent-fg size-icon-xs" aria-hidden />}
        />
      }
      link={notification.sourceSlug}
      subtitle={
        <div className="line-clamp-2">
          <Linkify text={sourceText} />
        </div>
      }
    >
      {count > 1 ? (
        <span>
          {t('notifications.search_alert.item_many', '{count} people match your saved search', {
            count,
          })}
        </span>
      ) : (
        <>
          <NotificationUserLink name={sourceUserName} username={sourceUserUsername} />{' '}
          <span>{t('notifications.search_alert.item_one', 'matches your saved search')}</span>
        </>
      )}
    </NotificationFrame>
  )
}

/**
 * Someone signed up from this member's link.
 *
 * The row leads with their name as a link rather than a flat sentence, because the useful next move is
 * to go and look at who arrived. The row itself opens `/referrals` — the page that holds the running
 * credit — and the subtitle names the tally, which is the part that makes a second share feel worth it.
 */
export function ReferralJoinedNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const {sourceUserName, sourceUserUsername} = notification
  const t = useT()
  const count = Number(notification.data?.referredCount ?? 0)

  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        <AvatarNotificationIcon
          notification={notification}
          symbol={<SparklesIcon className="text-accent-fg size-icon-xs" aria-hidden />}
        />
      }
      link={'/referrals'}
      subtitle={
        count > 1 ? (
          <span>
            {t('notifications.referral.total', '{count} people have joined from your link', {
              count,
            })}
          </span>
        ) : (
          <span>
            {t('notifications.referral.first', 'The first person to join from your link.')}
          </span>
        )
      }
    >
      <NotificationUserLink name={sourceUserName} username={sourceUserUsername} />{' '}
      <span>{t('notifications.referral.joined', 'joined Compass from your link')}</span>
    </NotificationFrame>
  )
}

/** The space a notice is about. Undefined for a space the code no longer has: the row then falls
 *  back to the plain notification. */
const spaceOf = (notification: Notification) => {
  const slug = notification.data?.space
  return isSpaceSlug(slug) ? SPACES[slug] : undefined
}

/** The mark of a notice that comes from Compass and not from a member: no avatar to show. */
function SpaceNotificationIcon(props: {icon: ReactNode}) {
  return (
    <div className="bg-surface-sunken text-fg-muted flex size-10 items-center justify-center rounded-full">
      {props.icon}
    </div>
  )
}

/** A link inside a notice that has no single destination of its own. */
function SpaceNotificationLink(props: {href: string; children: ReactNode}) {
  return (
    <Link href={props.href} className={cn('text-fg font-medium underline', linkClass)}>
      {props.children}
    </Link>
  )
}

/**
 * A moderator put this member in a space (docs/spaces.md §10). The notice says what the space is and
 * that nothing else changed, and gives the two things they may want next: a look at it, and the way
 * out. Two links, so the row itself is not one.
 */
export function SpaceAddedNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const t = useT()
  const space = spaceOf(notification)
  if (!space) return <BaseNotification {...props} />

  const paths = ((notification.data?.paths ?? []) as string[]).filter((path): path is ImpactPath =>
    (IMPACT_PATHS as readonly string[]).includes(path),
  )
  const pathNames: Record<ImpactPath, string> = {
    work: t('spaces.path.work.short', 'work'),
    giving: t('spaces.path.giving.short', 'giving'),
    time: t('spaces.path.time.short', 'time'),
    preparing: t('spaces.path.preparing.short', 'preparing'),
  }

  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={<SpaceNotificationIcon icon={<UserGroupIcon className="size-icon" aria-hidden />} />}
      subtitle={
        <Row className="flex-wrap gap-x-4 gap-y-1">
          <SpaceNotificationLink href={space.href}>
            {t('notifications.space.see', 'See the space')}
          </SpaceNotificationLink>
          <SpaceNotificationLink href={`/settings?leaveSpace=${space.slug}`}>
            {t('notifications.space.leave', 'Leave')}
          </SpaceNotificationLink>
        </Row>
      }
    >
      {space.slug === 'vegan'
        ? t(
            'notifications.space.added.vegan',
            "You're now in the Vegan space, a part of Compass reserved for vegans. Nothing else changes: everyone can still find you.",
          )
        : paths.length
          ? t(
              'notifications.space.added.impact',
              "You're now in the Impact space, for people who give their work or money to others. I added you with: {paths}. Change them if I got it wrong.",
              {paths: paths.map((path) => pathNames[path]).join(', ')},
            )
          : t(
              'notifications.space.added.impact_no_paths',
              "You're now in the Impact space, for people who give their work or money to others. Nothing else changes: everyone can still find you.",
            )}
    </NotificationFrame>
  )
}

/** A moderator took this member out of a space. It says why, when they can come back, and where to
 *  object; the row opens the contact page. */
export function SpaceRemovedNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const t = useT()
  const space = spaceOf(notification)
  if (!space) return <BaseNotification {...props} />

  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={<SpaceNotificationIcon icon={<UserGroupIcon className="size-icon" aria-hidden />} />}
      link="/contact"
      subtitle={<span>{t('notifications.space.write_to_us', 'Write to us')}</span>}
    >
      {space.slug === 'vegan'
        ? t(
            'notifications.space.removed.vegan',
            'You have been removed from the Vegan space, because your profile does not meet its rule. You can join again in {months} months. If this seems unfair to you, write to us and a person will read it.',
            {months: SPACE_REJOIN_BLOCK_MONTHS},
          )
        : t(
            'notifications.space.removed.impact',
            'You have been removed from the Impact space. You can join again in {months} months. If this seems unfair to you, write to us and a person will read it.',
            {months: SPACE_REJOIN_BLOCK_MONTHS},
          )}
    </NotificationFrame>
  )
}

/** The answer to a verification request (docs/spaces.md §5.2). An approval opens the space, where the
 *  badge now shows; a decline gives the reason and opens settings, where another can be sent. */
export function SpaceVerificationNotification(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const t = useT()
  const space = spaceOf(notification)
  if (!space) return <BaseNotification {...props} />
  const approved = notification.reason === 'space_verification_approved'
  const reason = String(notification.data?.reason ?? '')
    .trim()
    // The sentence ends with its own full stop.
    .replace(/\.+$/, '')

  return (
    <NotificationFrame
      notification={notification}
      isChildOfGroup={isChildOfGroup}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        <SpaceNotificationIcon
          icon={
            approved ? (
              <CheckBadgeIcon className="size-icon" aria-hidden />
            ) : (
              <UserGroupIcon className="size-icon" aria-hidden />
            )
          }
        />
      }
      link={approved ? space.href : '/settings'}
    >
      {approved
        ? t('notifications.space.verification_approved', "You're verified in the Impact space.")
        : reason
          ? t(
              'notifications.space.verification_declined',
              'Your verification request was declined: {reason}. You can send another one.',
              {reason},
            )
          : t(
              'notifications.space.verification_declined_no_reason',
              'Your verification request was declined. You can send another one.',
            )}
    </NotificationFrame>
  )
}

const getSourceUrl = (notification: Notification) => {
  const {sourceSlug, sourceId} = notification
  if (sourceSlug) {
    return `${sourceSlug.startsWith('/') ? sourceSlug : '/' + sourceSlug}#${sourceId}`
  }
  return ''
}

// TODO: fix badges (id based)
export function NotificationUserLink(props: {
  userId?: string
  name?: string
  username?: string
  className?: string
  hideBadge?: boolean
}) {
  const {userId, name, username, className, hideBadge} = props
  return (
    <UserLink
      user={{id: userId || '', name: name || '', username: username || ''}}
      className={cn(className ?? 'hover:text-accent-fg relative shrink-0')}
      hideBadge={hideBadge}
    />
  )
}

export function AvatarNotificationIcon(props: {
  notification: Notification
  symbol?: string | ReactNode
}) {
  const {notification, symbol} = props
  const {sourceUserName, sourceUserAvatarUrl, sourceUserUsername, sourceSlug} = notification
  const href = sourceUserUsername ? `/${sourceUserUsername}` : (sourceSlug ?? '/')
  return (
    <div className="relative">
      <Link
        href={href}
        target={href.startsWith('http') ? '_blank' : undefined}
        onClick={(e: React.MouseEvent<HTMLAnchorElement>) => e.stopPropagation}
      >
        <Avatar
          username={sourceUserName}
          avatarUrl={sourceUserAvatarUrl}
          size={'md'}
          noLink={true}
        />
        {symbol && (
          <div className="bg-surface ring-line absolute -bottom-1.5 -right-1.5 flex size-icon items-center justify-center rounded-full text-caption leading-none ring-1">
            {symbol}
          </div>
        )}
      </Link>
    </div>
  )
}

export function MultipleAvatarIcons(props: {
  notification: Notification
  symbol: ReactNode
  setOpen: (open: boolean) => void
}) {
  const {notification, symbol, setOpen} = props
  const relatedNotifications: Notification[] = sortBy(
    notification.data?.relatedNotifications ?? [notification],
    (n) => n.createdTime,
  )

  const combineAvatars = (notifications: Notification[]) => {
    const totalAvatars = notifications.length
    const maxToShow = Math.min(totalAvatars, 3)
    const avatarsToCombine = notifications.slice(totalAvatars - maxToShow, totalAvatars)
    const max = avatarsToCombine.length
    const startLeft = -0.35 * (max - 1)
    return avatarsToCombine.map((n, index) => (
      <div
        key={index}
        className={'absolute'}
        style={
          index === 0
            ? {
                left: `${startLeft}rem`,
              }
            : {
                left: `${startLeft + index * 0.5}rem`,
              }
        }
      >
        <AvatarNotificationIcon notification={n} symbol={index === max - 1 ? symbol : ''} />
      </div>
    ))
  }

  return (
    <div
      onClick={(event) => {
        if (relatedNotifications.length === 1) return
        event.preventDefault()
        setOpen(true)
      }}
    >
      {relatedNotifications.length > 1 ? (
        <Col className={`pointer-events-none relative items-center justify-center`}>
          {/* placeholder avatar to set the proper size*/}
          <Avatar size="md" />
          {combineAvatars(relatedNotifications)}
        </Col>
      ) : (
        <AvatarNotificationIcon notification={notification} symbol={symbol} />
      )}
    </div>
  )
}

export function PrimaryNotificationLink(props: {text: string | undefined}) {
  const {text} = props
  if (!text) {
    return <></>
  }
  return <span className="hover:text-accent-fg font-semibold transition-colors">{text}</span>
}

// the primary skeleton for notifications
export function NotificationFrame(props: {
  notification: Notification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  children: React.ReactNode
  icon: ReactNode
  link?: string
  onClick?: () => void
  subtitle?: string | ReactNode
  isChildOfGroup?: boolean
  customBackground?: ReactNode
}) {
  const {
    notification,
    highlighted,
    setHighlighted,
    children,
    icon,
    subtitle,
    onClick,
    link,
    customBackground,
  } = props
  const isMobile = useIsMobile()

  const frameObject = (
    <Row className="w-full cursor-pointer items-start gap-3 py-3 pl-3 pr-3 text-small sm:pl-4 md:text-body">
      <Col className="relative w-10 flex-none items-center pt-0.5">{icon}</Col>
      <Col className="min-w-0 flex-1">
        <span className="text-fg wrap-anywhere">{children}</span>
        {/* empty:hidden keeps the spacing tight for notifications that pass no subtitle */}
        <div className="text-fg-muted mt-1 line-clamp-3 text-caption empty:hidden md:text-small">
          {subtitle}
        </div>
      </Col>

      <Row className="flex-none items-center gap-1.5 pt-0.5">
        <RelativeTimestampNoTooltip
          time={notification.createdTime}
          shortened={isMobile}
          className={cn(
            'whitespace-nowrap text-caption',
            highlighted ? 'text-accent-fg font-medium' : 'text-fg-subtle',
          )}
        />
        {/* unread dot — the only unread cue that survives on mobile, so it is not hidden there */}
        {highlighted && (
          <span className="bg-accent size-2 flex-none rounded-full" aria-hidden="true" />
        )}
      </Row>
    </Row>
  )

  return (
    <div
      className={cn(
        'group relative transition-colors',
        highlighted ? 'bg-accent-soft hover:bg-accent-soft' : 'hover:bg-page',
      )}
    >
      {customBackground}
      {highlighted && (
        <span className="bg-accent absolute inset-y-0 left-0 w-1" aria-hidden="true" />
      )}
      {link && (
        <Link
          href={link}
          className={cn('flex w-full flex-col')}
          onClick={() => {
            if (highlighted) {
              setHighlighted(false)
            }
          }}
        >
          {frameObject}
        </Link>
      )}
      {!link && (
        <Col
          className={'w-full'}
          onClick={() => {
            if (highlighted) {
              setHighlighted(false)
            }
            if (onClick) {
              onClick()
            }
          }}
        >
          {frameObject}
        </Col>
      )}
    </div>
  )
}
