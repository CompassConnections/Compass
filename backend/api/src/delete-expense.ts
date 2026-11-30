import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/** Undo for a mistyped expense. A hard delete: nothing is downstream of an expense but the totals. */
export const deleteExpense: APIHandler<'delete-expense'> = async ({id}, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()

  const deleted = await pg.result(`delete from expenses where id = $(id)`, {id}, (r) => r.rowCount)
  if (!deleted) throw APIErrors.notFound('No such expense')

  return {success: true}
}
