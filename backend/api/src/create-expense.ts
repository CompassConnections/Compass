import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {EXPENSE_COLUMNS, ExpenseQueryRow, toAdminExpense} from 'api/helpers/expenses'
import {dollarsToCents} from 'common/donations'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * Record a bill Compass paid, for the public accounts (`get-financials`, `/financials`).
 *
 * Admins only: it is a line of the accounts, published as soon as it is saved. Backdating is the
 * normal case (bills are entered after they arrive); the future is refused, since an expense dated
 * next month would make the accounts claim a cost not paid yet.
 */
export const createExpense: APIHandler<'create-expense'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const {label, category, amountUsd, spentOn, note} = props

  const amountCents = dollarsToCents(amountUsd)
  if (amountCents <= 0) throw APIErrors.badRequest('An expense has to be at least one cent')
  const day = new Date(`${spentOn}T00:00:00Z`)
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== spentOn) {
    throw APIErrors.badRequest('Not a calendar day')
  }
  // A day ahead of UTC is still today somewhere.
  if (day.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw APIErrors.badRequest('An expense cannot be dated in the future')
  }

  const pg = createSupabaseDirectClient()

  const row = await pg.one<ExpenseQueryRow>(
    // `returning` rather than a select after the insert: a select in the same statement would not
    // see the new row. The columns are `EXPENSE_COLUMNS`, so the row reads as the admin list does.
    `insert into expenses (spent_on, label, category, amount_cents, note, admin_id)
     values ($(spentOn)::date, $(label), $(category), $(amountCents), $(note), $(adminId))
     returning ${EXPENSE_COLUMNS}`,
    {
      spentOn,
      label: label.trim(),
      category,
      amountCents,
      note: note?.trim() || null,
      adminId: auth.uid,
    },
  )

  return {expense: toAdminExpense(row)}
}
