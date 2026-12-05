# WebSocket auth

The API websocket carries a mix of public and private topics. `backend/shared/src/websockets/topics.ts`
decides who may listen to what, and refuses anything it does not list.

| Topic                                | Who may subscribe |
| ------------------------------------ | ----------------- |
| `user/<uid>/comment`                 | Anyone            |
| `vote/<id>/comment`                  | Anyone            |
| `forum`                              | Any signed-in uid |
| `user/<uid>`                         | `<uid>` only      |
| `private-user/<uid>`                 | `<uid>` only      |
| `user-notifications/<uid>`           | `<uid>` only      |
| `private-user-messages/<uid>`        | `<uid>` only      |
| `private-user-messages/<uid>/typing` | `<uid>` only      |

A public topic must not carry anything that depends on the viewer. `user/<uid>/comment` is an empty
"something changed" signal for that reason: subscribers refetch from `get-profile-comments`, which applies
the members-only, block and hidden rules. `vote/<id>/comment` still carries the comment, because
`vote_comments` can be read with the anon key anyway.

`forum` is the forum's live signal ([`forum.md`](forum.md) §1): any identified connection may listen, a
signed-out one may not, and it drops on sign-out like the private topics. It carries nothing, not even a
thread id, and is one topic for the whole forum, so a member outside a space learns from it only that
something in the forum changed. Subscribers refetch through the authed forum endpoints.

## How a connection is identified

The client sends `identify` with a Firebase ID token on every connect and on every sign-in or sign-out.
The server verifies the token and takes the uid from it; the `uid` field of the message is ignored.
An `identify` without a token signs the connection out. The token is only checked at `identify`, which is
safe because the server closes every connection after 4 minutes, so no identity outlives that.

## Reconnecting

An open socket keeps a Cloud Run instance awake, so the client only reconnects for a tab someone is using:
visible, with a click, key press, scroll or touch during the last session. Otherwise it stays disconnected
until the next activity or the tab becoming visible. A forgotten tab lets go within two sessions (8
minutes) of the last activity, which is what lets the API scale to zero. Abnormal closes follow the same
rule.

Nothing is replayed, so whatever was broadcast while disconnected is gone. A subscription that shows server
state should pass `onReconnect` to `useApiSubscription` and refetch there. Background tabs miss live updates
by design, including the unread count in the tab title, until they are looked at again.

A refused topic is dropped and still acked as a success. Older clients have nothing handling a failed ack,
and the current client subscribes before its token is verified, then again once it is.

## Enforcement

Topic auth is on by default since 2026-11-29 (`enforceTopicAuth` in `backend/shared/src/websockets/server.ts`).
Before that it was opt-in, which let anyone subscribe to another member's `user-notifications/<uid>` and
typing topics. Store apps that predate `identify` now get no private live updates; they still work, and
pick up changes on their next fetch. In an emergency, setting `WS_ENFORCE_TOPIC_AUTH=false` on the Cloud
Run service turns it off again.
