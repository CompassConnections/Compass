# Rate limiting and paid quotas

Every route of the API is limited, and the calls that cost money have a quota a day. The counts are
kept in Postgres, so they hold across all instances and outlive a deploy.

| What                                                    | Where                                                                      |
| ------------------------------------------------------- | -------------------------------------------------------------------------- |
| Every number                                            | `backend/shared/src/rate-limit/limits.ts`                                  |
| The store: its questions, the tokens held, the fallback | `backend/shared/src/rate-limit/store.ts`                                   |
| The paid quotas, their sentences, the Discord posts     | `backend/shared/src/rate-limit/quotas.ts`                                  |
| The middleware in front of every route                  | `backend/api/src/helpers/rate-limit.ts`, wired in `backend/api/src/app.ts` |
| The class of a route                                    | `rateLimit:` on its entry in `common/src/api/schema.ts`                    |
| The table and `rate_limit_take`                         | `supabase/migrations/20261223191745_rate_limits.sql`                       |
| `rate_limit_lease`, for tokens taken ahead              | `supabase/migrations/20261224164106_rate_limit_lease.sql`                  |
| The count in memory, kept as the fallback               | `checkRateLimit` in `backend/api/src/helpers/endpoint.ts`                  |

## How a call is counted

A **token bucket**, one row per key in the table `rate_limits`. A bucket holds up to its capacity (the
burst) and refills at a steady rate. A call takes one token from every bucket it touches, or from
none: a call refused by its minute bucket does not spend the day's.

One call to the function `rate_limit_take` does it, with the rows locked in key order, so two
instances cannot both take the last token and two calls cannot deadlock. It answers one row: allowed
or not, how long until the refusing bucket holds a token again, and which bucket that was.

**Tokens taken ahead.** One question to the store is a round trip from the API to the database:
about 30 ms on production, and a page load sends a dozen calls at once. So for the limits by class,
which every request meets, an instance asks for several tokens of a bucket in one question
(`rate_limit_lease`) and answers the next calls from the ones it holds, with no question at all.

- **How many**: a fifth of the bucket, what the bucket refills in five minutes, or 50, whichever is
  least (`leaseWant` in `limits.ts`). 12 for an account's `read` bucket, 6 for `directory` and
  `write`, 5 for the directory calls of a day, 50 for an address. Where that leaves nothing above the
  cost, the store is asked on every call as before: `paid`, `signup`, and the small limits of a day
  (blocks, reports, sign-ups, contact).
- **Less when the bucket runs low**: the store never gives more than a quarter of what the bucket
  holds (`LEASE_SHARE`), and never less than the call's cost. So ten instances asking at once cannot
  empty a bucket between them while each holds tokens it may never use.
- **Calls that arrive together share one question.** The first asks; the others wait for its answer
  and take from what it brought. A call waits for another's question twice at most, and no longer
  than it may wait for its own.
- **What stays exact**: the rate. Every token an instance hands out was taken from the store first.
- **What moves**: the burst. An instance can hold tokens while the bucket refills, so a caller whose
  calls reach several instances can go past a bucket's capacity by what each of them holds, once.
- **What is lost**: the tokens an instance holds when it stops (a deploy, a scale-down). At most the
  numbers above for each caller, which is why the buckets of a day are taken five at a time.
- **The paid quotas are never taken ahead.** `takeQuota` asks for the exact cost every time, and so
  does everything else that calls `takeTokens` without `lease: true`.

An API running against a database without `rate_limit_lease` (the migration has not reached it) asks
`rate_limit_take` on every call instead, and says so once in the log.

The middleware runs after the CORS headers (a browser can read the refusal) and before the body is
read (a refused upload of 20 MB of audio is not read). It verifies the credentials once and hands them
to the handler.

**Who is counted.**

| Caller                          | Counted by                                                         |
| ------------------------------- | ------------------------------------------------------------------ |
| Signed in                       | The account, and the address with five times the account's numbers |
| Signed out                      | The address, in the class `public`                                 |
| A token that fails verification | The address, in the class `public`; then the route answers 401     |

The address is the rightmost `X-Forwarded-For` entry, the one Google's front end appends and a client
cannot choose. IPv4 is taken whole, IPv6 by its /64, an IPv4-mapped address as its IPv4
(`addressGroup` in `backend/shared/src/websockets/limits.ts`). A loopback address is not counted: it
is a developer's browser or a test, never a caller behind Cloud Run. If a load balancer is ever put
in front of the service, the rightmost entry becomes the balancer's and `getIp` must change with it.

## The classes

A route's class comes from the route itself: signed out is `public`, a signed-in `GET` is `read`, any
other signed-in route is `write`. `rateLimit: '<class>'` on the schema entry names another one.

| Class       | Routes                                                                                                                                             | Per account: burst, then a minute | Per address              |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------ |
| `read`      | Signed-in `GET` routes, and the polls of an import (`llm-extract-profile`)                                                                         | 120, then 240                     | Five times the account's |
| `directory` | `get-profiles`, `get-profile`, `get-user-and-profile`, `user/by-id/:id`, `search-users`, `get-profile-answers`, `get-profile-feed`                 | 30, then 60                       | Five times the account's |
| `write`     | Other signed-in routes                                                                                                                             | 30, then 60                       | Five times the account's |
| `reach`     | Message, new conversation, comment, forum thread and reply, star, like, vote comment, block and unblock, the two reports, a profile access request | 10, then 20                       | Five times the account's |
| `paid`      | `transcribe-audio`                                                                                                                                 | 5, then 10                        | Five times the account's |
| `signup`    | `create-user-and-profile`, `claim-prebuilt-profile`                                                                                                | 5, then 10                        | Five times the account's |
| `public`    | Every route called signed out                                                                                                                      | Not applicable                    | 60, then 60 a minute     |
| `none`      | `health` alone                                                                                                                                     | Not limited                       | Not limited              |
| WebSocket   | The upgrade request to `/ws`                                                                                                                       | Not applicable                    | 30 upgrades a minute     |

**A member's own record is not a directory call.** The app reads the signed-in member's account
through `user/by-id/:id` and their profile through `get-profile` on every page load. When such a call
is refused as `directory` and it names the caller's own id or username, it is counted as a `read`
instead, with no limit of the day: a member who has paged through the directory all day can still open
the app. The username is read from `users` once an account and kept ten minutes, and only after a
refusal, so a call that passes costs nothing more (`readsOwnRecord` in `helpers/rate-limit.ts`).

**The web server's calls** (a page being rendered: `getStaticProps` and the like) are signed out and
all leave from a handful of Vercel addresses, so by address they would share one visitor's 60 a minute
between every page being rendered. The web server signs them with `WEB_SERVER_KEY`, in the header
`x-compass-server-key` (`common/src/util/api.ts`; never from a browser, which has no key), and the
limiter counts a signed call in one bucket of its own, `s:web`: 600, then 600 a minute
(`WEB_SERVER_LIMIT`). The key is a secret of the API (Secret Manager, optional) and a variable of the
Vercel project, with the same value. Without it on either side the calls are counted by address as
before. A signed-in call is counted by its account whatever it carries. A profile page whose call is
refused all the same keeps the copy Next already built (`web/lib/profile-static-props.ts`), where it
used to be rebuilt without the profile.

A unit test fails when the list of `none` routes is anything but `health`. The `/internal/*` routes
are outside the schema: they keep their key check and are not limited.

**Buckets of a day**, on top of the class:

| Route                                      | A day             |
| ------------------------------------------ | ----------------- |
| Every `directory` route, together          | 1,500 per account |
| `create-private-user-message`              | 1,000 per account |
| `user/by-id/:id/block`                     | 50 per account    |
| `report` and `report-forum-post`, together | 10 per account    |
| `get-private-user-admin`                   | 200 per account   |
| `create-user-and-profile`                  | 10 per address    |
| `contact`                                  | 5 per address     |

A bucket of a day has the day's number as its capacity and refills evenly over 24 hours, so an
account that has not called for a day can make up to twice the number in the 24 hours that follow. It
counts attempts, not successes.

The rules counted in the database by their own handlers are unchanged and still apply: the first
conversations of a new account, the forum's daily limit, the photo checks, the assistant's hourly
limits.

## The paid quotas

For the calls that reach a provider that bills, or that allows a fixed number a day. A **member** (an
account with a `users` row) is counted by account. A **new** caller (signed out, or a Firebase account
with no profile yet, which costs nothing to make) is counted by address. Each quota has a ceiling for
the whole site, one for new callers and one for members, so that throwaway accounts cannot use up what
members are owed.

| Quota          | Counted where                                                       | New, per address a day | Member, per account a day | Site ceiling a day: new, members |
| -------------- | ------------------------------------------------------------------- | ---------------------- | ------------------------- | -------------------------------- |
| `transcribe`   | `transcribe-audio`, in the middleware, before the body is read      | 3                      | 5                         | 12, 8                            |
| `extract`      | `llm-extract-profile`, in the handler, when a new extraction starts | 5                      | 10                        | 25, 15                           |
| `option-check` | `check-option-name`, in the handler, just before the model is asked | 20                     | 60                        | 100, 200                         |
| `geodb`        | `search-location` and `search-near-city`, in the middleware         | 30                     | 100                       | 150, 350                         |
| `assistant`    | `ask-help`, in the middleware, in front of its own limits           | 15                     | Its hourly limit alone    | 100 for everyone                 |

- **A call that fails before the provider answers is given back** (`giveBackQuota`): a recording
  OpenAI refused, could not be sent or that was too long, an import whose link could not be read or
  that another request had already started, a city search that failed or waited too long for its
  turn. Without it a member who tries five times while the provider is down has used the day's five.
  A call the provider answered keeps its place whatever happens next, since it may have been billed:
  the handler says so with `keepQuota(req)`, and a text written to make the model's answer unusable
  cannot import without limit. For the quotas taken in the middleware the error handler gives back
  before it answers (`giveBackUnspentQuota`); the import does it itself. The assistant's is not
  given back: its count is the stored questions.
- A poll of an extraction, and an extraction whose result is already stored, take nothing.
- The option check takes nothing when the name already exists or nothing looks like it.
- The two city lookups an extraction makes for itself are not counted.
- The assistant keeps its own counts in `assistant_questions` (`docs/ai-assistant.md`); the quota in
  front is what makes the count hold when calls arrive at once.

**GeoDB** is on RapidAPI's free plan: 1,000 lookups a day, one a second. Its quotas keep the site
under the day's allowance. The second is kept by one more bucket for the whole site, of one token
every 1.1 seconds (`backend/api/src/helpers/geodb.ts`): a lookup waits up to 2.5 seconds for its turn,
then gives up with a 429. A lookup that GeoDB itself answers with a 429 is tried three times in all,
1.1 then 2.2 seconds apart (`common/src/geodb.ts`).

**The state of an extraction** is in the table `profile_extractions`, which every instance reads: a
poll finds the pending mark or the result wherever it lands, and of two requests at once for the same
content one starts the extraction. A result is kept 24 hours, a failure one minute, a pending mark ten
minutes. When the table cannot be read, the files of the instance are used as before.

## What the caller gets

| Limit reached                    | Answer                                                                                                                                                                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A class, or a bucket of a day    | 429 `Too Many Requests: rate limit exceeded.` with `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining: 0`, `X-RateLimit-Reset`                                                                                                               |
| Own quota, voice                 | 429, `details.context: 'quota-own'`. The form says today's recordings are used, to type or paste, and when to try again                                                                                                                              |
| Own quota, import                | 429, `details.context: 'quota-own'`. The form says today's imports are used, to fill in by hand, and when to try again                                                                                                                               |
| Site ceiling, voice or import    | 503, `details.context: 'quota-ceiling'`. The form says auto-fill is paused for today                                                                                                                                                                 |
| Option check, any limit          | Nothing: the model is skipped and the names that look alike are offered, as when the model fails                                                                                                                                                     |
| GeoDB, any limit                 | 429. The city field of the profile form says "Too many searches, try again in a minute", or in about N minutes or hours when the quota of the day is what refused: the wait is `details.retryAfterSeconds` (30 a day is one search every 48 minutes) |
| Assistant, any limit             | 429, which the box already answers by sending to `/contact`                                                                                                                                                                                          |
| A paid quota that cannot be read | 503, `details.context: 'quota-unavailable'`, `Retry-After: 60`                                                                                                                                                                                       |

The shape and the headers of the 429 are the ones the count in memory has always sent, so an installed
app handles it as before. The codes of `details.context` are in `common/src/rate-limit.ts`, with
`quotaRefusal(error)` for the web. An installed app from before the quotas shows its generic sentence,
which already says to fill in the form by hand. The form does not report a quota refusal to Sentry.

**What Discord is told**, in the `health` channel, before the response is sent (the prod API has no
CPU after it):

- once a day at most for each ceiling, the first time it refuses a call;
- once an hour at most when OpenAI or Gemini refuses the account (credit, quota, cap or key), with
  what that switches off;
- once an hour at most by each instance when the store is left alone: three checks in a row got no
  answer, or the table is missing. One check with no answer is logged and not posted.

The first two are themselves buckets of one token, so ten instances make one post.

## What the web app does to stay under it

A page asks for the member's own data when it is drawn (notifications, compatibility scores, spaces,
starred members, the questions), so every page change asked again. Opening a profile from the grid and
going back made about 37 calls, against 60 at once then 120 a minute for `read` at the time (doubled
since, for the installed apps that keep the code they have): a member looking
through profiles at a normal pace was refused. Three things in the web app bring that to 7, all of
them about the profile opened:

- **Reads kept for a minute** (`web/lib/recent-reads.ts`, `apiRecent` in `web/lib/api.ts`). The
  answer of the same call made less than a minute ago is given again, and two askers at the same
  moment share one request. Used where a component reads as it is drawn: `useAPIGetter`, the bell,
  `useCompatibleProfiles`, `useSpaces`, the stars, the profile and its connection interests.
- **Forgotten on any change.** A call that is not a `GET` forgets every kept read, when it starts and
  when it ends, so what the member changes is read again at once. `refresh()` of `useAPIGetter` and
  the other explicit refreshes never take a kept read. A notification arriving forgets the kept list.
  What other members change shows up to a minute late on a page opened twice.
- **"Online" said once a minute** (`web/hooks/use-online.ts`), where each page change sent
  `set-last-online-time` once or twice, counted as `write`.

A new read made by a component as it is drawn goes through `apiRecent` or `useAPIGetter`. A poll or a
read after a change uses `api`. `.playwright-mcp/profile-open/count.mjs` (local, not in git) counts
the calls of an open and back.

## Modes

| Variable                                        | Default   | What it does                                                                               |
| ----------------------------------------------- | --------- | ------------------------------------------------------------------------------------------ |
| `RATE_LIMIT_MODE`                               | `enforce` | `enforce`, `log` or `off`, for the classes, the buckets of a day and the WebSocket upgrade |
| `PAID_QUOTA_MODE`                               | `enforce` | The same three, for the paid quotas and the GeoDB turn                                     |
| `RATE_LIMIT_STORE_TIMEOUT_MS`                   | `300`     | How long a check of a class may take before the fallback applies                           |
| `API_RATE_LIMIT_PER_MIN_AUTHED`, `..._UNAUTHED` | `120`     | The numbers of the count in memory                                                         |
| `WEB_SERVER_KEY`                                | none      | The secret the web server signs its calls with; unset, they are counted by address         |

- **`enforce`** refuses.
- **`log`** counts in the store, logs and counts what it would refuse, and refuses nothing of its own.
  The count in memory still applies to the routes with `rateLimited: true`, so `log` is never weaker
  than the API was before the shared limiter.
- **`off`** does not ask the store. The count in memory applies to the routes with `rateLimited: true`,
  exactly as before the shared limiter.

A value that is none of the three is read as `enforce`. Both are read on every call, so changing one
on the service applies with the new revision and needs no code change.

To turn the general limiter on for the first time, or after changing its numbers a lot: run with
`RATE_LIMIT_MODE=log`, read what it would have refused (below), correct the numbers, then set
`enforce`. The paid quotas are meant to enforce from the first day: few real members come near them,
and they are what protects the providers' credit.

## When the store is slow, down or missing

The limiter has its own pool of 6 connections an instance (`createRateLimitClient`), so a flood of
checks cannot take the 20 of the main pool. A check gives up after 300 ms for a class and 2 seconds
for a paid quota. After three failures in a row the store is not asked for 10 seconds; when the table
or the function is missing (a database the migration has not reached), not for 60 seconds.

**Opening a connection is not a failure of the store.** The handshake alone can take longer than the
300 ms a check may take, so the six connections are opened at boot (`warmRateLimitStore`, awaited in
`serve.ts`) and kept ten minutes when idle, not node-postgres's ten seconds. A check that still times
out while the pool is opening a connection (after a quiet spell, or when the pooler closed one),
whether the connection is opened for it or it waits for a free one behind that, is let through like
any other with no answer, but it does not count toward the three, and Discord is not told. Twelve of
those in a row count as real: a store that never lets a connection open looks the same from the API.

| What was being checked               | When the store gives no answer                                                |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| A class, a bucket of a day           | Let through, under the count in memory on the routes with `rateLimited: true` |
| `transcribe`, `extract`, `assistant` | Refused with a 503: an unknown count must not spend money                     |
| `option-check`                       | The model is skipped                                                          |
| `geodb`, and its turn                | Let through: the plan bills nothing                                           |
| WebSocket upgrade                    | Let through; the cap of open connections per address still applies            |

The limiter never turns its own failure into a 500: an unexpected error in it is logged and the call
goes on. So the API starts and serves on a database without the table, with the paid routes answering
503 until the migration is applied or `PAID_QUOTA_MODE` is `log` or `off`.

This is why `rateLimited: true` stays in the schema: it says which routes the count in memory covers,
in `off` mode, in `log` mode and in the fallback. Keep setting it on a new route that can be abused.

**Refusals are remembered** by each instance until the bucket refills, for 60 seconds at most and
10,000 keys at most: a flood from one key costs one query, not one per request. A token the instance
already holds is used before a remembered refusal is read: it was taken before the refusal.

**The table is unlogged**: its writes skip the write-ahead log, which is most of what a row updated on
every request would cost. Postgres empties it after a crash or an unclean restart; every bucket is
then full again, the quotas and ceilings included. A clean restart and a deploy lose nothing.
`profile_extractions` is an ordinary table.

## What is kept, and for how long

- `rate_limits`: one row per key, holding the key (an account id or an address), a number of tokens
  and a time. No request, no path beyond the class, no content. The daily job
  (`send-search-notifications`) deletes rows not touched for two days; a bucket left alone that long
  is a full bucket, so nothing is lost.
- `profile_extractions`: the key of an extraction (a hash), the account that asked, the status and the
  extracted profile. The same job deletes rows older than 24 hours.

Neither table can be read or written with the anon key (row level security on, no grant), and
`rate_limit_take` and `rate_limit_lease` can only be executed by the service role.

An instance also keeps in memory, for as long as it runs: the tokens it holds, by key (20,000 keys at
most, the oldest dropped first), and the refusals it remembers.

## Reading what it does

- **Log**: `Rate limit: refused` with the route, the class, `by` (`account` or `address`), `limit`
  (`minute` or `day`) and the mode. Never the key, the token or the body. One line per refusal the
  store was asked about, not one per call of a flood. In `log` mode the same line is what would have
  been refused.
- **Log**: `Rate limiter: the last minute`, one line a minute from each instance that had a check.
  This is where the limiter's numbers are read on production:

  | Field                                        | What it counts                                                   |
  | -------------------------------------------- | ---------------------------------------------------------------- |
  | `checks`                                     | Calls to the limiter                                             |
  | `fromMemory`                                 | Answered from tokens held, with no question                      |
  | `afterWaiting`                               | The same, after waiting for the question another call was asking |
  | `asked`, `medianMs`, `p99Ms`, `slowestMs`    | Questions to the store, and how long they took                   |
  | `refused`, `remembered`                      | Refusals by the store, and from the memory of one                |
  | `timeouts`, `connecting`, `errors`, `paused` | Checks with no answer, by reason                                 |
  | `mostWaiting`                                | The most checks seen waiting for a free connection               |
  | `keysHeld`                                   | Buckets the instance holds tokens of                             |

  The line is written by the first check after the minute, not by a timer (an instance with no
  request has no CPU), so `seconds` can be more than 60 after a quiet spell.

- **Log**: `Rate limiter: a check got no answer in time`, for every check that timed out, with
  `reason` (`timeout`, or `connecting` at info level), `ms`, `connectionMs` (how long it waited for
  its connection; absent when it never got one, which means the wait was for a connection and not
  for the store), `pool` (`total`, `idle`, `waiting` when it asked), `opening`, the number of buckets
  and whether it asked for tokens ahead. Then `Rate limiter: the answer came late` with the total
  time, or `the answer never came` with the error. `Rate limiter: a check failed` for an error.
  Never a key: they hold account ids and addresses. At most three real ones every ten seconds an
  instance, since the store is then left alone.
- **Log**: `Rate limiter: the store does not answer, left alone for a while`, when three in a row
  failed. This, and the missing table, is what Discord is told about.
- **Metrics** (`backend/shared/src/monitoring/metrics.ts`): `api/rate_limited` by class,
  `api/rate_limit_fallback` by class, `api/rate_limit_ms` (the time of a question). **Not exported
  from Cloud Run**: `metric-writer.ts` writes from a VM only, so on production these three do not
  exist in Cloud Monitoring and the log line above is the source.

Measured on a local database on 2026-12-23: 0.36 ms inside Postgres for one call, 0.56 ms on average
through the limiter's pool (p99 1.15 ms, two buckets a call).

Measured on production on 2026-12-24, in `log` mode, with one question per call on a pool of 3: the
question added about 30 ms to a call that came alone (`/stats`, signed out: 9 ms to 37 ms at the 25th
percentile) and 50 to 130 ms to the median call of a page load (`/get-notifications`: 50 ms to 151 ms),
whose dozen checks queued on the three connections. The API is in Oregon and the pooler in
N. California. One check in about four thousand requests timed out at 300 ms and posted to Discord,
with nothing around it failing. That day's three changes: the pool of 6, tokens taken ahead, and a
post only when the store is left alone.

## Changing it

- **A number**: edit `limits.ts`. A lowered capacity applies to existing rows at their next call; no
  migration.
- **A route's class**: `rateLimit:` on its schema entry.
- **A bucket of a day for a route**: an entry in `DAILY_ROUTE_LIMITS`.
- **A new paid call**: an entry in `PAID_QUOTAS`; then either an entry in `ROUTE_QUOTAS` (counted in
  the middleware, for every call of the route) or `assertQuota` / `takeQuota` in the handler (counted
  where the paid call is made). Add its sentences to `MESSAGES` in `quotas.ts`.
- **Letting one member through for the day**: delete their rows, for example
  `delete from rate_limits where key like 'q:%:u:<user id>'`. The bucket starts full at the next call.

Keys, for reading the table: `u:<class>:<uid>`, `a:<class>:<address>`, `u:<name>:day:<uid>`,
`a:<name>:day:<address>`, `q:<quota>:u:<uid>`, `q:<quota>:a:<address>`, `g:<quota>:new`,
`g:<quota>:members`, `g:assistant`, `g:geodb:pace`, `a:ws:<address>`, `n:<what>` (a Discord post made
once).

## Tests

- `backend/shared/tests/unit/rate-limit.unit.test.ts`: the class of every route, the keys, the
  address, the store throwing, slow, missing and paused, a timeout while a connection opens, the
  remembered refusals, the modes, the quotas, tokens given back, the wait in words; tokens taken
  ahead (how many, calls sharing one question, a late answer, the function missing) and the log lines.
- `backend/api/tests/unit/rate-limit.unit.test.ts`: the middleware, per class and per mode, that its
  own failure is never a 500, a member's own record, the web server's key, a paid call given back
  or kept, and the post to Discord only when the store is left alone. `transcribe-audio.unit.test.ts`: which failures leave the recording to be given back.
- `web/tests/unit/city-search-limit.test.ts`, `profile-static-props.test.ts` and
  `common/tests/unit/web-server-key.test.ts`: the sentence of the city field, the profile page on a
  429, and the key sent from the server alone.
- `backend/api/tests/unit/geodb-turn.unit.test.ts`, `check-option-name.unit.test.ts`,
  `provider-refusal.unit.test.ts`; the upgrade in `backend/shared/tests/unit/websockets.unit.test.ts`.
- `backend/api/tests/integration/rate-limit.integration.test.ts`, on a real Postgres: 50 calls at once
  on a bucket of 10 let exactly 10 through, all or nothing, the refill, the cleanup, the quotas by
  address, the extraction state, the 429 over HTTP, a negative cost, an import given back when its link
  cannot be read, a member's own record past the day's directory calls, the web server's bucket, the
  API serving with the table and the function renamed away; `rate_limit_lease` (what it gives from a
  full bucket and a low one, ten instances at once), and a hundred calls at once through a bucket of
  60 with tokens taken ahead letting exactly 60 through.

## What it does not do

- It does not stop Cloud Run from billing a request it has already received. A refusal is cheap, so a
  flood from a few keys no longer adds instances; a flood from many addresses still does. The instance
  maximum is the only hard bound on that bill.
- It does not hold the burst to the exact capacity across instances: each instance can hold tokens
  taken ahead (see "Tokens taken ahead"). The rate is exact.
- The `directory` limit slows enumeration and does not prevent it: one `get-profiles` call returns a
  page of cards.
- Server-side calls from Vercel share one bucket (`s:web`) once `WEB_SERVER_KEY` is set on both
  sides; until then they reach the API signed out from Vercel's addresses and share `public` buckets
  with each other. Only the profile page keeps its built copy on a 429; the other pages built on the
  server handle a refused call as they handle any failed one.
