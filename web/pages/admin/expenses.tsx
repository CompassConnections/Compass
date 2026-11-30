import {TrashIcon} from '@heroicons/react/24/outline'
import {
  AdminExpense,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseCurrency,
  formatUsdCents,
  MAX_EXPENSE_LABEL_LENGTH,
  MAX_EXPENSE_NOTE_LENGTH,
  MAX_EXPENSE_USD,
} from 'common/financials'
import {IS_LOCAL} from 'common/hosting/constants'
import {sumBy} from 'lodash'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {
  AdminField,
  adminList,
  AdminNotAuthorized,
  AdminPage,
  adminRow,
  AdminSection,
} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {fieldCol, fieldLabel} from 'web/components/widgets/form-field'
import {itemTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {Select} from 'web/components/widgets/select'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

/** The categories as the admin reads them; the public page translates its own. */
const CATEGORY_NAMES: Record<ExpenseCategory, string> = {
  'api-hosting': 'Hosting (Google Cloud, Vercel)',
  database: 'Database (Supabase)',
  'app-stores': 'App store accounts (Apple, Google Play)',
  'location-data': 'Location data (GeoDB)',
  domain: 'Domain name',
}

const usd = (cents: number) => formatUsdCents(cents, 'en')

/**
 * The expense half of the public accounts (`get-financials`, `/financials`); the gifts are at
 * `/admin/donations`.
 *
 * Admins only (see `throwErrorIfNotAdmin`). Each bill is typed in from its receipt: the day it was
 * charged, the receipt's own words, what it paid for, the amount. A row is public as soon as it is
 * saved. Deleting is for typos.
 *
 * The amount is typed in dollars or in euros, as the receipt has it. Euros are converted by the API
 * (`create-expense`) at the latest ECB rate, so the stored figure does not depend on the browser; the
 * row's note keeps the euros and the rate, and the toast says the dollar figure that was saved.
 */
export default function AdminExpenses() {
  const isAdmin = useAdmin()
  const {data, refresh} = useAPIGetter('get-expenses-admin', {})

  if (!(isAdmin || IS_LOCAL)) return <AdminNotAuthorized />

  const expenses = data?.expenses ?? []

  return (
    <AdminPage
      title="Expenses"
      meta={`${expenses.length} recorded, ${usd(sumBy(expenses, 'amountCents'))} in all`}
      intro={
        <>
          Every bill Compass pays, for the accounts on /financials. A row is public as soon as it is
          saved, with its date, its label and its amount, so type the label as the receipt says it.
          Gifts are recorded under Donations.
        </>
      }
      onRefresh={refresh}
    >
      <RecordExpense onCreated={refresh} />

      <AdminSection
        title="Every expense"
        count={expenses.length}
        note="Newest first. Deleting is for typos; it comes off the public accounts straight away."
      >
        {expenses.length === 0 ? (
          <div className="text-fg-muted text-small">No expenses recorded yet.</div>
        ) : (
          <div className={adminList}>
            {expenses.map((e) => (
              <ExpenseRow key={e.id} expense={e} onChanged={refresh} />
            ))}
          </div>
        )}
      </AdminSection>
    </AdminPage>
  )
}

/** Today as the `<input type="date">` wants it, in the admin's own timezone. */
const todayInputValue = () => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function RecordExpense({onCreated}: {onCreated: () => void}) {
  const [label, setLabel] = useState('')
  const [category, setCategory] = useState<ExpenseCategory>('api-hosting')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState<ExpenseCurrency>('USD')
  const [date, setDate] = useState(todayInputValue)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const amountValue = Number(amount)
  // The same ceiling in either currency: it catches a typo, it is not a policy.
  const amountOk = Number.isFinite(amountValue) && amountValue > 0 && amountValue <= MAX_EXPENSE_USD
  const canSave = !!label.trim() && amountOk && !!date && !busy

  const save = async () => {
    setBusy(true)
    try {
      const {expense} = await api('create-expense', {
        label: label.trim(),
        category,
        amount: amountValue,
        currency,
        // The day as typed: a calendar day, so no time zone can move it.
        spentOn: date,
        note: note.trim() || null,
      })
      // The dollar figure the API stored, which for euros is the converted one.
      toast.success(
        currency === 'EUR'
          ? `Recorded ${usd(expense.amountCents)} (${amountValue.toFixed(2)} EUR) for ${expense.label}`
          : `Recorded ${usd(expense.amountCents)} for ${expense.label}`,
      )
      setLabel('')
      setAmount('')
      setNote('')
      onCreated()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not record that expense')
    } finally {
      setBusy(false)
    }
  }

  return (
    // A form standing alone on the page, so it is the one card here.
    <Col className="bg-surface border-line gap-5 rounded-card border p-5 sm:p-6">
      <h2 className={itemTitle}>Record an expense</h2>

      <AdminField label="Label, as on the receipt" help="For example “Supabase database 1 month”.">
        <Input
          className="w-full"
          maxLength={MAX_EXPENSE_LABEL_LENGTH}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </AdminField>
      <Row className="flex-wrap gap-4">
        <AdminField label="Paid for" className="w-full sm:w-80">
          <Select
            value={category}
            onChange={setCategory}
            options={EXPENSE_CATEGORIES.map((c) => ({value: c, label: CATEGORY_NAMES[c]}))}
          />
        </AdminField>
        <AdminField
          label={currency === 'EUR' ? 'Amount in euros' : 'Amount in US dollars'}
          className="w-full sm:w-48"
        >
          <Input
            className="w-full"
            type="number"
            inputMode="decimal"
            min={0.01}
            max={MAX_EXPENSE_USD}
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </AdminField>
        {/* Its own column rather than inside the amount's `AdminField`: that is a `<label>`, which
            would hand every click on a pill to the amount input. `min-h-12` centres the 36px pills
            on the 48px fields beside them. */}
        <Col className={cn(fieldCol, 'w-auto')}>
          <span className={fieldLabel}>Currency</span>
          <ChoicesToggleGroup
            className="min-h-12 items-center"
            currentChoice={currency}
            choicesMap={{USD: 'USD', EUR: 'EUR'} satisfies Record<string, ExpenseCurrency>}
            setChoice={(c) => c && setCurrency(c)}
            allowDeselect={false}
          />
        </Col>
        <AdminField label="Date charged" className="w-full sm:w-48">
          <Input
            className="w-full"
            type="date"
            max={todayInputValue()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </AdminField>
      </Row>
      <AdminField label="Note (optional)" help="For admins only.">
        <Input
          className="w-full"
          maxLength={MAX_EXPENSE_NOTE_LENGTH}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </AdminField>
      <Row className="flex-wrap items-center gap-3">
        <Button color="primary" size="sm" disabled={!canSave} loading={busy} onClick={save}>
          Save expense
        </Button>
        <span className="text-fg-muted text-small">
          {!label.trim()
            ? 'Type the label first.'
            : !amountOk
              ? currency === 'EUR'
                ? 'Enter a positive amount in euros.'
                : 'Enter a positive amount in dollars.'
              : currency === 'EUR'
                ? 'It is converted to dollars at the latest ECB rate and shows on /financials as soon as it is saved.'
                : 'It shows on /financials as soon as it is saved.'}
        </span>
      </Row>
    </Col>
  )
}

function ExpenseRow({expense: e, onChanged}: {expense: AdminExpense; onChanged: () => void}) {
  const [confirming, setConfirming] = useState(false)

  // Rethrows, so `ConfirmModal` stays open for another try after the error toast.
  const remove = async () => {
    try {
      await api('delete-expense', {id: e.id})
      toast.success(`Removed ${usd(e.amountCents)} for ${e.label}`)
      onChanged()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete that expense')
      throw err
    }
  }

  return (
    <Row className={cn(adminRow, 'items-center gap-4 py-3')}>
      <div className="text-fg-muted w-24 shrink-0 text-small tabular-nums">{e.date}</div>
      <div className="min-w-0 flex-1">
        <div className="text-fg truncate">{e.label}</div>
        <div className="text-fg-muted truncate text-small">
          {CATEGORY_NAMES[e.category] ?? e.category}
          {e.note ? `. ${e.note}` : ''}
        </div>
      </div>
      <div className="text-fg font-medium tabular-nums">{usd(e.amountCents)}</div>
      <Button
        color="ghost"
        size="xs"
        onClick={() => setConfirming(true)}
        aria-label="Delete expense"
      >
        <TrashIcon className="size-icon-sm" />
      </Button>
      <ConfirmModal
        open={confirming}
        setOpen={setConfirming}
        title="Delete this expense?"
        confirmLabel="Delete"
        tone="danger"
        onConfirm={remove}
      >
        {usd(e.amountCents)} for {e.label}, charged on {e.date}. It comes off the public accounts
        straight away.
      </ConfirmModal>
    </Row>
  )
}
