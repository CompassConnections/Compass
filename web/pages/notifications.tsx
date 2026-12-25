import {BellIcon, ChevronLeftIcon, Cog6ToothIcon} from '@heroicons/react/24/outline'
import {NOTIFICATIONS_PER_PAGE} from 'common/notifications'
import {type User} from 'common/src/user'
import {range} from 'lodash'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {useEffect, useMemo, useRef, useState} from 'react'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {NoSEO} from 'web/components/NoSEO'
import {NotificationItem} from 'web/components/notification-items'
import {NotificationSettings} from 'web/components/notifications'
import {PageBase} from 'web/components/page-base'
import {itemTitle} from 'web/components/widgets/headings'
import {Pagination} from 'web/components/widgets/pagination'
import {Title} from 'web/components/widgets/title'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useGroupedNotifications} from 'web/hooks/use-notifications'
import {useRedirectIfSignedOut} from 'web/hooks/use-redirect-if-signed-out'
import {usePrivateUser, useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {
  buildNotificationRows,
  type NotificationRow,
  type NotificationSectionKey,
  sectionNotificationRows,
} from 'web/lib/notification-sections'
import {cn} from 'web/lib/util/cn'

/** The address of the settings, on this page: `/notifications?tab=settings`. */
const SETTINGS_HREF = '/notifications?tab=settings'

export default function NotificationsPage() {
  useRedirectIfSignedOut()
  const t = useT()
  const router = useRouter()
  // The page is the list. Its settings were a second tab beside it, under a title ("Updates") that
  // neither tab nor the navigation used: they are now behind the gear, at an address of their own,
  // so Back returns to the list.
  const showSettings = router.query.tab === 'settings'
  const title = showSettings
    ? t('notifications.settings_title', 'Notification settings')
    : t('notifications.title', 'Notifications')

  return (
    <PageBase trackPageView={'notifications page'} className={'mx-4'}>
      <NoSEO title={title} />
      <Col className={'mx-auto w-full max-w-3xl'}>
        {showSettings && (
          <Link
            href="/notifications"
            className="text-fg-muted hover:text-fg -ml-1 mt-2 inline-flex min-h-9 items-center gap-1 self-start text-small sm:mt-0"
          >
            <ChevronLeftIcon className="size-icon-sm" aria-hidden />
            {t('notifications.title', 'Notifications')}
          </Link>
        )}
        {/* The margin is the row's: on the title alone, the gear centred on title plus margin and sat
            above it. */}
        <Row className={cn('items-center justify-between gap-3', showSettings ? 'mt-1' : 'mt-6')}>
          <Title className={'mb-0 mt-0 sm:mb-0'}>{title}</Title>
          {!showSettings && (
            <Tooltip text={t('notifications.settings_title', 'Notification settings')}>
              <Link
                href={SETTINGS_HREF}
                aria-label={t('notifications.settings_title', 'Notification settings')}
                className="text-fg-muted hover:bg-surface-sunken hover:text-fg -mr-2 flex size-9 items-center justify-center rounded-full transition-colors duration-(--duration-fast)"
              >
                <Cog6ToothIcon className="size-icon-lg" aria-hidden />
              </Link>
            </Tooltip>
          )}
        </Row>
        {showSettings ? <NotificationSettings /> : <NotificationsContent />}
      </Col>
    </PageBase>
  )
}

const NotificationsContent = () => {
  const user = useUser()
  if (!user) return <NotificationsSkeleton />
  return <LoadedNotificationsContent user={user} />
}

// The list runs to the edges of the page column (`-mx-4` undoes the page's margin) and each row
// carries the margin as padding, so a row's ground and hover reach the edge of a phone's screen.
// It was a rounded card around the rows, which took a margin and a border from the text.
const NotificationList = (props: {children: React.ReactNode; className?: string}) => (
  <Col className={cn('-mx-4', props.className)}>{props.children}</Col>
)

const NotificationsSkeleton = () => (
  <NotificationList className="mt-4">
    {range(0, 5).map((i) => (
      <Row key={i} className={'animate-pulse items-start gap-3 px-4 py-3'}>
        <div className={'bg-surface-sunken size-10 flex-none rounded-full'} />
        <Col className={'min-w-0 flex-1 gap-2 pt-1'}>
          <div className={'bg-surface-sunken h-3 w-1/3 rounded-detail'} />
          <div className={'bg-surface-sunken h-3 w-2/3 rounded-detail'} />
        </Col>
        <div className={'bg-surface-sunken mt-1 h-3 w-8 flex-none rounded-detail'} />
      </Row>
    ))}
  </NotificationList>
)

function LoadedNotificationsContent(props: {user: User}) {
  const {user} = props
  const t = useT()
  const privateUser = usePrivateUser()

  const {groupedNotifications, mostRecentNotification} = useGroupedNotifications(
    user,
    // NOTIFICATION_TYPES_TO_SELECT
  )

  const [page, setPage] = useState(0)

  // What was unread when it reached this page. The effect below marks everything seen at once, so
  // `isSeen` cannot say it any more: this set does, for as long as the page stays open.
  const unreadIds = useRef(new Set<string>())
  // One clock for the whole visit, so a row does not change section under the reader.
  const [now] = useState(() => Date.now())

  const rows = useMemo(() => {
    if (!groupedNotifications) return undefined
    const notifications = groupedNotifications.flatMap((group) => group.notifications)
    notifications.forEach((n) => !n.isSeen && unreadIds.current.add(n.id))
    return buildNotificationRows(notifications, (n) => unreadIds.current.has(n.id), now)
  }, [groupedNotifications, now])

  const paginatedRows = useMemo(() => {
    const start = page * NOTIFICATIONS_PER_PAGE
    const end = start + NOTIFICATIONS_PER_PAGE
    return rows?.slice(start, end)
  }, [rows, page])

  // Mark all notifications as seen. Rerun as new notifications come in.
  useEffect(() => {
    if (!privateUser) return
    api('mark-all-notifs-read', {seen: true})
    groupedNotifications
      ?.map((ng) => ng.notifications)
      .flat()
      .forEach((n) => (!n.isSeen ? (n.isSeen = true) : null))
  }, [privateUser, mostRecentNotification?.id])

  if (!privateUser) return null

  return (
    <Col className={'w-full gap-4 text-small'}>
      {rows === undefined || paginatedRows === undefined ? (
        <NotificationsSkeleton />
      ) : paginatedRows.length === 0 ? (
        <Col
          className={
            'border-line mt-4 items-center gap-2 rounded-card border border-dashed px-6 py-16 text-center'
          }
        >
          <BellIcon className={'text-fg-subtle size-10'} aria-hidden="true" />
          <div className={'text-fg font-medium'}>
            {t('notifications.empty', "You don't have any notifications, yet.")}
          </div>
          <div className={'text-fg-subtle max-w-xs text-small'}>
            {t(
              'notifications.empty_subtitle',
              'When someone reciprocates your private interest or endorses you, or when we have platform announcements, it will show up here.',
            )}
          </div>
        </Col>
      ) : (
        <RenderNotificationRows
          rows={paginatedRows}
          now={now}
          totalItems={rows.length}
          page={page}
          setPage={setPage}
        />
      )}
    </Col>
  )
}

function RenderNotificationRows(props: {
  rows: NotificationRow[]
  now: number
  totalItems: number
  page: number
  setPage: (page: number) => void
}) {
  const {rows, now, page, setPage, totalItems} = props
  const t = useT()
  const sections = sectionNotificationRows(rows, now)
  const headings: Record<NotificationSectionKey, string> = {
    new: t('notifications.section.new', 'New'),
    week: t('notifications.section.week', 'This week'),
    earlier: t('notifications.section.earlier', 'Earlier'),
  }
  // A lone "This week" or "Earlier" over the whole list says nothing the times do not. "New" always
  // shows: it is what the reader came for.
  const showHeadings = sections.length > 1 || sections[0]?.key === 'new'

  return (
    <>
      <NotificationList className={showHeadings ? undefined : 'mt-4'}>
        {sections.map((section) => (
          <section
            key={section.key}
            aria-label={headings[section.key]}
            className={showHeadings ? 'pt-6 first:pt-4' : undefined}
          >
            {showHeadings && (
              <h2 className={cn(itemTitle, 'mb-2 mt-0 px-4')}>{headings[section.key]}</h2>
            )}
            {section.rows.map((row) => (
              <NotificationItem
                key={row.notification.id}
                notification={row.notification}
                unread={row.unread}
                count={row.count}
              />
            ))}
          </section>
        ))}
      </NotificationList>

      {totalItems > NOTIFICATIONS_PER_PAGE && (
        <Pagination
          page={page}
          pageSize={NOTIFICATIONS_PER_PAGE}
          totalItems={totalItems}
          setPage={setPage}
          savePageToQuery={true}
        />
      )}
    </>
  )
}
