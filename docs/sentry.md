# Sentry: reading errors and deciding what to do with them

What reaches Sentry, how to read it from Claude Code, and the policy for each kind of error: drop it,
keep it without an email, or alert on it. Read this before answering a question about Sentry errors,
before adding or removing a filter, and before writing code that throws or reports an error on the
client.

Status as of 2026-12-08: the policy below comes from a review of that date. The drop list and the
grouping of fetch failures are deployed. The email rules were changed that day and the
uptime monitor was moved from the website to the API (§5). Also from that day, not yet deployed when
written: events carry the member, the API call and the device state, and the API reports its errors
(§5). [§8](#8-what-is-left-to-do) lists what remains.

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

| Error message contains                                                                                      | Tier             | Why                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Failed to fetch`, `Load failed`, `NetworkError when attempting to fetch resource`, + `api.compassmeet.com` | Keep, no email   | One event is a member's bad connection. A spike is the only view Sentry has of the API being unreachable (§5). About 130 events.                                                                                 |
| The same three messages + `supabase.co`                                                                     | Keep, no email   | Same reasoning. 15 events.                                                                                                                                                                                       |
| `Websocket was closed.`, `Websocket message [with txid N] timed out.`                                       | Drop             | A socket dropping when a phone sleeps or changes network is expected. 39 events.                                                                                                                                 |
| `Firebase: Error (auth/network-request-failed).`                                                            | Drop             | The same network failure under a Firebase name.                                                                                                                                                                  |
| `Can't find variable: EmptyRanges`                                                                          | Drop             | A bug in WebKit's video controls, not our code (§7).                                                                                                                                                             |
| `Invalid call to runtime.sendMessage(). Tab not found.`                                                     | Drop             | A Safari extension on the member's device failing to message its own background, in a page loaded while hidden (COMPASS-90, 2 events on 2026-12-17). `runtime` is the extensions' API; nothing of ours calls it. |
| `window.__firefox__.reader`, `Can't find variable: __firefox__`                                             | Drop             | Scripts Brave on iPhone runs in every page, failing before their own set-up has run (COMPASS-6C to 9K: 50 events from 2 people on 2026-12-22). The frame is the page's address; the name is nowhere in our code. |
| `window.ethereum`                                                                                           | Drop             | Brave on iPhone resetting its own wallet object in a page where it was not set up (COMPASS-6C, 3 events in 90 days). The frame is the page's address; the name is nowhere in our code.                           |
| `profiles cannot be read automatically`                                                                     | Drop             | Our own refusal of a link to LinkedIn and similar sites. The form shows the member that sentence (COMPASS-A4).                                                                                                   |
| `Firebase: Error (auth/internal-error).`, `INTERNAL ASSERTION FAILED: Pending promise was never set`        | Keep and look at | They happen on `/signin` and can mean a sign-in really failed.                                                                                                                                                   |
| `Too Many Requests: rate limit exceeded.`                                                                   | Keep and look at | 30 events from 3 members suggests a page firing too many requests. Not investigated yet (COMPASS-15).                                                                                                            |
| `Firebase JWT expired.`                                                                                     | Keep and look at | A request failed for the member. The fix is to refresh the token and retry, not to filter. Low priority: 3 events.                                                                                               |
| `Firebase held the signed-in user without calling its listeners`                                            | Keep and look at | Ours, a warning (2026-12-19). Firebase had the member and did not finish starting; the page went on with that user (`web/lib/firebase/auth-stall.ts`). Tag `flow:auth-start`.                                    |
| `Firebase has not said who is signed in`                                                                    | Keep and look at | Ours, a warning. No answer from Firebase after 15 seconds in view in one stretch (time out of view is not counted), which nothing rescues: the member is on the loading mark. Same tag.                          |
| `A page change failed, the page is loaded whole`                                                            | Keep and look at | Ours, a warning (2026-12-25, `web/pages/_app.tsx`). Next could not load the next page and loaded its address whole, so the page left lost its scroll. The cause is in the extra `error`. Tag `flow:page-change`. |
| `'removeChild' on 'Node'`, `'insertBefore' on 'Node'`, `The object can not be found here.`                  | Keep and look at | Usually a page the browser has translated: React touches a text node the translation replaced, and the member gets "Something went wrong". Fix the component (COMPASS-3W, 79, 9P).                               |
| `Unsupported upload type`                                                                                   | Keep and look at | Ours, an info message (`web/lib/firebase/storage.ts`). A member chose a file we refuse; `extra` gives its type and extension (COMPASS-81).                                                                       |
| `JSON.parse: unexpected end of data`, `Unexpected end of JSON input`                                        | Keep and look at | An API answer with an empty body. The `api.endpoint` tag says which call (COMPASS-9S).                                                                                                                           |
| `module factory is not available`                                                                           | Keep and look at | A page from one deployment loading code from another. Should have ended with a build id for each deployment, 2026-12-25 (COMPASS-9V).                                                                            |
| `Validation failed`                                                                                         | Keep and look at | Our page sent something the API refuses. `api.endpoint` says which call, and the API's own event lists the fields (COMPASS-5X, 8S).                                                                              |
| `violates foreign key constraint`                                                                           | Keep and look at | Usually an account deleted while someone else was acting on it (COMPASS-92, fixed on 2026-12-26, and COMPASS-A0).                                                                                                |
| `permission denied for table bookmarked_searches`                                                           | Keep, no email   | Sent only by old store builds (§6). The current code no longer runs that query, and a filter added now cannot reach builds that are already installed.                                                           |
| `Connection to Indexed Database server lost`, `Unable to open database file on disk`                        | Keep, no email   | Safari losing the browser's own storage, where Firebase keeps the session (COMPASS-2J, 9Q). A spike could mean sign-ins that do not load.                                                                        |
| `ResizeObserver loop limit exceeded`, `ResizeObserver loop completed with undelivered notifications`        | Keep, no email   | The browser put off a size measurement to the next frame, usually harmless (COMPASS-9R). Not a Drop: we use `ResizeObserver` ourselves.                                                                          |
| `Unable to open Safari`                                                                                     | Keep, no email   | Google sign-in on an iPhone with Guided Access on; the app explains it on screen. In 90 days, only from what looks like Apple's review devices (COMPASS-60).                                                     |
| `The operation was aborted`                                                                                 | Keep, no email   | Firefox's wording for a request cut off, usually because the page was left. Our code cancels no request itself (COMPASS-9T).                                                                                     |
| `evaluating 'window.webkit.messageHandlers'`                                                                | Keep, no email   | Apparently a script of the Facebook and Instagram in-app browsers on iPhone (COMPASS-9N, 9Z). Not a Drop: Capacitor uses the same object in our iOS app.                                                         |

`Failed to fetch`, `Load failed` and `NetworkError when attempting to fetch resource` are one failure
in three browsers' wording (Chrome, Safari, Firefox). Treat them as one group.

One cause of `Firebase has not said who is signed in`, on phones and in Safari on the website, was
Google's sign-in script (`apis.google.com/js/api.js`) not answering: Firebase waited for it at start-up.
It no longer does (2026-12-30, `web/lib/firebase/sign-in-window.ts`). The events from Chrome on Windows,
Firefox and the Android app had another cause, not known.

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
- **API** (`backend/api/src/serve.ts`): the deployed production API only, and errors only (no traces,
  no logs). Three things are reported: an endpoint's unexpected error (a 500), with the endpoint and
  the member (`reportApiError`, called from `apiErrorHandler` in `app.ts`); a Firebase token that fails
  verification for a reason other than expiry; and a request that fails validation
  (`backend/api/src/helpers/endpoint.ts`).
- **In `web/`, Sentry is imported from `@sentry/nextjs` and from nothing else.** `@sentry/node` is the
  API's package, at its own version (10.41.0 when the web was at 10.75.2), and Sentry keeps its client in
  a global keyed by SDK version: a call through the other copy finds no client and does nothing, without
  an error. Four files imported it until 2026-12-15, so in the builds from 2.0.0 to 2.2.0, and on the
  website over the same weeks, three things never reached Sentry: a crash caught by `ErrorBoundary`
  (the "Something went wrong" screen), a failed profile save or extraction (`pages/profile.tsx`,
  `components/optional-profile-form.tsx`), and the `nativeApp.*` tags `_app.tsx` sets. Unhandled errors
  still arrived, since the SDK that was started catches those itself; a crash while a page is drawn is
  handled by the boundary, so nothing else reports it. This is why the crash of 2026-12-13
  (docs/app-updates.md, "Values a build does not know") left no event. ESLint now refuses the import
  (`no-restricted-imports` in `web/eslint.config.mjs`) and `web/tests/unit/error-boundary.test.ts`
  checks the report. The fix reaches the apps from 2.3.0.
- **What the two profile reports attach.** A failed save (`pages/profile.tsx`) attaches the profile
  being saved, so the report shows what the API refused (Martin, 2026-12-15). A failed extraction or
  transcription (`components/optional-profile-form.tsx`) attaches the error alone: the text a member
  pasted or linked was taken out when the import was fixed. Neither attaches the account object any
  more; the member is on the report by id and username. None of this arrived before the fix, and the
  privacy policy names only the IP address, the account id and the username under Sentry: it does not
  yet say that a failed save sends the profile.
- **Until the API deploy that follows 2026-12-08, the API reported nothing.** Sentry was enabled on
  `NODE_ENV === 'production'`, which nothing in the image or the Cloud Run config sets, and an
  endpoint's 500 was answered by a handler that never passed it on. Sentry held no API event for the
  30 days before. An "API error" seen in Sentry before that date is the client's view of it.

Since the API stays silent on a `4xx`, such an error shows up in Sentry only when the client did not
handle the rejected call, as a client issue named `APIError: ...`. That is how `Too Many Requests` and
`Firebase JWT expired` appear.

### What an event carries

Added on 2026-12-08, so events from builds made before that lack them.

| On the event                                          | What it answers                                                 | Set in                                                                                                 |
| ----------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| User `id` and `username` (client), `id` (API)         | Which member. Search `user.id:` or `user.username:`             | `web/components/auth-context.tsx`; `reportApiError`                                                    |
| `api.endpoint`, `api.method`, `api.status`            | Which API call failed, and with what status                     | `markApiCall` in the API client (`common/src/util/api.ts`), read by `apiCallTags`; `reportApiError`    |
| `device.online`, `page.visibility`, `connection.type` | A lost connection or a hidden page, as opposed to a page in use | `deviceStateTags` (`web/lib/sentry-config.ts`). The connection type exists in Chromium only            |
| `page.just_resumed`                                   | Whether the page came back to the foreground under 10 s before  | Same. Absent when the page never left the foreground                                                   |
| `nativeApp.platform`, `nativeApp.version`             | Which app and version, from the first event on                  | `web/instrumentation-client.ts`, from the build; `_app.tsx` adds `nativeApp.buildNumber` once known    |
| Trace headers on requests to the API                  | The API's error for the same request, in the trace view         | `TRACE_PROPAGATION_TARGETS`. Not checked on a deployed build, and the API sends no spans (errors only) |

The member's id and username go to Sentry since that date; the privacy policy says so under Sentry
(`web/public/md/privacy.md` and its `fr/` and `de/` copies). The store listings may need the same
statement (crash data linked to the account); that was not checked.

Source maps: the website's build uploads them (Vercel holds the token). The app builds
(`cd-android.yml`, `cd-ios.yml`) pass `SENTRY_AUTH_TOKEN` to the build since 2026-12-08, but the
GitHub secret has to exist for the upload to happen; without it the build passes and uploads nothing.
The maps go to Sentry and are deleted from the output: none ships in the app. Some app frames were
readable before, because a chunk identical in the web and app builds shares its debug ID, and so the
map the website's build uploaded.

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

### Checking that reports arrive

`/sentry-example-page` is in the website and in both apps, and has two buttons for the two ways an
error reaches Sentry:

- **Throw Sample Error** throws in a click handler: an unhandled error, which the SDK catches by itself.
- **Crash While Rendering** throws while the page is drawn, which lands on the "Something went wrong"
  screen. Only that screen reports it, so this is the button that proves the path which was broken
  from 2.0.0 to 2.2.0.

Reporting is off on a local dev server (`IS_LOCAL`) and on in every app build, so check on the deployed
website, or in an app with its bundle inside (`yarn build-sync-android`, a TestFlight build), not in an
app that loads the dev server. A report that went through the screen has a `react` context with a
component stack. From an app it also carries `nativeApp.version` and `nativeApp.buildNumber`, and its
URL starts with `https://localhost/` (Android) or `capacitor://localhost/` (iOS). The screen itself
names the build under its buttons ("Compass 2.3.0 · iOS", "Web · 32c14bc").

## 6. Traps when reading events

- **Old store builds.** An event can come from an app build that is months old, running code that has
  since changed. Check the `release` and `nativeApp.version` tags against the current code before
  proposing a fix. COMPASS-5D (`permission denied for table bookmarked_searches`) came from Android
  1.46.0 when the current version was 2.2.0; the query it complains about no longer exists.
- **App or website.** The URL tells: `capacitor://localhost/...` is the iOS app, `https://localhost/...`
  the Android app. Builds from before 2026-12-08 set the `nativeApp.*` tags only once the native app
  info had loaded (`web/pages/_app.tsx`), and not every event carries them (the COMPASS-8C events had
  none). In 2.0.0 and 2.1.0 no event carries them at all: `_app.tsx` set them through `@sentry/node`
  (§5). 2.2.0 has the platform and the version from `instrumentation-client.ts`, and no build number.
  The `release` tag is the commit the bundle was built at, and tells the build when the tags do not
  (`6246585c` is iOS 2.1.0, `b8c0b271` is 2.2.0 on both platforms).
- **"Users" may be IP addresses.** Builds from before 2026-12-08 never identify the member, so for
  their events Sentry counts addresses, and one member can count as several: the 2 users of COMPASS-8C
  were one member on one iPhone, with two IPv6 addresses in the same network block. An event from a
  signed-out visitor has only an address in any build.
- **One cause, many issues.** Sentry groups by page and by message text. Fetch failures split by page;
  the websocket timeouts split because the message contains the transaction id (`txid 140`,
  `txid 17`). Add the issues up before judging how common something is.
- **Counts depend on the window.** `search_issues` with a period returns the events of that period;
  `get_issue_details` returns the lifetime total. COMPASS-5D showed 26 in one and 83 in the other.
- **Minified frames.** On the app events opened on 2026-12-08 Sentry reported no matching source map
  for frames in bundled chunks: the app builds uploaded none (§5). A frame in
  `_next/static/chunks/...` from an app build made before the secret existed stays unreadable.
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

1. Confirm the grouping on the next real failure: a failed fetch from another page or browser should
   add to COMPASS-8J (the API) or COMPASS-8K (Supabase), the two issues the deployed build opened on
   2026-12-08, and not open a new one. An event's "Event Grouping Information" in Sentry shows the
   fingerprint.
2. Nothing to archive for now: on 2026-12-08 the 43 unresolved issues for fetch failures, the
   websocket messages, `auth/network-request-failed` and `EmptyRanges` were archived until they
   escalate, COMPASS-8J and COMPASS-8K included. An old app build can still open a new split issue;
   archive it the same way.
3. Decide whether the website gets its uptime monitor back, which needs a second seat (§5).
4. Done on 2026-12-08, kept here for the mechanism: the subscription hook
   (`web/hooks/use-api-subscription.ts`) used `.catch(opts.onError)` with no caller passing
   `onError`, so a socket closing under a pending subscribe was an unhandled error. It now drops a
   `WebsocketUnavailableError` (closed, or no answer in time) and lets anything else surface. The
   timeout message no longer carries the transaction id. The two entries in the drop list stay as a
   net, and old app builds still send the old messages.
5. Investigate COMPASS-15: which page sends enough requests for 3 members to hit the rate limit 30
   times.
6. Handle an expired Firebase token on the client by refreshing it and retrying the call.
7. Create the `SENTRY_AUTH_TOKEN` GitHub secret (a Sentry organization auth token) so the app builds
   upload their source maps, then check after the first build that no `.map` file is in the AAB.
8. Decide whether the fetch failures move to Drop, now that an uptime monitor watches the API.
9. Check the project's Inbound Filters in the Sentry settings (browser extensions, crawlers, legacy
   browsers). They cut noise without a deploy; their current state was not visible through the MCP
   tools.
10. After the API deploy, look at what the API sends. Failed request validation is reported every
    time and its volume is unknown; if it floods the project, drop that capture. Then decide whether
    to turn on API traces (`tracesSampleRate` in `serve.ts`), which uses span quota.
11. Check whether the App Store privacy details and the Play data safety form need updating, now that
    error reports carry the member's id and username.
