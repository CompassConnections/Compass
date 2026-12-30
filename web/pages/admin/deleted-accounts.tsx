import {
  ADMIN_DELETION_REASON,
  DELETED_ACCOUNTS_PAGE_SIZE,
  DeletedAccount,
  DELETION_REASON_LABELS,
} from 'common/deletion'
import {useEffect, useState} from 'react'
import {adminList, AdminNotAuthorized, AdminPage, adminRow} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {RelativeTimestamp} from 'web/components/relative-timestamp'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {cn} from 'web/lib/util/cn'
import {formatTime} from 'web/lib/util/time'

/**
 * Every account deleted, newest first, with the reason given on the way out
 * (docs/account-deletion.md). Not linked from anywhere a member sees.
 */
export default function AdminDeletedAccounts() {
  const isAdmin = useAdmin()
  const authorized = isAdmin

  const [limit, setLimit] = useState(DELETED_ACCOUNTS_PAGE_SIZE)
  const {data, refresh} = useAPIGetter('get-deleted-accounts', authorized ? {limit} : undefined)

  // Keep the last answer on screen while "Load more" asks again, as /admin/contact does.
  const [shown, setShown] = useState(data)
  useEffect(() => {
    if (data) setShown(data)
  }, [data])
  const loading = !data

  if (!authorized) return <AdminNotAuthorized />

  const accounts = shown?.accounts ?? []

  return (
    <AdminPage
      title="Deleted accounts"
      meta={shown ? `${shown.total} in all, ${shown.last30Days} in the last 30 days` : 'Loading…'}
      intro="Every account deleted, newest first: what it was called, the reason picked in the leaving survey and what was written under it. An account deleted by an administrator has no survey. Nothing else of the account is kept, so a username here opens no profile."
      onRefresh={refresh}
    >
      <Col className="gap-6">
        {shown && accounts.length === 0 && (
          <div className="text-fg-muted text-small">No account has been deleted yet.</div>
        )}

        {accounts.length > 0 && (
          <ol className={cn(adminList, loading && 'opacity-60')}>
            {accounts.map((account) => (
              <DeletedAccountRow key={account.id} account={account} />
            ))}
          </ol>
        )}

        {shown && accounts.length < shown.total && (
          <Button
            className="self-start"
            color="secondary"
            size="sm"
            loading={loading}
            onClick={() => setLimit((l) => l + DELETED_ACCOUNTS_PAGE_SIZE)}
          >
            Load more ({shown.total - accounts.length} left)
          </Button>
        )}
      </Col>
    </AdminPage>
  )
}

function DeletedAccountRow(props: {account: DeletedAccount}) {
  const {
    username,
    reasonCategory,
    reasonDetails,
    deletedTime,
    followUpRequested,
    followUpSentTime,
  } = props.account
  // A key the survey no longer offers, or one a script sent, is shown as it is stored.
  const reason = reasonCategory ? (DELETION_REASON_LABELS[reasonCategory] ?? reasonCategory) : null

  return (
    <li className={cn(adminRow, 'flex flex-col gap-2')}>
      <Row className="flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className={cn('font-medium break-all', username ? 'text-fg' : 'text-fg-muted')}>
          {username ? `@${username}` : 'Username not recorded'}
        </span>
        <Row className="items-baseline gap-3">
          <span className="text-fg-muted text-small tabular-nums">{formatTime(deletedTime)}</span>
          <RelativeTimestamp time={deletedTime} className="text-fg-muted text-small" />
        </Row>
      </Row>

      <div className={cn('max-w-prose', reason ? 'text-fg' : 'text-fg-muted')}>
        {reason ?? 'No reason picked'}
      </div>

      {reasonDetails ? (
        <p className="text-fg-muted max-w-prose whitespace-pre-wrap break-words text-small">
          {reasonDetails}
        </p>
      ) : (
        reasonCategory !== ADMIN_DELETION_REASON && (
          <p className="text-fg-subtle text-small">No notes written.</p>
        )
      )}

      {followUpRequested && (
        <p className="text-fg-muted text-small">
          {followUpSentTime
            ? `Asked for one follow-up email, sent ${formatTime(followUpSentTime)}.`
            : 'Asked for one follow-up email, not sent yet.'}
        </p>
      )}
    </li>
  )
}
