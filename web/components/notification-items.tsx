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
import {forumCategorySpace, isForumCategory} from 'common/forum'
import {StoredNotification} from 'common/notifications'
import {
  IMPACT_PATHS,
  type ImpactPath,
  isSpaceSlug,
  spaceAddedText,
  spaceRemovedText,
  SPACES,
  spaceVerificationText,
} from 'common/spaces'
import {sortBy} from 'lodash'
import Link from 'next/link'
import {createContext, ReactNode, useContext, useState} from 'react'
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

/** How many identical notifications the row stands for (web/lib/notification-sections.ts). Read by
 *  `NotificationFrame`, so that no renderer has to pass it on. */
const RepeatCountContext = createContext(1)

export function NotificationItem(props: {
  notification: StoredNotification
  /** Unread when the page was opened. The page marks every notification seen as it opens, so
   *  `isSeen` no longer says it by the time a row of a later page is drawn. */
  unread?: boolean
  count?: number
}) {
  return (
    <RepeatCountContext.Provider value={props.count ?? 1}>
      <NotificationItemContent notification={props.notification} unread={props.unread} />
    </RepeatCountContext.Provider>
  )
}

function NotificationItemContent(props: {notification: StoredNotification; unread?: boolean}) {
  const {notification} = props
  const {sourceType, reason} = notification

  const [highlighted, setHighlighted] = useState(props.unread ?? !notification.isSeen)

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
  } else if (reason === 'forum_reply' || reason === 'forum_new_thread') {
    return <ForumNotification {...params} />
  } else {
    return <BaseNotification {...params} />
  }
}

/**
 * The row for a notification without a renderer of its own: an announcement, or a kind this build
 * does not know because the server is newer than the app. It draws only what the server sent
 * (`title`, `sourceText`, `sourceSlug`), which the server fills in for every kind it writes
 * (common/src/notification-fallback.ts, docs/app-updates.md). Whatever is missing, the row still
 * says something and still opens somewhere.
 */
export function BaseNotification(props: {
  notification: StoredNotification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
}) {
  const {notification, highlighted, setHighlighted} = props
  const t = useT()
  const title = notification.title?.trim()
  const text = notification.sourceText?.trim()
  // Notices from Compass itself have no member behind them, so no face to show.
  const fromMember = !!(notification.sourceUserUsername || notification.sourceUserAvatarUrl)
  const link = notification.sourceSlug || notification.isSeenOnHref
  // The preview is one line. A notice that opens nowhere has no other place to be read, so it
  // unfolds where it is, from a button of its own: a row that is not a link is not a control, and
  // could not be reached from the keyboard.
  const [expanded, setExpanded] = useState(false)
  const canUnfold = !link && (text?.length ?? 0) > 60
  return (
    <NotificationFrame
      notification={notification}
      highlighted={highlighted}
      setHighlighted={setHighlighted}
      icon={
        fromMember ? (
          <AvatarNotificationIcon notification={notification} />
        ) : (
          <SpaceNotificationIcon icon={<BellIcon className="size-icon" aria-hidden />} />
        )
      }
      subtitle={
        title && text ? (
          <>
            <div className={cn(!expanded && 'line-clamp-1')}>
              <Linkify text={text} />
            </div>
            {canUnfold && (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((e) => !e)}
                className="text-fg mt-1 font-medium underline"
              >
                {expanded
                  ? t('notifications.show_less', 'Show less')
                  : t('notifications.show_more', 'Show more')}
              </button>
            )}
          </>
        ) : undefined
      }
      link={link}
    >
      <div className={cn(!expanded && 'line-clamp-3')}>
        {title ? (
          <span>{title}</span>
        ) : text ? (
          <Linkify text={text} />
        ) : (
          <span>{t('notifications.fallback.untitled', 'Something new on Compass')}</span>
        )}
      </div>
    </NotificationFrame>
  )
}

export function CommentOnProfileNotification(props: {
  notification: StoredNotification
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
        <div className="line-clamp-1">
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
  notification: StoredNotification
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
        <div className="line-clamp-1">
          <Linkify text={sourceText} />
        </div>
      }
      link={notification.sourceSlug}
    >
      <div className="line-clamp-3">
        <NotificationUserLink name={sourceUserName} username={sourceUserUsername} /> {action}{' '}
        <span>{sourceTitle}</span>
        {t('notifications.proposal.suffix', ', which you voted on')}
      </div>
    </NotificationFrame>
  )
}

/**
 * The forum (docs/forum.md §4): a reply in a thread the member started or replied to, or a new
 * thread from an admin or a moderator. A thread of a space category arrives without its title (the
 * server leaves it out, so a member who left the space is not left holding it), and is named by its
 * space instead.
 */
export function ForumNotification(props: {
  notification: StoredNotification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, isChildOfGroup, highlighted, setHighlighted} = props
  const {sourceUserName, sourceUserUsername, sourceTitle, data, reason} = notification
  const t = useT()
  const title = sourceTitle?.trim()
  const space = isSpaceSlug(data?.space) ? data.space : spaceOfForumCategory(data?.category)
  const spaceName = space ? t(`spaces.${space}.name`, SPACES[space].name) : undefined

  const action =
    reason === 'forum_new_thread'
      ? t('notifications.forum.new_thread', 'started a thread in the forum')
      : t('notifications.forum.replied', 'replied in a thread you follow')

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
        title ? (
          <div className="line-clamp-1">{title}</div>
        ) : spaceName ? (
          <div className="line-clamp-1">{spaceName}</div>
        ) : undefined
      }
      link={notification.sourceSlug || '/forum'}
    >
      <div className="line-clamp-3">
        <NotificationUserLink name={sourceUserName} username={sourceUserUsername} /> {action}
      </div>
    </NotificationFrame>
  )
}

const spaceOfForumCategory = (category: unknown) =>
  isForumCategory(category) ? forumCategorySpace(category) : undefined

export function NewMatchNotification(props: {
  notification: StoredNotification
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
        <div className="line-clamp-1">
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
  notification: StoredNotification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const [open, setOpen] = useState(false)
  const t = useT()
  const {sourceUserName, sourceUserUsername} = notification
  const relatedNotifications: StoredNotification[] = notification.data?.relatedNotifications ?? [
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
  notification: StoredNotification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const [open, setOpen] = useState(false)
  const t = useT()
  const {sourceUserName, sourceUserUsername} = notification
  const relatedNotifications: StoredNotification[] = notification.data?.relatedNotifications ?? [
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
  notification: StoredNotification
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
  notification: StoredNotification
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
        <div className="line-clamp-1">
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
  notification: StoredNotification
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
          <div className="line-clamp-1">
            {t('notifications.referral.total', '{count} people have joined from your link', {
              count,
            })}
          </div>
        ) : (
          <div className="line-clamp-1">
            {t('notifications.referral.first', 'The first person to join from your link.')}
          </div>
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
const spaceOf = (notification: StoredNotification) => {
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
  notification: StoredNotification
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
      {spaceAddedText(t, space.slug, paths)}
    </NotificationFrame>
  )
}

/** A moderator took this member out of a space. It says why, when they can come back, and where to
 *  object; the row opens the contact page. */
export function SpaceRemovedNotification(props: {
  notification: StoredNotification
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
      {spaceRemovedText(t, space.slug)}
    </NotificationFrame>
  )
}

/** The answer to a verification request (docs/spaces.md §5.2). An approval opens the space, where the
 *  badge now shows; a decline gives the reason and opens settings, where another can be sent. */
export function SpaceVerificationNotification(props: {
  notification: StoredNotification
  highlighted: boolean
  setHighlighted: (highlighted: boolean) => void
  isChildOfGroup?: boolean
}) {
  const {notification, highlighted, setHighlighted, isChildOfGroup} = props
  const t = useT()
  const space = spaceOf(notification)
  if (!space) return <BaseNotification {...props} />
  const approved = notification.reason === 'space_verification_approved'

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
      {spaceVerificationText(t, approved, notification.data?.reason)}
    </NotificationFrame>
  )
}

const getSourceUrl = (notification: StoredNotification) => {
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
      // The name is the one bold part of a row: it is what the eye looks for down the list.
      className={cn(className ?? 'hover:text-accent-fg relative shrink-0 font-semibold')}
      hideBadge={hideBadge}
    />
  )
}

export function AvatarNotificationIcon(props: {
  notification: StoredNotification
  symbol?: string | ReactNode
}) {
  const {notification, symbol} = props
  const {sourceUserName, sourceUserAvatarUrl, sourceUserUsername, sourceSlug} = notification
  const href = sourceUserUsername ? `/${sourceUserUsername}` : (sourceSlug ?? '/')
  return (
    // Exactly the photo's size, with a block link: as an inline box it was taller than the photo by
    // the line's descent, and the mark anchored to its bottom hung under the photo.
    <div className="relative size-10">
      <Link
        href={href}
        className="block size-10"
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
          // Inside the photo's corner: hanging off it, the mark sat in the gap before the text. The
          // glyph is drawn at 10px whatever size its caller names, to fit the 16px disc.
          <div className="bg-surface ring-line absolute bottom-0 right-0 flex size-4 items-center justify-center rounded-full text-caption leading-none ring-1 [&>svg]:size-2.5">
            {symbol}
          </div>
        )}
      </Link>
    </div>
  )
}

export function MultipleAvatarIcons(props: {
  notification: StoredNotification
  symbol: ReactNode
  setOpen: (open: boolean) => void
}) {
  const {notification, symbol, setOpen} = props
  const relatedNotifications: StoredNotification[] = sortBy(
    notification.data?.relatedNotifications ?? [notification],
    (n) => n.createdTime,
  )

  const combineAvatars = (notifications: StoredNotification[]) => {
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
  notification: StoredNotification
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
  const t = useT()
  const count = useContext(RepeatCountContext)

  // A row between hairlines on the page's own ground, with no card around the list
  // (docs/ui-guidelines.md §3). The hairline belongs to the text column, so it starts at the text
  // and the photos stand clear of it; the last row of a section has none.
  const frameObject = (
    <Row
      className={cn(
        'w-full items-start gap-3 pl-4 text-small md:text-body',
        (link || onClick) && 'cursor-pointer',
      )}
    >
      <Col className="relative w-10 flex-none items-center pb-3 pt-3.5">{icon}</Col>
      <Row className="border-line min-w-0 flex-1 items-start gap-3 border-b py-3 pr-4 group-last:border-b-0">
        <Col className="min-w-0 flex-1">
          <span className="text-fg wrap-anywhere">{children}</span>
          {/* empty:hidden keeps the spacing tight for notifications that pass no subtitle. Each
              subtitle clamps itself to one line: the row is a pointer to the page it opens. */}
          <div className="text-fg-muted mt-0.5 text-caption empty:hidden md:text-small">
            {subtitle}
          </div>
        </Col>

        <Row className="flex-none items-center gap-1.5 pt-0.5">
          {/* Identical notifications are one row; the count sits with the time, since both say
              when and how often, not what. */}
          {count > 1 && (
            <span
              className="bg-surface-sunken text-fg-muted rounded-full px-1.5 text-caption font-medium"
              aria-label={t('notifications.repeat_count', '{count} times', {count})}
            >
              ×{count}
            </span>
          )}
          <RelativeTimestampNoTooltip
            time={notification.createdTime}
            shortened={isMobile}
            className="text-fg-muted whitespace-nowrap text-caption"
          />
          {/* unread dot — the only unread cue that survives on mobile, so it is not hidden there */}
          {highlighted && (
            <span className="bg-accent size-2 flex-none rounded-full" aria-hidden="true" />
          )}
        </Row>
      </Row>
    </Row>
  )

  return (
    <div
      className={cn(
        'group relative transition-colors duration-(--duration-fast)',
        // Unread is a lighter row and the dot. It was a gold tint, a gold bar down the left edge, a
        // gold time and the dot: four marks for one fact, and the accent on every new row.
        highlighted ? 'bg-surface hover:bg-surface-sunken' : 'hover:bg-surface-sunken',
      )}
    >
      {customBackground}
      {link && (
        <Link
          href={link}
          // The ring is drawn inside the row: rows reach the edges of a phone's screen, where a ring
          // around them fell outside it, and under the next row's ground.
          className={cn('flex w-full flex-col focus-visible:-outline-offset-2')}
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
