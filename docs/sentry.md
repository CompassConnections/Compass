# Sentry: reading errors and deciding what to do with them

What reaches Sentry, how to read it from Claude Code, and the policy for each kind of error: drop it,
keep it without an email, or alert on it. Read this before answering a question about Sentry errors,
before adding or removing a filter, and before writing code that throws or reports an error on the
client.

Status as of 2026-12-08: the policy below comes from a review of that date. The drop list and the
grouping of fetch failures are deployed. The email rules were changed that day and the
uptime monitor was moved from the website to the API (§5). [§8](#8-what-is-left-to-do) lists what
remains.

---

## 1. The policy: three tiers

Every error that reaches Sentry belongs to one of three tiers.

| Tier                 | What goes in it                                                                      | What happens                                       |
| -------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------- |
| **Drop**             | Errors nobody would ever act on: expected conditions, and bugs in the browser itself | Never sent (filtered in the SDK)                   |
| **Keep, no email**   | Errors where one event means nothing but a spike means an outage                     | Sent, grouped into one issue, archived until spike |
| **Keep and look at** | Errors that may be a bug of ours or a member who could not do something              | Sent, emailed when new or when many members hit it |

The test for **Drop** is strict: the pattern must be unable to hide a bug of ours. `EmptyRanges` passes
(the name exists nowhere in the code). `TypeError` or `Failed to fetch` alone do not.

Volume is not a reason to drop. The whole project receives a few hundred events a week, far below any
quota, so the only cost of noise is attention: emails, and real errors buried in the list.

## 2. Known errors and their tier

Counts are for the 7 days before 2026-12-08, to give a sense of scale.

| Error message contains                                                                                      | Tier             | Why                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Failed to fetch`, `Load failed`, `NetworkError when attempting to fetch resource`, + `api.compassmeet.com` | Keep, no email   | One event is a member's bad connection. A spike is the only view Sentry has of the API being unreachable (§5). About 130 events.                       |
| The same three messages + `supabase.co`                                                                     | Keep, no email   | Same reasoning. 15 events.                                                                                                                             |
| `Websocket was closed.`, `Websocket message with txid N timed out.`                                         | Drop             | A socket dropping when a phone sleeps or changes network is expected. 39 events.                                                                       |
| `Firebase: Error (auth/network-request-failed).`                                                            | Drop             | The same network failure under a Firebase name.                                                                                                        |
| `Can't find variable: EmptyRanges`                                                                          | Drop             | A bug in WebKit's video controls, not our code (§7).                                                                                                   |
| `Firebase: Error (auth/internal-error).`, `INTERNAL ASSERTION FAILED: Pending promise was never set`        | Keep and look at | They happen on `/signin` and can mean a sign-in really failed.                                                                                         |
| `Too Many Requests: rate limit exceeded.`                                                                   | Keep and look at | 30 events from 3 members suggests a page firing too many requests. Not investigated yet (COMPASS-15).                                                  |
| `Firebase JWT expired.`                                                                                     | Keep and look at | A request failed for the member. The fix is to refresh the token and retry, not to filter. Low priority: 3 events.                                     |
| `permission denied for table bookmarked_searches`                                                           | Keep, no email   | Sent only by old store builds (§6). The current code no longer runs that query, and a filter added now cannot reach builds that are already installed. |

`Failed to fetch`, `Load failed` and `NetworkError when attempting to fetch resource` are one failure
in three browsers' wording (Chrome, Safari, Firefox). Treat them as one group.

### A new error that is not in the table

Ask, in this order:

1. **Is the name or message ours?** Search the repo for it. If it appears nowhere and the stack frame
   has no file of ours, it comes from the browser engine, an extension or an injected script: search
   the web for the exact message before guessing. If that confirms it, Drop.
2. **Is it an expected condition?** A lost connection, a cancelled request, a token that ran out. If
   our own code throws it, the better fix is to catch it where it is awaited, so it never becomes an
   unhandled error; a filter is the fallback.
3. **Does one event mean anything?** If only a spike matters, Keep without email.
4. Otherwise it is Keep and look at, and it goes to Martin with what was found.

## 3. How each tier is applied

**Drop.** An entry in `SENTRY_IGNORE_ERRORS` in `web/lib/sentry-config.ts`, which `Sentry.init` in
`web/instrumentation-client.ts` receives as `ignoreErrors`: one pattern per error, each with a comment
saying why it is safe to drop. A string matches as a substring of the message, a RegExp as written.
When adding one, add its message to the "drops" cases of `web/tests/unit/sentry-config.test.ts` and
check that none of the "keeps" cases starts matching. A filter only reaches builds shipped after it:
the website on the next deploy, the store apps from the next release. Installed app builds keep
sending the error until members update.

**Keep, no email.** By default Sentry splits these into many issues: the fetch failures of that week
were 12 issues, one per page they happened on, and every new split counts as a new issue and sends an
email. Two steps fix that. In the code, `groupNetworkErrors` (`web/lib/sentry-config.ts`, the
`beforeSend` of the same `Sentry.init`) sets one fingerprint per host, `['network-error', host]`,
which collapses them into one issue for the API and one for Supabase. It only matches a message that
is exactly one of the three fetch failures, with the host Sentry's fetch instrumentation appends in
parentheses, so an error that merely mentions "Failed to fetch" keeps its own grouping. In Sentry,
that issue is then archived "until escalating", so only a spike notifies.

**Keep and look at.** Nothing to do in the code. The alert rule decides who gets an email (§5).

Do not:

- drop by a pattern broad enough to match our own bugs;
- filter API errors by status wholesale (a `429` or a `401` reaching Sentry from the client means a
  member's request failed and nothing in the page handled it);
- resolve, archive or assign issues, or change alert rules, in Sentry unless Martin asks. Reading is
  the default.

## 4. Reading Sentry from Claude Code

Sentry's hosted MCP server gives Claude Code the tools. It is configured per machine, not in the repo:

```bash
claude mcp add --transport http sentry https://mcp.sentry.dev/mcp
```

Then `/mcp` in a session, pick `sentry`, sign in through the browser. The access is that of Martin's
Sentry account, which includes writes.

The organization is `compass-0l` and there is one project, `compass`. Useful tools: `search_issues`
(the list), `get_issue_details` (one issue with its latest event), `search_issue_events` and
`get_issue_tag_values` (how the events of an issue are spread), `get_issue_breadcrumbs` (what the
member did before the error), `find_alert_rules`.

When Martin asks what the latest errors are:

- start from unresolved issues seen in the last 7 days, sorted by last seen;
- report by cause, not issue by issue: several issues are usually one cause (§6);
- give events and members for each group, and say which tier it falls in;
- open the ones that are not in the table of §2 before saying anything about their cause.

## 5. How errors reach Sentry

One Sentry project receives everything: the browser, the app webviews, the Next.js server and the
API all use the same `SENTRY_DSN` (`common/src/hosting/constants.ts`).

- **Client** (`web/instrumentation-client.ts`): on everywhere except local development. It reports
  unhandled errors and unhandled promise rejections by itself, plus what `ErrorBoundary`
  (`web/components/error-boundary.tsx`) and explicit `Sentry.captureException` calls send. Session
  replay runs only on the website and only with consent, never in the app. Traces are sampled at 10%.
- **Next.js server and edge**: `web/sentry.server.config.ts` and `web/sentry.edge.config.ts`, loaded
  by `web/instrumentation.ts`.
- **API** (`backend/api/src/serve.ts`): on in production only. The error middleware reports responses
  with status 500 and above. Below that, only two things are reported explicitly: a Firebase token
  that fails verification for a reason other than expiry, and a request that fails validation
  (`backend/api/src/helpers/endpoint.ts`).

Since the API stays silent on a `4xx`, such an error shows up in Sentry only when the client did not
handle the rejected call, as a client issue named `APIError: ...`. That is how `Too Many Requests` and
`Firebase JWT expired` appear.

Alerting, as of 2026-12-08:

- **"Send a notification for high priority issues"** (alert 409373) emails on a new high-priority
  issue, or an existing issue becoming high priority, at most once per 30 minutes per issue, unless the
  error is one of the known network messages. The exclusions are nine filters on `exception.value`. It
  must not contain `Failed to fetch (`, `Load failed (`,
  `NetworkError when attempting to fetch resource`, `Websocket was closed`,
  `Websocket message with txid`, `auth/network-request-failed` or `Can't find variable: EmptyRanges`,
  and must not be exactly `Failed to fetch` or `Load failed`. The match is a case-insensitive substring
  test, and an event without an exception passes (read in Sentry's source). Before 2026-12-08 the rule
  had no filter at all.
- **"Issue seen by more than 5 users in an hour"** (alert 1588370) emails for any issue past that
  threshold, the excluded ones included, at most once per 3 hours per issue. This is what reports a
  spike of fetch failures. "Users" are IP addresses (§6).
- The exclusions of the first rule repeat the list in `web/lib/sentry-config.ts` on purpose: the code
  only filters builds shipped after it, and the rule quiets the builds already installed. A message
  added to one should be considered for the other.
- **"Uptime check failing"** (alert 1588398) emails when an uptime monitor opens an issue (after 3
  failed checks in a row, about 3 minutes), and when that issue comes back after a recovery. It is
  sourced on the two uptime monitors, not on the issue stream. An uptime issue has no users, so the
  second rule never fires for one, and whether the first does was never confirmed; this rule is the
  one that counts.
- Uptime monitors: the organization has **one seat**, so only one runs. Since 2026-12-08 it is the one
  for the API (monitor 2842640): GET `https://api.compassmeet.com/internal/livez` every 60 seconds,
  with a 10 second timeout. The one for `https://www.compassmeet.com` (monitor 869846) is disabled; a
  second seat needs a pay-as-you-go budget in the billing settings.
- The monitor requests `/internal/livez` and not `/health` because of what each proves. `/health`
  (`backend/api/src/health.ts`) only says the process answers, and stays database-free on purpose.
  `/internal/livez` (`backend/api/src/helpers/liveness.ts`) runs `select 1` with a 5 second budget and
  answers 503 when the database does not reply, so the monitor trips on a database outage too. It is
  also Cloud Run's liveness probe; it has to stay reachable without a key for both.
- No metric alerts.

## 6. Traps when reading events

- **Old store builds.** An event can come from an app build that is months old, running code that has
  since changed. Check the `release` and `nativeApp.version` tags against the current code before
  proposing a fix. COMPASS-5D (`permission denied for table bookmarked_searches`) came from Android
  1.46.0 when the current version was 2.2.0; the query it complains about no longer exists.
- **App or website.** The URL tells: `capacitor://localhost/...` is the iOS app, `https://localhost/...`
  the Android app. The `nativeApp.platform`, `nativeApp.version` and `nativeApp.buildNumber` tags are
  set in `web/pages/_app.tsx` once the native app info has loaded, and not every app event carries
  them (the COMPASS-8C events had none).
- **"Users" are IP addresses.** `Sentry.setUser` is never called, so Sentry counts addresses. One
  member can count as several: the 2 users of COMPASS-8C were one member on one iPhone, with two IPv6
  addresses in the same network block.
- **One cause, many issues.** Sentry groups by page and by message text. Fetch failures split by page;
  the websocket timeouts split because the message contains the transaction id (`txid 140`,
  `txid 17`). Add the issues up before judging how common something is.
- **Counts depend on the window.** `search_issues` with a period returns the events of that period;
  `get_issue_details` returns the lifetime total. COMPASS-5D showed 26 in one and 83 in the other.
- **Minified frames.** The build uploads source maps (`web/next.config.ts`), yet on the events opened
  on 2026-12-08 Sentry reported no matching source map for frames in bundled chunks. Until that is
  fixed, a frame in `_next/static/chunks/...` may be unreadable.
- **The iOS version may be wrong.** The investigation of COMPASS-8C found a public report pairing
  "iOS 18.7" with Safari 26, and concluded that recent iOS versions freeze the version in the user
  agent. Not verified further; do not rely on the iOS version tag alone.

## 7. Case note: `Can't find variable: EmptyRanges` (COMPASS-8C)

17 events from one member's iPhone, in the iOS app, on profile pages, between 2026-12-05 and
2026-12-07. The stack has a single frame with the file name `undefined`.

The error is thrown by WebKit's own script for `<video>` and `<audio>` controls
(`Source/WebCore/Modules/modern-media-controls/media/media-controller.js`). Inside the class, three
getters return a bare `EmptyRanges` where the code needs `MediaController.EmptyRanges`. They are only
reached once the video element the controls belong to has been garbage-collected, which is why it
fires rarely: here, in bursts of 3 to 5 within seconds of the app returning to the foreground.

- Checked against the source: Apple's open-source mirror of WebKit has the bare reference, and
  WebKit's main branch has the corrected one.
- Reported by the investigation, not re-checked: the fix is WebKit bug
  [318284](https://bugs.webkit.org/show_bug.cgi?id=318284), from July 2026; the column numbers of the
  17 events match the `buffered` and `played` getters; other projects report the same error and frame,
  including in plain Mobile Safari.
- Not determined: which iOS release ships the fix, and which of our `<video>` elements sets it off.

Nothing breaks for the member as far as the breadcrumbs show: the app refetches and navigates normally
after each burst. There is nothing to fix on our side, so it is a Drop.

## 8. What is left to do

As of 2026-12-08, in the order I would do them:

1. After the next web deploy, check in Sentry that fetch failures arrive as one issue per host and that
   the dropped messages stop arriving from the website, then archive the per-host issues until they
   escalate.
2. Archive the old, split fetch-failure and websocket issues until they escalate. Installed app builds
   keep feeding them until members update, since the filters only exist in builds made after them.
3. Decide whether the website gets its uptime monitor back, which needs a second seat (§5).
4. Catch the websocket rejections where they are awaited (`common/src/api/websocket-client.ts` rejects
   pending transactions when the socket closes or a message times out), so they stop being unhandled
   errors at all. Taking the transaction id out of the message would also stop the splitting.
5. Investigate COMPASS-15: which page sends enough requests for 3 members to hit the rate limit 30
   times.
6. Handle an expired Firebase token on the client by refreshing it and retrying the call.
7. Find out why source maps are not applied to frames in bundled chunks.
8. Decide whether the fetch failures move to Drop, now that an uptime monitor watches the API.
9. Check the project's Inbound Filters in the Sentry settings (browser extensions, crawlers, legacy
   browsers). They cut noise without a deploy; their current state was not visible through the MCP
   tools.
10. Decide whether to call `Sentry.setUser` with the member's id after sign-in, so that "users" means
    members. This sends an identifier to Sentry, so it is Martin's call.
