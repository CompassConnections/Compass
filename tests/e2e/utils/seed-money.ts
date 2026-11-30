import {createSupabaseDirectClient} from 'shared/supabase/init'

import {showcaseUserId} from './seed-showcase'

/**
 * Seeds gifts, so `/financials`, `/donate`, About and `/admin/donations` have the accounts to draw
 * when a seeded database is checked by eye.
 *
 * Made up, but shaped like the real thing (Martin, 2026-11-29: "visualize on realist data"): a
 * dozen gifts from August 2025 to November 2026, mostly $5 to $50 with two near $100, through the
 * three providers `/donate` offers, with fees in their real range (about 3% on GitHub Sponsors and
 * PayPal, up to 15% on a small Open Collective gift), and about half from people without an
 * account. Received comes to about half of what the expenses add up to, as it does in reality.
 * They are not the real gifts: those are entered by hand at /admin/donations.
 *
 * Every case the pages draw is in the set:
 *  - guest gifts, with a provider and a fee: in the totals, on no list;
 *  - a member whose last gift is inside the past year, so the badge shows and the list has a heart;
 *  - a member whose only gift is more than a year old: on the list, no badge;
 *  - a member with two gifts, so the list's all-time total differs from either row;
 *  - a member who hid the badge (`donor_badge_hidden`), so they stay off the list.
 *
 * No expenses: the migration that creates `expenses` inserts the real bills wherever it runs
 * (supabase/migrations/*_expenses_and_guest_gifts.sql), the local stack included.
 *
 * Idempotent: the rows carry `SEED_NOTE`, and the section skips if any row does. Gifts already in
 * the table (Martin's, on dev) are left alone and add to the totals.
 */

const SEED_NOTE = 'Dev seed: made-up gift'

type SeedGift = {
  date: string
  provider: 'open-collective' | 'paypal' | 'github-sponsors'
  /** What the donor gave, and what the provider kept, in dollars. */
  usd: number
  feeUsd: number
  /** A showcase persona, or undefined for a gift without an account. */
  by?: string
}

/** The member who gave and hid it: on no list, whatever they gave. */
const HIDDEN = 'joonpark'

const GIFTS: SeedGift[] = [
  {date: '2025-08-30', provider: 'open-collective', usd: 15, feeUsd: 1.95},
  // Older than a year: on the list, no badge.
  {date: '2025-09-14', provider: 'paypal', usd: 25, feeUsd: 1.36, by: 'priyaraman'},
  {date: '2025-11-02', provider: 'open-collective', usd: 10, feeUsd: 1.45},
  // The first of two gifts from the same member.
  {date: '2025-12-24', provider: 'paypal', usd: 50, feeUsd: 2.24, by: 'davidhirsch'},
  {date: '2026-01-19', provider: 'github-sponsors', usd: 5, feeUsd: 0.15},
  {date: '2026-02-27', provider: 'open-collective', usd: 20, feeUsd: 2.38, by: HIDDEN},
  {date: '2026-04-08', provider: 'paypal', usd: 100, feeUsd: 3.98},
  {date: '2026-05-16', provider: 'github-sponsors', usd: 10, feeUsd: 0.3, by: 'sofiacosta'},
  {date: '2026-06-30', provider: 'open-collective', usd: 25, feeUsd: 2.75},
  {date: '2026-08-11', provider: 'paypal', usd: 30, feeUsd: 1.54, by: 'davidhirsch'},
  {date: '2026-09-22', provider: 'open-collective', usd: 15, feeUsd: 1.95, by: 'mayaokonkwo'},
  {date: '2026-10-18', provider: 'paypal', usd: 90, feeUsd: 3.63},
  // Inside the past year: the badge shows.
  {date: '2026-11-09', provider: 'open-collective', usd: 10, feeUsd: 1.45, by: 'marcusadeyemi'},
]

const cents = (usd: number) => Math.round(usd * 100)

export async function seedMoney() {
  const pg = createSupabaseDirectClient()

  const existing = await pg.one<{count: number}>(
    `select count(*)::int as count from donations where note = $1`,
    [SEED_NOTE],
  )
  if (existing.count > 0) {
    console.log('[money] seeded gifts already present, skipping')
    return
  }

  const members = await pg.manyOrNone<{id: string}>(`select id from users where id = any($1)`, [
    GIFTS.flatMap((g) => (g.by ? [showcaseUserId(g.by)] : [])),
  ])
  const present = new Set(members.map((m) => m.id))

  let inserted = 0
  for (const g of GIFTS) {
    const userId = g.by ? showcaseUserId(g.by) : null
    if (userId && !present.has(userId)) {
      console.warn(`[money] ${g.by} does not exist; skipping their gift of ${g.date}`)
      continue
    }
    // Midday UTC, so the day is the same in every timezone the pages are read in.
    await pg.none(
      `insert into donations (user_id, amount_cents, fee_cents, provider, donated_at, note)
       values ($1, $2, $3, $4, ($5::date + time '12:00') at time zone 'utc', $6)`,
      [userId, cents(g.usd), cents(g.feeUsd), g.provider, g.date, SEED_NOTE],
    )
    inserted++
  }

  await pg.none(`update profiles set donor_badge_hidden = true where user_id = $1`, [
    showcaseUserId(HIDDEN),
  ])

  console.log(`[money] ${inserted} gifts, ${HIDDEN} has the badge hidden`)
}
