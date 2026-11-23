# Message reactions

Emoji reactions on chat messages are **switched off in the UI** (since 2026-11-23). This records why,
what is still in place, and the rules to follow if we change our mind.

## Why they are off

Compass is for deep 1-on-1 connections, and the main risk of reactions is that they replace words. A
long, considered message answered with a 👍 feels worse than no reply at all, and a reaction is the
easiest response to give. The other costs:

- **Ambiguity.** Between two people who have not met, a ❤️ can mean interest, sympathy or "noted".
- **Stalled threads.** A reaction gives the other person nothing to answer.
- **Swipe-app feel.** Emoji taps are the vocabulary of the low-investment apps Compass is positioned
  against.

What we give up by not having them:

- **Acknowledgement without noise.** "I saw this and it landed", without sending filler.
- **Graceful endings.** A ❤️ on the last message closes a conversation more warmly than silence.
- **Pointing at one line.** Showing which part of a long message resonated.
- **Room for slow repliers.** React now, write properly later, so the sender is not left wondering.
- **Convention.** Every other chat app has them; people will long-press and expect them.

## Current state

| Piece                                                                 | State                                                                                                                          |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `MESSAGE_REACTIONS_ENABLED` in `web/lib/util/message-reactions.ts`    | `false`. The one switch for everything below in the UI.                                                                        |
| "Add Reaction" in the message menus                                   | Hidden, in the picker host (`message-actions.tsx`) and in the touch menu (`message-bubble.tsx`).                               |
| Emoji picker (`REACTIONS` in `message-actions.tsx`)                   | Still in the code, with no way to open it.                                                                                     |
| Press-and-hold menu on touch (`message-bubble.tsx`)                   | Copy text and Select text on any message, Edit and Delete on your own. "Add Reaction" is its last entry, hidden by the switch. |
| Chips under a message (`message-reactions.tsx`)                       | Reactions left before the switch still show. You can tap your own to remove it; you cannot join another.                       |
| `react-to-message` endpoint, `private_user_messages.reactions` column | Untouched. Nothing was removed on the backend, and no data was deleted.                                                        |

The switch is UI only, so the endpoint still accepts a reaction from anyone who calls it directly.
That was accepted: the point is to stop offering reactions, not to forbid them.

## If we turn them back on

Flipping `MESSAGE_REACTIONS_ENABLED` brings back what existed before, which does **not** meet the rules
below. Do this work first.

1. **Reactions never count as a reply.** They must not satisfy the first-message requirements
   ([`first-messages.md`](first-messages.md)), clear a "your turn" state, or count in any
   responsiveness metric. Today a reaction only updates the `reactions` column and broadcasts to the
   channel, so this holds; keep it true for anything built later on top of "has replied".
2. **One reaction per person per message, from a small warm set, with no 👎.** Today neither half
   holds: `REACTIONS` includes 👎, the endpoint takes any string (`reaction: z.string()` in
   `common/src/api/schema.ts`), and a member can put several emojis on one message. Enforce the set
   and the one-per-person rule in `react-to-message`, where picking a second emoji replaces the first.
3. **Quiet notifications.** No push and no email for a reaction, only the chip in the conversation.
   This is the current behaviour; do not add reactions to the notification or digest paths.
4. **Nudge at the moment of reacting.** When a member opens the picker, say what reactions are for:
   acknowledging a message or gracefully ending a conversation, never a substitute for words. One
   short line in the picker itself, not a dialog to dismiss.

Also worth deciding then: no reactions until both people have written, so a reaction can never be the
first response to an opener.

### Where they would go in the UI

- **Touch:** the press-and-hold menu on the bubble (`MessageBubble`), which already carries the hidden
  "Add Reaction" entry. Putting the emoji row directly in that menu is the convention (WhatsApp,
  Signal).
- **Mouse:** a smiley that appears beside the bubble on hover, gated behind `@media (hover: hover)`,
  rather than an entry inside "...".
- **Chips:** tapping an existing chip toggles your own reaction on that emoji.

## Message actions

Unrelated to reactions, but they share the menus (`ChatMessageRow` in `chat-message.tsx`, `MessageBubble` in
`message-bubble.tsx`, both under `web/components/chat/`).

- **Mouse:** hovering your own message fades in a small "..." box across the bubble's top-right
  edge, with Edit and Delete. Someone else's message has no actions, so it shows nothing.
- **Touch:** press and hold a bubble for a menu at the point pressed: Copy text and Select text on
  any message, plus Edit and Delete on your own. A press anywhere else, including elsewhere on the
  same bubble, puts it away. The "..." is hidden where the pointer is a finger (`pointer: coarse`).

The press-and-hold belongs to our menu, so the bubble's text is not selectable in place on a touch
screen. "Select text" opens the message in a dialog where it is, so a member can still copy a
fragment; "Copy text" takes the whole message. With a mouse, text selects by dragging as usual.
