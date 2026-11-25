import {BellIcon} from '@heroicons/react/24/outline'
import {IS_LOCAL} from 'common/hosting/constants'
import {
  getEffectiveStage,
  isAskReadyTrigger,
  MAX_NEXT_ACTION_LENGTH,
  OUTREACH_STAGE_LABELS,
  OUTREACH_STAGES,
  OUTREACH_TRIGGER_DESCRIPTIONS,
  OUTREACH_TRIGGER_LABELS,
  OutreachRow,
  OutreachStage,
  OutreachStatus,
  OutreachTrigger,
} from 'common/outreach/outreach'
import {groupBy, orderBy, partition} from 'lodash'
import Link from 'next/link'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {
  AdminNotAuthorized,
  AdminPage,
  AdminSection,
  adminTd,
  adminTh,
  adminTr,
} from 'web/components/admin/admin-layout'
import {OutreachStats} from 'web/components/admin/outreach-stats'
import {Row} from 'web/components/layout/row'
import {Input} from 'web/components/widgets/input'
import {Select} from 'web/components/widgets/select'
import {linkClass} from 'web/components/widgets/site-link'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {usePersistentQueryState} from 'web/hooks/use-persistent-query-state'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

// Ordered by what needs doing, not alphabetically: an unanswered reply is a debt, a new member is an
// opportunity, and everything else can wait until those two are empty.
const STATUS_ORDER: OutreachStatus[] = ['needs_reply', 'not_contacted', 'awaiting_reply', 'dormant']

const STATUS_LABELS: Record<OutreachStatus, string> = {
  needs_reply: 'They replied: owe them an answer',
  not_contacted: 'Never contacted',
  awaiting_reply: 'Waiting on them',
  dormant: 'Gone quiet',
}

const CLOSED_REPLIED_LABEL = 'They replied: conversation closed'

// Tier A is the one gold mark on the page: the members worth writing to first. The rest are neutral
// tags, so the accent stays rare enough to find (docs/ui-guidelines.md §1).
const TIER_CLASS: Record<string, string> = {
  A: 'bg-accent-soft text-accent-fg',
  B: 'bg-surface-sunken text-fg',
  C: 'bg-surface-sunken text-fg-muted',
}

// The ask-ready triggers read as an opportunity; `empty_room` is a warning that the normal ask would
// land badly, so it must not look like the others — it takes the warning colour.
const TRIGGER_CLASS: Record<OutreachTrigger, string> = {
  search_alert_fired: 'bg-surface-sunken text-fg',
  first_reply_received: 'bg-surface-sunken text-fg',
  sent_first_message: 'bg-surface-sunken text-fg',
  empty_room: 'bg-warning-soft text-warning-fg',
}

/**
 * Someone an ask would land well on right now: a saved-search alert reached them, another member
 * wrote back, or they have written to someone. `empty_room` deliberately does not count — it is the
 * signal that the ordinary ask is the wrong message, not the right one.
 */
const isAskReady = (row: OutreachRow) => row.triggers.some(isAskReadyTrigger)

const sortGroup = (status: OutreachStatus, rows: OutreachRow[]) => {
  // Ask-ready first in every group. The whole reason for deriving triggers is that they decide who to
  // write to today, which is worth more than any of the tie-breaks below.
  const byTrigger = (r: OutreachRow) => (isAskReady(r) ? 0 : 1)

  if (status === 'not_contacted') {
    // Best profile first, and among equals the one who joined longest ago — they have been waiting.
    return orderBy(rows, [byTrigger, 'tier', 'daysSinceSignup'], ['asc', 'asc', 'desc'])
  }
  // Longest silence first everywhere else.
  return orderBy(rows, [byTrigger, (r) => r.daysSinceLastMessage ?? 0], ['asc', 'desc'])
}

export default function Outreach() {
  const [newMemberLimitQ, setNewMemberLimitQ] = usePersistentQueryState('n', '20')
  const newMemberLimit = parseInt(newMemberLimitQ ?? '20')

  const {data, refresh} = useAPIGetter('get-outreach-queue', {newMemberLimit})

  // Written-through edits, so a stage change shows immediately instead of after a refetch.
  const [edits, setEdits] = useState<
    Record<string, {stage?: OutreachStage; nextAction?: string; savedSearchCount?: number}>
  >({})

  const isAdmin = useAdmin()
  if (!(isAdmin || IS_LOCAL)) return <AdminNotAuthorized />

  const rows = (data?.rows ?? []).map((row) => ({...row, ...edits[row.user.id]}))

  // Someone who wrote back but whose conversation has been marked closed is not owed an answer, so
  // they do not belong in the group whose whole meaning is "unanswered". They stay on the page —
  // closing a thread is a judgement worth being able to see and undo — just out of the way.
  const [closedReplied, open] = partition(
    rows,
    (row) =>
      row.status === 'needs_reply' && getEffectiveStage(row.stage, row.contacted) === 'closed',
  )
  const byStatus = groupBy(open, 'status')

  const save = async (
    userId: string,
    update: {stage?: OutreachStage; nextAction?: string | null},
  ) => {
    setEdits((prev) => ({...prev, [userId]: {...prev[userId], ...update} as any}))
    await api('update-outreach-contact', {userId, ...update})
  }

  // Nothing is optimistic here: the search is built from their profile on the server, and the whole
  // question the button answers is whether their profile said enough to build one.
  const createSearch = async (userId: string) => {
    try {
      await toast.promise(api('create-outreach-search', {userId}), {
        loading: 'Saving a search for them…',
        success: 'Search saved. They will get alerts from now on',
        error: (e: Error) => e.message ?? 'Could not save a search for them',
      })
    } catch {
      // toast.promise has already said what went wrong; the row just goes back to its button.
      return
    }
    setEdits((prev) => ({...prev, [userId]: {...prev[userId], savedSearchCount: 1}}))
    await refresh()
  }

  const readyCount = rows.filter(isAskReady).length

  return (
    <AdminPage
      title="Outreach"
      meta={
        <>
          {/* The one number worth reading first: how many people an ask would land well on today. */}
          <span className="text-fg font-medium">{readyCount} ready to ask</span>, of {rows.length}{' '}
          members: every open conversation, plus the {newMemberLimit} newest members nobody has
          written to yet.{' '}
          {/* The stats live under the queue rather than above it — the queue is what the page is
              opened to work, and a funnel table between the header and the first row is a
              screenful of context in front of the first actionable member. */}
          <a className={cn('text-fg underline', linkClass)} href={'#outreach-stats'}>
            See how it turns out
          </a>
        </>
      }
      onRefresh={refresh}
      action={
        <Select
          size="sm"
          value={newMemberLimitQ ?? '20'}
          onChange={setNewMemberLimitQ}
          options={['10', '20', '50', '100'].map((n) => ({value: n, label: `${n} new members`}))}
        />
      }
    >
      {STATUS_ORDER.map((status) => (
        <OutreachSection
          key={status}
          label={STATUS_LABELS[status]}
          rows={sortGroup(status, byStatus[status] ?? [])}
          onSave={save}
          onCreateSearch={createSearch}
        />
      ))}

      {/* Last, and after everything still open: a closed conversation is a record, not a debt. */}
      <OutreachSection
        label={CLOSED_REPLIED_LABEL}
        rows={sortGroup('needs_reply', closedReplied)}
        onSave={save}
        onCreateSearch={createSearch}
      />

      <OutreachStats id={'outreach-stats'} />
    </AdminPage>
  )
}

function OutreachSection(props: {
  label: string
  rows: OutreachRow[]
  onSave: (
    userId: string,
    update: {stage?: OutreachStage; nextAction?: string | null},
  ) => Promise<void>
  onCreateSearch: (userId: string) => Promise<void>
}) {
  const {label, rows, onSave, onCreateSearch} = props
  if (!rows.length) return null

  return (
    <AdminSection title={label} count={rows.length}>
      <div className={'overflow-x-auto'}>
        <table className={'text-fg w-full min-w-240 text-small'}>
          <thead>
            <tr>
              <th className={adminTh}>Member</th>
              <th className={adminTh}>Tier</th>
              <th className={adminTh}>Profile</th>
              <th className={adminTh}>Joined</th>
              <th className={adminTh}>Silence</th>
              <th className={adminTh}>Seen</th>
              <th className={adminTh}>Saved search</th>
              <th className={adminTh}>Brought</th>
              <th className={adminTh}>Nearby</th>
              <th className={adminTh}>Ready</th>
              <th className={adminTh}>Stage</th>
              <th className={adminTh}>Next action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <OutreachTableRow
                key={row.user.id}
                row={row}
                onSave={onSave}
                onCreateSearch={onCreateSearch}
              />
            ))}
          </tbody>
        </table>
      </div>
    </AdminSection>
  )
}

function OutreachTableRow(props: {
  row: OutreachRow
  onSave: (
    userId: string,
    update: {stage?: OutreachStage; nextAction?: string | null},
  ) => Promise<void>
  onCreateSearch: (userId: string) => Promise<void>
}) {
  const {row, onSave, onCreateSearch} = props
  const [nextAction, setNextAction] = useState(row.nextAction ?? '')
  const [creatingSearch, setCreatingSearch] = useState(false)

  const createSearch = async () => {
    setCreatingSearch(true)
    try {
      await onCreateSearch(row.user.id)
    } finally {
      setCreatingSearch(false)
    }
  }

  const days = (n: number | null) => (n === null ? '—' : `${n}d`)

  return (
    <tr className={adminTr}>
      <td className={adminTd}>
        <Row className={'items-center gap-3'}>
          <UserAvatarAndBadge user={row.user} />
          {row.channelId !== null && (
            <Link
              className={cn('text-fg-muted text-caption underline', linkClass)}
              href={`/messages/${row.channelId}`}
            >
              Thread
            </Link>
          )}
        </Row>
      </td>

      <td className={adminTd}>
        <span className={cn('rounded-detail px-1.5 py-0.5 text-caption', TIER_CLASS[row.tier])}>
          {row.tier}
        </span>
      </td>

      {/* The missing fields are the whole point of showing a percentage — they are what you'd tell
          them to go fix. */}
      <td className={adminTd} title={row.completeness.missing.join(', ') || 'nothing missing'}>
        <span className={cn('tabular-nums', row.completeness.score < 0.35 && 'text-fg-muted')}>
          {Math.round(row.completeness.score * 100)}%
        </span>
      </td>

      <td className={cn(adminTd, 'text-fg-muted tabular-nums')}>{days(row.daysSinceSignup)}</td>
      <td className={cn(adminTd, 'tabular-nums')}>{days(row.daysSinceLastMessage)}</td>
      <td className={cn(adminTd, 'text-fg-muted tabular-nums')}>{days(row.daysSinceLastOnline)}</td>
      {/* No saved search means no alert can ever fire for them, which is the one trigger that makes
          the product visibly work. The bell creates the search they described on their own profile. */}
      <td className={cn(adminTd, 'text-fg-muted tabular-nums')}>
        {row.savedSearchCount ? (
          row.savedSearchCount
        ) : (
          <button
            className={
              'text-fg-muted hover:text-fg hover:bg-surface-sunken focus-visible:ring-focus -m-1 rounded-control p-1 outline-hidden transition-colors duration-(--duration-fast) focus-visible:ring-2 disabled:opacity-50'
            }
            disabled={creatingSearch}
            title={'Save the search they described in “who I’m looking for”'}
            aria-label={`Create a search alert for ${row.user.name}`}
            onClick={createSearch}
          >
            <BellIcon className={'size-icon-sm'} />
          </button>
        )}
      </td>
      <td className={cn(adminTd, 'tabular-nums', row.referredCount > 0 && 'font-medium')}>
        {row.referredCount || '—'}
      </td>

      {/* The number Contact #3a would quote them, so it never has to be looked up separately — and so
          it is obvious before writing whether the honest number supports the ask or undercuts it. */}
      <td
        className={cn(adminTd, 'text-fg-muted whitespace-nowrap')}
        title={row.localDensity?.city ?? 'no city set'}
      >
        {row.localDensity === null ? '—' : `${row.localDensity.count} within 50km`}
      </td>

      {/* Kept on one line: the table already scrolls sideways, so wrapping badges only buys height —
          and on a phone a stack of four turns one member into a screenful. */}
      <td className={adminTd}>
        <Row className={'flex-nowrap gap-1'}>
          {row.triggers.map((trigger) => (
            <span
              key={trigger}
              className={cn(
                'rounded-detail px-1.5 py-0.5 text-caption whitespace-nowrap',
                TRIGGER_CLASS[trigger],
              )}
              title={OUTREACH_TRIGGER_DESCRIPTIONS[trigger]}
            >
              {OUTREACH_TRIGGER_LABELS[trigger]}
            </span>
          ))}
        </Row>
      </td>

      <td className={adminTd}>
        {/* An unset stage on a thread I have written in shows as 'Opened' rather than 'Not started'.
            Nothing is saved until it is changed by hand — the default is what the thread already
            proves, not a guess written back into the table. */}
        <Select
          size="sm"
          value={getEffectiveStage(row.stage, row.contacted)}
          onChange={(stage) => onSave(row.user.id, {stage})}
          options={OUTREACH_STAGES.map((stage) => ({
            value: stage,
            label: OUTREACH_STAGE_LABELS[stage],
          }))}
        />
      </td>

      <td className={adminTd}>
        <Input
          className={'w-56'}
          maxLength={MAX_NEXT_ACTION_LENGTH}
          aria-label={`Next action for ${row.user.name}`}
          placeholder={'What you owe them'}
          value={nextAction}
          onChange={(e) => setNextAction(e.target.value)}
          onBlur={() => {
            if (nextAction !== (row.nextAction ?? '')) {
              onSave(row.user.id, {nextAction: nextAction || null})
            }
          }}
        />
      </td>
    </tr>
  )
}
