import {DONATION_SELECT, DonationQueryRow, toAdminDonation} from 'api/helpers/donations'
import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {dollarsToCents} from 'common/donations'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * Complete a recorded gift: its provider, the fee the provider kept, and the member it came from.
 *
 * The member is what lets a guest gift reach a profile later: the donor writes in with their
 * username (`/donate`, "Want it on your profile?") and an admin attaches the row to their account,
 * which puts the badge on their profile and their name on the list. `userId: null` detaches it
 * again. Each field is changed only when it is sent.
 *
 * The amount and the date are not editable here: a mistyped amount is deleted and entered again, so
 * every figure on the public accounts was typed once, by the admin the row remembers.
 */
export const updateDonation: APIHandler<'update-donation'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const {id, userId, feeUsd, provider} = props
  const pg = createSupabaseDirectClient()

  return await pg.tx(async (tx) => {
    const current = await tx.oneOrNone<{amount_cents: number}>(
      `select amount_cents from donations where id = $(id)`,
      {id},
    )
    if (!current) throw APIErrors.notFound('No such donation')

    const feeCents = feeUsd === undefined ? null : dollarsToCents(feeUsd)
    if (feeCents !== null && feeCents > current.amount_cents) {
      throw APIErrors.badRequest('The fee cannot be more than the gift')
    }

    if (userId) {
      const user = await tx.oneOrNone<{id: string}>(`select id from users where id = $(userId)`, {
        userId,
      })
      if (!user) throw APIErrors.notFound('No such member')
    }

    await tx.none(
      `update donations
       set user_id   = case when $(setUser) then $(userId) else user_id end,
           provider  = case when $(setProvider) then $(provider) else provider end,
           fee_cents = coalesce($(feeCents), fee_cents)
       where id = $(id)`,
      {
        id,
        setUser: userId !== undefined,
        userId: userId ?? null,
        setProvider: provider !== undefined,
        provider: provider ?? null,
        feeCents,
      },
    )

    const row = await tx.one<DonationQueryRow>(`${DONATION_SELECT} where d.id = $(id)`, {id})
    return {donation: toAdminDonation(row)}
  })
}
