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

## Limits

Anyone can open a connection: it takes no account, and no origin is refused (a browser does not apply
CORS to a websocket, and any other client sends the origin it likes). So the server bounds what one
connection, and one address, can make it hold. Until 2026-12-23 it bounded nothing: a frame could be
100 MiB, 16 MiB of nested JSON took a second of the only thread and 370 MiB to parse, and a client that
sent pings or small messages without reading the answers filled a 1 GiB instance in seconds.

| Limit                                         | Value          | Past it                                              | Constant                                                |
| --------------------------------------------- | -------------- | ---------------------------------------------------- | ------------------------------------------------------- |
| Size of a message                             | 16 KiB         | closed with 1009, from the frame header alone        | `WS_MAX_PAYLOAD_BYTES`                                  |
| Topics in one `subscribe` or `unsubscribe`    | 100            | closed with 1008                                     | `WS_MAX_TOPICS_PER_MESSAGE`                             |
| Length of a topic                             | 200 characters | closed with 1008                                     | `WS_MAX_TOPIC_LENGTH`                                   |
| Length of the token, of the uid               | 8,192, 128     | closed with 1008                                     | `WS_MAX_TOKEN_LENGTH`, `WS_MAX_UID_LENGTH`              |
| Anything that is not one of the four messages | none           | closed with 1008, no ack                             | `CLIENT_MESSAGE_SCHEMA`                                 |
| Topics one connection holds                   | 100            | the rest are dropped, and still acked                | `WS_MAX_SUBSCRIPTIONS`                                  |
| Messages and ping frames from one connection  | 120 per 10 s   | closed with 1008                                     | `WS_MAX_MESSAGES_PER_WINDOW`, `WS_MESSAGE_WINDOW_MS`    |
| What a connection has not read yet            | 256 KiB        | ended at the next send (the client sees 1006)        | `WS_MAX_BUFFERED_BYTES`                                 |
| Open connections from one address             | 20 an instance | the upgrade is answered with a 429                   | `WS_MAX_CONNECTIONS_PER_ADDRESS`                        |
| Upgrades from one address, on all instances   | 30 a minute    | the upgrade is answered with a 429                   | `WS_UPGRADES_PER_MINUTE` (the rate limiter)             |
| Pongs waiting to be sent                      | 60             | ended by `ws` itself                                 | `maxPendingAutoPongs`, the default of `ws` since 8.23.0 |
| Length of a session                           | 4 minutes      | closed with 1000 (see [Reconnecting](#reconnecting)) | `WS_MAX_SESSION_MS`                                     |

The limits a client can run into are in `common/src/api/websockets.ts`, next to the message schemas, so
that a test can hold the client to them. The two it never sees, `WS_MAX_BUFFERED_BYTES` and
`WS_MAX_CONNECTIONS_PER_ADDRESS`, are in `backend/shared/src/websockets/limits.ts`. The number of
connections per address can also be set without a release, with `WS_MAX_CONNECTIONS_PER_ADDRESS` on the
Cloud Run service.

A closed connection is logged at debug level only, since anyone can cause one as often as they like. A
refused upgrade shows in Cloud Run's request log, as a 429 on `/ws`.

### What the figures rest on

- **Message size.** The largest message a client sends is `identify`, which carries a Firebase ID token:
  a JWT made of a header, the claims and a 256-byte signature. That is 998 bytes for an email sign-in,
  1,277 for a Google one (which adds the name, the picture and the Google identity), and 4,074 with every
  claim at its longest (a 254-character email, a 200-character name, a 500-character picture address,
  two providers and the 1,000 bytes of custom claims Firebase allows, of which the API sets none). The
  limit is four times that. The next largest is the `subscribe` a client sends on reconnecting, with all
  its topics in one message: 362 bytes.
- **Topics.** A signed-in tab holds at most 7: the member's own five (`user/<uid>`, `private-user/<uid>`,
  `user-notifications/<uid>`, `private-user-messages/<uid>` and its `/typing`), `forum`, and the comments
  of the profile or the proposal on the page. The longest is 57 characters.
- **Message rate.** The largest burst is a sign-in on a loaded page: 14 messages (the placeholder topics
  give way to the member's, the other hooks subscribe, and the identity is sent, then the topics again).
  React's double mount in development makes it 30. A reconnect is 3, and the heartbeat one every 25
  seconds.

`common/tests/unit/websockets.test.ts` builds the tokens and drives the real client to count these, so a
change that outgrows a limit fails there and not in production. **A hook that subscribes to a topic per
row (one per conversation, per profile card) would outgrow them**: past 100 topics the reconnect message
is refused, and the connection is closed again on every reconnect. Send such a list in several messages
and raise `WS_MAX_SUBSCRIPTIONS`, or use one topic for the list.

Every client since the first version (2025-08-27) sends the same four messages, all within these limits,
so the store builds are not affected.

### Connections per address

The address is the rightmost `X-Forwarded-For` entry, which Google's front end appends; entries to its left
are whatever the client sent and are not read (`clientAddress`, the same rule as `getIp` for API calls).
IPv6 is counted by /64, since one line is usually given a whole /64. The count is kept by each instance in
memory, so with several instances running an address can hold 20 on each.

Cloud Run puts its own bound above this one. Read from the live service on 2026-12-23
(`gcloud run services describe api`): 80 concurrent requests an instance, 10 instances at most, 1 vCPU and
1 GiB each, a request timeout of 300 seconds, no load balancer in front. An open websocket is one of an
instance's 80 requests for as long as it lasts, and API calls take the others. So one address can hold a
quarter of an instance, and it still takes only four addresses to fill one: the limit keeps a single
client from doing it, and bounds the memory an address can pin, but it is not a defence against many
addresses. That needs something in front of the service.

The rate limiter adds the one count the instances share: 30 upgrades a minute from one address, taken
from a bucket in Postgres before the count above is read ([`rate-limiting.md`](rate-limiting.md)). It
bounds how fast an address can open connections across the instances, not how many it holds: an open
connection lives on one instance, so the 20 stay a count of each. When the bucket cannot be read the
upgrade is taken, and `RATE_LIMIT_MODE` switches it with the rest of the limiter.

Members who share an address (a campus, an office, a mobile carrier's IPv4 gateway) share its 20. A tab
that is refused shows nothing: the app works, but that tab gets no live updates (new messages, the typing
indicator, the notification count) until its next fetch, on a navigation for instance. Its client asks
again after 5 seconds, then waits twice as long after each refusal, up to 30 seconds, and connects as soon
as another tab at that address lets go, which an idle one does within 8 minutes.

### The `ws` package

`backend/api` and `backend/shared` both declare `ws`, at the same exact version: the server lives in
`backend/shared`, and when only the API declared it, local runs and tests picked up whichever older copy
another package had brought in. Keep the two in step. Its advisories are mostly memory or event-loop
exhaustion by a peer (five between 8.21.0 and 8.23.4), which is what this server is exposed to, so it is
worth upgrading as they come out: <https://github.com/websockets/ws/security/advisories>.
