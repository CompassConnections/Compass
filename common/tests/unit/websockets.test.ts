import {APIRealtimeClient, RealtimeIdentity} from 'common/api/websocket-client'
import {
  CLIENT_MESSAGE_SCHEMA,
  WS_MAX_MESSAGES_PER_WINDOW,
  WS_MAX_PAYLOAD_BYTES,
  WS_MAX_SUBSCRIPTIONS,
  WS_MAX_TOKEN_LENGTH,
  WS_MAX_TOPIC_LENGTH,
  WS_MAX_TOPICS_PER_MESSAGE,
  WS_MAX_UID_LENGTH,
} from 'common/api/websockets'
import {range, sumBy} from 'lodash'
import {z} from 'zod'

const accepts = (message: object) => CLIENT_MESSAGE_SCHEMA.safeParse(message).success

describe('client message bounds', () => {
  const topic = (i: number) => `user/${i}/comment`

  it.each(['subscribe', 'unsubscribe'])('bounds the topics of a %s', (type) => {
    const most = range(WS_MAX_TOPICS_PER_MESSAGE).map(topic)
    expect(accepts({type, txid: 1, topics: most})).toBe(true)
    expect(accepts({type, txid: 1, topics: [...most, topic(-1)]})).toBe(false)
    expect(accepts({type, txid: 1, topics: ['a'.repeat(WS_MAX_TOPIC_LENGTH)]})).toBe(true)
    expect(accepts({type, txid: 1, topics: ['a'.repeat(WS_MAX_TOPIC_LENGTH + 1)]})).toBe(false)
  })

  // Zod checks every entry of an array even once it knows there are too many. Writing up each of the
  // 5,000 entries that fit under the size limit took 30 ms a frame, on a server with one thread.
  it('stops at the count of a list that is too long, without reading its entries', () => {
    const result = CLIENT_MESSAGE_SCHEMA.safeParse({
      type: 'subscribe',
      txid: 1,
      topics: range(5000).map(() => []),
    })
    const count = (issues: z.ZodIssue[]): number =>
      sumBy(issues, (issue) =>
        issue.code === 'invalid_union'
          ? sumBy(issue.unionErrors, (error) => count(error.issues))
          : 1,
      )
    expect(result.success).toBe(false)
    expect(count(result.error!.issues)).toBeLessThan(10)
  })

  it('refuses a topic that is not a string', () => {
    expect(accepts({type: 'subscribe', txid: 1, topics: ['forum', 5]})).toBe(false)
    expect(accepts({type: 'subscribe', txid: 1, topics: 'forum'})).toBe(false)
  })

  it('bounds the token and the uid of an identify', () => {
    const identify = (uid: string, token?: string) => ({type: 'identify', txid: 1, uid, token})
    expect(accepts(identify('a'.repeat(WS_MAX_UID_LENGTH), 'a'.repeat(WS_MAX_TOKEN_LENGTH)))).toBe(
      true,
    )
    expect(accepts(identify('a'.repeat(WS_MAX_UID_LENGTH + 1)))).toBe(false)
    expect(accepts(identify('alice', 'a'.repeat(WS_MAX_TOKEN_LENGTH + 1)))).toBe(false)
    // What every client sends on sign-out, and what the clients that predate tokens send.
    expect(accepts(identify(''))).toBe(true)
    expect(accepts(identify('alice'))).toBe(true)
  })

  it('still strips what it does not know, as it always has', () => {
    expect(accepts({type: 'ping', txid: 1, extra: 'ignored'})).toBe(true)
  })

  it('lets one message fill a connection, and no more', () => {
    expect(WS_MAX_TOPICS_PER_MESSAGE).toBeLessThanOrEqual(WS_MAX_SUBSCRIPTIONS)
  })
})

// A Firebase ID token is a JWT: a header naming the key, the claims, and an RS256 signature over a
// 2048-bit key (256 bytes), each base64url encoded. Only the claims vary, so their longest values bound
// the token without reading one from a live account.
const firebaseToken = (claims: object) => {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const header = {alg: 'RS256', kid: 'a'.repeat(40), typ: 'JWT'}
  return [part(header), part(claims), Buffer.alloc(256).toString('base64url')].join('.')
}

const uid = 'u'.repeat(28)

const baseClaims = (email: string) => ({
  iss: 'https://securetoken.google.com/compass-130ba',
  aud: 'compass-130ba',
  auth_time: 1766500000,
  user_id: uid,
  sub: uid,
  iat: 1766500000,
  exp: 1766503600,
  email,
  email_verified: true,
})

const emailToken = firebaseToken({
  ...baseClaims('someone@example.com'),
  firebase: {identities: {email: ['someone@example.com']}, sign_in_provider: 'password'},
})

// Google sign-in adds the name, the picture and the Google identity.
const googleToken = firebaseToken({
  name: 'Firstname Middle Lastname',
  picture: `https://lh3.googleusercontent.com/a/${'A'.repeat(60)}=s96-c`,
  ...baseClaims('firstname.lastname@gmail.com'),
  firebase: {
    identities: {'google.com': ['1'.repeat(21)], email: ['firstname.lastname@gmail.com']},
    sign_in_provider: 'google.com',
  },
})

// Every claim at its longest: an email of 254 characters (the most an address can be), a name of 200,
// a picture address of 500, two providers, and the 1,000 bytes of custom claims Firebase allows (the
// API sets none).
const longEmail = `${'a'.repeat(242)}@example.com`
const longestToken = firebaseToken({
  name: 'N'.repeat(200),
  picture: `https://lh3.googleusercontent.com/a/${'A'.repeat(464)}`,
  ...baseClaims(longEmail),
  claims: 'c'.repeat(1000),
  firebase: {
    identities: {'google.com': ['1'.repeat(21)], 'apple.com': ['0'.repeat(44)], email: [longEmail]},
    sign_in_provider: 'google.com',
  },
})

const bytes = (message: object) => Buffer.byteLength(JSON.stringify(message))

describe('the size of an identify message', () => {
  const identify = (token: string) => ({type: 'identify', txid: 123456, uid, token})

  it('is about 1 kB for an email sign-in and 1.3 kB for a Google one', () => {
    expect(emailToken.length).toBe(917)
    expect(bytes(identify(emailToken))).toBe(998)
    expect(googleToken.length).toBe(1196)
    expect(bytes(identify(googleToken))).toBe(1277)
  })

  it('stays four times under the limit with every claim at its longest', () => {
    expect(longestToken.length).toBe(3993)
    expect(bytes(identify(longestToken))).toBe(4074)
    expect(bytes(identify(longestToken)) * 4).toBeLessThanOrEqual(WS_MAX_PAYLOAD_BYTES)
    expect(longestToken.length * 2).toBeLessThanOrEqual(WS_MAX_TOKEN_LENGTH)
    expect(accepts(identify(longestToken))).toBe(true)
  })
})

// The real client against a socket that records what it is sent, driven the way the web hooks drive
// it, so the limits are checked against what a page sends and not against a guess.
class RecordingSocket {
  static OPEN = 1
  static CONNECTING = 0
  static CLOSING = 2
  static CLOSED = 3
  static last: RecordingSocket
  readyState = 1
  sent: string[] = []
  onopen?: (ev: unknown) => void
  onmessage?: (ev: {data: string}) => void
  onclose?: (ev: unknown) => void
  onerror?: (ev: unknown) => void
  constructor() {
    RecordingSocket.last = this
  }
  close() {}
  send(raw: string) {
    this.sent.push(raw)
    const {txid} = JSON.parse(raw)
    setTimeout(() => this.onmessage?.({data: JSON.stringify({type: 'ack', txid, success: true})}))
  }
}

describe('what a page sends', () => {
  let identity: RealtimeIdentity | undefined
  let client: APIRealtimeClient

  // Every topic a signed-in tab can hold: the five of the member (auth context, notifications,
  // messages, typing), the forum signal, and the page's own. No page has both a profile's comments and
  // a proposal's, so eight is one more than any page reaches.
  const own = [
    `user-notifications/${uid}`,
    `private-user-messages/${uid}`,
    `private-user-messages/${uid}/typing`,
    'forum',
  ]
  const ofPage = [`user/${'v'.repeat(28)}/comment`, 'vote/123456/comment']
  const all = [`user/${uid}`, `private-user/${uid}`, ...own, ...ofPage]

  // What `useApiSubscription` does when a hook mounts, and its cleanup.
  const mount = (topic: string, strictMode: boolean) => {
    const handler = () => {}
    void client.subscribe([topic], handler)
    if (strictMode) {
      // React's development double mount: the effect runs, is cleaned up, and runs again.
      void client.unsubscribe([topic], handler)
      void client.subscribe([topic], handler)
    }
    return () => void client.unsubscribe([topic], handler)
  }

  const settle = async () => {
    await client.identityQueue
    await new Promise((resolve) => setTimeout(resolve, 5))
    await client.identityQueue
  }

  const sent = () => RecordingSocket.last.sent.map((raw) => JSON.parse(raw))

  // A page loads signed out, then Firebase restores the session: the placeholder topics give way to
  // the member's, every other hook starts, and the identity is sent.
  const signIn = async (strictMode: boolean) => {
    identity = undefined
    client = new APIRealtimeClient('ws://test', async () => identity)
    RecordingSocket.last.onopen?.({})
    await settle()

    const placeholders = ['user/_', 'private-user/_'].map((topic) => mount(topic, strictMode))
    ofPage.forEach((topic) => mount(topic, strictMode))
    await settle()

    identity = {uid, token: longestToken}
    void client.refreshIdentity()
    placeholders.forEach((unmount) => unmount())
    // A changed topic is a cleanup and a new run, which strict mode does not double.
    mount(`user/${uid}`, false)
    mount(`private-user/${uid}`, false)
    own.forEach((topic) => mount(topic, strictMode))
    await settle()
  }

  beforeEach(() => {
    ;(global as any).WebSocket = RecordingSocket
    ;(global as any).window = {setInterval: () => 0}
  })

  afterEach(() => {
    delete (global as any).WebSocket
    delete (global as any).window
  })

  it('is 14 messages for the largest burst, a sign-in, and 30 in development', async () => {
    await signIn(false)
    expect(sent()).toHaveLength(14)

    await signIn(true)
    expect(sent()).toHaveLength(30)

    // Four times the larger of the two fits in one window.
    expect(30 * 4).toBeLessThanOrEqual(WS_MAX_MESSAGES_PER_WINDOW)
  })

  it('is 3 messages on a reconnect, with every topic in one of them', async () => {
    await signIn(false)
    client.connect()
    RecordingSocket.last.onopen?.({})
    await settle()

    expect(sent().map((message) => message.type)).toEqual(['subscribe', 'identify', 'subscribe'])
    expect(sent()[0].topics.sort()).toEqual([...all].sort())
    expect(sent()[0].topics.length * 10).toBeLessThanOrEqual(WS_MAX_TOPICS_PER_MESSAGE)
    expect(all.length * 10).toBeLessThanOrEqual(WS_MAX_SUBSCRIPTIONS)
  })

  it('sends nothing the server would refuse, with the longest token there can be', async () => {
    await signIn(true)
    client.connect()
    RecordingSocket.last.onopen?.({})
    await settle()

    const messages = sent()
    expect(messages.every(accepts)).toBe(true)
    expect(Math.max(...messages.map(bytes))).toBeLessThan(WS_MAX_PAYLOAD_BYTES / 3)
    expect(Math.max(...all.map((topic) => topic.length))).toBe(57)
  })
})
