import {AdminDonation, DonationProvider} from 'common/donations'

/** A `donations` row joined to its donor on `users`. The donor fields are null for a guest gift. */
export type DonationQueryRow = {
  id: string
  user_id: string | null
  name: string | null
  username: string | null
  avatar_url: string | null
  amount_cents: number
  fee_cents: number
  provider: string | null
  donated_at: string
  note: string | null
  admin_id: string | null
  created_time: string
}

/**
 * The join every admin read uses. `users.data` holds the display fields; the ids and amounts are
 * columns. Qualified throughout because both tables have `id`. A left join: a gift made without an
 * account has no `user_id` (since 2026-11-29) and must still be listed.
 */
export const DONATION_SELECT = `
  select d.id, d.user_id, u.name, u.username, u.data->>'avatarUrl' as avatar_url,
         d.amount_cents, d.fee_cents, d.provider, d.donated_at, d.note, d.admin_id, d.created_time
  from donations d
  left join users u on u.id = d.user_id`

export const toAdminDonation = (row: DonationQueryRow): AdminDonation => ({
  id: Number(row.id),
  userId: row.user_id,
  name: row.name,
  username: row.username,
  avatarUrl: row.avatar_url,
  amountCents: row.amount_cents,
  feeCents: row.fee_cents ?? 0,
  provider: (row.provider as DonationProvider | null) ?? null,
  donatedAt: new Date(row.donated_at).toISOString(),
  note: row.note,
  adminId: row.admin_id,
  createdTime: new Date(row.created_time).toISOString(),
})
