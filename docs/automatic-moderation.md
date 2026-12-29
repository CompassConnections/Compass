# Automatic moderation

What Compass does on its own when nobody is moderating. There is one moderator, who sleeps: for a few
hours a day a report is read by no one. Everything here exists to keep what a bad actor can do in those
hours small, and to leave the judgement to a person in the morning.

Two rules shape every measure:

- **Automatic steps only pause.** They hold an account, hide a post or refuse an action. None of them
  closes an account or tells a member they did something wrong: a moderator lifts or confirms each one,
  and the member is told it is a hold and not a verdict.
- **New accounts get less room.** Scam and spam accounts act within hours of signing up, so most limits
  are tighter in an account's first days and relax on their own.

The numbers are constants, to edit where the table says.

## What runs without a moderator

| Measure                                                                                            | Rule                                                                                       | What happens                                                                            | Constants                                                                                  |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| New-conversation limits                                                                            | more than 3 in 20 minutes, or 10 in 24 hours                                               | hold (`conversation_limit`), #reports post                                              | `MAX_NEW_CHANNELS_PER_BURST`, `MAX_NEW_CHANNELS_PER_DAY` (`common/src/moderation/ban.ts`)  |
| New-conversation limit, first 48 hours                                                             | more than 3 in 24 hours                                                                    | refused (429), no hold                                                                  | `NEW_ACCOUNT_HOURS`, `MAX_NEW_CHANNELS_PER_DAY_NEW_ACCOUNT` (same file)                    |
| Copied first message                                                                               | nearly the same as one sent to someone else                                                | hold (`duplicate_opener`), #reports post                                                | [`first-messages.md`](first-messages.md)                                                   |
| Model review of first messages                                                                     | a scam pattern, or a message mostly about looks                                            | hold (`opener_review`, `opener_looks`), #reports post                                   | [`first-messages.md`](first-messages.md)                                                   |
| Model review unavailable, first 7 days (not in force while the review is paused, since 2026-12-29) | no verdict from the model, where it is configured                                          | the first message is refused (503) and can be sent again                                | `OPENER_REVIEW_REQUIRED_DAYS` (`backend/shared/src/moderation/opener-review.ts`)           |
| Reports about an account                                                                           | 1 counting member in the account's first 7 days, 2 after                                   | hold (`reports`), said on the report's #reports post                                    | `REPORTERS_TO_HOLD`, `REPORTERS_TO_HOLD_NEW_ACCOUNT`, ... (`common/src/moderation/ban.ts`) |
| Reports about a forum post                                                                         | 2 established members                                                                      | the post is hidden until a moderator restores or removes it                             | `FORUM_REPORTERS_TO_HIDE` (`common/src/forum.ts`)                                          |
| Forum limits                                                                                       | 10 threads and 100 replies in 24 hours; 1 thread and 10 replies in a member's first 7 days | refused (429)                                                                           | `common/src/forum.ts` ([`forum.md`](forum.md) §6)                                          |
| Signup checks                                                                                      | the signup address or device of a confirmed abuser (`banned-networks.ts`)                  | applied at signup; not described here                                                   | `backend/shared/src/moderation/`                                                           |
| Signup from a listed VPN                                                                           | one of the networks of `vpn-asns.ts` (`vpn-check.ts`)                                      | a quiet hold (`signup_review`): not said until the member tries to write; #reports post | "The quiet hold of a VPN signup", below                                                    |
| Signup with a banned account's address                                                             | the address of an account that was deleted while banned or on hold                         | the new account starts under that ban, #reports post                                    | `BANNED_EMAIL_HOLD_TTL_DAYS` (`backend/shared/src/moderation/banned-emails.ts`)            |

## What a hold does

A hold is `users.is_banned_from_posting` with a provisional `ban_reason` (`auto_rate_limit`, or
`under_review` for reports). It takes away what can reach other members and leaves the rest:

- The account cannot send messages, start conversations or post, and its profile leaves search. It can
  still browse, except the forum ([`forum.md`](forum.md) §1).
- **What it already sent is put aside.** A conversation whose other member is banned or on hold leaves
  the recipient's inbox for the "Banned users" list of the inbox menu, stops counting as unread and
  leaves "Waiting for your answer" (`inboxView` in `web/lib/inbox-views.ts`); the day-3 reminder skips
  it (`send-answer-reminders.ts`). The email and the push that announced the message have already gone
  out and cannot be taken back. Lifting the hold puts everything back.
- The member reads what happened and that a person will look within `AUTO_BAN_REVIEW_HOURS`
  (`AccountOnHoldNotice`, [`first-messages.md`](first-messages.md), "What a held member is told").
- A moderator lifts or confirms it from the member's profile (`ban-user`).

### What a moderator reads on the profile

A banned or held profile is a wall for everyone but staff. A moderator or an administrator who opens
it gets a bar above the profile (`BannedUserModBar`) with the two decisions, "Genuine: unban" and
"Confirm scam/abuse: make permanent", and since 2026-12-23 which case it is, why, and what the member
has been told:

| Title                               | When                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| Banned for good                     | `ban_reason = 'confirmed_abuse'`. Only "Genuine: unban" is left.                          |
| On hold since signup (VPN)          | cause `signup_review`: the quiet hold below.                                              |
| On hold until the photo is verified | cause `photo_verification`, with the name of whoever asked.                               |
| On hold after reports               | cause `reports`.                                                                          |
| On hold                             | a cause about conversations or first messages (named under the title), or a hold by hand. |
| Banned                              | no reason stored: a signup from a banned device or network.                               |

`ban_reason` cannot say this alone: a signup from a VPN, a photo verification, reports and a hold by
hand are all stored as `under_review` (`holdReasonOfCause`). The cause is in
`private_users.data.holdCause`, which only the member's own client read before. The bar asks
`get-ban-status` for it, an endpoint for moderators and administrators that returns the reason, the
cause and who asked for a photo verification, and nothing else of the private record
(`get-private-user-admin` stays for administrators only). The wording is in
`web/components/moderation/ban-status.ts`, in English like the rest of the bar. After either button
the profile page reads the member again (`web/lib/profile-page-refresh.ts`), so the bar changes or
goes without a reload.

Everything that reaches another member goes through `assertCanWrite`, directly or through
`assertCanInteract`: messages, new conversations, comments, forum posts, votes, events, likes, ships,
declared interests, and since 2026-12-20 a reaction to a message and an RSVP to an event. Taking a
reaction, a like or an RSVP back stays open to a held account.

### The quiet hold of a VPN signup

A signup from a listed VPN network is held like any other account, with one difference: **it is not told
before it tries** (decided 2026-12-20). It browses and edits its profile, and its first screen has no
"Your account is on hold".

- **Stored** as `ban_reason = 'under_review'` with the cause `signup_review` (`placeAutomaticHold`), and
  the cause rides on the signup response so the first page already knows. `isQuietHold`
  (`common/src/moderation/ban.ts`) is the one test.
- **What is left out** is the notice above the profile grid (`profile-grid.tsx`), which every other hold
  shows on each visit. Nothing else changes: the profile is out of search, and the forum is closed to it.
- **When it tries to write or post, it is told the truth.** The action is refused, never pretended:
  "Your account is being reviewed. We check some new accounts by hand before they can write to other
  members or post, and yours is one of them", with the 24 hours and the link to `/contact`. Nothing about
  the network: the name of the cause says nothing of it either, since the member's own client reads it.
- **Why.** Most VPN users are genuine and need not be met with a hold on their first screen; an account
  made to scam learns nothing from the signup before a moderator has looked. A hold that pretended
  messages were sent was considered and refused: a genuine member would write into the void.
- **A store build from before this** does not know the cause and still shows its notice.
- The #reports post says "quiet hold", and a moderator lifts or confirms it as any hold.

### The hold that lifts when a photo is verified

One hold is placed by a moderator and lifted with nobody moderating: "Require photo verification"
([`photo-verification.md`](photo-verification.md) §5.1). It is the ordinary hold, stored as
`ban_reason = 'under_review'` with the cause `photo_verification`, and the member is told at once, with
the button to verify. A live selfie that matches the main photo lifts it in the same request, only while
the cause is still `photo_verification`: a hold a moderator has since replaced is theirs to lift. Requiring
it also writes `holdReviewedTime`, so reports the moderator had already read do not hold the account again
once it is lifted. Nothing places this hold on an account no moderator asked. One case is automatic: a
member who was asked, passed, and then saves a profile whose main photo is not verified is held again,
with a line in #reports, until a selfie matches or a verified photo is the main one again. The request
ends when a moderator takes it back or unbans the account.

## Reports that hold an account

`holdIfReportedEnough` (`backend/api/src/helpers/report-holds.ts`) runs on every report, before the
response is sent (the production API gets almost no CPU afterwards). It counts the different members
whose report counts, and holds the account at the threshold for its age.

A report counts when all of these hold:

- it is open (not resolved), at most `REPORT_HOLD_WINDOW_DAYS` (7) old, and newer than the last time a
  moderator decided on the account (`private_users.data.holdReviewedTime`, written by `ban-user`). A hold
  a moderator lifted is therefore not placed again by the reports they had already read;
- the reporter joined at least `REPORTER_MIN_ACCOUNT_AGE_DAYS` (14) ago and is not banned or on hold.
  An account made to report someone does not count;
- it is a report about the member (the profile or conversation form), and the reported account wrote
  at least one message to the reporter. The `report` endpoint takes the reported id from the client, and
  the message is what ties the two together. Reports of the endpoint's other types (`comment`,
  `contract`) never count: nothing checks whose content they name;
- or it is a report about a forum post (the author is read from the post, never from the client), and
  the reported account is in its first `REPORT_HOLD_NEW_ACCOUNT_DAYS` (7).

| The reported account | Members needed | Forum reports count |
| -------------------- | -------------- | ------------------- |
| In its first 7 days  | 1              | yes                 |
| Older                | 2              | no                  |

The first row is the case the hours without a moderator are dangerous for: a new account writes to
several members, one of them reports it, and its other messages are put aside at once. A wrong hold there
costs a newcomer a few hours. The second row keeps one member from taking another offline alone. An
established member's forum posts do not count towards a hold of their account: what a post can do is
answered by hiding the post, and two members who dislike one post should not close its author's inbox.

Staff are never held by reports, and an account that is already banned keeps the ban it has.

The hold is stored as `ban_reason = 'under_review'` with the cause `reports`, not `auto_rate_limit`: a
store build from before this existed then shows its general "on hold" paragraph, which is true, where
the `auto_rate_limit` one would talk of conversations and first messages. The member reads that other
members reported the account and that a person will read the reports. Who reported, and how many did,
is never said. The reporter is told nothing more than before.

The report's #reports post gains a line when it placed a hold. The report itself is unchanged and is read
at `/admin/reports` as before.

## Forum posts hidden by reports

`hideForumPostIfReportedEnough` (same file) hides a thread or a reply once `FORUM_REPORTERS_TO_HIDE` (2)
different members who joined at least 14 days ago, and are not banned, have open reports about it.

- `hidden` is the flag a moderator sets, so every reader already leaves the post out. The column
  `hide_decided_by` (`'reports'`, `'moderator'` or null) says who decided last.
- Members read "Hidden after reports, until a moderator has read it" in its place, not "Removed by a
  moderator": nobody has read it yet. The API sends `hiddenByReports` for that.
- An admin either restores it or confirms the removal (the post's menu, and the bar under a thread).
  Either records `'moderator'`, and the automatic hide only touches a post nobody has decided on, so a
  restored post is never hidden by reports again.
- The bar is lower than for an account because the step is smaller: one post, one click to undo.

## A banned account that deletes itself

Deleting an account removes the `users` row and the login, so the same address could sign up again
with a clean record: a hold placed overnight was escaped by deleting the account before a moderator
woke up, and a confirmed ban by deleting and coming back. An account can always be deleted, banned or
not; what is closed is the way back in.

- **On deletion** (`removeAccount`), an account with `is_banned_from_posting` leaves a row in
  `banned_emails`: a fingerprint of its address and the `ban_reason` it had. Never the address. The
  fingerprint is an HMAC-SHA256 of the normalised address under the server's key (`keyedFingerprint` in
  `shared/encryption.ts`, the key messages are encrypted with), so it cannot be read back, and cannot
  be tested against a list of addresses without that key. Best-effort: if it cannot be written the
  deletion still goes through, and the failure is logged as an error.
- **On signup** (`create-user-and-profile`), `findBannedEmail` looks the new address up. A match
  starts the account banned, in the signup's transaction:

  | The deleted account was                          | The new account starts                               |
  | ------------------------------------------------ | ---------------------------------------------------- |
  | banned for confirmed abuse                       | banned for confirmed abuse (locked out)              |
  | locked out with no reason (a banned device)      | the same lockout                                     |
  | on a provisional hold (automatic, or by reports) | on hold as `under_review`, for a moderator to review |

  With a banned device or network on the same signup, the stronger of the two applies. The VPN check
  is skipped, as for a banned network, and #reports gets a post that names the new account and not
  the address. The old account cannot be named: it is gone.

- **On unban** (`ban-user`), the row of that account's address is deleted, so a moderator lifting
  the ban of the account that came back also clears the address.

**Normalising.** `normalizeEmail` lower-cases the address, drops a `+tag`, and for Gmail drops the
dots and reads `googlemail.com` as `gmail.com`, so the same inbox does not come back under another
spelling.

**How long.** A confirmed ban, and the device lockout, are kept without limit. A provisional hold is
kept `BANNED_EMAIL_HOLD_TTL_DAYS` (90), as long as an address copied from a ban: nobody ever judged
that account. Expired rows are ignored by the lookup; nothing deletes them yet.

**What it does not do.** It recognises one address. A banned person with a second address is not
recognised by this; the device and network list is what stands there (`banned-networks.ts`), and its
rows survive the deletion too (`on delete set null`).

It is said on [`/privacy`](../web/public/md/privacy.md) (under "Delete your account", in the three
languages) and in "What remains" on `/delete-account`.

## The inbox of a new account

Two limits apply only to new accounts and place no hold:

- **3 new conversations a day in the first 48 hours.** The fourth is refused with a sentence saying
  so. A keen newcomer is the likeliest to reach it, so it is a refusal and not a hold; an account that
  sends them all at once still trips the burst limit, which comes first and does hold.
- **Not in force since 2026-12-29**, while the model review is paused
  ([`first-messages.md`](first-messages.md), "Model review"): no verdict is expected, so no message
  waits for one. What follows comes back with the review.
- **A first message waits for the model review in the first 7 days.** For older accounts an outage of
  the model delivers the message unreviewed, since it must not stop every first message. For a new
  account the message is refused with a 503 asking to try again in a few minutes
  (`OPENER_REVIEW_UNAVAILABLE_CODE`), and the composer keeps the text. Not where the model was never
  configured (`openerReviewConfigured`): local development and the tests have no key, and that is not
  an outage. A message the model's provider refuses to answer at all also reads as no verdict, so a
  new account cannot send it.

## Checking the signup address by hand

Not automatic, but it is the step that follows most of the posts above. "Private info" in the "…" menu
of a profile (admins only, `get-private-user-admin`) shows the address the account was created from
and, under it, what a lookup of that address says:

- **ip place**: city, region and country of the address.
- **network**: its provider, its ASN, and the kind of network (Residential, Wireless, Business, Hosting).
- **services**: VPN, proxy, Tor, compromised, scraper or hosting, with the company behind it when it is
  known. "none detected" otherwise.
- **risk**: the provider's verdict from 0 to 100. A hosting network alone scores 33 and a VPN 50. Tinted
  from `IP_RISK_MODERATE` (26), red from `IP_RISK_HIGH` (51).
- **stated**: the place on the profile.
- **distance**: from the place of the address to the place on the profile, tinted past
  `IP_FAR_FROM_STATED_KM` (500 km). A phone network often places its subscribers in a city a few hundred
  kilometres away, and the address is the one used on the day of signup.

The lookup is made by [proxycheck.io](https://proxycheck.io) (`backend/shared/src/moderation/ip-lookup.ts`,
types and thresholds in `common/src/ip-lookup.ts`). The member's address is sent to it when an admin
opens the panel, never at signup and never in bulk, and `/privacy` says so. An answer is kept in memory
for a day. Without `PROXYCHECK_API_KEY` (an optional secret) the provider allows 100 lookups a day per
calling address, which on Cloud Run is shared with other Google customers; with a free key, 1,000. When
the lookup fails the panel says so and links to a lookup site.

This is separate from the check made at signup (`vpn-check.ts`), which stays offline and knows only the
networks listed in `vpn-asns.ts`.

## What is not built

- **A check on later messages.** Only the first message of a conversation is reviewed. The usual scam
  moves the conversation elsewhere in its second or third message.
- **A second moderator.** `MOD_USER_IDS` (`common/src/envs/constants.ts`) is kept apart from the admin
  list so that one can be added. `ban-user` already accepts a moderator; hiding a forum post is admin
  only.
- **A report threshold on other content** (comments, profiles nobody was written from): those reports
  wait for a moderator.
- **Taking back the notification** of a message whose sender is then held.
- **Deleting expired rows of `banned_emails`.** The lookup ignores them; a daily job could remove them.

## What to watch

- **The hold-to-unban ratio of report holds.** If most are lifted, raise `REPORTERS_TO_HOLD_NEW_ACCOUNT`
  to 2 or shorten `REPORT_HOLD_NEW_ACCOUNT_DAYS`.
- **Newcomers refused a fourth conversation.** The number was chosen without measuring how many genuine
  members start more than 3 conversations in their first two days. This counts them, by day, among
  accounts that were never banned:

  ```sql
  select
    count(*) as members_over_three
  from
    (
      select
        m.user_id
      from
        private_user_message_channel_members m
        join private_user_message_channels c on c.id = m.channel_id
        join users u on u.id = m.user_id
      where
        m.role = 'creator'
        and c.created_time < u.created_time + interval '48 hours'
        and not coalesce(u.is_banned_from_posting, false)
      group by
        m.user_id,
        date_trunc ('day', c.created_time)
      having
        count(*) > 3
    ) over_limit;
  ```

- **Posts hidden and then restored.** Two members can hide any post until morning. If that is used to
  silence a view, raise `FORUM_REPORTERS_TO_HIDE`.

## Tests

- `backend/api/tests/integration/banned-emails.integration.test.ts`, against real Postgres: the
  fingerprint a deleted banned account leaves (and that no address is stored), the same mailbox found
  again under other spellings, the 90 days of a hold, what an unban clears, and the anon key.
  `backend/shared/tests/unit/banned-emails.unit.test.ts` for the normalising, and
  `create-user-and-profile.unit.test.ts` for the ban a matching signup starts under.
- `backend/api/tests/integration/report-holds.integration.test.ts`, against real Postgres: which
  reports count, the two thresholds, what a moderator's decision clears, staff, the forum post two
  members report (hidden, restored, confirmed), and the reply limit of a member's first week.
- `backend/api/tests/unit/report.unit.test.ts`: the rule is asked before the response, and the Discord
  line.
- `backend/api/tests/unit/create-private-user-message-channel.unit.test.ts`: the new-account limit.
- `backend/api/tests/unit/first-message-helper.unit.test.ts`: the refusal when the model has no verdict.
- `common/tests/unit/moderation-ban.test.ts`: the thresholds at their edges.
- `backend/api/tests/unit/get-ban-status.unit.test.ts` and `web/tests/unit/ban-status.test.ts`: what
  the moderator's bar is told and says for each case; `web/tests/unit/profile-page-refresh.test.ts`
  for the page reading the member again.
- `web/tests/unit/account-on-hold.test.ts`: what a member held by reports reads, and what a signup under
  review reads when it tries to write.
- `backend/api/tests/unit/create-user-and-profile.unit.test.ts`: the quiet hold of a VPN signup and its
  cause in the response. `backend/api/tests/unit/react-to-message.unit.test.ts`: no new reaction from a
  held account.
