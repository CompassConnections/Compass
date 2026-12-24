import {Server as HttpServer} from 'node:http'

import {getWebsocketUrl} from 'common/api/utils'
import {
  BroadcastPayload,
  CLIENT_MESSAGE_SCHEMA,
  ClientMessage,
  ServerMessage,
  WS_MAX_MESSAGES_PER_WINDOW,
  WS_MAX_PAYLOAD_BYTES,
  WS_MAX_SESSION_MS,
  WS_MAX_SUBSCRIPTIONS,
  WS_MESSAGE_WINDOW_MS,
} from 'common/api/websockets'
import {IS_LOCAL} from 'common/hosting/constants'
import {debug} from 'common/logger'
import * as admin from 'firebase-admin'
import {isError, take, uniq} from 'lodash'
import {allowUpgrade} from 'shared/rate-limit/store'
import {log, metrics} from 'shared/utils'
import {RawData, Server as WebSocketServer, WebSocket} from 'ws'

import {
  addressGroup,
  clientAddress,
  maxConnectionsPerAddress,
  WS_MAX_BUFFERED_BYTES,
} from './limits'
import {Switchboard} from './switchboard'
import {canSubscribe, holdsForeignTopic} from './topics'

// Extend the type definition locally
interface HeartbeatWebSocket extends WebSocket {
  isAlive?: boolean
}

const SWITCHBOARD = new Switchboard()

// if a connection doesn't ping for this long, we assume the other side is toast
// const CONNECTION_TIMEOUT_MS = 60 * 1000

export class MessageParseError extends Error {
  details?: unknown
  constructor(message: string, details?: unknown) {
    super(message)
    this.name = 'MessageParseError'
    this.details = details
  }
}

function serializeError(err: unknown) {
  return isError(err) ? err.message : 'Unexpected error.'
}

function parseMessage(data: RawData): ClientMessage {
  let messageObj: any
  try {
    messageObj = JSON.parse(data.toString())
  } catch {
    // Not logged here: the caller closes the connection and says so once.
    throw new MessageParseError('Message was not valid UTF-8 encoded JSON.')
  }
  const result = CLIENT_MESSAGE_SCHEMA.safeParse(messageObj)
  if (!result.success) {
    const issues = result.error.issues.map((i) => {
      return {
        field: i.path.join('.') || null,
        error: i.message,
      }
    })
    throw new MessageParseError('Error parsing message.', issues)
  } else {
    return result.data
  }
}

// Off until the store apps that predate `identify` have aged out: they can't authenticate, so turning
// this on stops their live updates. See docs/websocket-auth.md.
// Now on by default (2026-11-29): with it off, anyone could subscribe to another member's notifications
// and typing topics. Store apps that predate `identify` lose live updates, nothing else.
// `WS_ENFORCE_TOPIC_AUTH=false` turns it back off in an emergency.
const enforceTopicAuth = () => process.env.WS_ENFORCE_TOPIC_AUTH !== 'false'

async function identify(ws: HeartbeatWebSocket, token: string | undefined) {
  let uid: string | undefined
  let invalid = false
  if (token) {
    try {
      uid = (await admin.auth().verifyIdToken(token)).uid
    } catch (err) {
      debug('Websocket identify failed', err)
      invalid = true
    }
  }
  // The socket can close while the token is being verified.
  if (!SWITCHBOARD.clients.has(ws)) return

  if (uid) SWITCHBOARD.identify(ws, uid)
  else SWITCHBOARD.deidentify(ws)

  // The connection may have just changed hands, so what it held under the last identity goes.
  if (enforceTopicAuth()) {
    const client = SWITCHBOARD.getClient(ws)
    const lost = Array.from(client.subscriptions).filter((topic) => !canSubscribe(topic, uid))
    SWITCHBOARD.unsubscribe(ws, ...lost)
  }

  if (invalid) throw new Error('Invalid token.')
}

function subscribe(ws: HeartbeatWebSocket, topics: string[]) {
  const {uid, subscriptions} = SWITCHBOARD.getClient(ws)
  // A refused topic is dropped, not failed: nothing in the older clients handles a failed ack, and
  // the current one subscribes before its token is verified, then again after.
  const allowed = enforceTopicAuth() ? topics.filter((topic) => canSubscribe(topic, uid)) : topics
  // A topic past the limit is dropped the same way. `user/<anything>/comment` is public, so without a
  // limit a signed-out connection could have the server remember as many topics as it cared to send.
  const fresh = uniq(allowed).filter((topic) => !subscriptions.has(topic))
  SWITCHBOARD.subscribe(ws, ...take(fresh, WS_MAX_SUBSCRIPTIONS - subscriptions.size))
}

/**
 * Sends, unless the connection has stopped reading what it was sent before, in which case it is ended.
 * Whatever a socket has not taken yet waits in this process's memory, so a client that sends and never
 * reads would otherwise make the server queue its answers (acks, broadcasts) without end.
 */
function send(ws: HeartbeatWebSocket, json: string, done?: (err?: Error) => void) {
  if (ws.readyState !== WebSocket.OPEN) return done?.()
  if (ws.bufferedAmount > WS_MAX_BUFFERED_BYTES) {
    debug('Terminating WS: it is not reading', {bufferedAmount: ws.bufferedAmount})
    ws.terminate()
    return done?.()
  }
  ws.send(json, done)
}

// Answers with the ack to send, or with nothing once it has closed the connection over a bad frame.
async function processMessage(
  ws: HeartbeatWebSocket,
  data: RawData,
): Promise<ServerMessage<'ack'> | undefined> {
  try {
    const msg = parseMessage(data)
    const {type, txid} = msg
    try {
      switch (type) {
        case 'identify': {
          await identify(ws, msg.token)
          break
        }
        case 'subscribe': {
          subscribe(ws, msg.topics)
          break
        }
        case 'unsubscribe': {
          SWITCHBOARD.unsubscribe(ws, ...msg.topics)
          break
        }
        case 'ping': {
          SWITCHBOARD.markSeen(ws)
          break
        }
        default:
          throw new Error("Unknown message type; shouldn't be possible here.")
      }
    } catch (err) {
      log.error(err)
      return {type: 'ack', txid, success: false, error: serializeError(err)}
    }
    return {type: 'ack', txid, success: true}
  } catch (err) {
    // Not JSON, or not one of the four messages. No client of ours has ever sent one (the shapes have
    // not changed since the first version), so the connection is closed, not answered: a failed ack
    // kept it open for the next one. At debug level, since anyone can cause it as often as they like.
    debug('Closing WS: bad frame', {error: serializeError(err)})
    ws.close(1008, 'Invalid message.')
    return undefined
  }
}

export function broadcastMulti(topics: string[], data: BroadcastPayload) {
  // ian: Don't await this: we don't need to hear back from all the clients and can take a dozen ms
  const sendToSubscribers = (topic: string, msg: any) => {
    const json = JSON.stringify(msg)
    const subscribers = SWITCHBOARD.getSubscribers(topic)
    return Promise.allSettled(
      subscribers.map(
        ([ws, _]) =>
          new Promise<void>((resolve) =>
            send(ws, json, (err) => {
              if (err) log.error('Broadcast error', {error: err})
              resolve()
            }),
          ),
      ),
    ).catch((err) => log.error('Broadcast failed', {error: err}))
  }

  // it isn't secure to do this in prod for auth reasons (maybe?)
  // but it's super convenient for testing
  if (IS_LOCAL) {
    const msg = {type: 'broadcast', topic: '*', topics, data}
    sendToSubscribers('*', msg)
  }

  for (const topic of topics) {
    const msg = {type: 'broadcast', topic, data}
    sendToSubscribers(topic, msg)
    metrics.inc('ws/broadcasts_sent', {topic})
  }
}

export function broadcast(topic: string, data: BroadcastPayload) {
  return broadcastMulti([topic], data)
}

export function listen(server: HttpServer, path: string) {
  // Open connections by address group, to refuse the ones past the limit.
  const openByAddress = new Map<string, number>()

  const wss = new WebSocketServer({
    server,
    path,
    // The default is 100 MiB, which one frame of nested JSON turns into gigabytes once parsed.
    maxPayload: WS_MAX_PAYLOAD_BYTES,
    // Already the default. Spelled out because with compression a small frame inflates to the limit.
    perMessageDeflate: false,
    // Refused before the handshake, with a 429 that shows in the request log.
    verifyClient: ({req}, done) => {
      const address = addressGroup(clientAddress(req))
      // Upgrades a minute from this address, counted across all instances (docs/rate-limiting.md).
      // Asked first: the count of open connections below is then read and acted on in one go, with
      // no wait in between for another upgrade to slip through.
      void allowUpgrade(address)
        .catch(() => true)
        .then((allowed) => {
          if (!allowed) {
            debug('Refusing WS: too many upgrades from one address')
            return done(false, 429, 'Too Many Requests')
          }
          if ((openByAddress.get(address) ?? 0) < maxConnectionsPerAddress()) return done(true)
          debug('Refusing WS: too many connections from one address')
          done(false, 429, 'Too Many Requests')
        })
    },
  })
  let deadConnectionCleaner: NodeJS.Timeout | undefined

  const HEARTBEAT_INTERVAL = 25000 // 25s

  wss.on('listening', () => {
    log.info(`Web socket server listening on ${path}. ${getWebsocketUrl()}`)

    // 1. Keep-alive check: Terminate zombies who don't respond to pings
    deadConnectionCleaner = setInterval(() => {
      for (const ws of wss.clients as Set<HeartbeatWebSocket>) {
        if (ws.isAlive === false) {
          debug('Terminating dead connection (heartbeat fail)')
          ws.terminate()
          continue
        }
        ws.isAlive = false
        // debug('Sending ping to client');
        ws.ping()
      }
    }, HEARTBEAT_INTERVAL)
  })

  wss.on('connection', (ws: HeartbeatWebSocket, req) => {
    const address = addressGroup(clientAddress(req))
    openByAddress.set(address, (openByAddress.get(address) ?? 0) + 1)

    ws.isAlive = true
    // debug('Received pong from client');

    // 2. Hard Session Limit: Sever connection after 4 mins to allow Scale-to-Zero
    // This stops bots/idle users from resetting the Cloud Run 15-min idle timer indefinitely.
    const sessionTimeout = setTimeout(() => {
      if (ws.readyState === WebSocket.OPEN) {
        debug('Closing WS: Max session duration reached')
        ws.close(1000, 'Session limit reached') // 1000 is a normal closure
      }
    }, WS_MAX_SESSION_MS)

    ws.on('pong', () => (ws.isAlive = true))

    metrics.inc('ws/connections_established')
    metrics.set('ws/open_connections', wss.clients.size)
    debug('WS client connected.')
    SWITCHBOARD.connect(ws)

    // 4. Rate limit: messages and pings, counted per window. A client sends 14 at most, on sign-in.
    let windowStart = Date.now()
    let received = 0
    const withinRate = () => {
      const now = Date.now()
      if (now - windowStart >= WS_MESSAGE_WINDOW_MS) {
        windowStart = now
        received = 0
      }
      if (++received <= WS_MAX_MESSAGES_PER_WINDOW) return true
      if (ws.readyState === WebSocket.OPEN) {
        debug('Closing WS: too many messages')
        ws.close(1008, 'Too many messages.')
      }
      return false
    }

    // A browser cannot send a ping frame, so these only come from other clients. Each one is answered
    // with a pong, which makes it as good as a message for keeping the server busy.
    ws.on('ping', () => void withinRate())

    ws.on('message', async (data) => {
      // Once a close has started (a bad frame, too many messages, the session limit), nothing more is
      // read from the connection.
      if (ws.readyState !== WebSocket.OPEN) return
      if (!withinRate()) return
      const result = await processMessage(ws, data)
      // mqp: check ws.readyState before sending?
      if (result) send(ws, JSON.stringify(result))
    })

    ws.on('close', (code, reason) => {
      clearTimeout(sessionTimeout) // 3. Clean up the timer!
      metrics.inc('ws/connections_terminated')
      metrics.set('ws/open_connections', wss.clients.size)
      debug(`WS client disconnected.`, {code, reason: reason.toString()})
      const {uid, subscriptions} = SWITCHBOARD.getClient(ws)
      if (holdsForeignTopic(subscriptions, uid)) metrics.inc('ws/unauthed_private_sessions')
      SWITCHBOARD.disconnect(ws)
      const open = (openByAddress.get(address) ?? 1) - 1
      if (open > 0) openByAddress.set(address, open)
      else openByAddress.delete(address)
    })

    ws.on('error', (err) => {
      clearTimeout(sessionTimeout)
      // What `ws` raises when the other side breaks the protocol: a frame over the size limit, bad
      // UTF-8, a bad opcode. It closes the connection by itself, and anyone can cause it at will.
      if ((err as {code?: string}).code?.startsWith('WS_ERR_')) {
        debug('WS protocol error', {error: err.message})
        return
      }
      log.error('Error on websocket connection.', {error: err})
    })
  })

  wss.on('close', function close() {
    clearInterval(deadConnectionCleaner)
  })

  return wss
}
