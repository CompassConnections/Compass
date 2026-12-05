import {APIError} from 'common/api/utils'
import {forumThreadHref} from 'common/forum'
import {IS_LOCAL} from 'common/hosting/constants'
import {
  AdminReport,
  REPORT_RESOLUTION_NOTE_MAX,
  REPORTED_CONVERSATION_RETENTION_DAYS,
  ReportedConversation,
  ReportedMessage,
  ReportPerson,
  REPORTS_PAGE_SIZE,
  ReportStatusFilter,
} from 'common/reports'
import Link from 'next/link'
import {useEffect, useRef, useState} from 'react'
import {toast} from 'react-hot-toast'
import {
  AdminField,
  adminList,
  AdminNotAuthorized,
  AdminPage,
  adminRow,
} from 'web/components/admin/admin-layout'
import {Button, buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {RelativeTimestamp, RelativeTimestampNoTooltip} from 'web/components/relative-timestamp'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {Content} from 'web/components/widgets/editor'
import {sectionTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

const STATUSES = {Open: 'open', Resolved: 'resolved', All: 'all'} satisfies Record<
  string,
  ReportStatusFilter
>

/**
 * Reports, and the 1:1 conversations reporters attached to them (docs/reported-conversations.md).
 *
 * Opening a conversation calls `get-report-conversation`, which logs the reading before it returns
 * anything; the log is listed under each report. Banning stays on the profile, as before.
 */
export default function AdminReports() {
  const isAdmin = useAdmin()
  const authorized = isAdmin || IS_LOCAL

  const [status, setStatus] = useState<ReportStatusFilter>('open')
  const [limit, setLimit] = useState(REPORTS_PAGE_SIZE)
  const [reading, setReading] = useState<AdminReport | null>(null)

  // A new filter starts again from the first page.
  useEffect(() => setLimit(REPORTS_PAGE_SIZE), [status])

  const {data, refresh} = useAPIGetter('get-reports', authorized ? {status, limit} : undefined)

  // Keep showing the last answer while the next one loads, so "Load more" does not blank the list.
  const [shown, setShown] = useState(data)
  useEffect(() => {
    if (data) setShown(data)
  }, [data])
  const loading = !data

  if (!authorized) return <AdminNotAuthorized />

  const reports = shown?.reports ?? []

  return (
    <AdminPage
      title="Reports"
      meta={shown ? `${shown.open} open, ${shown.total} in all` : 'Loading…'}
      intro={
        <>
          Every report, newest first. A conversation is attached when the reporter chose to include
          it: a copy of the 1:1 thread as it stood when they reported, so later edits and deletions
          do not change it. <strong className="text-fg font-medium">Opening one is logged</strong>{' '}
          with your name and the time, and listed under the report. Resolving a report locks its
          conversation, and the copy is deleted {REPORTED_CONVERSATION_RETENTION_DAYS} days later.
          To ban someone, open their profile.
        </>
      }
      onRefresh={refresh}
    >
      <Col className="gap-6">
        <ChoicesToggleGroup
          currentChoice={status}
          choicesMap={STATUSES}
          setChoice={(choice) => choice && setStatus(choice)}
          allowDeselect={false}
        />

        {shown && reports.length === 0 && (
          <div className="text-fg-muted text-small">
            {status === 'open' ? 'No open report.' : 'No report here.'}
          </div>
        )}

        {reports.length > 0 && (
          // `pl-0`: globals.css gives every `ol` 8px of left padding for its numbers, which put the
          // rows 8px right of the title, the filter and "Load more".
          <ol className={cn(adminList, 'list-none pl-0', loading && 'opacity-60')}>
            {reports.map((report) => (
              <ReportRow
                key={report.id}
                report={report}
                onRead={() => setReading(report)}
                onChanged={refresh}
              />
            ))}
          </ol>
        )}

        {shown && reports.length < shown.matching && (
          <Button
            className="self-start"
            color="secondary"
            size="sm"
            loading={loading}
            onClick={() => setLimit((l) => l + REPORTS_PAGE_SIZE)}
          >
            Load more ({shown.matching - reports.length} left)
          </Button>
        )}
      </Col>

      {reading && (
        <ConversationModal
          report={reading}
          onClose={() => {
            setReading(null)
            // The reading just logged belongs in the list.
            refresh()
          }}
        />
      )}
    </AdminPage>
  )
}

function ReportRow(props: {report: AdminReport; onRead: () => void; onChanged: () => void}) {
  const {report, onRead, onChanged} = props
  const {reporter, reported, conversation, resolution, reads, createdTime, description} = report
  const readable = !!conversation && !conversation.purgedTime && !resolution

  return (
    <li className={cn(adminRow, 'flex flex-col gap-3')}>
      <Row className="flex-wrap items-start justify-between gap-x-4 gap-y-2">
        {/* Stacked on a phone, and the first cell a fixed width beside the second from `sm` up: left
            to wrap, "By" started wherever the reported person's name ended, at a different place on
            each row, and a long name stacked the two on one row only. */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-6">
          <PersonCell label="Reported" person={reported} className="sm:w-64 sm:shrink-0" />
          <PersonCell label="By" person={reporter} />
        </div>
        {/* Without the tooltip wrapper, whose left margin indents a time that starts its own line.
            On a phone the time always takes its own line: left to wrap, it sat under the names,
            under two stacked names or beside the labels, depending on how long the names were. */}
        {createdTime && (
          <span className="w-full sm:w-auto" title={new Date(createdTime).toLocaleString()}>
            <RelativeTimestampNoTooltip time={createdTime} className="text-fg-muted text-small" />
          </span>
        )}
      </Row>

      <div className={cn('max-w-prose text-small', description ? 'text-fg' : 'text-fg-muted')}>
        {description ?? 'No description'}
      </div>

      <ConversationStatus report={report} />

      {reads.length > 0 && (
        <div className="text-fg-muted text-caption">
          Conversation read by{' '}
          {/* `RelativeTimestamp` brings its own gap, so none is typed before it here or below. Each
              reading stays on one line: a name must not end a line with its time on the next. */}
          {reads.map((read, i) => (
            <span key={i}>
              {i > 0 && ', '}
              <span className="whitespace-nowrap">
                {read.admin?.name ?? 'a deleted account'}
                <RelativeTimestamp time={read.time} className="text-fg-muted text-caption" />
              </span>
            </span>
          ))}
        </div>
      )}

      {resolution && (
        <div className="text-fg-muted text-small">
          Resolved by {resolution.by?.name ?? 'a deleted account'}
          <RelativeTimestamp time={resolution.time} className="text-fg-muted text-small" />
          {resolution.note && <span className="text-fg">. {resolution.note}</span>}
        </div>
      )}

      <Actions report={report} readable={readable} onRead={onRead} onChanged={onChanged} />
    </li>
  )
}

function PersonCell(props: {label: string; person: ReportPerson | null; className?: string}) {
  const {label, person, className} = props
  return (
    <Col className={cn('min-w-0 gap-1', className)}>
      <span className="text-fg-muted text-caption">{label}</span>
      {person ? (
        <UserAvatarAndBadge user={person} />
      ) : (
        // As tall as the avatar beside a name, so the two cells of a row stay level.
        <span className="text-fg-muted text-small flex h-8 items-center">Deleted account</span>
      )}
    </Col>
  )
}

function ConversationStatus(props: {report: AdminReport}) {
  const {conversation, forumPost} = props.report
  // A report about a forum post (docs/forum.md §6): what it is about, with the link in the actions.
  if (forumPost) {
    return (
      <div className="text-fg text-small">
        {forumPost.replyId ? 'A forum reply' : 'A forum thread'}, thread #{forumPost.threadId}
      </div>
    )
  }
  if (!conversation) {
    return <div className="text-fg-muted text-small">No conversation attached</div>
  }
  const {messageCount, anchored, purgedTime} = conversation
  const messages = `${messageCount} message${messageCount === 1 ? '' : 's'}`
  if (purgedTime) {
    return (
      <div className="text-fg-muted text-small">
        Conversation attached ({messages}). The copy was deleted
        <RelativeTimestamp time={purgedTime} className="text-fg-muted text-small" />.
      </div>
    )
  }
  return (
    <div className="text-fg text-small">
      Conversation attached: {messages}
      {anchored && ', one marked by the reporter'}
    </div>
  )
}

function Actions(props: {
  report: AdminReport
  readable: boolean
  onRead: () => void
  onChanged: () => void
}) {
  const {report, readable, onRead, onChanged} = props
  const [resolving, setResolving] = useState(false)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async (reopen: boolean) => {
    setSaving(true)
    try {
      await api('resolve-report', {
        reportId: report.id,
        ...(reopen ? {reopen: true} : {note: note.trim() || undefined}),
      })
      setResolving(false)
      setNote('')
      onChanged()
    } catch (e) {
      toast.error(e instanceof APIError ? e.message : 'Could not save the report')
    } finally {
      setSaving(false)
    }
  }

  if (resolving) {
    return (
      <Col className="max-w-xl gap-2">
        <AdminField
          label="Note (optional)"
          help={
            report.conversation && !report.conversation.purgedTime
              ? 'What was decided. The conversation is locked once resolved.'
              : 'What was decided.'
          }
        >
          <Input
            maxLength={REPORT_RESOLUTION_NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </AdminField>
        <Row className="items-center gap-2">
          <Button size="xs" loading={saving} onClick={() => save(false)}>
            Resolve
          </Button>
          <Button size="xs" color="ghost" onClick={() => setResolving(false)}>
            Cancel
          </Button>
        </Row>
      </Col>
    )
  }

  return (
    <Row className="flex-wrap items-center gap-2">
      {readable && (
        <Button size="xs" color="secondary" onClick={onRead}>
          Read conversation
        </Button>
      )}
      {report.forumPost && (
        // Admins read every category of the forum, the space ones included, and see removed posts.
        <Link
          href={forumThreadHref(report.forumPost.threadId, report.forumPost.replyId)}
          className={buttonClass('xs', 'secondary')}
        >
          {report.forumPost.replyId ? 'Open reply' : 'Open thread'}
        </Link>
      )}
      {report.reported && (
        // "Profile", not "Open their profile": the row names the person, and with the short label
        // the three actions fit one line on a phone, where "Resolve" used to drop to its own.
        <Link href={`/${report.reported.username}`} className={buttonClass('xs', 'secondary')}>
          Profile
        </Link>
      )}
      {report.resolution ? (
        <Button size="xs" color="ghost" loading={saving} onClick={() => save(true)}>
          Reopen
        </Button>
      ) : (
        <Button size="xs" color="ghost" onClick={() => setResolving(true)}>
          Resolve
        </Button>
      )}
    </Row>
  )
}

/**
 * The frozen thread, read-only. Asked for once when the modal opens, never cached or refetched: each
 * request is a logged reading.
 */
function ConversationModal(props: {report: AdminReport; onClose: () => void}) {
  const {report, onClose} = props
  const [conversation, setConversation] = useState<ReportedConversation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const requested = useRef(false)

  useEffect(() => {
    // Strict mode runs effects twice in development; two requests would log two readings.
    if (requested.current) return
    requested.current = true
    api('get-report-conversation', {reportId: report.id})
      .then(setConversation)
      .catch((e) =>
        setError(e instanceof APIError ? e.message : 'Could not load the conversation.'),
      )
  }, [report.id])

  return (
    <Modal open setOpen={(open) => !open && onClose()} size="lg">
      <Col className="bg-surface rounded-card text-fg max-h-[85dvh] gap-4 overflow-y-auto px-4 pt-6 pb-4 sm:px-8">
        <Col className="gap-1">
          <h2 className={sectionTitle}>Reported conversation</h2>
          <p className="text-fg-muted text-small">
            {conversation ? (
              <>
                Copied when reported,
                <RelativeTimestamp
                  time={conversation.frozenTime}
                  className="text-fg-muted text-small"
                />
                . This reading is logged with your name.
              </>
            ) : (
              'This reading is logged with your name.'
            )}
          </p>
        </Col>

        {error && <div className="text-danger-fg text-small">{error}</div>}
        {!conversation && !error && <div className="text-fg-muted text-small">Loading…</div>}
        {conversation && <FrozenThread conversation={conversation} />}

        <Row className="justify-end">
          <Button color="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </Row>
      </Col>
    </Modal>
  )
}

function FrozenThread(props: {conversation: ReportedConversation}) {
  const {conversation} = props
  const {reporter, reported, messages, anchorMessageId} = conversation
  const anchorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    anchorRef.current?.scrollIntoView({block: 'center'})
  }, [])

  if (messages.length === 0) {
    return <div className="text-fg-muted text-small">The conversation had no message.</div>
  }

  return (
    <Col className="gap-3">
      {/* The key to the two sides, laid out as the reporter saw the thread: theirs on the right. */}
      <Row className="text-fg-muted flex-wrap justify-between gap-2 text-caption">
        <span>Left: {reported.name}, reported</span>
        <span>Right: {reporter.name}, who reported</span>
      </Row>
      <Col className="gap-2">
        {messages.map((message, i) => {
          const fromReporter = message.userId === reporter.id
          const author = fromReporter ? reporter : message.userId === reported.id ? reported : null
          const firstOfRun = messages[i - 1]?.userId !== message.userId
          const isAnchor = message.id === anchorMessageId
          return (
            <div
              key={message.id}
              ref={isAnchor ? anchorRef : undefined}
              className={cn(
                'flex flex-col gap-1',
                fromReporter ? 'items-end' : 'items-start',
                firstOfRun && i > 0 && 'mt-2',
              )}
            >
              {firstOfRun && (
                <span className="text-fg-muted text-caption">
                  {author ? `${author.name} (@${author.username})` : 'Deleted account'}
                </span>
              )}
              {isAnchor && (
                <span className="text-accent-fg text-caption font-medium">
                  The message the reporter chose
                </span>
              )}
              <FrozenMessage message={message} fromReporter={fromReporter} isAnchor={isAnchor} />
            </div>
          )
        })}
      </Col>
    </Col>
  )
}

function FrozenMessage(props: {
  message: ReportedMessage
  fromReporter: boolean
  isAnchor: boolean
}) {
  const {message, fromReporter, isAnchor} = props
  return (
    <Col className={cn('max-w-[85%] gap-1', fromReporter ? 'items-end' : 'items-start')}>
      <div
        className={cn(
          'rounded-field px-3 py-2',
          fromReporter ? 'bg-bubble-own text-fg' : 'bg-surface border-line text-fg border',
          // One edge in the accent colour, taking the place of the bubble's hairline. A ring at an
          // offset is how focus is drawn, and in the dark theme in the same gold.
          isAnchor && 'border-accent border-2',
        )}
      >
        {message.content ? (
          // The size and colour the real bubble gives its text (`MessageBubble`): `sm` prose alone
          // is 14px and muted, which set the evidence in the same grey as its timestamps.
          <Content content={message.content} size="sm" className="text-body! text-fg!" chat />
        ) : (
          <span className="text-fg-muted text-small">This message could not be decrypted.</span>
        )}
      </div>
      <span className="text-fg-muted text-caption">
        {new Date(message.createdTime).toLocaleString()}
        {message.isEdited &&
          `, edited${message.editedTime ? ` ${new Date(message.editedTime).toLocaleString()}` : ''}`}
        {message.kind === 'decline' && ', sent through "Not for me"'}
      </span>
    </Col>
  )
}
