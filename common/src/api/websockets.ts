import {z} from 'zod'

// The server closes every connection after this long, so idle clients cannot hold a Cloud Run instance
// awake. The client uses the same figure to decide whether anyone is still there to reconnect for.
export const WS_MAX_SESSION_MS = 4 * 60 * 1000

// What the server takes from one connection. Anyone can open one, with no account and from any origin,
// so each of these is what keeps a stranger from filling an instance's memory or holding its event
// loop. The figures behind them are in docs/websocket-auth.md ("Limits"); the limits that never reach
// a client (send buffer, connections per address) are in backend/shared/src/websockets/limits.ts.

// The largest message the server reads; `ws` closes the connection with 1009 from the frame header
// alone, before buffering anything. The largest message a client sends is `identify`, about 1.3 kB
// with a Google sign-in token and about 4 kB with every claim at its longest.
export const WS_MAX_PAYLOAD_BYTES = 16 * 1024

// A client holds about 8 topics, and sends them all in one message when it reconnects. The longest
// topic it builds is 57 characters.
export const WS_MAX_TOPICS_PER_MESSAGE = 100
export const WS_MAX_TOPIC_LENGTH = 200
// What one connection may hold in total. Topics past it are dropped like refused ones.
export const WS_MAX_SUBSCRIPTIONS = 100

// A Firebase ID token is about 900 characters for an email sign-in and 1,200 for a Google one, and
// about 4,000 with every claim at its longest. A Firebase uid is at most 128 characters.
export const WS_MAX_TOKEN_LENGTH = 8192
export const WS_MAX_UID_LENGTH = 128

// Messages and pings the server takes from one connection per window before closing it. The largest
// burst a client sends is 14 messages, on sign-in (30 under React's development double mount), and 3
// on a reconnect. common/tests/unit/websockets.test.ts counts them.
export const WS_MAX_MESSAGES_PER_WINDOW = 120
export const WS_MESSAGE_WINDOW_MS = 10 * 1000

// Counted first, read second: zod checks every entry of an array even once it knows there are too
// many, and writing up 5,000 of them took 30 ms of a frame that fits the size limit. `pipe` stops at
// the count.
const topics = z
  .array(z.unknown())
  .max(WS_MAX_TOPICS_PER_MESSAGE)
  .pipe(z.array(z.string().max(WS_MAX_TOPIC_LENGTH)))

export const CLIENT_MESSAGE_SCHEMAS = {
  identify: z.object({
    type: z.literal('identify'),
    txid: z.number(),
    // Ignored by the server, which takes the identity from `token` alone. Still sent because an API
    // revision without token support requires the field.
    uid: z.string().max(WS_MAX_UID_LENGTH),
    // A Firebase ID token. Leaving it out signs the connection out.
    token: z.string().max(WS_MAX_TOKEN_LENGTH).optional(),
  }),
  subscribe: z.object({
    type: z.literal('subscribe'),
    txid: z.number(),
    topics,
  }),
  unsubscribe: z.object({
    type: z.literal('unsubscribe'),
    txid: z.number(),
    topics,
  }),
  ping: z.object({
    type: z.literal('ping'),
    txid: z.number(),
  }),
} as const

export const CLIENT_MESSAGE_SCHEMA = z.union([
  CLIENT_MESSAGE_SCHEMAS.identify,
  CLIENT_MESSAGE_SCHEMAS.subscribe,
  CLIENT_MESSAGE_SCHEMAS.unsubscribe,
  CLIENT_MESSAGE_SCHEMAS.ping,
])

// mqp: it may be not unusual for clients to subscribe to topics in ways such that they
// receive multiple messages at the same time if there is something like a new bet.
// in that case i'm not sure if it would be worthwhile to implement a message format
// so that multiple broadcasts can come down in a single websocket frame. for now,
// default to simplicity

export const SERVER_MESSAGE_SCHEMAS = {
  ack: z.object({
    type: z.literal('ack'),
    txid: z.number().optional(),
    success: z.boolean(),
    error: z.string().optional(),
  }),
  broadcast: z.object({
    type: z.literal('broadcast'),
    topic: z.string(),
    data: z.record(z.unknown()),
  }),
}

export const SERVER_MESSAGE_SCHEMA = z.union([
  SERVER_MESSAGE_SCHEMAS.ack,
  SERVER_MESSAGE_SCHEMAS.broadcast,
])

export type ClientMessageType = keyof typeof CLIENT_MESSAGE_SCHEMAS
export type ClientMessage<T extends ClientMessageType = ClientMessageType> = z.infer<
  (typeof CLIENT_MESSAGE_SCHEMAS)[T]
>

export type ServerMessageType = keyof typeof SERVER_MESSAGE_SCHEMAS
export type ServerMessage<T extends ServerMessageType = ServerMessageType> = z.infer<
  (typeof SERVER_MESSAGE_SCHEMAS)[T]
>

export type BroadcastPayload = ServerMessage<'broadcast'>['data']
