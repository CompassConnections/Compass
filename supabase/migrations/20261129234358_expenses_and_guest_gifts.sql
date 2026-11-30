-- The public accounts move into the database (docs/money-pages.md, decided 2026-11-29): no amount of
-- money is typed in the code, the markdown or the translations any more.
--
--   * `expenses`: every bill Compass paid, entered by an admin at /admin/expenses.
--   * `donations` becomes the record of every gift, not only of the ones tied to a member: a gift
--     made without an account has no `user_id`, and every gift carries the provider it came through
--     and the fee that provider kept. `amount_cents` stays what the donor gave (the badge and the
--     supporter list keep reading it); what reached Compass is `amount_cents - fee_cents`.
--
-- Both tables are read by the API's service role only, like `donations` always was: row level
-- security on, no policies, nothing granted to anon or authenticated. The browser's Supabase client
-- is anon-only, so anything it could read would be public; the public figures go out through
-- `get-financials`, which sends no names but those of members who left their badge on.
--
-- The categories mirror EXPENSE_CATEGORIES in common/src/financials.ts.

create table if not exists expenses (
  id bigint generated always as identity primary key,
  -- The day it was charged, as on the receipt. A calendar day, not a timestamp.
  spent_on date not null,
  -- What the receipt says, e.g. "Supabase database 1 month".
  label text not null,
  category text not null,
  amount_cents integer not null,
  -- For admins only.
  note text,
  admin_id text references users (id) on delete set null,
  created_time timestamptz not null default now(),
  constraint expenses_amount_cents_check check (amount_cents > 0),
  constraint expenses_label_check check (char_length(label) between 1 and 200),
  constraint expenses_category_check
    check (category in ('api-hosting', 'database', 'app-stores', 'location-data', 'domain'))
);

-- The accounts read every row, newest first.
create index if not exists expenses_spent_on_idx on expenses (spent_on desc);

alter table expenses enable row level security;

revoke all on table expenses from anon, authenticated;

revoke all on sequence expenses_id_seq from anon, authenticated;

-- A gift from someone without an account.
alter table donations
  alter column user_id drop not null;

alter table donations
  add column if not exists provider text;

alter table donations
  add column if not exists fee_cents integer not null default 0;

-- A donor who deletes their account leaves the accounts unchanged: their gifts stay, anonymous, as
-- gifts without an account (decided 2026-11-29). It used to be `on delete cascade`, which made the
-- public totals shrink after the fact. `admin_id` (here and on `expenses`) is already `set null`, so
-- deleting an admin's account removes no gift and no expense either.
alter table donations
  drop constraint if exists donations_user_id_fkey;

alter table donations
  add constraint donations_user_id_fkey
    foreign key (user_id) references users (id) on delete set null;

-- The admin note may name the donor ("PayPal, from Jane"), so it goes with the account. In the
-- database rather than in `delete-me`, because more than one path deletes a `users` row (the
-- account deletion, a failed sign-up rolled back in `create-user-and-profile`, maintenance scripts),
-- and a rule each of them has to remember is a rule one of them forgets. Before the delete, so the
-- rows are still found by their `user_id`; the foreign key then clears it.
create or replace function forget_deleted_donor()
  returns trigger
  language plpgsql
  set search_path = public
as
$$
begin
  update donations set note = null where user_id = old.id;
  return old;
end;
$$;

drop trigger if exists users_forget_deleted_donor on users;

create trigger users_forget_deleted_donor
  before delete on users
  for each row
execute function forget_deleted_donor();

alter table donations
  drop constraint if exists donations_fee_cents_check;

alter table donations
  add constraint donations_fee_cents_check check (fee_cents >= 0 and fee_cents <= amount_cents);

-- The bills from the domain purchase (2025-08-11) to 2026-10-01, as the public spreadsheet listed
-- them when it stopped being the record. The one place these amounts are written. Inserted only into
-- an empty table, so a database that already has rows keeps them.
insert into expenses (spent_on, label, category, amount_cents)
select v.spent_on::date, v.label, v.category, v.amount_cents
from (values
  ('2025-08-11', 'compassmeet.com 1 year', 'domain', 1081),
  ('2025-10-12', 'GeoDB Location 1 month', 'location-data', 2000),
  ('2025-10-21', 'Supabase database 1 month', 'database', 3500),
  ('2025-10-27', 'Google Play Account', 'app-stores', 2500),
  ('2025-11-21', 'Supabase database 1 month', 'database', 3500),
  ('2025-12-01', 'Google Cloud 1 month', 'api-hosting', 2500),
  ('2025-12-21', 'Supabase database 1 month', 'database', 3625),
  ('2026-01-01', 'Google Cloud 1 month', 'api-hosting', 3876),
  ('2026-01-21', 'Supabase database 1 month', 'database', 3625),
  ('2026-02-01', 'Google Cloud 1 month', 'api-hosting', 3876),
  ('2026-03-01', 'Google Cloud 1 month', 'api-hosting', 3325),
  ('2026-04-01', 'Google Cloud 1 month', 'api-hosting', 3750),
  ('2026-05-10', 'Supabase database 1 month', 'database', 2061),
  ('2026-05-01', 'Google Cloud 1 month', 'api-hosting', 3750),
  ('2026-06-01', 'Google Cloud 1 month', 'api-hosting', 1466),
  ('2026-07-01', 'Google Cloud 1 month', 'api-hosting', 149),
  ('2026-07-11', 'compassmeet.com 1 year', 'domain', 1081),
  ('2026-07-21', 'Supabase database 1 month', 'database', 2420),
  ('2026-08-01', 'Google Cloud 1 month', 'api-hosting', 2060),
  ('2026-08-21', 'Supabase database 1 month', 'database', 3470),
  ('2026-08-24', 'Apple Developer 1 year', 'app-stores', 11000),
  ('2026-09-01', 'Google Cloud 1 month', 'api-hosting', 2000),
  ('2026-09-21', 'Supabase database 1 month', 'database', 3648),
  ('2026-10-01', 'Google Cloud 1 month', 'api-hosting', 1550)
) as v (spent_on, label, category, amount_cents)
where not exists (select 1 from expenses);
