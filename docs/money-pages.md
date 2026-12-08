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
hole: About's first paragraph has a wording without figures, the intro of `/donate` names none, the funding
bar, the monthly line, the row of supporters and the chart are left out, and `/financials` is its prose
alone, with one line saying the figures could not be loaded if the request failed.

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
- `SupporterList` (`web/components/financials/supporter-list.tsx`): `full` on `/financials`, in the
  Supporters section at the fixed anchor `#supporters`, with one line saying the heart marks a gift in the
  past year; `recent` on `/donate`, the faces of the six most recent and the number of gifts so far
  (`summary.giftCount`), as one link there. No count of guest or hidden donors anywhere.

## Layout

Since 2026-11-30 the three pages sit centred on the footer's axis, like About. `/contribute` is one column
(`GuidePage`, whose frame is the 36rem measure plus padding, `mx-auto`; the other one-column guide pages,
`/security`, `/members` and `/tips-bio`, moved with it). `/financials` and `/donate` have a margin from `xl`
on About's terms (16rem, a 3rem gutter): `/donate` uses `aboutColumns` itself; `/financials` uses
`GuidePage`'s `aside`, whose first column is 44rem for the tables while its prose keeps the 36rem measure.
Both pages are `col-span-10` in `PageBase`, so the two columns fit at 1280px. Below `xl` the margin's content
follows the intro in the one column.

The funding bar (`FundingBar`, `web/components/financials/funding-bar.tsx`) is the one object for the
balance on About, `/financials` (to the cent) and `/donate`. It was About's `CostsChart`.

## `/financials`

`web/pages/financials.tsx`; prose only in `web/public/md/{,fr/,de/}financials.md`.

- Under the title: the last expense and the last gift. Then the intro.
- **The balance as figures**: the funding bar to the cent (spent, covered by donations, paid by the founder)
  and who holds the accounts until Compass is a registered association. From `xl` it is the margin, sticky,
  with links to Expenses, Funding and Supporters under it; below, it follows the intro without the links.
- **Expenses**: the record so far (every dollar to hosting and infrastructure; nothing on development,
  marketing or private costs); the spend by month as bars, with the monthly average as a dashed line and
  stated in the caption (`MonthlySpendChart`, from `spendByMonth` in `common/src/financials.ts`, computed
  from the expense rows: the `get-financials` response did not change); the table by category and year;
  every expense, by year, one line a row (date, receipt, a short category, amount), the latest year open
  and the earlier ones folded with their subtotal; then the link to the cost projections, below the tables.
- **Funding**: given, kept by the providers, received in N gifts; every gift, by year like the expenses,
  without names.
- **Supporters**: its own section, at the fixed anchor `#supporters` (`GuidePage`'s `anchors`), the list's
  first sentence in the markdown, then the list.
- **What Compass gets for free**: Resend's free plan, and all the work.
- The figures are components placed after their section by `GuidePage`'s `after` slot (and the failure line
  by `afterLede`, the summary by `aside`). The page finds the sections by position, so the three locale
  files keep the same four sections in the same order; `web/tests/unit/financials-doc.test.ts` checks that,
  and that no locale types a figure.

## `/donate`

`web/pages/donate.tsx`.

- The intro, without figures: no ads, no subscriptions, no salaries, and what the costs are.
- The funding bar, rounded to the dollar: in the margin from `xl`, between the intro and the button below.
- One primary button, "Donate by card", a Stripe payment link since 2026-12-08 (decision 2), with an arrow
  for leaving for a new tab (and the words for a screen reader). The link opens on $50
  (`DEFAULT_DONATION_USD`, passed as `prefilled_amount`), which the donor can change. Beside the button, as
  a suggested amount, "A month of Compass costs about $N", from the API.
- The note under the button: until Compass is a registered association a gift goes to the founder personally,
  without a tax receipt, and so far every dollar has paid for hosting and infrastructure, with the link to the
  accounts.
- **Other ways to pay**, one line: PayPal and GitHub Sponsors.
- The row of recent supporters with the number of gifts so far, linking to `/financials#supporters`: in the
  margin from `xl`, under the ways to pay below.
- **Want it on your profile?**: a signed-in member gets one link that opens an email to the support address
  with their username in it; a guest keeps the whole explanation (email from the address you gave with, or a
  message to an admin; optional, switched off in settings).

## `/contribute`

`web/pages/contribute.tsx`, text in `web/public/md/{,fr/,de/}contribute.md`.

- The money half is two sentences linking to `/donate` and `/financials`, and a `secondary` button to
  `/donate`. No provider list, and no `primary` button: the primary is on `/donate`.
- The claim (decided 2026-11-29): so far every dollar went to hosting and infrastructure; a gift may also fund
  community growth (outreach) later. Development and moderation stay volunteer work. `/financials` states it as
  the record so far, not as a promise.
- Work half: five rows between hairlines (`GuidePage`'s `listRows`), each saying how to start: the repository,
  the suggestion form, `/referrals` for spreading the word, an admin, Discord or the hello address for design
  and moderation, and the task list for translations. One sentence that no contribution is too small, the
  ClickUp procedure (take a task, assign it, ask an admin once for edit access), and a `secondary` button to
  the task list.
- **Acknowledgements**: supporters (link) and code contributors (GitHub contributors page), then one plain
  line of thanks. Translations moved to the rows on 2026-11-30, still one line crediting no translator by name
  (decision 6). The English page is the source: the Vercel and Firebase lines of `/financials` and the
  manifold.love line here were cut from it on 2026-11-30, and the translations follow.

## The design pass of 2026-11-30

Reviewed with Martin and approved as a list. What changed, and why:

- **Width and axis** (Martin's addition): the three pages sat in a 36rem column held to the left of the
  content area, leaving the right half of a desktop screen empty. They now use the margin where they have one
  and are centred on the footer's axis (see Layout). The rule in `ui-guidelines.md` §3 says so.
- **`/financials`**: spent, received and the founder's share were stated three times (a sentence under the
  intro, the funding figures, a Balance section about 4,000px down). The balance now opens the page once, as
  the funding bar; the sentence and the Balance section are gone, and the sentence on who holds the accounts
  went into the summary. The ledgers are grouped by year with subtotals (24 rows of two lines had become a
  wall, growing by about 25 a year); the category is a short column, since the receipt already names the
  provider. A chart of the spend by month makes "less than $100 a month" checkable at a glance. Supporters
  became a section, the heart is explained in words, and the cost projections moved below the tables, since
  the link sat between the claim and its evidence.
- **`/donate`**: the legal fact moved from a section below the button into the note under it, so a donor who
  clicks has read it; the "Where your gift goes" section is gone. The monthly cost sits beside the button as a
  suggested amount instead of reading as a second intro; the figures of the old intro are the funding bar.
  "Opens in a new tab" became an arrow on the button. The supporters are a tight row of faces with the number
  of gifts, near the button.
- **`/contribute`**: each half ends in a visible next step; the four bullets became five rows that say how to
  start; the "no contribution is too small" paragraph is one sentence; the bold in the intro and the bold
  sign-off are gone, with the closing sentence that repeated the intro's promise.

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
2. **Which providers stay.** A Stripe payment link, by card, is the button; PayPal and GitHub Sponsors are
   "other ways to pay"; Liberapay, Ko-fi and Patreon are dropped from the pages' lists, and Open Collective
   with them since 2026-12-08 (Martin). Open Collective had the button until then. Its fiscal host, Open
   Source Collective, keeps a flat 10% of every gift on top of the payment fee, and the checkout suggests a
   tip for the platform: of a $105 gift paid through PayPal there, $4.52 went to PayPal and $10.50 to the
   host, so $89.98 arrived, and the donor paid $10.50 more as the tip. It had the button because it publishes
   what comes in, which `/financials` now does from our own accounts. PayPal did not take the button: a
   PayPal.Me link asks the donor for a PayPal account, and Stripe takes a card from anyone.
   - The link is one payment link in Stripe (`stripeDonateLink` in `common/src/constants.ts`): a one-time
     gift in dollars whose amount the donor chooses. Stripe's choose-your-amount links cannot recur. The
     amount a page opens it on travels in the link (`donationUrl`, `prefilled_amount` in cents), so it is
     changed in the code, not in Stripe.
   - `/donate` opens it on $50 (`DEFAULT_DONATION_USD`).
   - The leaving screen (`partingDonationUrl`, asked of a member who found someone) opens the same link on
     $100 or $200, which were $50 and $100 until the same day, or on the amount typed. Its note about Open
     Collective's platform tip is off.
   - The hand and heart in the email footer opens `/donate` itself instead of the `/opencollective` short
     link, so it follows whatever the page offers.
   - A gift by card is recorded at `/admin/donations` with the provider `stripe`.
   - The Stripe account settles in euros only. Each gift is converted from dollars by Stripe and paid out
     daily to the bank account, with nothing to do by hand. Because dollars are not a settlement currency,
     Stripe shows the payment page in dollars to everyone: with dollars as a settlement currency it shows
     visitors abroad their own currency first, with a conversion fee of 2 to 4% charged to the donor.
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
