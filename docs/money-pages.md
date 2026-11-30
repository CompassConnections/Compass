# The three money pages

`/financials`, `/contribute` ("Support Compass", where `/support` redirects) and `/donate`: what each one
holds, where its figures come from, how the accounts are kept, and the decisions behind them. Planned and
built on 2026-11-29. Roles as [`page-roles.md`](page-roles.md) gives them:

| Page          | Job                                           | Reader                                |
| ------------- | --------------------------------------------- | ------------------------------------- |
| `/financials` | The accounts, line by line                    | A sceptic checking "no hidden money"  |
| `/donate`     | The page to give money: one decision, one act | Someone who has already decided       |
| `/contribute` | How to help, with money or with work          | Someone willing who does not know how |

## What was wrong before

1. **The figures had drifted.** A hand-typed `FINANCIALS` constant said $241.70 donated; the spreadsheet
   said $270.70 (two Open Collective gifts were missing).
2. **`/financials` was not line by line.** One expense line carried the whole bill, three lines said $0,
   and the real breakdown was in a Google Sheet.
3. **`/contribute` contradicted `/financials`.** It said a gift covers "hosting, development, and community
   growth"; `/financials` said all of it goes to infrastructure.
4. **Two pages listed ways to pay, differently.** `/contribute` listed six providers, `/donate` had one
   button.
5. **The legal fact was on the wrong page.** "Goes to the founder personally, no tax receipt" was on
   `/contribute` and missing from `/donate`, where the money changes hands.
6. **Nobody was thanked.** No donors, no contributors, no mention of what Compass gets for free.
7. **A gift could not reach a profile on its own,** and no page told a donor how to ask.

## No amount in the code

Decided 2026-11-29 (Martin: "No hardcoded money, gift/donation/expenses"). No amount of money spent or
received is typed in application code, constants, markdown or translations. The rows live in Postgres and
the pages read them through the API. The one place real amounts are written is the SQL of the migration
that created `expenses`, which inserted the bills from 2025-08-11 to 2026-10-01 from the spreadsheet. Standing
commitments that are not figures of the accounts ("less than $100 a month" on About) are not covered by this.

The spreadsheet stays linked from `/financials` only for its cost projections by number of members.

## Schema

Migration `supabase/migrations/20261129234358_expenses_and_guest_gifts.sql`. Both tables have row level
security on and nothing granted to `anon` or `authenticated`: the browser's Supabase client is anon-only, so
anything it could read would be public. Only the API reads them.

- **`expenses`**: `spent_on` (date), `label` (the receipt's words), `category` (one of `api-hosting`,
  `database`, `app-stores`, `location-data`, `domain`, checked by the table and mirrored by
  `EXPENSE_CATEGORIES`), `amount_cents` (> 0, always US cents), `note`, `admin_id`, `created_time`.
  `api-hosting` is every hosting bill, the API's (Google Cloud) and the website's (Vercel): decided
  2026-11-30, when the Vercel bills started, to bundle them rather than add a category, so no migration.
  The key kept its old name; only its labels changed ("Hosting (Google Cloud, Vercel)", "Hosting" in the
  ledger's category column, under the new translation keys `financials.category.api_hosting.v2` and
  `financials.category_short.api_hosting.v2`). The table by category therefore shows Google Cloud and
  Vercel as one row; the line-by-line ledger still tells them apart by each row's receipt label.
- **`donations`**, which already held the gifts tied to a member for the supporter badge, now holds every
  gift: `user_id` is nullable (a gift made without an account), and `provider` (text, one of
  `DONATION_PROVIDERS`) and `fee_cents` (not null, default 0, never more than the amount) are new.
  `amount_cents` stays what the donor gave, which the badge and the supporter list read unchanged; what
  reached Compass is `amount_cents - fee_cents`.

**When a donor deletes their account** (decided 2026-11-29), their gifts stay in the accounts, anonymous:
the foreign key sets `user_id` to null (it was `on delete cascade`, which made the public totals shrink
after the fact), and a `before delete` trigger on `users` (`forget_deleted_donor`) clears the admin `note`,
which may name the donor. In the database, so it holds on every path that deletes a `users` row (the account
deletion, a failed sign-up rolled back in `create-user-and-profile`, maintenance scripts). The amount, fee,
provider and date remain, as a gift without an account; the donor leaves the list of supporters with the
account. Deleting an admin's account sets `admin_id` to null on both tables and removes no row.

The readers of `donations` and a null `user_id`: the admin read (`DONATION_SELECT`) is a left join, and
`AdminDonation` has nullable member fields. `get-donor-badge` and the badge subquery of `get-profiles` filter
on a given `user_id`, so a guest row never matches. The supporter list joins `users`, so a guest row is not on
it.

## Code

- `common/src/financials.ts`: the row types (`LedgerExpense`, `LedgerGift`, `AdminExpense`), the categories,
  and `summarizeLedger(expenses, gifts)`, a pure function that computes spent, given, fees, received, shortfall,
  the number of gifts, spent per category, per year and per category and year, the monthly average, and the
  latest expense and latest gift dates. Also `formatUsdCents`, `formatWholeUsd` and `formatLedgerDate`.
- `common/src/donations.ts`: `DONATION_PROVIDERS` and their names, `PublicDonor`, `AdminDonation`.
- **`get-financials`** (`backend/api/src/get-financials.ts`): public, rate-limited, CDN-cached for five
  minutes. One statement returns every expense, every gift without names (date, provider, given,
  received), and the supporters; the handler adds the summary. It replaced the `get-donors` endpoint
  planned first: one request for everything the pages draw, as the repository's rule asks.
- Admin only (`throwErrorIfNotAdmin`): `create-donation` (with or without a member, with provider and fee),
  `update-donation` (provider, fee, and the member, to attach a guest gift to an account later),
  `delete-donation`, `get-donations-admin`, `create-expense`, `delete-expense`, `get-expenses-admin`.
  `create-expense` takes the `amount` and a `currency`, `USD` (the default) or `EUR`; it also still takes
  `amountUsd`, the amount's name before API 1.103.0, from a tab on the previous release. It converts
  euros itself (below).
- `web/hooks/use-financials.ts`: the one browser read, shared by every component of a page.

Definitions:

- **Monthly average**: spent divided by the calendar months the expenses span, first and last month
  included. The pages round it to the dollar.
- **Last expense, last gift**: shown apart (decided 2026-11-29), so a recent gift cannot make the expenses
  look up to date.

## How Martin records the accounts

- **An expense**: `/admin/expenses` (linked from `/admin`). The day it was charged, the label as the
  receipt says it, what it paid for, the amount and its currency (US dollars or euros, as on the receipt), an
  optional note for admins. It is public as soon as it is saved. Deleting is for typos.
- **A bill in euros** (since 2026-11-30): pick EUR beside the amount. The accounts stay in dollars, so
  `create-expense` converts it on the server, at the latest European Central Bank reference rate at the moment
  it is saved (the rate published that working day or the last one before it, not the rate of the day
  charged), and rounds to the cent. The rate comes from Frankfurter
  (`https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD`, free, no key; the request carries only the
  two currencies), fetched with a 5-second timeout (`backend/api/src/helpers/eur-usd-rate.ts`). There is no
  fallback rate and none is typed in the code: if the rate cannot be fetched or is not a positive number, the
  form shows the error (try again, or enter the amount in dollars) and nothing is saved. With no column for
  it, the conversion is kept in the admin note, after whatever was typed there: "Entered as 12.00 EUR at
  1.0834 USD per EUR (ECB, 2026-11-28)". The toast after saving and the row in the list show the dollar
  figure that was stored. The public pages show only dollars. The conversion and the note line are
  `eurToUsdCents` and `eurConversionNote` in `common/src/financials.ts`.
- **A gift**: `/admin/donations`. Pick "A member" (then the member) or "Someone without an account", type the
  amount, the fee from the provider's receipt, the provider and the date. A member's gift puts the badge on
  their profile and their name on the list at once, so check with them first. An existing row's pencil
  opens its provider, fee and member: that is how a guest gift is attached to the member who made it, when
  they write in with their username, and how the gifts recorded before 2026-11-29 get their provider and fee.

## Reading the figures without a fallback

The pages are static (the apps are a static export) and read `get-financials` in the browser, like the member
numbers on About. While the request is in flight, or if it fails, no figure is shown and no sentence has a
hole: About's first paragraph and the intro of `/donate` have a wording without figures, the monthly line
and the chart are left out, and `/financials` is its prose alone, with one line saying the figures could not be
loaded if the request failed.

## The supporter list

- Part of `get-financials`. Members with at least one recorded gift, minus those who hid it
  (`donor_badge_hidden`), banned members, deleted accounts and disabled profiles. Name, username, avatar,
  the all-time total, the year of the first gift, and whether the badge shows now.
- **All-time total** (decided 2026-11-29), since the page is the accounts since creation and a lapsed donor
  still gets a figure. The profile badge keeps the past-year total. Most recent gift first.
- **Consent.** One switch, `donor_badge_hidden`, for the badge and the list. The setting
  (`web/components/settings/donor-badge-setting.tsx`) says it covers both.
- **Guests and private donors** get one closing line without a count. With no member listed, the line says
  that everyone so far gave that way. On a failed request there is no line at all.
- `SupporterList` (`web/components/financials/supporter-list.tsx`): `full` on `/financials` at the fixed
  anchor `#supporters`; `recent` on `/donate`, the six most recent, linking there.

## `/financials`

`web/pages/financials.tsx`; prose only in `web/public/md/{,fr/,de/}financials.md`.

- Under the title: the last expense and the last gift. Under the intro: spent, received, and what the founder
  paid.
- **Expenses**: the record so far (every dollar to hosting and infrastructure; nothing on development,
  marketing or private costs), the monthly average, the table by category and year, then every expense, one row
  each. The link to the cost projections.
- **Funding**: given, kept by the providers, received in N gifts; every gift, one row each, without names;
  then the supporters.
- **Balance**: spent, received, "Shortfall, paid by the founder", and who holds the accounts until Compass is a
  registered association.
- **What Compass gets for free**: Resend's free plan, and all the work.
- The figures are components placed after their section by `GuidePage`'s `after` slot (and `afterLede`).
  The page finds the sections by position, so the three locale files keep the same four sections in the same
  order; `web/tests/unit/financials-doc.test.ts` checks that, and that no locale types a figure.

## `/donate`

`web/pages/donate.tsx`.

- One primary button, Open Collective (it publishes the money).
- The costs so far and the share donations covered, and "A month of Compass costs about $N", from the API.
- **Other ways to pay**, one line: PayPal and GitHub Sponsors.
- **Where your gift goes**: the founder personally, no tax receipt (moved from `/contribute`), and that so far
  every dollar paid for hosting and infrastructure.
- **Want it on your profile?**: send your username (email from the address you gave with, or a message to an
  admin) and the badge and the listing follow; optional, switched off in settings.
- A row of recent supporters linking to `/financials#supporters`.

## `/contribute`

`web/pages/contribute.tsx`, text in `web/public/md/{,fr/,de/}contribute.md`.

- The money half is two sentences linking to `/donate` and `/financials`. No provider list.
- The claim (decided 2026-11-29): so far every dollar went to hosting and infrastructure; a gift may also fund
  community growth (outreach) later. Development and moderation stay volunteer work. `/financials` states it as
  the record so far, not as a promise.
- Work half: the four ways, and the ClickUp access procedure in one sentence.
- **Acknowledgements**: supporters (link), code contributors (GitHub contributors page), and a line saying
  translations are welcome with a link to the task list (no translator is credited by name: decided
  2026-11-29). The English page is the source: the Vercel and Firebase lines of `/financials` and the
  manifold.love line here were cut from it on 2026-11-30, and the translations follow.

## Also touched

- `page-roles.md`: the source of "spent, donated" is `get-financials`; rows for what money pays for, the legal
  status and the ways to pay.
- README: the to-do is ticked, and "The accounts are public" points at `get-financials`.
- `docs/database-schema.md` (donations, expenses), `docs/app-store-listing.md` (what `/contribute` offers).
- `.github/FUNDING.yml`: GitHub Sponsors, Open Collective and PayPal (under `custom`); Patreon, Ko-fi and
  Liberapay emptied.
- Translations: the reworded setting and the three pages, in French and German.
- The short links (`/paypal`, `/kofi`, `/liberapay`, `/patreon`, `/opencollective`) and their constants stay,
  so old mail still lands.
- The footer: "Contribute" (to `/contribute`) beside "Donate" in the Community column. Not the page's title,
  "Support Compass", which would read as help beside the "Support & safety" column.
- Dev data: `tests/e2e/utils/seed-money.ts`, run by `yarn dev:db:seed` and the local seed, inserts a dozen
  made-up gifts covering each case the pages draw (guests with fees, a current badge, a lapsed one, two gifts
  from one member, a member who hid the badge). No expenses: the migration inserts the real bills wherever it
  runs. To seed only these gifts, without the rest of the seed: `./scripts/dev_db_seed.sh seed-money-only.ts`
  (dev) or `./scripts/seed.sh seed-money-only.ts` (the local stack).

## Decisions

1. **The accounts are in the database** (2026-11-29), replacing first the spreadsheet and then, the same day,
   a ledger file in the repository. No amount is typed in the code.
2. **Which providers stay.** Open Collective is the button; PayPal and GitHub Sponsors are "other ways to pay";
   Liberapay, Ko-fi and Patreon are dropped from the pages' lists.
3. **One switch** for badge and public list.
4. **Names with amounts** on the list, as the all-time total.
5. **Acknowledgements on `/contribute`** rather than `/financials`.
6. **No translator credited by name**; one line says translations are welcome.
7. **The last expense and the last gift are dated apart.**
8. **A deleted donor's gift stays, anonymous**, and its admin note is cleared.

## To do after deploy

- Enter the seven gifts received so far at `/admin/donations`, or complete the ones production already holds
  as member rows with their provider and fee.
- Add the expense rows after 2026-10-01 at `/admin/expenses`.
- Ask the existing donors before the list of supporters goes live.
