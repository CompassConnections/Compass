# First messages waiting for an answer

What a member is shown about the first messages they have not answered, read or not, and the one
reminder they get. This is A3 and A4 of [`reply-rates.md`](reply-rates.md) §4, as built (2026-12-08),
with a mark on the messages icon that the plan did not have.

Opening a conversation clears its unread state, so a first message that was read and left alone used
to vanish from every signal. Reading is not answering: these four keep it in sight until the member
replies or declines, for a while.

The numbers are in `common/src/waiting-answers.ts`, to edit there:

| Constant                     | Value | What it sets                                                |
| ---------------------------- | ----- | ----------------------------------------------------------- |
| `WAITING_ANSWER_MAX_DAYS`    | 365   | How long a first message is shown as waiting                |
| `ANSWER_REMINDER_AFTER_DAYS` | 3     | The reminder goes out once the message has waited this long |
| `ANSWER_REMINDER_UNTIL_DAYS` | 30    | And never for a message older than this                     |

## What "waiting" means

A first message waits for the member's answer when all of these hold (`isWaitingForAnswer` in
`web/lib/closed-conversations.ts`, on top of `isUnansweredFirstMessage`, which the kind decline's own
rule, `canOfferDecline`, is built on too):

- a 1:1 conversation, whose first message that is not a system line is the other person's;
- the member has written nothing in it. Any message of theirs ends the wait, the kind decline
  included ([`closed-conversations.md`](closed-conversations.md));
- nobody has closed it;
- it is in the inbox's main list: the other person is not blocked, banned or a deleted account
  (`inboxView` in `web/lib/inbox-views.ts`);
- the first message is at most `WAITING_ANSWER_MAX_DAYS` old.

Whether the member has opened the conversation plays no part.

A first message from an admin waits like any other, with the group, the mark and the reminder. It only
never offers the kind decline (`isDeclineOfferedFor`, [`closed-conversations.md`](closed-conversations.md)):
its row has "Reply" alone, and its reminder says nothing about a no.

After 365 days the conversation goes back among the others and the mark goes out, without a word. In
practice a first message stays in sight until the member replies or declines: the limit only keeps a
very old one from staying there forever. Nothing is sent on the member's behalf, and nothing is shown
to anyone else.

`get-channel-memberships` carries what the rule needs in its list, from API 1.119.0: per channel,
`first_message_user_id`, `first_message_time` and `has_written`, all from metadata (nothing is
decrypted). With an older API nothing is waiting.

## The inbox

- **"Waiting for your answer"** is a group at the top of the main list, above "Other conversations",
  with one line under its heading: "A short "no" is a fine answer. "Not for me" opens one you can edit."
  The line shows only when a row of the group offers "Not for me", so not when every waiting message
  is from an admin. The second heading shows only when both groups hold a row. The side views (Closed,
  Banned, Blocked, Deleted) have no such group.
- A row stays in the group once read. It loses its bold and its dot like any read row, and keeps its
  place and its two actions. It carries no label of its own: the heading above says what it is.
- Each row has **Reply** and **Not for me** under its preview. Reply opens the conversation. "Not for
  me" opens it with the ready-made short no in the composer (`/messages/{id}?decline=1`,
  `DECLINE_QUERY_PARAM`), as the button under the message does. Nothing is sent until the member
  presses "Send and close", and the parameter leaves the address once it has been used. A row whose
  first message is from an admin has "Reply" only.
- The row leaves the group as soon as the member's own message is the last one, before the channel
  list is fetched again.
- A muted conversation is still listed in the group.

## The mark on the messages icon

With nothing unread and at least one first message waiting, the messages icon carries a small ring
where the unread count sits (`InternalUnseenMessagesBubble` in
`web/components/messaging/messages-icon.tsx`). No number, and quieter than the count, which wins when
there is one. It goes out with a reply, a "Not for me", or the 365 days.

Muted conversations do not light it, as they do not count as unread. Like the count, it follows the
member's browser setting for new messages. The tab title is not changed.

## The reminder

Once, three days after the first message, the member it was written to gets "{name} is still waiting
for an answer" by email and push. 84% of answers come within three days and almost none after seven,
so this is while an answer is still likely.

`sendAnswerReminders` (`backend/api/src/send-answer-reminders.ts`) picks the conversations in SQL:

- a 1:1 conversation whose first message is between 3 and 30 days old. With a daily run that is day 3
  in practice. The upper bound is what missed runs can catch up on. It also sets how far back the first
  runs reach after the reminder ships: first messages up to a month old get theirs, oldest first and
  50 per run, and nothing older does;
- the receiver has written nothing, neither member has closed it, and the receiver has not muted it;
- neither member is banned, and the receiver has not reported the sender;
- no reminder was sent for it before (`private_user_message_channels.answer_reminder_time`).

Then, per conversation: no reminder across a block (either way), and each channel follows the
member's own setting for new messages, so no email to someone who turned those off and no push to a
device they turned off. The conversation is claimed (`answer_reminder_time` set) before anything is
sent, so two runs cannot send two reminders, and a send that fails costs the reminder rather than
risking a second.

- **Email** (`backend/email/emails/answer-reminder.tsx`): the heading, who wrote (photo, name, age and
  city), one paragraph saying a short "no" is a fine answer, a "Read & reply" button and a "Decline
  kindly" link beside it, and "This is the only reminder we send about this message." The link opens
  the conversation with the short no ready to edit. It must not send on click: mail clients follow
  links on their own.
- **Push**: the sender's name as title, "Still waiting for your answer. A short "no" is a fine answer
  too.", and the conversation as link. A plain push, the shape every installed build shows: no reply
  action, and not grouped with the conversation's messages.
- **When an admin wrote the first message**: the email's paragraph is "{name} wrote to you {days} days
  ago." (`email.answer_reminder.body_plain`), with the button and no "Decline kindly" link, and the push
  is "Still waiting for your answer." (`push.answer_reminder.body_plain`).

It runs inside the daily search-alert job (`sendSearchNotifications`), the one job sure to be
scheduled, where a failure is logged and costs nobody their alerts. `POST /internal/send-answer-reminders`
runs it alone, behind the internal key, and takes `{"dryRun": true}` to count without sending or
claiming, and `{"batchSize": n}` (50 by default).

## Not built

- Nothing blocks a member with messages waiting from writing to someone new (C3 of
  [`reply-rates.md`](reply-rates.md)), and the composer does not mention them.
- No "Not now, remind me later", and no count of answered first messages shown to the member.
- The notice to the sender after 14 days of silence (B4) is still not built.

## Tests

- `web/tests/unit/closed-conversations.test.ts`: `isWaitingForAnswer`.
- `backend/api/tests/unit/answer-reminder-email.unit.test.ts`: the email's two ways out, and the one
  it keeps when an admin wrote the first message.
- `backend/api/tests/integration/waiting-answers.integration.test.ts`: the list's fields, which
  conversations are due a reminder, the claim, and one run end to end with the sends mocked.
