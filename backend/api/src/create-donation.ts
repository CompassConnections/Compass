import {DONATION_SELECT, DonationQueryRow, toAdminDonation} from 'api/helpers/donations'
import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {dollarsToCents} from 'common/donations'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * Record a donation by hand.
 *
 * Admins only, not mods: this puts a dollar figure on a member's public profile, which is a
 * publishing decision of the same kind as a spotlight. The member keeps the last word through
 * `profiles.donor_badge_hidden`, but the admin page asks them to check with the donor first, because
 * a badge that appears unasked and then has to be found and switched off is a worse experience than
 * one that was expected.
 *
 * `donatedAt` defaults to now; backdating is allowed because the badge window depends on it and
 * receipts are rarely typed in the day they arrive. The future is not: a gift dated next month would
 * show for thirteen months.
 *
 * Since 2026-11-29 the table is also the record of the public accounts (`get-financials`), so a gift
 * may come without a member (`userId` absent or null): it counts in the totals and is on no profile
 * and no list. The provider and its fee are recorded with it; the fee can never exceed the gift.
 */
export const createDonation: APIHandler<'create-donation'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const {userId, amountUsd, feeUsd, provider, donatedAt, note} = props

  const amountCents = dollarsToCents(amountUsd)
  const feeCents = dollarsToCents(feeUsd ?? 0)
  if (amountCents <= 0) throw APIErrors.badRequest('A donation has to be at least one cent')
  if (feeCents > amountCents) throw APIErrors.badRequest('The fee cannot be more than the gift')
  if (donatedAt && donatedAt.getTime() > Date.now()) {
    throw APIErrors.badRequest('A donation cannot be dated in the future')
  }

  const pg = createSupabaseDirectClient()

  return await pg.tx(async (tx) => {
    if (userId) {
      const user = await tx.oneOrNone<{id: string}>(`select id from users where id = $(userId)`, {
        userId,
      })
      if (!user) throw APIErrors.notFound('No such member')
    }

    const inserted = await tx.one<{id: string}>(
      `insert into donations (user_id, amount_cents, fee_cents, provider, donated_at, note, admin_id)
       values ($(userId), $(amountCents), $(feeCents), $(provider), coalesce($(donatedAt), now()),
               $(note), $(adminId))
       returning id`,
      {
        userId: userId || null,
        amountCents,
        feeCents,
        provider: provider ?? null,
        donatedAt: donatedAt ?? null,
        note: note?.trim() || null,
        adminId: auth.uid,
      },
    )

    const row = await tx.one<DonationQueryRow>(`${DONATION_SELECT} where d.id = $(id)`, {
      id: inserted.id,
    })

    return {donation: toAdminDonation(row)}
  })
}
