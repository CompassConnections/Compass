import {AdminExpense, ExpenseCategory} from 'common/financials'

/** An `expenses` row as the admin reads it. */
export type ExpenseQueryRow = {
  id: string
  spent_on: string
  label: string
  category: string
  amount_cents: number
  note: string | null
  admin_id: string | null
  created_time: string
}

/**
 * `spent_on` is a `date`; it is sent as text so pg-promise does not turn it into a JavaScript `Date`
 * at local midnight, which would move it a day in a timezone west of UTC.
 */
export const EXPENSE_COLUMNS =
  'id, spent_on::text as spent_on, label, category, amount_cents, note, admin_id, created_time'

export const EXPENSE_SELECT = `select ${EXPENSE_COLUMNS} from expenses`

export const toAdminExpense = (row: ExpenseQueryRow): AdminExpense => ({
  id: Number(row.id),
  date: row.spent_on,
  label: row.label,
  category: row.category as ExpenseCategory,
  amountCents: row.amount_cents,
  note: row.note,
  adminId: row.admin_id,
  createdTime: new Date(row.created_time).toISOString(),
})
