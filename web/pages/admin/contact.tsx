import {CONTACT_MESSAGES_PAGE_SIZE, ContactMessage, ContactSenderFilter} from 'common/contact'
import {IS_LOCAL} from 'common/hosting/constants'
import Link from 'next/link'
import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {adminList, AdminNotAuthorized, AdminPage, adminRow} from 'web/components/admin/admin-layout'
import {Button, buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {RelativeTimestamp} from 'web/components/relative-timestamp'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {Content} from 'web/components/widgets/editor'
import {Input} from 'web/components/widgets/input'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {cn} from 'web/lib/util/cn'

const SENDERS = {All: 'all', Members: 'members', Visitors: 'visitors'} satisfies Record<
  string,
  ContactSenderFilter
>

/** Past this height a message is folded behind "Show more", so one long one does not bury the rest. */
const FOLDED_HEIGHT_PX = 240

export default function AdminContact() {
  const isAdmin = useAdmin()
  const authorized = isAdmin || IS_LOCAL

  const [sender, setSender] = useState<ContactSenderFilter>('all')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(CONTACT_MESSAGES_PAGE_SIZE)

  // Ask the API once typing pauses, not on every keystroke.
  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => clearTimeout(timeout)
  }, [searchInput])

  // A new filter starts again from the first page.
  useEffect(() => setLimit(CONTACT_MESSAGES_PAGE_SIZE), [sender, search])

  const {data, refresh} = useAPIGetter(
    'get-contact-messages',
    authorized ? {sender, search: search || undefined, limit} : undefined,
  )

  // Every change of filter or page is a new request with no data yet. Keep showing the last answer
  // meanwhile, so "Load more" does not blank the list it is adding to.
  const [shown, setShown] = useState(data)
  useEffect(() => {
    if (data) setShown(data)
  }, [data])
  const loading = !data

  if (!authorized) return <AdminNotAuthorized />

  const messages = shown?.messages ?? []
  const filtered = sender !== 'all' || !!search

  return (
    <AdminPage
      title="Contact messages"
      meta={shown ? `${shown.total} in all, ${shown.last30Days} in the last 30 days` : 'Loading…'}
      intro="Everything sent through /contact, newest first. Each one was also posted to Discord when it arrived. A visitor's name and email are whatever they typed; a member is identified by their sign-in."
      onRefresh={refresh}
    >
      <Col className="gap-6">
        <Row className="flex-wrap items-center gap-3">
          <ChoicesToggleGroup
            currentChoice={sender}
            choicesMap={SENDERS}
            setChoice={(choice) => choice && setSender(choice)}
            allowDeselect={false}
          />
          <Input
            className="w-full sm:w-80"
            placeholder="Search subject, message, name or email"
            aria-label="Search contact messages"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            searchIcon
          />
          {filtered && shown && (
            <span className="text-fg-muted text-small tabular-nums">{shown.matching} matching</span>
          )}
        </Row>

        {shown && messages.length === 0 && (
          <div className="text-fg-muted text-small">
            {filtered ? 'No message matches these filters.' : 'Nobody has written yet.'}
          </div>
        )}

        {messages.length > 0 && (
          <ol className={cn(adminList, loading && 'opacity-60')}>
            {messages.map((message) => (
              <ContactRow key={message.id} message={message} />
            ))}
          </ol>
        )}

        {shown && messages.length < shown.matching && (
          <Button
            className="self-start"
            color="secondary"
            size="sm"
            loading={loading}
            onClick={() => setLimit((l) => l + CONTACT_MESSAGES_PAGE_SIZE)}
          >
            Load more ({shown.matching - messages.length} left)
          </Button>
        )}
      </Col>
    </AdminPage>
  )
}

function ContactRow(props: {message: ContactMessage}) {
  const {message} = props
  const {member, subject, createdTime} = message

  return (
    <li className={cn(adminRow, 'flex flex-col gap-3')}>
      <Row className="flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <Sender message={message} />
        {createdTime && (
          <RelativeTimestamp time={createdTime} className="text-fg-muted text-small" />
        )}
      </Row>

      <div className={cn('font-medium', subject ? 'text-fg' : 'text-fg-muted')}>
        {subject ?? 'No subject'}
      </div>

      <FoldedContent message={message} />

      <ReplyActions message={message} />
      {member && message.name && (
        // A member is never asked for a name; one here came from an older version of the form.
        <div className="text-fg-muted text-caption">Typed name: {message.name}</div>
      )}
    </li>
  )
}

function Sender(props: {message: ContactMessage}) {
  const {member, name, email} = props.message

  if (member) return <UserAvatarAndBadge user={member} />

  if (!name && !email) return <span className="text-fg-muted">Anonymous visitor</span>

  return (
    <Col className="min-w-0 gap-0.5">
      <Row className="flex-wrap items-baseline gap-x-2">
        <span className={cn('font-medium', name ? 'text-fg' : 'text-fg-muted')}>
          {name ?? 'No name given'}
        </span>
        <span className="text-fg-muted text-caption">Visitor, unverified</span>
      </Row>
      {email && <span className="text-fg-muted break-all text-small">{email}</span>}
    </Col>
  )
}

function FoldedContent(props: {message: ContactMessage}) {
  const {content} = props.message
  const ref = useRef<HTMLDivElement>(null)
  const [overflows, setOverflows] = useState(false)
  const [open, setOpen] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (el) setOverflows(el.scrollHeight > FOLDED_HEIGHT_PX + 1)
  }, [content])

  return (
    <Col className="items-start gap-1">
      <div
        ref={ref}
        className={cn('w-full max-w-prose overflow-hidden', !open && overflows && 'relative')}
        style={!open && overflows ? {maxHeight: FOLDED_HEIGHT_PX} : undefined}
      >
        <Content content={content} size="sm" />
        {!open && overflows && (
          <div className="from-page pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t to-transparent" />
        )}
      </div>
      {overflows && (
        <Button color="ghost" size="2xs" onClick={() => setOpen((o) => !o)}>
          {open ? 'Show less' : 'Show more'}
        </Button>
      )}
    </Col>
  )
}

function ReplyActions(props: {message: ContactMessage}) {
  const {member, email, subject} = props.message
  // What the sender typed is where they asked to be answered; a member's account address otherwise.
  const replyTo = email ?? member?.accountEmail ?? null
  const mailto =
    replyTo &&
    `mailto:${replyTo}?subject=${encodeURIComponent(`Re: ${subject ?? 'Your message to Compass'}`)}`

  if (!mailto && !member) {
    return (
      <div className="text-fg-muted text-small">
        No email address and no account: there is no way to reply.
      </div>
    )
  }

  return (
    <Row className="flex-wrap items-center gap-2">
      {mailto && (
        <a href={mailto} className={buttonClass('xs', 'secondary')}>
          Reply by email
        </a>
      )}
      {member &&
        (member.channelId ? (
          <Link href={`/messages/${member.channelId}`} className={buttonClass('xs', 'secondary')}>
            Open your conversation
          </Link>
        ) : (
          <Link href={`/${member.username}`} className={buttonClass('xs', 'secondary')}>
            Message from their profile
          </Link>
        ))}
      {replyTo && (
        <span className="text-fg-muted break-all text-caption">
          {replyTo}
          {member && !email && ' (account address)'}
          {member &&
            email &&
            email !== member.accountEmail &&
            ' (typed, not their account address)'}
        </span>
      )}
    </Row>
  )
}
