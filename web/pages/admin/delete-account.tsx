import {
  ADMIN_DELETION_REASONS,
  AdminAccountSummary,
  AdminDeletionReason,
  MAX_ADMIN_DELETION_NOTE_LENGTH,
} from 'common/deletion'
import dayjs from 'dayjs'
import Link from 'next/link'
import {FormEvent, ReactNode, useState} from 'react'
import toast from 'react-hot-toast'
import {AdminField, AdminNotAuthorized, AdminPage} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Avatar} from 'web/components/widgets/avatar'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {itemTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {tag} from 'web/components/widgets/pill'
import {Select} from 'web/components/widgets/select'
import {linkClass} from 'web/components/widgets/site-link'
import {useAdmin} from 'web/hooks/use-admin'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

const REASON_NAMES: Record<AdminDeletionReason, string> = {
  test_account: 'A test account of ours',
  member_request: 'The owner asked for it',
  other: 'Something else',
}

/** What the note is for, which depends on the reason. Admins only read it, in `deleted_users`. */
const NOTE_HELP: Record<AdminDeletionReason, string> = {
  test_account: 'For admins only, kept with the reason.',
  member_request: 'For admins only, kept with the reason. For example the day they asked.',
  other: 'For admins only, kept with the reason.',
}

const PROVIDER_NAMES: Record<string, string> = {
  password: 'Email and password',
  'google.com': 'Google',
  'apple.com': 'Apple',
}

type Search =
  | {state: 'idle'}
  | {state: 'searching'; query: string}
  | {state: 'done'; query: string; accounts: AdminAccountSummary[]}

/**
 * Deleting someone else's account (docs/account-deletion.md): a test account whose login is lost,
 * or a member who wrote to ask and cannot sign in to do it from their settings.
 *
 * Admins only (`throwErrorIfNotAdmin` in both endpoints). The account is found by its exact email
 * address, username or user id, never by the start of a name, and is shown with what it holds
 * before anything can be pressed: deleting cannot be undone, so the page's work is making sure it is
 * the right account. The deletion itself is the one a member gets from their own settings
 * (`removeAccount`), without the survey.
 */
export default function AdminDeleteAccount() {
  const isAdmin = useAdmin()
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState<Search>({state: 'idle'})
  // What this visit deleted, so the page still says so once the card is gone.
  const [deleted, setDeleted] = useState<string[]>([])

  if (!isAdmin) return <AdminNotAuthorized />

  const query = term.trim()

  const find = async (e: FormEvent) => {
    e.preventDefault()
    if (!query) return
    setSearch({state: 'searching', query})
    try {
      const {accounts} = await api('find-account-admin', {query})
      setSearch({state: 'done', query, accounts})
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not look that up')
      setSearch({state: 'idle'})
    }
  }

  const onDeleted = (account: AdminAccountSummary) => {
    setDeleted((d) => [...d, describe(account)])
    // With its last card gone the search is over: back to the empty page, which is not "nobody by
    // that name". Another match of the same search stays, to be decided on next.
    setSearch((s) => {
      if (s.state !== 'done') return s
      const accounts = s.accounts.filter((a) => a.id !== account.id)
      return accounts.length ? {...s, accounts} : {state: 'idle'}
    })
    setTerm('')
    // The card that held the page open is gone, which leaves the footer on screen and the line that
    // says what was deleted above it.
    window.scrollTo({top: 0})
  }

  return (
    <AdminPage
      title="Delete an account"
      intro={
        <>
          For a test account whose login is lost, or a member who asked and cannot sign in to do it
          from their settings. Deleting cannot be undone.
        </>
      }
    >
      <Col className="gap-8">
        <form onSubmit={find} className="flex w-full max-w-md flex-col gap-3">
          <AdminField
            label="Email address, username or user id"
            help="Type it in full: part of a name finds nobody."
          >
            <Input
              className="w-full"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="name@example.com"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              data-testid="delete-account-query"
            />
          </AdminField>
          <Button
            type="submit"
            color="primary"
            size="sm"
            className="self-start"
            disabled={!query}
            loading={search.state === 'searching'}
          >
            Find the account
          </Button>
        </form>

        {deleted.length > 0 && (
          <Col className="gap-1" role="status">
            {deleted.map((line) => (
              <div key={line} className="text-success-fg text-small">
                Deleted {line}.
              </div>
            ))}
          </Col>
        )}

        {search.state === 'done' &&
          (search.accounts.length === 0 ? (
            <p className="text-fg-muted max-w-3xl text-small">
              No account and no login for “{search.query}”.{' '}
              {search.query.includes('@') && !search.query.startsWith('@')
                ? 'The member may have signed up with another address: try their username, which is the last part of their profile’s address.'
                : 'Check the spelling, or try the email address they signed up with.'}
            </p>
          ) : (
            <Col className="gap-6">
              {search.accounts.length > 1 && (
                <p className="text-fg-muted text-small">
                  {search.accounts.length} accounts match “{search.query}”. Each is deleted on its
                  own.
                </p>
              )}
              {search.accounts.map((account) => (
                <AccountCard key={account.id} account={account} onDeleted={onDeleted} />
              ))}
            </Col>
          ))}
      </Col>
    </AdminPage>
  )
}

/** "@nora (nora@example.com)", or the address alone for a login that has no username. */
const describe = (a: AdminAccountSummary) =>
  a.username ? `@${a.username}${a.email ? ` (${a.email})` : ''}` : (a.email ?? `login ${a.id}`)

const day = (iso: string | null) =>
  iso ? `${dayjs(iso).format('D MMM YYYY')}, ${dayjs(iso).fromNow()}` : null

function AccountCard(props: {
  account: AdminAccountSummary
  onDeleted: (account: AdminAccountSummary) => void
}) {
  const {account: a, onDeleted} = props
  // No reason is picked for the admin: a default would be what gets recorded for a member's request
  // whenever the list is not opened.
  const [reason, setReason] = useState<AdminDeletionReason | null>(null)
  const [note, setNote] = useState('')
  const [confirming, setConfirming] = useState(false)

  const noteMissing = reason === 'other' && !note.trim()

  // Rethrows, so `ConfirmModal` stays open for another try after the error toast.
  const remove = async () => {
    if (!reason) return
    try {
      await api('delete-account-admin', {userId: a.id, reason, note: note.trim() || undefined})
      toast.success(`Deleted ${describe(a)}`)
      onDeleted(a)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete that account')
      throw err
    }
  }

  return (
    // The one thing on the page being decided on, so it is the one card here.
    <Col
      className="bg-surface border-line max-w-3xl gap-5 rounded-card border p-5 sm:p-6"
      data-testid="delete-account-card"
    >
      <Row className="items-center gap-3">
        {a.username && <Avatar username={a.username} avatarUrl={a.avatarUrl} size="md" noLink />}
        <Col className="min-w-0 flex-1 gap-0.5">
          <h2 className={cn(itemTitle, 'm-0 break-words')}>
            {a.hasAccount ? a.name : 'A sign-up nobody finished'}
          </h2>
          {a.username ? (
            <Link
              href={`/${a.username}`}
              target="_blank"
              className={cn('w-fit max-w-full break-words text-small', linkClass)}
            >
              @{a.username}
            </Link>
          ) : (
            <span className="text-fg-muted text-small">A login, with no profile and no name</span>
          )}
        </Col>
        <Row className="shrink-0 flex-wrap justify-end gap-1.5">
          {a.isBanned && <span className={tag}>Banned</span>}
          {a.hasAccount && !a.hasLogin && <span className={tag}>No login</span>}
        </Row>
      </Row>

      <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-small">
        <Fact label="Email">{a.email ?? 'None on record'}</Fact>
        <Fact label="User id">
          <span className="font-mono text-caption">{a.id}</span>
        </Fact>
        <Fact label={a.hasAccount ? 'Joined' : 'Login created'}>
          {day(a.createdTime) ?? 'Unknown'}
        </Fact>
        {a.hasAccount && <Fact label="Last seen">{day(a.lastOnlineTime) ?? 'Never recorded'}</Fact>}
        <Fact label="Signs in with">
          {a.hasLogin
            ? a.signInProviders.map((p) => PROVIDER_NAMES[p] ?? p).join(', ') || 'Unknown'
            : 'Nothing: the login is already gone'}
        </Fact>
        {a.hasAccount && (
          <>
            <Fact label="Profile">{a.hasProfile ? 'Yes' : 'None'}</Fact>
            <Fact label="Conversations">{a.conversations}</Fact>
            <Fact label="Messages sent">{a.messagesSent}</Fact>
            {a.donations > 0 && <Fact label="Gifts recorded">{a.donations}</Fact>}
          </>
        )}
      </dl>

      {!a.blocked && <p className="text-fg-muted text-small">{whatGoes(a)}</p>}

      {a.blocked ? (
        <p className="text-danger-fg text-small" role="alert">
          Cannot be deleted from here. {a.blocked}
        </p>
      ) : (
        <>
          <Row className="flex-wrap gap-4">
            <AdminField label="Why" className="w-full sm:w-80">
              <Select
                className="w-full"
                value={reason}
                onChange={setReason}
                options={ADMIN_DELETION_REASONS.map((r) => ({value: r, label: REASON_NAMES[r]}))}
                placeholder="Pick a reason"
                aria-label="Why"
              />
            </AdminField>
            <AdminField
              label={reason === 'other' ? 'Note' : 'Note (optional)'}
              help={NOTE_HELP[reason ?? 'test_account']}
              className="w-full sm:flex-1"
            >
              <Input
                className="w-full"
                maxLength={MAX_ADMIN_DELETION_NOTE_LENGTH}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </AdminField>
          </Row>
          <Row className="flex-wrap items-center gap-3">
            <Button
              color="danger"
              size="sm"
              disabled={!reason || noteMissing}
              onClick={() => setConfirming(true)}
              data-testid="delete-account-button"
            >
              {a.hasAccount ? 'Delete this account' : 'Delete this login'}
            </Button>
            {(!reason || noteMissing) && (
              <span className="text-fg-muted text-small">
                {!reason ? 'Pick a reason first.' : 'Say why in the note first.'}
              </span>
            )}
          </Row>
          <ConfirmModal
            open={confirming}
            setOpen={setConfirming}
            title={a.hasAccount ? `Delete ${a.name}’s account?` : 'Delete this login?'}
            confirmLabel="Delete"
            tone="danger"
            onConfirm={remove}
            testId="delete-account-confirm"
          >
            {a.hasAccount
              ? `This deletes ${describe(a)} and its login.`
              : `This deletes the login of ${a.email ?? `id ${a.id}`}.`}{' '}
            It cannot be undone.
          </ConfirmModal>
        </>
      )}
    </Col>
  )
}

function Fact(props: {label: string; children: ReactNode}) {
  return (
    <>
      <dt className="text-fg-muted">{props.label}</dt>
      <dd className="text-fg min-w-0 break-words">{props.children}</dd>
    </>
  )
}

/** What the deletion removes and what it leaves, for this account (docs/account-deletion.md). */
const whatGoes = (a: AdminAccountSummary) => {
  if (!a.hasAccount) return 'Deleting removes the login and any photo uploaded during sign-up.'

  const kept = [
    a.messagesSent > 0 &&
      `the ${a.messagesSent === 1 ? 'message' : `${a.messagesSent} messages`} they sent, which ${a.messagesSent === 1 ? 'stays' : 'stay'} in the other person’s conversation without a name`,
    a.donations > 0 &&
      `${a.donations === 1 ? 'their gift' : `their ${a.donations} gifts`} in the public accounts, without the member`,
    a.isBanned && 'a fingerprint of the address, so that the ban holds if they sign up again',
  ].filter((line): line is string => !!line)

  return `Deleting removes the profile, the photos, the answers, the likes, the settings and the login, and frees the username.${
    kept.length ? ` What stays: ${kept.join('; ')}.` : ''
  }`
}
