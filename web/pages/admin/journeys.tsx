import {IS_LOCAL} from 'common/hosting/constants'
import {Row as rowfor} from 'common/supabase/utils'
import {groupBy, keyBy, orderBy} from 'lodash'
import {AdminNotAuthorized, AdminPage} from 'web/components/admin/admin-layout'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Select} from 'web/components/widgets/select'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {usePersistentQueryState} from 'web/hooks/use-persistent-query-state'
import {cn} from 'web/lib/util/cn'

/** How far back to look for new accounts. The page used to grow this an hour per click. */
const WINDOWS = ['1', '2', '5', '12', '24', '48', '72', '168']

type Event = rowfor<'user_events'>

/**
 * Consecutive events with the same name, collapsed into one line: "page view, 4 times, over 30s".
 * A replay where a member scrolling a list writes forty identical rows is unreadable otherwise.
 */
const groupConsecutive = (events: Event[]) => {
  const groups: Event[][] = []
  events.forEach((event) => {
    const last = groups[groups.length - 1]
    if (last && last[0].name === event.name) last.push(event)
    else groups.push([event])
  })
  return groups
}

export default function Journeys() {
  const [hoursFromNowQ, setHoursFromNowQ] = usePersistentQueryState('h', '5')
  const hoursFromNow = parseInt(hoursFromNowQ ?? '5')

  const {data} = useAPIGetter('get-user-journeys', {hoursFromNow: String(hoursFromNow)})

  const users = data?.users ?? []
  const events = data?.events ?? []

  const unBannedUsers = users.filter((u) => !u.isBannedFromPosting)
  const usersById = keyBy(unBannedUsers, 'id')
  const bannedIds = new Set(users.filter((u) => u.isBannedFromPosting).map((u) => u.id))

  const eventsByUser = groupBy(orderBy(events as Event[], 'ts', 'asc'), 'user_id')
  const userIds = Object.keys(eventsByUser).filter((id) => !bannedIds.has(id))

  const isAdmin = useAdmin()

  const authorized = isAdmin || IS_LOCAL

  if (!authorized) return <AdminNotAuthorized />

  // Keep the current value selectable even if it was typed into the URL by hand.
  const windows = WINDOWS.includes(String(hoursFromNow))
    ? WINDOWS
    : [...WINDOWS, String(hoursFromNow)].sort((a, b) => Number(a) - Number(b))

  return (
    <AdminPage
      title="User journeys"
      meta={
        data
          ? `${userIds.length} member${userIds.length === 1 ? '' : 's'} with events, of ${unBannedUsers.length} who joined in this window`
          : 'Loading…'
      }
      intro="Event-by-event replay of what recently created members did on the site. Repeated events are collapsed into one line."
      action={
        <Row className="items-center gap-2">
          <span className="text-fg-muted text-small">Joined in the last</span>
          <Select
            size="sm"
            value={String(hoursFromNow)}
            onChange={setHoursFromNowQ}
            options={windows.map((h) => ({value: h, label: `${h} hours`}))}
          />
        </Row>
      }
    >
      {data && userIds.length === 0 && (
        <div className="text-fg-muted text-small">
          Nobody who joined in the last {hoursFromNow} hours has done anything yet. Widen the window
          above.
        </div>
      )}

      <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
        {userIds.map((userId) => {
          const userEvents = eventsByUser[userId]
          const user = usersById[userId]
          const first = new Date(userEvents[0].ts!)
          const last = new Date(userEvents[userEvents.length - 1].ts!)

          return (
            <Col key={userId} className="border-line min-w-0 gap-3 border-t pt-4">
              <Col
                className={cn(
                  'gap-1',
                  // user && isUserLikelySpammer(user) ? 'bg-amber-100' : ''
                )}
              >
                {user ? (
                  <UserAvatarAndBadge user={user} />
                ) : (
                  <span className="text-fg-muted font-mono text-caption break-all">{userId}</span>
                )}
                <span className="text-fg-muted text-caption tabular-nums">
                  {first.toLocaleString()} to {last.toLocaleTimeString()}
                </span>
              </Col>

              <ol className="flex flex-col gap-1.5">
                {groupConsecutive(userEvents).map((group, index) => {
                  const times = group.length
                  const duration = Math.round(
                    (new Date(group[times - 1].ts!).valueOf() - new Date(group[0].ts!).valueOf()) /
                      1000,
                  )
                  const detail = group
                    .map((g) => {
                      const data = (g.data ?? {}) as Record<string, unknown>
                      if (!Object.keys(data).length) return
                      return Object.values(data)
                        .map((v) => `${v}`)
                        .join(' ')
                    })
                    .filter(Boolean)
                    .join('. ')

                  return (
                    <li key={index} className="text-small">
                      <span className="text-fg">{group[0].name}</span>
                      {(times > 1 || duration > 1) && (
                        <span className="text-fg-muted">
                          {times > 1 && `, ${times} times`}
                          {duration > 1 && `, over ${duration}s`}
                        </span>
                      )}
                      {detail && (
                        <div className="text-fg-muted text-caption break-anywhere">{detail}</div>
                      )}
                    </li>
                  )
                })}
              </ol>
            </Col>
          )
        })}
      </div>
    </AdminPage>
  )
}
