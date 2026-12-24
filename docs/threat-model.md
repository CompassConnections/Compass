# Threat model

What Compass protects, from whom, where the lines are drawn, and what it accepts on purpose. Read this
before a security review, and before adding an endpoint, a table, a websocket topic, a fetch made by the
server or a new provider.

**What this file is not.** [`SECURITY.md`](../SECURITY.md) lists the controls in place and how to report a
vulnerability. Open findings are in neither file: the repository is public, so they are kept out of git
(see "Security reviews" in the root [`CLAUDE.md`](../CLAUDE.md)). This file holds only what is safe to
publish: the model.

**Why it exists.** A review without a model fails in two directions. It reports what is public by design
(the open CORS policy, the readable bucket, the committed dev credentials), and it treats a leak of a
members-only field as one finding among forty. §1 says what matters most, §4 what not to report.

## 1. What is protected

In order. A finding is as serious as the highest row it reaches.

| #   | What                                                                                                                                                | Who may read or use it                                                                                                                                       | Reference                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| 1   | **Private messages**                                                                                                                                | The members of the conversation. An administrator reads a 1:1 conversation only when a member attached it to a report, as a copy, and each reading is logged | [`reported-conversations.md`](reported-conversations.md)                             |
| 2   | **Profile fields outside their audience**: a members-only profile to the web, a `connected` or `only_me` field to anyone else                       | The audience the member chose. Many fields are sensitive by nature: orientation, politics, religion, health, neurotype, disability, location                 | [`profile-visibility.md`](profile-visibility.md)                                     |
| 3   | **Who a member is outside Compass**: email address, IP address, device and push tokens                                                              | The member and the server. Kept in `private_*` tables                                                                                                        | [`database-schema.md`](database-schema.md)                                           |
| 4   | **What members do about each other**: blocks, hides, private interest signals, likes, what was viewed or searched, reports and who made them, holds | The member who did it, and moderators for reports and holds. Never the other person                                                                          | [`blocks.md`](blocks.md), [`automatic-moderation.md`](automatic-moderation.md)       |
| 5   | **Administrator power**: ban, hold, delete an account, read a reported conversation, read the questions put to the help assistant                   | Accounts in `adminIds`, nobody else, on `localhost` as in production. Moderators are the same list today                                                     | `common/src/envs/constants.ts`, [`testing.md`](testing.md#test-accounts)             |
| 6   | **Money and uptime**: the paid APIs (models, photo verification, email), and a service that costs under $100 a month                                | Each paid call takes from a quota of the day; every route is rate limited                                                                                    | [`rate-limiting.md`](rate-limiting.md)                                               |
| 7   | **What members are told is true**: the "Verified photo" mark, the accounts on `/financials`, the figures of `/stats`, votes                         | Written by the server from its own data, never from what a client sends                                                                                      | [`photo-verification.md`](photo-verification.md), [`money-pages.md`](money-pages.md) |

**Not protected, because it is public by design:** a public profile and any field its owner opened to the
web; every file in the storage bucket, to anyone who has its address; the source code; the API's schema and
its Swagger page; prompts, options, votes and their results; the accounts and the statistics; the whole
development stack, credentials included.

## 2. Who attacks

| Who                                 | What they start with                                    | What they want                                                                                       | What stands in the way                                                                                           |
| ----------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **A visitor or a scraper**          | The anon database key, the public endpoints, the source | The member table in bulk; members-only profiles                                                      | Grants revoked from `anon`, capped RPCs, the `public` and `directory` rate classes                               |
| **A member**                        | A valid token. An account is free and takes minutes     | Another member's hidden fields, messages or email; to act as them; to reach someone who blocked them | The handler's own check of who owns or may see a row, `redactProfileFor`, the blocks module, the `reach` class   |
| **A member as an author**           | Rich text, a link the server will fetch, an upload      | Script in another member's browser; a request from inside the server's network; a file on our origin | Zod on every prop, the rich-text schema, `safeFetch`, the storage rules                                          |
| **Someone running up the bill**     | Any endpoint that calls a provider or sends email       | Spend, or an outage                                                                                  | The `paid` class and the daily quotas, limits on websocket messages                                              |
| **A person who was banned**         | A new email address, a VPN                              | The same as before, on a clean account                                                               | [`bad-actors.md`](bad-actors.md), [`automatic-moderation.md`](automatic-moderation.md)                           |
| **Anyone with the dev credentials** | Full control of the development stack. That is everyone | A path from dev to production, or real data left in dev                                              | Separate projects on every provider, test data only ([`SECURITY.md`](../SECURITY.md), "Development credentials") |
| **A contributor or a dependency**   | A pull request, a package, a GitHub Action              | Code that runs with production secrets                                                               | Review by the maintainer before merge, CI without secrets for forks, the `deps-check` and `security-pass` skills |

**The member is the attacker to design for.** Signing up costs nothing, so `authed: true` says who is
calling and nothing about what they may see.

Scammers, fake profiles, spammers and harassers act through the product as it is meant to be used. They are
in [`bad-actors.md`](bad-actors.md), not here.

**Not modelled:** an attacker inside a provider (Google, Supabase, Vercel, Firebase and the others listed
on `/privacy` are trusted to do what their terms say); a member's own device or mail account being
compromised; a state. The operator is not defended against either: messages are not end-to-end encrypted,
and `/privacy` says so.

## 3. Where the lines are

The rules that decide most findings. A change that crosses one of them is where a review should slow down.

1. **The browser has no identity in the database.** It talks to PostgREST with the anon key and there is no
   per-user Supabase token, so "readable by the client" means "readable by anyone, in bulk". A table, a
   view, a function or a policy that `anon` can read holds public data or it is a bug
   ([`database-schema.md`](database-schema.md), "Client read access").
2. **Authorization happens in the API, in the handler.** The schema's `authed` flag only establishes the
   caller. Whether this caller owns the row, or may see this profile, is the handler's check, and a check
   made in a React component is not one: old store builds and `curl` skip it.
3. **A profile leaves the server through one function.** `redactProfileFor` decides what each viewer gets,
   for a page, a search result, an email or an image preview. A new query that lists or counts members
   respects visibility, blocks in both directions, the demo account and the space the search is scoped to
   ([`profile-visibility.md`](profile-visibility.md), [`blocks.md`](blocks.md),
   [`demo-account.md`](demo-account.md), [`spaces.md`](spaces.md)).
4. **A websocket topic is refused unless it is listed,** and a public topic carries nothing that depends on
   who is listening ([`websocket-auth.md`](websocket-auth.md)).
5. **An administrator is an id in `adminIds`.** No page and no endpoint has a local bypass, and none may be
   added.
6. **What a member sends is hostile until parsed:** text, a URL, a file, a filter, a redirect target. SQL is
   built with the helpers, never by concatenation.
7. **Logs are outside the boundary.** Message text, tokens, keys and push endpoints do not go into a log
   line or an error sent to Sentry ([`logging-monitoring.md`](logging-monitoring.md),
   [`sentry.md`](sentry.md)).
8. **Dev and prod share nothing.** No real member data is ever loaded into dev, and no dev credential
   reaches a production resource.

## 4. Accepted on purpose

Each of these looks like a finding on a checklist. They are decisions, with the reason written down. Do not
report them again; do report a change that breaks the reason (§5).

| What                                                                                | Why it is accepted                                                                                                                                 | Where it is argued                                                         |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| CORS open to every origin                                                           | The API has no ambient authority: no cookie, no session, a header the caller attaches itself                                                       | [`SECURITY.md`](../SECURITY.md), "CORS"                                    |
| The storage bucket is readable by anyone                                            | Photos are served to signed-out visitors. Writes are pinned to the uploader's folder, by type and size; nothing is replaced or deleted by a client | [`SECURITY.md`](../SECURITY.md), "Media & File Storage"                    |
| An image sent in a message is a file in that bucket                                 | Open to whoever has its address, which is long and unguessable. `/privacy` says so                                                                 | `/privacy`, "What reaches Google"                                          |
| The development credentials are in the repository                                   | So that anyone can run the app. Dev is a public sandbox                                                                                            | [`SECURITY.md`](../SECURITY.md), "Development credentials"                 |
| Messages are encrypted at rest, not end to end                                      | The server reads a first message to check it and writes notifications. The key is in the API's secret store, not at the database host              | `/privacy`, [`first-messages.md`](first-messages.md)                       |
| The API, its schema and the source are public                                       | Compass is open source and says how it works                                                                                                       | `/values`                                                                  |
| No identity check and no background check                                           | Said on `/values` and `/safety`. The "Verified photo" mark claims one thing only                                                                   | [`photo-verification.md`](photo-verification.md)                           |
| The compatibility score is computed on hidden fields too                            | One number over many factors gives little away, and ignoring hidden fields would rank careful people lower. The breakdown is redacted              | [`profile-visibility.md`](profile-visibility.md), "Search, filters and..." |
| A member learns that a profile exists, and its display name, even when it is hidden | The name and nothing else is what a viewer who fails the gate receives                                                                             | [`profile-visibility.md`](profile-visibility.md)                           |

## 5. Tripwires

A change in this list cancels a line of §4 or §3, and the matching fix belongs in the same commit.

- **A cookie, a session or `credentials: true`** on the API: the open CORS policy goes, and CSRF has to be
  considered.
- **A per-user Supabase token in the browser:** every row-level-security policy starts to matter for
  authenticated reads, and each one has to be read again.
- **Real member data in dev,** or a dev key granted anything in production: the committed credentials become
  a vulnerability.
- **A client allowed to replace or delete a stored file, or to upload another type:** the "Verified photo"
  mark and a moderator's reading of a profile rely on a file never changing.
- **A role between member and administrator** (a moderator with its own list, an administrator of one
  space): every admin check has to say which role it means.
- **A new provider that receives what members write,** or a new field sent to an existing one: `/privacy`,
  the terms and §2 of this file change with it.
- **A check moved from the server to the client** for speed. It is no longer a check.

## 6. Using this in a review

- **Rank by §1.** High: reading or changing rows 1 to 3 across accounts, acting as another member or as an
  administrator, a path from dev to production, spend without a ceiling. Medium: row 4, or a high one that
  needs an unlikely condition. Low: hardening with no path to a row of §1.
- **Check against §4 before writing a finding down.** If it is listed, look at the reason, not the fact.
- **Confirm by reading the code path end to end.** No request to production, no exploit attempt.
- **Keep findings out of git.** Not in a commit, a tracked file, an issue or a pull request.
- **Working in dev is not an incident.** Its data, its accounts and its credentials are there to be used
  (root [`CLAUDE.md`](../CLAUDE.md)).
