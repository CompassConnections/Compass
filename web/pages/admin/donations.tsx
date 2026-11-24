import {TrashIcon} from '@heroicons/react/24/outline'
import {
  AdminDonation,
  formatDonationAmount,
  MAX_DONATION_NOTE_LENGTH,
  MAX_DONATION_USD,
  sumPastYearCents,
} from 'common/donations'
import {IS_LOCAL} from 'common/hosting/constants'
import {groupBy, sortBy} from 'lodash'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {
  AdminField,
  adminList,
  AdminNotAuthorized,
  AdminPage,
  adminRow,
  AdminSection,
  MemberPicker,
  PickedMember,
} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Avatar} from 'web/components/widgets/avatar'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {DonorBadge} from 'web/components/widgets/donor-badge'
import {itemTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {linkClass} from 'web/components/widgets/site-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

/**
 * The ledger behind the supporter badge.
 *
 * Admins only (see `throwErrorIfNotAdmin`). Three parts, in the order they are used: record a
 * donation (find the member, type the amount), the past-year total per member — which is exactly
 * what each of their badges says right now — and the full list, newest first, with an undo.
 *
 * Nothing here is automatic. There is no payment webhook; a row exists because somebody looked at a
 * receipt and typed it in, which is also why every row remembers which admin did.
 */
export default function AdminDonations() {
  const isAdmin = useAdmin()
  const {data, refresh} = useAPIGetter('get-donations-admin', {})

  if (!(isAdmin || IS_LOCAL)) return <AdminNotAuthorized />

  const donations = data?.donations ?? []
  const byUser = groupBy(donations, 'userId')
  const totals = sortBy(
    Object.values(byUser).map((rows) => ({
      donor: rows[0],
      pastYearCents: sumPastYearCents(rows),
      allTimeCents: rows.reduce((sum, d) => sum + d.amountCents, 0),
    })),
    (t) => -t.pastYearCents,
  )
  const withBadge = totals.filter((t) => t.pastYearCents > 0).length

  return (
    <AdminPage
      title="Donations"
      meta={`${donations.length} recorded, ${withBadge} with a badge today`}
      intro={
        <>
          A member’s profile shows a supporter badge with the sum of what they gave over the past
          365 days. The badge appears as soon as a row is saved, so check with the donor before
          recording a gift they may not want shown. They can also hide it themselves, under Data
          &amp; Privacy in their settings.
        </>
      }
      onRefresh={refresh}
    >
      <RecordDonation onCreated={refresh} />

      <AdminSection
        title="Past-year totals"
        count={totals.length}
        note="What each badge reads right now. A member drops off this list a year after their last gift, without anyone doing anything."
      >
        {totals.length === 0 ? (
          <div className="text-fg-muted text-small">No donations recorded yet.</div>
        ) : (
          <div className={adminList}>
            {totals.map(({donor, pastYearCents, allTimeCents}) => (
              <Row key={donor.userId} className={cn(adminRow, 'items-center gap-3 py-3')}>
                <Avatar username={donor.username} avatarUrl={donor.avatarUrl} size="sm" />
                <MemberName name={donor.name} username={donor.username} />
                <div className="text-fg-muted hidden text-small tabular-nums sm:block">
                  {formatDonationAmount(allTimeCents)} all time
                </div>
                {pastYearCents > 0 ? (
                  <DonorBadge amountCents={pastYearCents} className="px-2 py-1 text-caption" />
                ) : (
                  <span className="text-fg-muted text-caption">No badge</span>
                )}
              </Row>
            ))}
          </div>
        )}
      </AdminSection>

      <AdminSection
        title="Every donation"
        count={donations.length}
        note="Newest first. Deleting is for typos; it takes the amount off the badge straight away."
      >
        <div className={adminList}>
          {donations.map((d) => (
            <DonationRow key={d.id} donation={d} onChanged={refresh} />
          ))}
        </div>
      </AdminSection>
    </AdminPage>
  )
}

/** Name, then the username as a link to the profile. */
function MemberName({
  name,
  username,
  note,
}: {
  name: string
  username: string
  note?: string | null
}) {
  return (
    <div className="min-w-0 flex-1">
      <div className="truncate">
        <span className="text-fg font-medium">{name}</span>{' '}
        <a className={cn('text-fg-muted text-small', linkClass)} href={`/${username}`}>
          @{username}
        </a>
      </div>
      {note && <div className="text-fg-muted truncate text-small">{note}</div>}
    </div>
  )
}

/** Today as the `<input type="date">` wants it, in the admin's own timezone. */
const todayInputValue = () => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * Find the member, type the amount, save.
 *
 * The member is picked from `search-users` rather than typed as free text: the badge lives on a
 * profile, so a donation has to belong to an account, and a name typed by hand is how a gift ends
 * up credited to the wrong one of two people with the same first name.
 */
function RecordDonation({onCreated}: {onCreated: () => void}) {
  const [picked, setPicked] = useState<PickedMember | null>(null)
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayInputValue)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const amountUsd = Number(amount)
  const amountOk = Number.isFinite(amountUsd) && amountUsd > 0 && amountUsd <= MAX_DONATION_USD
  const canSave = !!picked && amountOk && !busy

  const save = async () => {
    if (!picked) return
    setBusy(true)
    try {
      await api('create-donation', {
        userId: picked.id,
        amountUsd,
        // Midday local rather than midnight: a date typed as "today" must not land on yesterday
        // once the API's UTC clock looks at it.
        donatedAt: date ? new Date(`${date}T12:00:00`) : undefined,
        note: note.trim() || null,
      })
      toast.success(
        `Recorded ${formatDonationAmount(Math.round(amountUsd * 100))} from ${picked.name}`,
      )
      setAmount('')
      setNote('')
      setPicked(null)
      onCreated()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not record that donation')
    } finally {
      setBusy(false)
    }
  }

  return (
    // A form standing alone on the page, so it is the one card here.
    <Col className="bg-surface border-line gap-5 rounded-card border p-5 sm:p-6">
      <h2 className={itemTitle}>Record a donation</h2>

      <div className="w-full sm:w-96">
        <MemberPicker picked={picked} setPicked={setPicked} label="Donor" />
      </div>

      <Row className="flex-wrap gap-4">
        <AdminField label="Amount in US dollars" className="w-full sm:w-48">
          <Input
            className="w-full"
            type="number"
            inputMode="decimal"
            min={0.01}
            max={MAX_DONATION_USD}
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </AdminField>
        <AdminField label="Date" className="w-full sm:w-48">
          <Input
            className="w-full"
            type="date"
            max={todayInputValue()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </AdminField>
      </Row>
      <AdminField label="Note (optional)" help="For admins only, e.g. “Stripe, monthly”.">
        <Input
          className="w-full"
          maxLength={MAX_DONATION_NOTE_LENGTH}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </AdminField>
      <Row className="flex-wrap items-center gap-3">
        <Button color="primary" size="sm" disabled={!canSave} loading={busy} onClick={save}>
          Save donation
        </Button>
        <span className="text-fg-muted text-small">
          {!picked
            ? 'Pick the donor first.'
            : !amountOk
              ? 'Enter a positive dollar amount.'
              : `Their badge will read ${formatDonationAmount(Math.round(amountUsd * 100))} plus anything else from the past year.`}
        </span>
      </Row>
    </Col>
  )
}

function DonationRow({donation: d, onChanged}: {donation: AdminDonation; onChanged: () => void}) {
  const [confirming, setConfirming] = useState(false)

  // Rethrows, so `ConfirmModal` stays open for another try after the error toast.
  const remove = async () => {
    try {
      await api('delete-donation', {id: d.id})
      toast.success(`Removed ${formatDonationAmount(d.amountCents)} from ${d.name}`)
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete that donation')
      throw e
    }
  }

  return (
    <Row className={cn(adminRow, 'items-center gap-4 py-3')}>
      <div className="text-fg-muted w-24 shrink-0 text-small tabular-nums">
        {new Date(d.donatedAt).toLocaleDateString()}
      </div>
      <MemberName name={d.name} username={d.username} note={d.note} />
      <div className="text-fg font-medium tabular-nums">{formatDonationAmount(d.amountCents)}</div>
      <Button
        color="ghost"
        size="xs"
        onClick={() => setConfirming(true)}
        aria-label="Delete donation"
      >
        <TrashIcon className="size-icon-sm" />
      </Button>
      <ConfirmModal
        open={confirming}
        setOpen={setConfirming}
        title="Delete this donation?"
        confirmLabel="Delete"
        tone="danger"
        onConfirm={remove}
      >
        {formatDonationAmount(d.amountCents)} from {d.name}, recorded for{' '}
        {new Date(d.donatedAt).toLocaleDateString()}. It comes off their badge straight away.
      </ConfirmModal>
    </Row>
  )
}
