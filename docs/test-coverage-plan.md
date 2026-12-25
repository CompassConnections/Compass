# Test coverage plan

> **Draft.** Edit freely. All five steps are done.

## The problem

- **Backend tests mostly check mocks.** 66 backend test files mock `shared/supabase/init`, while 109 of the
  146 top-level API source files run SQL. A query that is wrong against real Postgres passes all of them.
- **Coverage is uneven.** Much of the API has no unit test, including `app.ts` (1,064 lines). The web app has
  far fewer test files than components.
- **Nothing enforces coverage.** There is no `coverageThreshold` and no Codecov config, and the README's 90%
  goal is unmet.

More mocked tests would raise the number without catching these bugs, so the goal is not 90% for its own sake.
The goal is that a broken query, or a privacy rule that stopped holding, fails CI.

## Step 1: real-Postgres tier (done as a proof of concept)

Integration tests call real handlers against real Postgres. Only external services (Firebase, Discord) are
mocked.

- **Database:** a throwaway `compass_integration` database inside the local Supabase cluster, rebuilt from
  `supabase/migrations/` on every run. It is separate from the `postgres` database, so local dev data is
  untouched, and building from the migrations also proves they still rebuild the schema.
- **Isolation:** tables are truncated before each test, and tests run serially. Rolling back a transaction per
  test does not fit, because handlers get their connection from `createSupabaseDirectClient()` rather than
  taking it as an argument.
- **Safety:** the connection string is hardcoded to the local cluster, and truncation refuses to run unless
  Postgres itself reports `compass_integration` as the connected database.
- **CI:** an `integration` job in `ci.yml`.

Run it with `yarn test:integration` (see [testing.md](testing.md)).

## Step 2: check every query against the real schema (done)

`queries-match-schema.integration.test.ts` parses the API and shared source for query strings and runs `prepare`
on each one against the integration database. That resolves tables, columns, functions and types without
executing anything, so it needs no sample values and covers files with no tests at all. New queries are included
automatically.

It checks about 230 queries. It does not find wrong results. It also skips about 85: around 70 built at runtime
with `${...}` or a variable, and 14 that splice in identifiers or lists through pg-promise (`:name`, `:list`).
Resolving constants such as `${TESTIMONIAL_COLUMNS}` would bring some of the first group in. The `renderSql`
builder, which `get-profiles` uses, remains out of reach, so those need the behavioural tests in step 3.

## Step 3: integration tests, ordered by risk (done)

Each of these is in `backend/api/tests/integration/`.

- **Privacy and access** (`profile-access`, `anon-access`): members-only, disabled and blocked redaction,
  blocks in both directions across every interaction, what banned members cannot publish, the public feed, the
  `get_profile_by_user_id` RPC as the real `anon` role, and the list of tables the anon key can read.
- **Data lifecycle** (`delete-me`, `data-export`).
- **Complex queries** (`complex-queries`): profile search with each ordering and every filter, plus the admin
  outreach and ranking endpoints. Most of these only prove that the query runs, not that its results are right.
- **Auth wiring** (`http-auth`): over real HTTP, every `authed` endpoint refuses a request with no credentials.

Turning off block checks, ban checks, the members-only gate and the search block filter in the source each made
these tests fail.

Still not covered: websocket subscriptions, the `/internal` job endpoints, and the results of the outreach and
ranking queries. (Rate limiting is, since 2026-12-24: `rate-limit`.)

## Step 4: web, by user journey (done)

**Goal:** a broken journey or a broken browser-side rule fails CI, rather than a coverage figure. Playwright does
not count towards Jest or Codecov coverage, so these journeys barely move `web`'s coverage.

- **CI:** the E2E job is split in two with `--shard`, because one worker was close to its 15-minute timeout.
- **New Playwright journeys:** signed-out visitors, banned and held members, blocking, profile editing, disabling a
  profile, compatibility scores, endorsements reaching notifications, and settings persisting.
- **Tidying:** `db.test.ts` is gone, the age filter test runs again (it needed to poll, not skip), and people and
  messaging tests moved out of `signIn.spec.ts`.
- **Jest:** `jest-environment-jsdom` is installed, and a test opts in with `/** @jest-environment jsdom */`. The
  review and share prompt rules needed no work: they already live in `common/` with tests.

Not covered: what staff see, and presentational components or static pages. Collecting coverage from Playwright is
possible, but it adds build instrumentation to chase a number.

## Step 5: coverage ratchet (done)

Unit test coverage when the ratchet was set, on 2026-11-06:

| Workspace        | Statements | Branches | Functions | Lines |
| ---------------- | ---------- | -------- | --------- | ----- |
| `common`         | 52.4%      | 47.6%    | 46.8%     | 51.6% |
| `backend/api`    | 47.8%      | 39.6%    | 46.6%     | 47.9% |
| `backend/shared` | 40.6%      | 31.8%    | 38.6%     | 41.1% |
| `web`            | 4.8%       | 2.1%     | 2.2%      | 4.6%  |

`web` had never been measured: its Jest config collected from a `src` folder that does not exist. `backend/email`
has no tests, so it has no threshold. How the ratchet works is in [testing.md](testing.md).

## Open questions

- **`banned_networks` reference rows.** Truncation clears the 12 rows the migrations insert, because the table
  has a foreign key to `users`. Tests seed what they need. Revisit if many tests want those rows.

## Findings so far

Open items are recorded with `it.failing`, which starts failing once the behaviour is fixed, as the prompt to
change it to a plain `it`.

- **Fixed: a banned member's full profile was sent to everyone,** with only the browser hiding it. `getUserAndProfile`
  and `get_profile_by_user_id` now redact it, except for the owner and staff through `get-profile`.
- **Fixed: a member could see a redacted copy of a profile they may read in full.** On a full page load
  `useProfileByUser` reads signed out and then signed in, and whichever answer landed last won.
- **Fixed: a direct link to a members-only profile said endorsements were off,** and offered no way to write one.
  `ProfileCommentSection` kept the redacted profile it first rendered with.
- **Open: `ban_reason` is readable by anyone,** through `get_display_users` and `get-user-and-profile`. It says
  whether a moderator confirmed abuse or a hold is provisional.
- **Fixed: the data export crashed for an account with no profile, and left out likes and ships** of anyone without
  a photo, banned, or not looking.
- **Open: `get_user_activity` gives anyone the last-online time of any member** whose ID they know, including
  members-only profiles.
- **Fixed: a rejected Firebase token got a 500,** expired ones included, and a malformed one threw inside the `catch`
  in `parseCredentials`. They now get a 401.
- **Open, not tested: `user_events` accepts inserts from the anon key for any `user_id`,** so events can be forged.
- **Fixed: `trackAuditEvent` inserted into `audit_events`, a table that does not exist.** It was a leftover from the
  Manifold code, reached by `ban-user` through `trackPublicEvent`, and `tryOrLogError` swallowed the failure. The
  call is gone, and bans now go to PostHog only.
- **Fixed: deleting an account left the member's ID in other members' rows,** in `profile_likes.target_id`,
  `profile_ships.target1_id` and `target2_id`, and `search_alert_sends.matched_user_ids`. Migration
  `20261106_remove_deleted_members_from_likes_ships_alerts.sql` and `delete-me` now clear them.
