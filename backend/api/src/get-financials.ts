import {APIHandler} from 'api/helpers/endpoint'
import {PublicDonor} from 'common/donations'
import {ExpenseCategory, LedgerExpense, LedgerGift, summarizeLedger} from 'common/financials'
import {createSupabaseDirectClient} from 'shared/supabase/init'

type ExpenseRow = {date: string; label: string; category: string; amount_cents: number}
type GiftRow = {date: string; provider: string | null; given_cents: number; received_cents: number}
type DonorRow = {
  name: string
  username: string
  avatar_url: string | null
  total_cents: number | string
  first_year: number
  badge_current: boolean
}

/**
 * The public accounts, for `/financials`, `/donate` and About: every expense, every gift without
 * names, the totals computed from them (`summarizeLedger`), and the supporters.
 *
 * One statement, so the three lists come from the same snapshot and in one round trip; each list
 * is aggregated to JSON in its own subquery.
 *
 * Gifts: every `donations` row, with or without a member, as the day it arrived (UTC), the provider,
 * what the donor gave and what reached Compass (amount minus fee). No name, no note, no id.
 *
 * Supporters: public and CDN-cached, like `get-donor-badge`, and governed by the same switch: a
 * member who took the badge off their profile (`profiles.donor_badge_hidden`) is not on the list
 * either. The setting says so (`web/components/settings/donor-badge-setting.tsx`). Also left out,
 * checked here on every read: banned members, deleted accounts and disabled profiles. A name on the
 * list links to a profile, and those lead nowhere, or somewhere we would not point a visitor to.
 * The amount is the all-time total of what they gave, not the badge's past year (see
 * `PublicDonor`); `badgeCurrent` reads the badge's window (`sumPastYearCents`, `get-donor-badge`).
 * Most recent gift first. A gift without an account has no member, so it is in the totals and not
 * on the list; the pages close the list with one line for those.
 */
export const getFinancials: APIHandler<'get-financials'> = async () => {
  const pg = createSupabaseDirectClient()

  const row = await pg.one<{expenses: ExpenseRow[]; gifts: GiftRow[]; donors: DonorRow[]}>(
    `select
       (select coalesce(json_agg(e order by e.date desc, e.id desc), '[]'::json)
        from (select id, spent_on::text as date, label, category, amount_cents
              from expenses) e) as expenses,
       (select coalesce(json_agg(g order by g.donated_at desc, g.id desc), '[]'::json)
        from (select id, donated_at,
                     (donated_at at time zone 'utc')::date::text as date,
                     provider,
                     amount_cents as given_cents,
                     amount_cents - fee_cents as received_cents
              from donations) g) as gifts,
       (select coalesce(json_agg(s order by s.last_donated_at desc, s.username), '[]'::json)
        from (select u.name, u.username, u.avatar_url,
                     sum(d.amount_cents) as total_cents,
                     extract(year from min(d.donated_at) at time zone 'utc')::int as first_year,
                     max(d.donated_at) as last_donated_at,
                     bool_or(d.donated_at > now() - interval '365 days') as badge_current
              from donations d
                       join users u on u.id = d.user_id
                       join profiles p on p.user_id = d.user_id
              where not p.donor_badge_hidden
                and not coalesce(p.disabled, false)
                and not coalesce(u.is_banned_from_posting, false)
                and (u.data ->> 'userDeleted' is null or u.data ->> 'userDeleted' != 'true')
              group by u.id, u.name, u.username, u.avatar_url) s) as donors`,
  )

  const expenses: LedgerExpense[] = row.expenses.map((e) => ({
    date: e.date,
    label: e.label,
    category: e.category as ExpenseCategory,
    amountCents: Number(e.amount_cents),
  }))
  const gifts: LedgerGift[] = row.gifts.map((g) => ({
    date: g.date,
    provider: g.provider,
    givenCents: Number(g.given_cents),
    receivedCents: Number(g.received_cents),
  }))
  const donors: PublicDonor[] = row.donors.map((d) => ({
    name: d.name,
    username: d.username,
    avatarUrl: d.avatar_url,
    totalCents: Number(d.total_cents),
    firstYear: Number(d.first_year),
    badgeCurrent: !!d.badge_current,
  }))

  return {summary: summarizeLedger(expenses, gifts), expenses, gifts, donors}
}
