import {PencilIcon, TrashIcon} from '@heroicons/react/24/outline'
import {
  AdminDonation,
  dollarsToCents,
  DONATION_PROVIDER_NAMES,
  DONATION_PROVIDERS,
  DonationProvider,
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
import {Select} from 'web/components/widgets/select'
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
 *
 * Since 2026-11-29 it is also where every gift of the public accounts is entered (`get-financials`,
 * `/financials`): a gift may be made without an account, and each records the provider it came
 * through and the fee the provider kept. A guest gift can be attached to a member later, when the
 * donor writes in with their username (`/donate`, "Want it on your profile?"), from the row's edit
 * form. The expenses are next door, at `/admin/expenses`.
 */
export default function AdminDonations() {
  const isAdmin = useAdmin()
  const {data, refresh} = useAPIGetter('get-donations-admin', {})

  if (!(isAdmin || IS_LOCAL)) return <AdminNotAuthorized />

  const donations = data?.donations ?? []
  // Guest gifts count in the accounts, not on a badge.
  const byUser = groupBy(
    donations.filter((d) => d.userId),
    'userId',
  )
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
          Every gift goes here, with or without an account: each one is a line of the public
          accounts on /financials, with its provider and the fee it cost. A gift from a member also
          shows on their profile as a supporter badge (the sum of the past 365 days) and puts their
          name and all-time total on the list of supporters. Both appear as soon as a row is saved,
          so check with the donor before recording a gift they may not want shown. They can hide
          both themselves, under Data &amp; Privacy in their settings.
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
                <Avatar
                  username={donor.username ?? undefined}
                  avatarUrl={donor.avatarUrl}
                  size="sm"
                />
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
        note="Newest first. Deleting is for typos; it takes the amount off the badge and the accounts straight away. Edit to fill in the provider or the fee, or to attach a guest gift to the member who made it."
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

/** Name, then the username as a link to the profile. "Without an account" for a guest gift. */
function MemberName({
  name,
  username,
  note,
}: {
  name: string | null
  username: string | null
  note?: string | null
}) {
  return (
    <div className="min-w-0 flex-1">
      <div className="truncate">
        {username ? (
          <>
            <span className="text-fg font-medium">{name}</span>{' '}
            <a className={cn('text-fg-muted text-small', linkClass)} href={`/${username}`}>
              @{username}
            </a>
          </>
        ) : (
          <span className="text-fg-muted">Without an account</span>
        )}
      </div>
      {note && <div className="text-fg-muted truncate text-small">{note}</div>}
    </div>
  )
}

/** "Not recorded" first: a row entered before providers were, or a receipt that does not say. */
const NO_PROVIDER = 'none'
const providerOptions = [
  {value: NO_PROVIDER, label: 'Not recorded'},
  ...DONATION_PROVIDERS.map((p) => ({value: p, label: DONATION_PROVIDER_NAMES[p]})),
]
const providerName = (p: DonationProvider | null) =>
  p ? DONATION_PROVIDER_NAMES[p] : 'Provider not recorded'

/** A dollar field's value, or undefined when it is empty or not a valid amount. */
const parseUsd = (value: string) => {
  if (!value.trim()) return undefined
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 && n <= MAX_DONATION_USD ? n : undefined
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
  const [from, setFrom] = useState<'member' | 'guest'>('member')
  const [picked, setPicked] = useState<PickedMember | null>(null)
  const [amount, setAmount] = useState('')
  const [fee, setFee] = useState('')
  const [provider, setProvider] = useState<string>('open-collective')
  const [date, setDate] = useState(todayInputValue)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const guest = from === 'guest'
  const amountUsd = Number(amount)
  const amountOk = Number.isFinite(amountUsd) && amountUsd > 0 && amountUsd <= MAX_DONATION_USD
  const feeUsd = parseUsd(fee) ?? 0
  const feeOk = (!fee.trim() || parseUsd(fee) !== undefined) && feeUsd <= amountUsd
  const canSave = (guest || !!picked) && amountOk && feeOk && !busy
  const donorName = guest ? 'a guest' : picked?.name

  const save = async () => {
    if (!guest && !picked) return
    setBusy(true)
    try {
      await api('create-donation', {
        userId: guest ? null : picked?.id,
        amountUsd,
        feeUsd,
        provider: provider === NO_PROVIDER ? null : (provider as DonationProvider),
        // Midday local rather than midnight: a date typed as "today" must not land on yesterday
        // once the API's UTC clock looks at it.
        donatedAt: date ? new Date(`${date}T12:00:00`) : undefined,
        note: note.trim() || null,
      })
      toast.success(`Recorded ${formatDonationAmount(dollarsToCents(amountUsd))} from ${donorName}`)
      setAmount('')
      setFee('')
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

      <AdminField label="From" className="w-full sm:w-96">
        <Select
          value={from}
          onChange={(v) => setFrom(v)}
          options={[
            {value: 'member', label: 'A member'},
            {value: 'guest', label: 'Someone without an account'},
          ]}
        />
      </AdminField>

      {!guest && (
        <div className="w-full sm:w-96">
          <MemberPicker picked={picked} setPicked={setPicked} label="Donor" />
        </div>
      )}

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
        <AdminField
          label="Fee in US dollars"
          help="What the provider kept, from its receipt."
          className="w-full sm:w-48"
        >
          <Input
            className="w-full"
            type="number"
            inputMode="decimal"
            min={0}
            max={MAX_DONATION_USD}
            step="0.01"
            placeholder="0.00"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        </AdminField>
        <AdminField label="Through" className="w-full sm:w-56">
          <Select value={provider} onChange={setProvider} options={providerOptions} />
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
          {!guest && !picked
            ? 'Pick the donor first.'
            : !amountOk
              ? 'Enter a positive dollar amount.'
              : !feeOk
                ? 'The fee is a dollar amount no larger than the gift.'
                : guest
                  ? `The accounts will show ${formatDonationAmount(dollarsToCents(amountUsd - feeUsd))} received, with no name.`
                  : `Their badge will read ${formatDonationAmount(dollarsToCents(amountUsd))} plus anything else from the past year.`}
        </span>
      </Row>
    </Col>
  )
}

function DonationRow({donation: d, onChanged}: {donation: AdminDonation; onChanged: () => void}) {
  const [confirming, setConfirming] = useState(false)
  const [editing, setEditing] = useState(false)
  const who = d.name ?? 'a guest'

  // Rethrows, so `ConfirmModal` stays open for another try after the error toast.
  const remove = async () => {
    try {
      await api('delete-donation', {id: d.id})
      toast.success(`Removed ${formatDonationAmount(d.amountCents)} from ${who}`)
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete that donation')
      throw e
    }
  }

  return (
    <Col className={cn(adminRow, 'gap-3 py-3')}>
      <Row className="items-center gap-4">
        <div className="text-fg-muted w-24 shrink-0 text-small tabular-nums">
          {new Date(d.donatedAt).toLocaleDateString()}
        </div>
        <MemberName name={d.name} username={d.username} note={d.note} />
        <div className="text-right">
          <div className="text-fg font-medium tabular-nums">
            {formatDonationAmount(d.amountCents)}
          </div>
          <div className="text-fg-muted text-caption tabular-nums">
            {providerName(d.provider)}
            {d.feeCents > 0 && `, fee ${formatDonationAmount(d.feeCents)}`}
          </div>
        </div>
        <Button
          color="ghost"
          size="xs"
          onClick={() => setEditing((e) => !e)}
          aria-label="Edit donation"
          aria-expanded={editing}
        >
          <PencilIcon className="size-icon-sm" />
        </Button>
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
          {formatDonationAmount(d.amountCents)} from {who}, recorded for{' '}
          {new Date(d.donatedAt).toLocaleDateString()}. It comes off the accounts
          {d.userId ? ' and their badge' : ''} straight away.
        </ConfirmModal>
      </Row>
      {editing && (
        <EditDonation
          donation={d}
          onSaved={() => {
            setEditing(false)
            onChanged()
          }}
        />
      )}
    </Col>
  )
}

/**
 * Fill in what a row is missing: the provider, the fee, or the member. Attaching a guest gift to a
 * member puts it on their badge and their name on the list, so the same check with the donor
 * applies as when recording one. The amount and the date are not edited: delete and record again.
 */
function EditDonation({donation: d, onSaved}: {donation: AdminDonation; onSaved: () => void}) {
  const [provider, setProvider] = useState<string>(d.provider ?? NO_PROVIDER)
  const [fee, setFee] = useState((d.feeCents / 100).toFixed(2))
  const [member, setMember] = useState<PickedMember | null>(
    d.userId && d.name && d.username
      ? {id: d.userId, name: d.name, username: d.username, avatarUrl: d.avatarUrl}
      : null,
  )
  const [busy, setBusy] = useState(false)

  const feeUsd = parseUsd(fee)
  const feeOk = feeUsd !== undefined && dollarsToCents(feeUsd) <= d.amountCents

  const save = async () => {
    if (feeUsd === undefined) return
    setBusy(true)
    try {
      await api('update-donation', {
        id: d.id,
        feeUsd,
        provider: provider === NO_PROVIDER ? null : (provider as DonationProvider),
        userId: member?.id ?? null,
      })
      toast.success('Saved')
      onSaved()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save that donation')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Col className="gap-4 pl-0 sm:pl-28">
      <Row className="flex-wrap gap-4">
        <AdminField label="Through" className="w-full sm:w-56">
          <Select value={provider} onChange={setProvider} options={providerOptions} />
        </AdminField>
        <AdminField label="Fee in US dollars" className="w-full sm:w-48">
          <Input
            className="w-full"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        </AdminField>
      </Row>
      <div className="w-full sm:w-96">
        <MemberPicker
          picked={member}
          setPicked={setMember}
          label="Member (empty for a gift without an account)"
        />
      </div>
      <Row className="flex-wrap items-center gap-3">
        <Button color="primary" size="sm" disabled={!feeOk || busy} loading={busy} onClick={save}>
          Save changes
        </Button>
        {!feeOk && (
          <span className="text-fg-muted text-small">
            The fee is a dollar amount no larger than the gift.
          </span>
        )}
      </Row>
    </Col>
  )
}
