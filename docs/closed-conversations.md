# Closed conversations

How a member ends a 1:1 conversation, what that locks, and the kind decline that ends one at its first
message. This is B1, B2, B3 and B5 of [`reply-rates.md`](reply-rates.md) §4, as built (2026-12-03).

## The state

A **1:1 channel** is one with exactly two rows in `private_user_message_channel_members`, whatever their
status. In a 1:1 channel, a member whose `status` is `'left'` has **closed** the conversation. No new
column holds it: it is the status the old "Leave chat" already set.

Group channels (three or more rows) are not concerned. There `'left'` is "left the chat", as before: the
member who left loses the thread, and the others see "X left the chat" and keep writing.

Both members can close the same conversation. Each can only reopen their own side.

Closes made before this existed (1:1 "Leave chat") count as closes too: they reappear in the leaver's
Closed conversations, can be reopened, and put the contact rule below on the other member.

The server side lives in `backend/api/src/helpers/closed-conversation.ts` (`getChannelCloseState`,
`assertChannelOpen`, `assertChannelWritable`, `broadcastToAllMembers`); the error codes and sentences in
`common/src/closed-conversations.ts`; the client's pure rules in `web/lib/closed-conversations.ts`.

## The lock

A 1:1 conversation is writable only while neither member has closed it. The API enforces it for both
members:

| Write                | Where                                                  |
| -------------------- | ------------------------------------------------------ |
| A message            | `createPrivateUserMessageMain` (every path that posts) |
| Editing, deleting    | `getChangeableOwnMessage` in `helpers/own-message.ts`  |
| A reaction           | `react-to-message.ts`                                  |
| The typing indicator | `set-channel-typing.ts`                                |

The refusal is a 403 with a sentence an old store build can show as it is, and a context code:

| Who is writing              | Sentence                                            | Code                         |
| --------------------------- | --------------------------------------------------- | ---------------------------- |
| The member who closed it    | "You closed this conversation. Reopen it to write." | `CONVERSATION_CLOSED_BY_YOU` |
| The member it was closed on | "{first name} closed this conversation."            | `CONVERSATION_CLOSED`        |

Before this, "{name} left the chat, so you can't reply" was only the UI: the member still in a 1:1 chat
could post through the API.

## Closing and reopening

- **Close without words**: `leave-private-user-message-channel` (the name is kept, old builds call it).
  In a 1:1 channel the menu item is "Close conversation", with the confirmation "{name} won't be able to
  write to you again. The conversation moves to Closed conversations, where you can read it and reopen
  it." The page then stays where it is and shows the closed state. Groups keep "Leave chat" and its text.
  The endpoint is idempotent: closing again changes nothing and tells nobody. In a 1:1 channel it
  broadcasts to both members, so the other side's composer goes away at once.
- **Reopen**: `reopen-private-user-message-channel` `{channelId}`. Only a member whose own status is
  `'left'` in a 1:1 channel; it sets that member back to `'joined'` and broadcasts to both. It never
  touches the other member's close.

The member who closed keeps the thread, read-only: `get-channel-messages` lets a `'left'` member of a 1:1
channel read it, and `get-last-messages` includes it. In place of the composer they see "You closed this
conversation.", a Reopen button and "{name} can't write to you unless you reopen it."

## "Cannot contact again", one way

While A has closed a 1:1 conversation with B, B cannot reach A by any write that reaches or notifies A.
`assertNotClosedOn` in `helpers/blocks.ts`, beside the block guards, refuses with "This member closed
their conversation with you." (`CLOSED_CONTACT`). It runs on:

- a new conversation (`create-private-user-message-channel`), a group included, after the existing-channel
  lookup: the conversation that already exists still opens, and shows that it is closed;
- a like, a declared interest, a ship naming A;
- an access request to A, and adding A to B's circle (`set-profile-access` approve; revoke and dismiss
  reach nobody and stay open);
- an endorsement on A's profile, a reply aimed at A's comment on a proposal.

It is not a block. Profiles and search stay visible both ways, A may still act towards B, and reopening
lifts it. Staff are treated as the block guards treat them in writes: not exempt. A star is not guarded:
it is a private bookmark that tells nobody.

Not covered: B writing in a group conversation that A is also in. Groups are left as they were; A can
leave the group.

## The inbox

- A side view **Closed conversations**, in the inbox menu beside Banned, Blocked and Deleted, with its
  own empty state ("No closed conversations.").
- A conversation the member closed goes there at once.
- One the other member closed stays in the main list while it holds something unread (their decline,
  say), and moves there by itself once read. Nothing is stored for this: the row's last message from
  the other member is compared with the member's seen time. If the closer reopens and writes, the
  conversation is open and unread again and returns to the main list.
- Closed-by-me conversations never count as unread: the unread badge (`useUnseenPrivateMessageChannels`)
  asks for the channel list without them.
- The badge on the messages icon counts the unread conversations of the main list, and stays until
  each is opened, or marked as read from its row's menu: opening the inbox does not clear it. Unread means someone else wrote after the
  member last opened the conversation (`isUnread`), one never opened included. Conversations in the
  Banned, Blocked and Deleted side views are not counted (`inboxView`, shared with the messages
  page), nor are muted ones.
- No "Closed" chip on inbox rows. The conversation header carries `ClosedBadge`, where `BannedBadge`
  sits.
- Each row carries a short menu, opened by a press and hold on a touch screen and by the "..." shown
  on hover with a mouse: **View profile**, **Mark as read** (unread rows only), **Mute** or
  **Unmute**, **Close conversation** (or **Leave chat** in a group) and **Block**. A conversation the
  member closed offers **Reopen conversation** in place of Close; across a block the row offers
  **Unblock** (or Block) and nothing else. Which entries a row gets is decided in `inboxRowActions`
  (`web/lib/inbox-row-actions.ts`); each does what the same entry of the conversation's own menu
  does, through the same dialog (`LeaveChatModal`) and requests. Report, See members and Copy as
  plain text stay in the conversation, where the messages are in sight. Marking a row the other
  member closed as read moves it to Closed conversations, as reading it does.

`get-channel-memberships` lists closed-by-me 1:1 channels only when the client passes `includeClosed`,
so a build from before this keeps the inbox it had. Each channel row now carries the caller's own
`status`; asked for one channel, it also carries `opener_review_passed`, `short_no_welcome`,
`first_message_user_id`, `has_written` and `closed_after_exchange`, all from metadata (nothing is
decrypted). Since API 1.119.0 the list carries `first_message_user_id`, `first_message_time` and
`has_written` for every channel too, for "Waiting for your answer" ([`waiting-answers.md`](waiting-answers.md)).

## The kind decline

Under a first message the member has not answered, the conversation page shows, above the composer:

```
This message passed our first-message checks: it was written for you and looks genuine.     (only on a stored approval)
{name} says a short "no" is a fine answer.                                            (the sender left the switch on)
On Compass, a short "no" is a fine answer.                                            (otherwise)

[ Reply ]   [ Not for me ]
"Not for me" opens a short, kind no you can edit. Sending it closes the conversation.
```

It shows when all hold (`canOfferDecline`): a 1:1 channel, the first message is the other person's, the
member has written nothing that is not a system line, nobody has closed it, no block, ban or
deleted account has already replaced the composer, and the first message is not from an admin.

**Not under a first message from an admin** (`isDeclineOfferedFor` in
`common/src/closed-conversations.ts`, on the admin list of `common/src/envs/`): none of the card shows,
neither the profile differences, nor the line about a short "no", nor the two buttons. The ready-made
answer says "I don't feel we're the right match", which is no answer to a message written for Compass.
The member answers in the composer or leaves it, and can still close the conversation from the "..."
menu, as any other. The same rule takes "Not for me" off the inbox row and the short no out of the
reminder ([`waiting-answers.md`](waiting-answers.md)), and the switch off the admin's own composer
(below). It decides what is shown only: `decline-first-message` does not refuse on it, so a store build
from before 2.3.0, which still shows the card, can still send its decline.

The general line is one translation key, `messages.decline.general_no_ok`. It is to be replaced by the
survey's figure ("N% of members here would rather get a short no than no answer") once
[`reply-rates.md`](reply-rates.md) §3 has run; until then it claims nothing about what members prefer.

- **Reply** puts the cursor in the composer.
- **Not for me** fills the composer with one ready-made answer and sends nothing. The cursor waits after
  the text, and the member edits it or adds to it. It gives no reason, and there is one answer, not a
  choice of wordings:
  - when the first message passed the review: "Hi {name}, thank you for writing, and for reading my
    profile so carefully. I appreciate it. I don't feel we're the right match, unfortunately. I hope
    you find what you're looking for here."
  - otherwise: "Hi {name}, thank you for writing to me. I don't feel we're the right match,
    unfortunately. I hope you find what you're looking for here." The answer does not thank the sender
    for reading the profile unless the review found that they did.

  It is warm by three small things: it greets the sender by name, it owns the decision ("I don't
  feel", not a verdict on the pair), and it ends on a wish. "Unfortunately" is as far as the regret
  goes: it holds no compliment, no "another time" and no apology, which would each read as a door left
  open. The French answer says "tu", like the rest of the site.

  It is in the reader's interface language (English, French). There were three wordings at
  first ("Thank you", "Brief", "Warm", as chips under the composer) and an empty first line for a
  sentence of the member's own: the three said the same thing at three lengths, and the empty line read
  as a fault in the draft. Cancel restores the empty composer. Under it: "Add a line of your own if you
  like. Sending this closes the conversation. {name} can read your answer but can't write to you
  again. You can reopen it." The send button reads "Send and close"; empty text cannot be
  sent.

Sending calls `decline-first-message` `{channelId, content}`. The server checks the same conditions (1:1,
the caller an active member who has written nothing, the first message the other person's, nobody
closed, the caller may write, no block), then in one transaction inserts the message as an ordinary
`'private'` message with `kind = 'decline'` and sets the caller's status to `'left'`. Then it broadcasts
to both members and notifies the other one like any message: a push, and the email's decline variant
(`stage: 'decline'` in `sendNewMessageEmail`: "{name} answered your message.", the "about fit" sentence,
a button to read it and no Reply button).

A decline is a reply like any other: the reply statistics are unchanged and count it
([`first-messages.md`](first-messages.md), "Reply statistics"). Messages carry `kind` to the client, and
`backend/scripts/first-message-replies-report.ts` counts the declines among the answers.

### What the other side sees

In place of the composer, in a 1:1 conversation the other member closed:

- Closed right away (the closer wrote nothing, or only the decline): "{name} closed this conversation, so
  you can't reply. A no this early is about fit between you two (shared goals and values), not about your
  worth. It took care to write to them, and that was worth doing."
- Closed after an exchange (the closer wrote at least one message that is neither a system line nor a
  decline): "{name} closed this conversation, so you can't reply. Stopping after a few messages is usually
  about fit (shared goals and values) between you two, not about your worth. You gave it a real try, and
  that was worth doing."
- Then: "You'll find it under Closed conversations."

The "about fit" sentence is said here only, not again above the decline bubble. It names goals and
values as what fit means between two people in general: it does not say whose, or that they were this
member's reason, which nobody knows.

## The sender's switch

"Tell {name} a short "no" is a fine answer" (`ShortNoWelcomeSwitch`), with "Shown under your message"
under it, on by default, wherever the first message of a 1:1 conversation is written: the
profile composer (`send-message-button.tsx`) and the conversation page while the channel is empty (which
is where a conversation started from the inbox's "New message" gets its first message, and where "Edit
and try again" puts a refused one back, with the choice it was sent with, through
`web/lib/pending-openers.ts`). An admin has no switch and sends no `shortNoWelcome`: the line it sets is
not shown under their first message. The last choice is remembered on the device (`useShortNoWelcome`). In the
profile composer it sits under the editor, in the part that scrolls, not in the pinned footer, which it
took writing room from. It is a switch, like the other yes/no options in the app, with the text on the left
and the switch on the right: as a checkbox its box sat against the left edge of the composer's scroller,
which clips sideways and cut the focus ring. The label wraps: in German, which the interface
had until 2026-12-19, it did not fit one line on a phone with a name in it.

`create-private-user-message` takes an optional `shortNoWelcome`, stored on the channel
(`short_no_welcome`) only with the opener of a 1:1 conversation. An old client omits it: stored as
null, shown as the general line.

The checks line is not shown for messages sent since 2026-12-29, while the model review is paused
([`first-messages.md`](first-messages.md), "Model review"): the fixed rules cannot say a message was
written for its receiver, so `opener_review_passed` stays false.
The checks line needs `opener_review_passed`, stored with the opener: true only when the model review
approved it in `'enforce'` mode. Staff openers (which skip the review), no verdict, shadow mode and a
`'flag'` decision all store false. See [`first-messages.md`](first-messages.md).

## Old store builds

- They call `get-channel-memberships` without `includeClosed`, so a closed-by-me conversation is not in
  their inbox, as with "Leave chat" before. Opened from a link or a push, it now shows its messages.
- They still show a composer in a closed conversation, and on "Leave chat" in a 1:1 their old text. A
  send is refused with the sentences above, which they show as the error.
- They see the other side's close as "{name} left the chat, so you can't reply."
- They never send `shortNoWelcome`; their openers show the general line.

All schema changes are additive (API 1.111.0).

## Storage

Migration `20261203104417_closed_conversations.sql`: `private_user_message_channels.opener_review_passed`
and `.short_no_welcome` (nullable booleans), `private_user_messages.kind` (nullable text, `'decline'` or
null). The three tables have row level security on and no policy, so the anon key reads none of it.

## Tests

- `backend/api/tests/unit/closed-conversations.unit.test.ts`: the lock for both sides, reopen, the
  decline (each refusal and the success path), the opener facts on insert.
- `backend/api/tests/unit/closed-contact.unit.test.ts`: the contact guard, and each handler it runs in.
- `leave-private-user-message-channel.unit.test.ts`, `get-private-messages.unit.test.ts` (with and
  without `includeClosed`), `create-private-user-message.unit.test.ts` (`shortNoWelcome`),
  `create-private-user-message-channel.unit.test.ts` (the rule on a new channel).
- `backend/api/tests/integration/closed-conversations.integration.test.ts`: the SQL against real
  Postgres.
- `web/tests/unit/closed-conversations.test.ts`: which list a row belongs in, when the decline shows
  (and not under an admin's first message).
