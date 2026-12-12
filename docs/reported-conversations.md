# Reported conversations

How a member attaches a 1:1 conversation to a report, how it is kept, who reads it and when it goes. As
built (2026-12-03).

A report about what someone wrote in a private conversation used to reach the moderators as a description
alone. Messages are encrypted per row and no admin endpoint read them, and the reported person could still
edit or hard-delete what they had sent, so a report about a message often could not be checked, and a
report that cannot be checked cannot lead to a removal. Now the reporter can attach the conversation, and
it is copied as it stands at that moment.

## What the reporter sees

`ReportUser` (`web/components/profile/report-user.tsx`) takes an optional `conversation` (`channelId`, and
`messageId` when opened from a message). The conversation page passes it only in a 1:1 conversation
(`isOneOnOneChannel`: exactly one other member, whatever their status). From a profile, and in a group, the
form is as before.

With a conversation, the form adds one checkbox between the reasons and the details, ticked by default:

- **Include this conversation** (`report.user.conversation.label`)
- Ticked: "A Compass administrator will read this conversation, your messages and theirs, to check your
  report. Nobody else sees it." (`report.user.conversation.help`), and, when opened from a message, "The
  message you chose is marked for the administrator." (`report.user.conversation.anchor`)
- Unticked: "Without the conversation, this report is counted but cannot lead to a removal on its own."
  (`report.user.conversation.without`)

It is a statement of what happens, not a request for consent: the reporter is one of the two people in
the conversation and is choosing to show it. The other person is not told, as with any report.

The hint and the two buttons are pinned to the bottom of the dialog and the fields scroll under them: with
this block the form is taller than a phone's dialog, and the buttons had scrolled out of sight. The reasons'
labels may wrap here (the shared `Checkbox` keeps a label on one line), since the longest French one is
wider than the form on a phone. The checkbox sits above the details for the same reason: the last field is
the one that scrolls under the buttons, and the statement has to be on screen before anyone sends.

Two ways to open the form from a conversation:

- the header menu's **Report**, as before (no message marked);
- **Report** on one of the other person's messages, which marks that message. It is in the same per-message
  menu as Edit and Delete on one's own messages: the press-and-hold menu on touch, the "..." on hover with
  a mouse (`ChatMessageRow` in `web/components/chat/chat-message.tsx`, `otherItems` in `MessageBubble`).
  The "..." used to appear only on one's own messages; in a 1:1 conversation it now appears on the other
  person's too, holding Report. Not on system notices, not in groups, and not once the other side is gone
  (account deleted or banned), like the header item.

## The API

`report` takes two optional props, `channelId` and `messageId`. An old client sends neither and gets the
behaviour it had (additive, API 1.112.0). With `channelId`, `assertReportableConversation`
(`backend/api/src/helpers/reported-conversations.ts`) refuses, before anything is written:

| Case                                                     | Answer |
| -------------------------------------------------------- | ------ |
| `messageId` without `channelId`                          | 400    |
| The reporter is not a member of the channel (or no such) | 403    |
| The reported person (`contentOwnerId`) is not a member   | 400    |
| The channel does not have exactly two members (a group)  | 400    |
| `messageId` is not a message of that channel             | 400    |

Membership is checked in any status. A member who closed the conversation (`'left'`,
[`closed-conversations.md`](closed-conversations.md)) can still attach it: closing is often what comes just
before a report.

## The freeze

In one transaction, before the response is sent:

1. the `reports` row, as before;
2. a `report_conversations` row: the report (`report_id` = `reports.content_id`, the table's primary key),
   the channel, both participants, the anchor message;
3. one `insert ... select` that copies the channel's rows from `private_user_messages` into
   `report_conversation_messages`: message id, author, created time, visibility, `kind` (a decline stays
   marked as one), `ciphertext`, `iv`, `tag`, `is_edited`, `edited_at`. The rows are copied still encrypted;
   nothing is decrypted until an admin opens the copy. System notices are left out, as
   `get-channel-messages` leaves them out for the members: the copy is the conversation they read;
4. the count of copied messages, on the `report_conversations` row.

Being one statement inside the report's transaction, the copy is one snapshot of the channel. A message
sent after it is not in the copy. One the reported person deletes or edits afterwards (`delete-message`
hard-deletes, `edit-message` overwrites) is still in it as it was. An edit made before the report shows as
edited, with the text as it stood then: the text before that edit was never kept, so it cannot be shown.

Nothing of this runs in the report's continuation: the prod API is on Cloud Run with its CPU throttled
once the response is sent, so a continuation is not sure to run, and a deletion in the meantime would be
lost. The continuation only posts to Discord.

## Discord

The #reports post gains one line: `**Conversation:** not attached` or `attached, N messages` (with ", one
marked by the reporter" when there is an anchor), and a link to `/admin/reports`. Never any message text:
a private conversation is read on the admin page, where the reading is logged.

A report can also put the reported account on hold before a moderator reads it
([`automatic-moderation.md`](automatic-moderation.md)): the post then gains an "Automatic hold" line.

## Who can read it

Administrators only (`throwErrorIfNotAdmin`), not moderators who are not administrators, on three endpoints,
all in the Admin tag:

- `get-reports` `{status?: 'open' | 'resolved' | 'all', limit?}`: reports newest first, with the reporter,
  the reported person, the description, the time, whether a conversation is attached (message count,
  whether one is marked, when the copy was deleted), the resolution, and every reading of the conversation
  (who, when). "Load more" asks again with a larger limit, as on `/admin/contact`.
- `get-report-conversation` `{reportId}`: the copy, decrypted, with the two participants, the anchor and
  when it was made. It first writes a row to `report_conversation_reads` (report, admin, time), and only
  then reads a message, so there is no reading without its log line. It is a POST so nothing caches or
  prefetches it, and the page asks for it once per opening. A resolved report is refused (403), a report
  with no conversation or a deleted copy is a 404, and neither is logged. A message that cannot be
  decrypted comes back with no content rather than hiding the rest.
- `resolve-report` `{reportId, note?, reopen?}`: records who resolved it, when, and an optional note of up
  to 500 characters. Resolving twice keeps the first resolution, which is what the 30 days run from.
  `reopen: true` clears the resolution, for a contested decision, so the copy can be read again while it
  is still kept (reopening a report whose copy was deleted brings nothing back).

Banning is not on these endpoints. It stays where it was: the reported person's profile.

## The admin page

`/admin/reports` (`web/pages/admin/reports.tsx`), linked from the admin index beside `/admin/contact`, in
the same frame: the counts (open, in all), an intro that says opening a conversation is logged with the
admin's name, a filter (Open, the default; Resolved; All), the list and "Load more".

Each row: the reported person and the reporter (links to their profiles), when, the description, whether a
conversation is attached and how many messages, who read it and when, the resolution and its note. Actions:
**Read conversation** (only on an open report with a copy), **Profile** (theirs, where banning is),
**Resolve** with an optional note, or **Reopen** on a resolved one.

**Read conversation** opens the copy read-only in a dialog that says the reading is logged. The two sides
are laid out as the reporter saw them: the reporter's messages on the right, on the own-message bubble, the
reported person's on the left, with a key above the thread and the author's name at the start of each run.
Each message shows its date and time, "edited" with the edit time, and "sent through "Not for me"" for a
decline. The marked message has an accent border and the caption "The message the reporter chose", and the
dialog opens scrolled to it. Closing the dialog refreshes the list, so the new reading shows.

Not translated, like everything under `/admin`.

## Resolution and deletion

A resolved report's conversation can no longer be read. The copied messages are deleted 30 days after
resolution (`REPORTED_CONVERSATION_RETENTION_DAYS` in `common/src/reports.ts`), which leaves time to reopen
a contested decision. `purgeResolvedReportedConversations` deletes them and sets
`report_conversations.purged_time`, so the list still says that a conversation was attached and when its
copy went. The report, its resolution and the read log are kept. Reopening clears the resolution (who,
when, the note); the read log is untouched.

It runs daily inside the search-alert job (`/internal/send-search-notifications`, the one daily job that is
sure to be scheduled; a failure there is logged and costs nobody their alerts), and on its own at
`/internal/purge-reported-conversations` (same `x-api-key`), for scheduling it separately or running it by
hand. It is safe to run any number of times.

When either participant deletes their account, the copy goes at once: `report_conversations.reporter_id`
and `.reported_id` reference `users` with `on delete cascade`, and the messages cascade from it.
`delete-me` deletes the `users` row, so this holds for every account deletion. The `reports` row itself
survives, as before (`user_id` and `content_owner_id` are `on delete set null`), and so does the read log.

## Storage

Migration `20261203145420_reported_conversations.sql`:

- `reports.resolved_time`, `.resolved_by` (users, `on delete set null`), `.resolution_note`;
- `report_conversations`: `report_id` (primary key, references `reports(content_id)`, cascade),
  `channel_id` (no foreign key: the copy is what is kept), `reporter_id`, `reported_id` (users, cascade),
  `anchor_message_id`, `message_count`, `created_time`, `purged_time`;
- `report_conversation_messages`: the copied rows, keyed by `(report_id, message_id)`, cascading from
  `report_conversations`;
- `report_conversation_reads`: `id`, `report_id` (references `reports`, cascade), `admin_id` (users, set
  null, so a reading outlives the admin's account), `read_time`.

Row level security is on with no policy on the three new tables, like `contact`: the browser holds only the
anon key, so anything it could read would be public. The API reads them directly.

## What the policies say

The privacy policy has a section, "When a conversation is reported", after "Who sees your profile": the copy
as it stood, kept with the report, read by an administrator to decide on it, each reading logged,
moderators who are not administrators cannot read it, nothing else in anyone's messages is read for a
report, and the copy's deletion (30 days after resolution, at once on either person's account deletion).
The terms' sentence on reporting a conversation from inside it says the reporter can include it for an
administrator to read, and links there. Both in English, French and German (`web/public/md/`, `fr/`,
`de/`). The copies under `android/app/src/main/assets/public/` and `ios/App/App/public/` are not tracked:
Capacitor copies the web export there at build time.

## Not built

- **Group conversations.** A group holds the messages of people who reported nobody. The form does not
  offer the checkbox there, and the API refuses a channel that does not have exactly two members.
- **Reading the reported person's other conversations.** Only the conversation the reporter was part of
  and chose to include is read. A pattern across members is judged on counts that need no message text:
  reports, blocks, duplicate openers, first-message verdicts.
- **Moderators who are not administrators.** They see what any member sees, as the privacy policy says;
  the three endpoints are admin-only.
- **AI tools on a reported conversation.** The privacy policy says administrators do not use them on
  private conversations between other people, and a reported conversation is one. The copy is never sent
  to a model.
- **A ban button on the page.** Banning stays on the profile.
- **Keeping the text before an edit made before the report.** It was never stored.

## Tests

- `backend/api/tests/unit/report.unit.test.ts`: the report with and without a conversation, each refusal,
  that the copy runs in the report's transaction, the Discord line.
- `backend/api/tests/unit/reported-conversations.unit.test.ts`: `get-reports`, `get-report-conversation`
  (admin only, the log written before any message is read, a failed decryption, resolved and missing
  copies), `resolve-report`, the purge.
- `backend/api/tests/integration/reported-conversations.integration.test.ts`: against real Postgres, the
  freeze (later deletions, edits and messages do not reach the copy), the log, a closed conversation
  attached and groups and strangers refused with nothing written, resolution, the 30-day purge and
  reopening, and the cascade on account deletion. `anon-access.integration.test.ts` covers the three new
  tables (not readable with the anon key).
