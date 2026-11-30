import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {fetchEurUsdRate} from 'api/helpers/eur-usd-rate'
import {EXPENSE_COLUMNS, ExpenseQueryRow, toAdminExpense} from 'api/helpers/expenses'
import {dollarsToCents} from 'common/donations'
import {appendNoteLine, eurConversionNote, eurToUsdCents, MAX_EXPENSE_USD} from 'common/financials'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * Record a bill Compass paid, for the public accounts (`get-financials`, `/financials`).
 *
 * Admins only: it is a line of the accounts, published as soon as it is saved. Backdating is the
 * normal case (bills are entered after they arrive); the future is refused, since an expense dated
 * next month would make the accounts claim a cost not paid yet.
 *
 * The accounts are in US dollars. A bill typed in euros is converted here, not in the browser, at the
 * latest European Central Bank reference rate at the moment it is saved (not the rate of the day it
 * was charged, decided 2026-11-30), rounded to the cent. The euros, the rate and the
 * rate's date are appended to the admin note, so the dollar figure can be checked against the
 * receipt without a column of its own. No fallback rate: if the rate cannot be had, nothing is saved.
 */
export const createExpense: APIHandler<'create-expense'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const {label, category, currency, spentOn, note} = props

  // `amountUsd` is the name a tab on the previous release still sends (see the schema).
  if ((props.amount === undefined) === (props.amountUsd === undefined)) {
    throw APIErrors.badRequest('Send the amount once, as `amount`')
  }
  if (props.amountUsd !== undefined && currency !== 'USD') {
    throw APIErrors.badRequest('`amountUsd` is in dollars; send `amount` with the currency')
  }
  const amount = (props.amount ?? props.amountUsd) as number

  const day = new Date(`${spentOn}T00:00:00Z`)
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== spentOn) {
    throw APIErrors.badRequest('Not a calendar day')
  }
  // A day ahead of UTC is still today somewhere.
  if (day.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw APIErrors.badRequest('An expense cannot be dated in the future')
  }

  // After every check on the input, so a typo costs no request to the rate service.
  let amountCents: number
  let storedNote = note?.trim() || null
  if (currency === 'EUR') {
    const rate = await fetchEurUsdRate().catch(() => {
      throw APIErrors.serviceUnavailable(
        'Could not get the euro to dollar rate from the European Central Bank, so the expense was not saved. Try again in a minute, or enter the amount in dollars.',
      )
    })
    amountCents = eurToUsdCents(amount, rate.usdPerEur)
    storedNote = appendNoteLine(storedNote, eurConversionNote(amount, rate.usdPerEur, rate.date))
  } else {
    amountCents = dollarsToCents(amount)
  }
  if (amountCents <= 0) throw APIErrors.badRequest('An expense has to be at least one cent')
  if (amountCents > MAX_EXPENSE_USD * 100) {
    throw APIErrors.badRequest('That is more than any one bill should be; check the amount')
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
      note: storedNote,
      adminId: auth.uid,
    },
  )

  return {expense: toAdminExpense(row)}
}
