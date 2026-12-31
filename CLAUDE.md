# CLAUDE.md

Guidance for Claude Code working in this repo. Keep this file lean — per-package details live in each
package's own `CLAUDE.md`. Detailed prose lives under `docs/`.

## Project

Compass ([compassmeet.com](https://compassmeet.com)) — transparent platform for forming deep, authentic
1-on-1 connections. Yarn-workspaces monorepo: Next.js web, Express API, Capacitor Android shell, shared TS
packages. Backed by Supabase (Postgres), Firebase (auth + media), Vercel (web), Google Cloud (API).

## Workspaces

| Path                | What it is                                      | Read first                                                 |
| ------------------- | ----------------------------------------------- | ---------------------------------------------------------- |
| `web/`              | Next.js + React + Tailwind frontend             | [`web/CLAUDE.md`](web/CLAUDE.md)                           |
| `backend/api/`      | Express REST + WebSocket server                 | [`backend/api/CLAUDE.md`](backend/api/CLAUDE.md)           |
| `backend/shared/`   | Backend-only utils (DB, websockets, monitoring) | [`backend/shared/CLAUDE.md`](backend/shared/CLAUDE.md)     |
| `backend/email/`    | React-email templates + send helpers            | [`backend/email/CLAUDE.md`](backend/email/CLAUDE.md)       |
| `backend/scripts/`  | One-off scripts (migrations, maintenance)       | [`backend/scripts/CLAUDE.md`](backend/scripts/CLAUDE.md)   |
| `backend/supabase/` | Type-regen makefile                             | [`backend/supabase/CLAUDE.md`](backend/supabase/CLAUDE.md) |
| `common/`           | Types + pure utils shared by web and backend    | [`common/CLAUDE.md`](common/CLAUDE.md)                     |
| `supabase/`         | Active migrations + local-stack config          | [`supabase/CLAUDE.md`](supabase/CLAUDE.md)                 |
| `android/`          | Capacitor WebView wrapper around the web build  | [`android/CLAUDE.md`](android/CLAUDE.md)                   |
| `ios/`              | Capacitor WKWebView wrapper around the same     | [`ios/CLAUDE.md`](ios/CLAUDE.md)                           |

### Import boundaries (load-bearing)

- `web` and `backend/*` import **from** `common/*`. `common` never imports from `web` or `backend/*`.
- Anything in `backend/*` may import from `backend/shared`. `backend/shared` never imports from sibling
  backend packages.
- Keep `common`'s dependency footprint small.

## Cross-cutting commands

Run from the repo root. Package manager is **yarn** (`yarn install --frozen-lockfile`).

```bash
yarn dev              # web + API against the shared remote dev DB (visit http://localhost:3000)
yarn dev:isolated     # web + API + local Supabase + Firebase emulators (needs Docker, Supabase CLI, Java 21+, Firebase CLI)
yarn lint             # ESLint across all packages
yarn lint-fix
yarn typecheck        # tsc --noEmit across all packages
yarn prettier
yarn test:coverage
yarn test:integration # API tests against real Postgres (needs the local Supabase stack)
yarn test:e2e         # Playwright E2E (spins up services)
yarn test:e2e:dev     # Playwright against an already-running dev server
```

**Don't run `yarn test` (the whole monorepo).** It is slow and mostly unrelated to any given change.
Run only the workspaces the change touches, naming specific files where you can — the full suite is
CI's job. The workspace `test` script already passes `--config`, so Jest args just append:

```bash
yarn --cwd=common test
yarn --cwd=backend/api test path/to/file.unit.test.ts
yarn --cwd=web test -t "renders profile card"
```

### One heavy job at a time

Several agents and terminals often share one laptop, and it ran out of memory when they ran checks at the
same time. On a shared machine:

- **Start every heavy job through the shared lock**: `flock /tmp/compass-heavy.lock <command>`, for
  example `flock /tmp/compass-heavy.lock yarn --cwd=web typecheck`. Heavy means a typecheck, a Jest or
  Playwright run, a build (`next build`, Gradle, Xcode), a dev server (`yarn dev`, `yarn dev:isolated`,
  the Firebase emulators) and an Android emulator or iOS simulator. The command waits for its turn, then
  runs: a wait is normal, so give it time instead of starting it without the lock. Lint, Prettier and the
  commit hook (lint-staged, on the staged files only) are light and need no lock.
- **Run only the tests the change needs, with few workers**: name the files, and pass `--maxWorkers=2` to
  Jest (the local default is half the cores) or `--workers=1` to Playwright (the local default is 4).
- **Stop what you started as soon as you are done with it**: dev servers, browsers, emulators, the local
  Supabase stack. A dev server holds the lock for as long as it runs, and everyone else waits behind it.
- **Never stop a process you did not start**, by name or by port (`pkill`, `kill`, `supabase stop`,
  `scripts/firebase_stop.sh`): it may be another session's, or Martin's. `yarn test:e2e` does this on its
  own when it starts (it stops every Firebase emulator and the local Supabase stack, then takes ports
  3000, 8088 and 9099), so before it, check with `lsof -i :3000 -i :8088 -i :9099` that nothing else is
  there. If someone else's process is in the way, or the lock never frees, say so and leave it running.

`flock` comes with Linux and WSL. Where it is missing (macOS without `brew install flock`), or where
nothing else shares the machine (CI), run the command directly, one heavy job at a time.

Database:

```bash
npx supabase migration new <name>                     # create supabase/migrations/<timestamp>_<name>.sql
yarn test:db:reset                                    # rebuild the local database from all migrations + seed
yarn db:push:dev                                      # apply pending migrations to the shared dev database, then regen types
yarn --cwd=backend/api regen-types-dev                # the types alone: rebuild common/src/supabase/schema.ts
```

Merging to `main` applies migrations to dev, then prod (no approval step), then deploys the API
(`.github/workflows/cd-backend.yml`). Never push them from a laptop. Details in
[`docs/database-migrations.md`](docs/database-migrations.md).

Releases:

```bash
yarn bump                                             # open the next version, all three platforms
yarn bump:build                                       # advance the two store build counters only
yarn bump --dry-run                                   # show the five numbers it would change
```

Bump, don't hand-edit: web, Android and iOS share one version number, and the two store build counters
must each advance on their own. The two commands are deliberately separate — `main` carries the _next,
unreleased_ version between releases (Apple closes a version's TestFlight train once it ships), so dev
builds in between are `yarn bump:build` alone, and a release is triggered by landing the `CHANGELOG.md`
entry. Details in [`docs/releases.md`](docs/releases.md).

## Adding an API endpoint (3 files across 2 packages)

1. **Schema** — add entry (method, `authed`, Zod `props`, `returns`) in `common/src/api/schema.ts`.
2. **Handler** — `export const x: APIHandler<'endpoint-name'>` in `backend/api/src/<verb>-<resource>.ts`.
3. **Register** — add to the `handlers` map in `backend/api/src/app.ts` (~line 766).

Frontend then calls it via `useAPIGetter('endpoint-name', props)` (client) or `api('endpoint-name', props)`
(server-side). Full details in [`backend/api/CLAUDE.md`](backend/api/CLAUDE.md) and
[`web/CLAUDE.md`](web/CLAUDE.md).

## Database access

- **Backend**: `createSupabaseDirectClient()` from `shared/supabase/init` — raw SQL via pg-promise.
- **Frontend**: `db` from `web/lib/supabase/db` — Supabase JS client (PostgREST). Web cannot run raw SQL.
- Never string-concatenate SQL. Use helpers in `shared/supabase/utils` (`insert`, `update`, `updateData`,
  `bulkUpsert`, ...) or compose with `renderSql`/`select`/`from`/`where` from `shared/supabase/sql-builder`.
  SQL is lowercase by convention.

## Cross-cutting conventions

- **Timestamps**: `Date` everywhere in TS, `TIMESTAMPTZ` in Postgres (pg-promise converts). Zod handles
  Date↔string serialization across the wire. When persisting `Date` to localStorage, convert string back to
  `Date` on load.
- **Logging**: `debug()` from `common/logger` (or `log` from `shared/monitoring/log` on the backend). Never
  `console.log`.
- **No `sleep()` for "eventual consistency"** — rely on transactional integrity (see
  `backend/api/src/create-user-and-profile.ts`).
- **Don't split into multiple API calls when data can be batched in one transaction** (e.g. fetch profile
  options together).
- **Lodash** (`keyBy`, `uniq`, `uniqBy`, ...) over hand-rolled loops/Sets.
- **i18n**: `useT()` from `web/lib/locale`, then `t('key', 'English fallback')`. Translation JSON in
  `common/messages/`. Details in [`docs/internationalization.md`](docs/internationalization.md).
- **Scripts that mutate backend state or schema are run by the human, not Claude**, when they touch prod.
  Never anything against prod. The dev environment is Claude's to change freely: its data (through the
  app, a script or SQL), a re-seed (`yarn dev:db:seed`, or one part of it with
  `./scripts/dev_db_seed.sh <entry>.ts`), the test accounts' logins in the dev Firebase project, and
  `yarn db:push:dev` to try a migration there. **The local database and the dev database can always be
  wiped, without asking**: nothing in either is worth keeping. That covers `yarn test:e2e` and
  `yarn test:db:reset` (both wipe the local stack) and `./scripts/dev_db_reset.sh` (wipes dev, then
  re-seeds it). Dev is shared, so say what was changed, and leave the two test accounts usable (see the
  admin bullet below): after a wipe of dev, the re-seed brings them back. Check that a command names dev
  before running it: the dev project ref is `zbspxezubpzxmuxciurg`, the dev Firebase project
  `compass-57c3c`.
- When editing files, do NOT remove comments or commented-out code.
- **"Commit" means: on the current branch, by feature, this session's changes only.** When Martin says to
  commit, commit on the branch that is checked out (usually `main`) without creating a new one, make one
  commit per feature rather than one for everything, and stage only what was changed in the current
  session: other modified or untracked files in the working tree are left as they are. Unless he says
  otherwise. Pushing is a separate request.
- **Never commit a new file larger than 50 kB.** Check the size of what you stage. If a larger file seems
  necessary, ask Martin before committing it. Images, screenshots, videos and other assets go in the
  [`CompassConnections/assets`](https://github.com/CompassConnections/assets) repository and are linked or
  fetched from there, which keeps this codebase light (`.gitignore` already ignores media files; do not add
  an exception to it). Source files that were already past 50 kB (the translations, the generated schema,
  the lockfile, `CHANGELOG.md`) are edited as before.
- **Security reviews**: read [`docs/threat-model.md`](docs/threat-model.md) first (what is protected, from
  whom, and what is accepted on purpose and not to be reported again), then start from
  `vulnerability-notes.md` at the repo root, a local file kept out of git
  (`.git/info/exclude`) with the open findings from the last review. Update it when you finish: remove what
  is fixed and add what you find. It may be missing on a fresh clone. Findings never go into a tracked
  file, an issue or a pull request: the repository is public.
- **Local notes in `martin/`** (the folder is in `.gitignore`, so they are missing on a fresh clone): work
  that is planned or left to do, kept out of `docs/` because it is not built yet.
  [`martin/rate-limiting.md`](martin/rate-limiting.md) is the plan for a rate limiter shared by all API
  instances and for quotas on the paid APIs, with Martin's decisions and what is built so far. Read it
  before touching `checkRateLimit` or a `rateLimited` flag; the system as built is in
  [`docs/rate-limiting.md`](docs/rate-limiting.md).
  [`martin/vulnerabilities.md`](martin/vulnerabilities.md) holds the findings of outside reviews kept for
  later: the follow-up to the move of blocks to `user_blocks`, the low findings and the dependency advisories.
- **Admin features are checked as an administrator, with a member next to it.** Only an account in
  `adminIds` is an administrator, on `localhost` as in production: no page or endpoint has a local bypass,
  and none may be added. Two seeded accounts exist locally and on dev, a member (Alex Morel) and an
  administrator (Test Admin); `scripts/two-accounts.mjs` signs in as both at once. Check the admin's
  screen and the member's, then put back what the check changed. Accounts, passwords and seeding are in
  [`docs/testing.md`](docs/testing.md#test-accounts).
- **A refused MCP server: ask Martin to add it, if it makes sense.** `.claude/mcp-whitelist.py` (a local hook,
  kept out of git) refuses the MCP servers that are not on its list. When a call is refused and the server
  would really help the task, ask him to add it: the server's name, what it is for, what it can read or
  change, and the line to add. Otherwise carry on without it. Never edit the hook or work around it.
- **Offer a visual explanation when it would save Martin reading.** Offer once, in one line at the end of the
  reply, and make it only if he says yes. Offer an interactive page for a new or reworked system that spans
  several packages, or a plan with a real tradeoff. Offer a short screen recording for motion, or a flow with
  several steps or two accounts. Don't offer for small fixes, copy, dependencies, or anything a screenshot or
  a paragraph explains. Pages stay private and videos stay out of git. Use test accounts only, and never show
  open security findings. The page in `docs/` stays the reference, since a visual goes out of date.
- **Before reviewing or editing a public page** (home, about, how-it-works, a space page, FAQ, help and the
  other info pages), read [`docs/page-roles.md`](docs/page-roles.md): what each page is for, what it must not
  hold, and the facts several pages state. Check a suggestion against the page's role before making it.

## Docs

**How Compass decides.** Three docs hold the principles, and a change is checked against them before it is
designed: [`docs/product-principles.md`](docs/product-principles.md) (what to build and what to refuse, the
ideas already turned down, and what needs a members' vote), [`docs/ui-guidelines.md`](docs/ui-guidelines.md)
(how it looks and reads), [`docs/threat-model.md`](docs/threat-model.md) (what is protected, from whom,
where authorization happens, and what is public on purpose). Read the first before proposing a feature or
a growth idea, and the third before adding an endpoint, a table, a websocket topic or a provider.

Architecture and patterns: [`docs/knowledge.md`](docs/knowledge.md),
[`docs/architecture.md`](docs/architecture.md), [`docs/development.md`](docs/development.md).
Frontend: [`docs/ui-guidelines.md`](docs/ui-guidelines.md) (design tokens, palette, anti-patterns),
[`docs/page-roles.md`](docs/page-roles.md) (what each public page is for, and the facts they must agree on),
[`docs/next-js.md`](docs/next-js.md), [`docs/react.md`](docs/react.md), [`docs/filters.md`](docs/filters.md).
Database: [`docs/database-schema.md`](docs/database-schema.md),
[`docs/database-migrations.md`](docs/database-migrations.md),
[`docs/database-connection-pooling.md`](docs/database-connection-pooling.md),
[`docs/performance-optimization.md`](docs/performance-optimization.md).
Releases: [`docs/releases.md`](docs/releases.md) — web, Android and iOS share one version number
(root `package.json` `version`, `versionName`, `MARKETING_VERSION`); the per-store build counters do not.
[`docs/app-updates.md`](docs/app-updates.md) — the minimum, recommended and latest app versions the API
serves (blocking screen, update nudge), how to raise them and test them, and the forward-compatibility
rules for notifications and routes that old store builds depend on.
Cross-cutting: [`docs/compatibility-questions.md`](docs/compatibility-questions.md) (how to write
compatibility prompts), [`docs/compatibility-score.md`](docs/compatibility-score.md) (dealbreakers, factors,
weights and aggregation of the overall score), [`docs/first-messages.md`](docs/first-messages.md) (what a first message
must meet, and how it is enforced), [`docs/user-acquisition.md`](docs/user-acquisition.md) (the options for bringing valuable members in, what members can be
offered for helping, and the ideas that would need a vote),
[`docs/invite-flyers.md`](docs/invite-flyers.md) (`/flyer`, the printable flyer or poster a member makes with
their invite link as a QR code: the inputs, what is printed, the tags on the link, and the one painter behind
the preview and the file),
[`docs/elsewhere.md`](docs/elsewhere.md) (`/elsewhere`, the members-only list of other places to meet people:
who sees it and from where, what gets a place listed, and the list's upkeep),
[`docs/reply-rates.md`](docs/reply-rates.md) (how often first messages are
answered, the survey on whether they should be, and what to build if so),
[`docs/closed-conversations.md`](docs/closed-conversations.md) (closing a 1:1 conversation, the lock and the
one-way contact rule, the Closed inbox view, and the kind decline of a first message),
[`docs/waiting-answers.md`](docs/waiting-answers.md) (first messages a member has not answered: the "Waiting for
your answer" group of the inbox, the mark on the messages icon, and the one reminder on day 3),
[`docs/reported-conversations.md`](docs/reported-conversations.md) (attaching a 1:1 conversation to a report,
the copy made at that moment, who reads it and the read log, resolution and deletion),
[`docs/account-deletion.md`](docs/account-deletion.md) (deleting an account, by its owner or by an
administrator from the menu of the member's profile: the one routine behind both, what goes and what
stays, and what the administrator's deletion refuses and cannot do),
[`docs/blocks.md`](docs/blocks.md) (a member blocking another: the `user_blocks` table, the one module the
server reads it through, the two lists `me/private` still sends, and the older lists in `private_users` with
the trigger that bridges them until they are dropped),
[`docs/automatic-moderation.md`](docs/automatic-moderation.md) (what runs when nobody is moderating: the
holds and what a hold does, reports that hold an account or hide a forum post, and the limits on new accounts),
[`docs/bad-actors.md`](docs/bad-actors.md) (scammers, fake profiles, spammers and casual senders: every measure
that is live, the ones not built ranked by importance, when to turn each on, and checking one account by hand),
[`docs/photo-verification.md`](docs/photo-verification.md) (a live selfie matched with the main photo by a provider,
then a photo put first later with a verified one: what the "Verified photo" mark says, what moving or adding photos costs, the
moderator's hold until verified, the switch for first messages, the filter, and turning it on),
[`docs/forum.md`](docs/forum.md) (the members-only forum: its walls, categories and the space wall, notifications
and announcements, the empty live signal, moderation and reports),
[`docs/third-party-ai.md`](docs/third-party-ai.md) (the member's "AI features" switch, on unless turned off:
what it turns off, the first-message check following the receiver's choice, the mark a sender sees, and the
notice to the space that asked),
[`docs/ai-assistant.md`](docs/ai-assistant.md) (the question box of `/help`, `/faq` and `/contact`, answered by a
model from the public pages: what it reads, its limits, what is stored with the account and the IP address,
and `/admin/assistant`),
[`docs/feed.md`](docs/feed.md),
[`docs/internationalization.md`](docs/internationalization.md),
[`docs/profile-fields.md`](docs/profile-fields.md),
[`docs/profile-visibility.md`](docs/profile-visibility.md) (who sees which profile field, and how it is enforced),
[`docs/profile-export.md`](docs/profile-export.md) (saving a profile as PDF, Word, Markdown, text or JSON),
[`docs/profile-import.md`](docs/profile-import.md) (reading the link a member pastes to fill their profile:
the route each kind of link takes, the browser version worked out from the date, the notices taken out of a
page, and the daily check of the import with the pages it reads),
[`docs/profile-drafts.md`](docs/profile-drafts.md) (the unsaved changes of the profile forms, kept in the browser:
what a draft holds, when it is offered or put back, and the "Leave without saving?" question),
[`docs/prebuilt-profiles.md`](docs/prebuilt-profiles.md) (draft profiles built from a public date-me doc before
its author has an account: the table, the emailed link, claiming, deletion, and which members the email names),
[`docs/money-pages.md`](docs/money-pages.md) (`/financials`, `/donate` and `/contribute`: the accounts in the
`expenses` and `donations` tables, the list of supporters, and what each page holds), [`docs/testing.md`](docs/testing.md),
[`docs/load-testing.md`](docs/load-testing.md) (JMeter load tests),
[`docs/logging-monitoring.md`](docs/logging-monitoring.md),
[`docs/sentry.md`](docs/sentry.md) (reading Sentry errors through its MCP server, which errors are dropped,
kept without an email or alerted on, and the traps when reading events),
[`docs/websocket-auth.md`](docs/websocket-auth.md) (who may subscribe to what, and turning enforcement on),
[`docs/rate-limiting.md`](docs/rate-limiting.md) (the rate limiter in front of every API route, counted in
Postgres and shared by all instances: the classes, the limits of a day, the quotas on the paid APIs, the
`RATE_LIMIT_MODE` and `PAID_QUOTA_MODE` switches, and what happens when the count cannot be read),
[`docs/push-notifications.md`](docs/push-notifications.md) (who a message notifies, in a 1:1 conversation and in a
group, how a conversation's message notifications are grouped on Android, iOS and the web, the Messages channel,
and clearing them on read),
[`docs/troubleshooting.md`](docs/troubleshooting.md).
Mobile: [`android/README.md`](android/README.md), [`ios/README.md`](ios/README.md),
[`docs/ios.md`](docs/ios.md) (iOS plan and remaining manual steps),
[`docs/apk-distribution.md`](docs/apk-distribution.md) (the APK attached to each GitHub release for IzzyOnDroid and
Obtainium: how a release produces it, its signature, where the update buttons send an APK install, and the listings),
[`docs/app-store-reviews.md`](docs/app-store-reviews.md) (when to ask for a store review),
[`docs/demo-account.md`](docs/demo-account.md) (the store reviewers' account: `users.is_demo` hides it from
members whatever its pause switch says, and every query that lists or counts members leaves it out),
[`docs/share-prompt.md`](docs/share-prompt.md) (when to show the share-or-donate video),
[`docs/instagram-videos.md`](docs/instagram-videos.md) (the scripts of the Instagram videos, and the notes for
editing each cut), [`docs/spaces.md`](docs/spaces.md) (the Vegan and
Impact spaces), [`docs/covid-conscious-space.md`](docs/covid-conscious-space.md) (the
covid-conscious space, the Disabled, Chronically ill and Covid-conscious ticks of the profile form, their
three filters).
