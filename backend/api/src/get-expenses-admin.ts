import {APIHandler} from 'api/helpers/endpoint'
import {EXPENSE_SELECT, ExpenseQueryRow, toAdminExpense} from 'api/helpers/expenses'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/** Every expense, newest first, for /admin/expenses. A few rows a month, so no limit. */
export const getExpensesAdmin: APIHandler<'get-expenses-admin'> = async (_props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()

  const rows = await pg.manyOrNone<ExpenseQueryRow>(
    `${EXPENSE_SELECT}
     order by spent_on desc, id desc`,
  )

  return {expenses: rows.map(toAdminExpense)}
}
