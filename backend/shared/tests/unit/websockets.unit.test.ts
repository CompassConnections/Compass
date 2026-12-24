import {createServer, Server} from 'node:http'
import {AddressInfo} from 'node:net'

import {
  WS_MAX_MESSAGES_PER_WINDOW,
  WS_MAX_PAYLOAD_BYTES,
  WS_MAX_SUBSCRIPTIONS,
  WS_MAX_TOPIC_LENGTH,
  WS_MAX_TOPICS_PER_MESSAGE,
} from 'common/api/websockets'
import {range} from 'lodash'
import {
  addressGroup,
  clientAddress,
  WS_MAX_BUFFERED_BYTES,
  WS_MAX_CONNECTIONS_PER_ADDRESS,
} from 'shared/websockets/limits'
import {broadcast, listen} from 'shared/websockets/server'
import {canSubscribe, holdsForeignTopic} from 'shared/websockets/topics'
import {WebSocket} from 'ws'

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: async (token: string) => {
      if (!token.startsWith('valid-')) throw new Error('bad token')
      return {uid: token.replace('valid-', '')}
    },
  }),
}))

// The upgrades a minute from one address are counted in the database (shared/rate-limit/store.ts,
// tested with it in backend/api/tests/integration/rate-limit.integration.test.ts). Given here, and
// refused by the tests of 'upgrades a minute' alone.
const mockAllowUpgrade = jest.fn(async (_address: string) => true)
jest.mock('shared/rate-limit/store', () => ({
  ...jest.requireActual('shared/rate-limit/store'),
  allowUpgrade: (address: string) => mockAllowUpgrade(address),
}))

describe('canSubscribe', () => {
  it.each([
    'user/alice',
    'private-user/alice',
    'user-notifications/alice',
    'private-user-messages/alice',
    'private-user-messages/alice/typing',
  ])('limits %s to its owner', (topic) => {
    expect(canSubscribe(topic, 'alice')).toBe(true)
    expect(canSubscribe(topic, 'mallory')).toBe(false)
    expect(canSubscribe(topic, undefined)).toBe(false)
  })

  it.each(['user/alice/comment', 'vote/12/comment'])('leaves %s public', (topic) => {
    expect(canSubscribe(topic, undefined)).toBe(true)
  })

  // The forum's signal (docs/forum.md §1): any signed-in member, never a signed-out connection.
  it('gives the forum topic to any identified connection and to no other', () => {
    expect(canSubscribe('forum', 'alice')).toBe(true)
    expect(canSubscribe('forum', 'mallory')).toBe(true)
    expect(canSubscribe('forum', undefined)).toBe(false)
    expect(canSubscribe('forum', '')).toBe(false)
    // One topic for the whole forum: no per-thread or per-category topic exists to be listened to.
    expect(canSubscribe('forum/12', 'alice')).toBe(false)
    expect(canSubscribe('forum/vegan', 'alice')).toBe(false)
  })

  it('refuses a topic it does not know', () => {
    expect(canSubscribe('some-new-topic/alice', 'alice')).toBe(false)
  })
})

describe('holdsForeignTopic', () => {
  it('ignores own, public and signed-out placeholder topics', () => {
    const topics = ['user/alice', 'vote/1/comment', 'user/_', 'user-notifications/undefined']
    expect(holdsForeignTopic(topics, 'alice')).toBe(false)
  })

  it('flags another member’s private topic', () => {
    expect(holdsForeignTopic(['user-notifications/alice'], undefined)).toBe(true)
    expect(holdsForeignTopic(['user-notifications/alice'], 'mallory')).toBe(true)
  })
})

describe('websocket server', () => {
  let server: Server
  let wss: ReturnType<typeof listen>
  let sockets: WebSocket[]
  let txid = 0

  const url = () => `ws://127.0.0.1:${(server.address() as AddressInfo).port}/ws`

  const connect = async (headers?: Record<string, string>) => {
    const ws = new WebSocket(url(), {headers})
    sockets.push(ws)
    const received: any[] = []
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString())
      if (msg.type === 'broadcast') received.push(msg)
    })
    await new Promise((resolve) => ws.once('open', resolve))
    const send = (msg: object) =>
      new Promise<any>((resolve) => {
        const id = txid++
        const onMessage = (raw: Buffer) => {
          const reply = JSON.parse(raw.toString())
          if (reply.type === 'ack' && reply.txid === id) {
            ws.off('message', onMessage)
            resolve(reply)
          }
        }
        ws.on('message', onMessage)
        ws.send(JSON.stringify({...msg, txid: id}))
      })
    return {send, received, ws}
  }

  // Sent last: its arrival shows every earlier broadcast on the same socket has been delivered.
  const flush = async (client: Awaited<ReturnType<typeof connect>>) => {
    await client.send({type: 'subscribe', topics: ['vote/flush/comment']})
    broadcast('vote/flush/comment', {})
    await new Promise<void>((resolve) => {
      const check = () =>
        client.received.some((m) => m.topic === 'vote/flush/comment')
          ? resolve()
          : setTimeout(check, 5)
      check()
    })
    return client.received.filter((m) => m.topic !== 'vote/flush/comment')
  }

  const secret = 'user-notifications/alice'

  beforeEach(async () => {
    sockets = []
    server = createServer()
    wss = listen(server, '/ws')
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  })

  afterEach(async () => {
    delete process.env.WS_ENFORCE_TOPIC_AUTH
    delete process.env.WS_MAX_CONNECTIONS_PER_ADDRESS
    sockets.forEach((ws) => ws.terminate())
    wss.close()
    await new Promise((resolve) => server.close(resolve))
  })

  describe('with enforcement on', () => {
    beforeEach(() => {
      process.env.WS_ENFORCE_TOPIC_AUTH = 'true'
    })

    it('keeps an anonymous connection off a private topic, and still acks', async () => {
      const client = await connect()
      const ack = await client.send({type: 'subscribe', topics: [secret]})
      expect(ack.success).toBe(true)
      broadcast(secret, {notification: 'private'})
      expect(await flush(client)).toEqual([])
    })

    it('ignores the claimed uid and goes by the token', async () => {
      const client = await connect()
      await client.send({type: 'identify', uid: 'alice', token: 'valid-mallory'})
      await client.send({type: 'subscribe', topics: [secret]})
      broadcast(secret, {notification: 'private'})
      expect(await flush(client)).toEqual([])
    })

    it('refuses an identify with a bad token', async () => {
      const client = await connect()
      const ack = await client.send({type: 'identify', uid: 'alice', token: 'forged'})
      expect(ack.success).toBe(false)
      await client.send({type: 'subscribe', topics: [secret]})
      broadcast(secret, {notification: 'private'})
      expect(await flush(client)).toEqual([])
    })

    it('delivers to the owner', async () => {
      const client = await connect()
      await client.send({type: 'identify', uid: 'alice', token: 'valid-alice'})
      await client.send({type: 'subscribe', topics: [secret]})
      broadcast(secret, {notification: 'private'})
      expect(await flush(client)).toHaveLength(1)
    })

    it('drops private topics on sign-out', async () => {
      const client = await connect()
      await client.send({type: 'identify', uid: 'alice', token: 'valid-alice'})
      await client.send({type: 'subscribe', topics: [secret]})
      await client.send({type: 'identify', uid: ''})
      broadcast(secret, {notification: 'private'})
      expect(await flush(client)).toEqual([])
    })

    it('gives the forum signal to a signed-in connection only, and drops it on sign-out', async () => {
      const anonymous = await connect()
      await anonymous.send({type: 'subscribe', topics: ['forum']})
      const member = await connect()
      await member.send({type: 'identify', uid: 'alice', token: 'valid-alice'})
      await member.send({type: 'subscribe', topics: ['forum']})

      broadcast('forum', {})
      expect(await flush(anonymous)).toEqual([])
      expect(await flush(member)).toEqual([expect.objectContaining({topic: 'forum', data: {}})])

      await member.send({type: 'identify', uid: ''})
      broadcast('forum', {})
      // The one delivered before sign-out, and no second.
      expect(await flush(member)).toHaveLength(1)
    })

    it('drops the old member’s topics when the connection changes hands', async () => {
      const client = await connect()
      await client.send({type: 'identify', uid: 'alice', token: 'valid-alice'})
      await client.send({type: 'subscribe', topics: [secret]})
      await client.send({type: 'identify', uid: 'bob', token: 'valid-bob'})
      broadcast(secret, {notification: 'private'})
      expect(await flush(client)).toEqual([])
    })
  })

  it('enforces by default', async () => {
    const client = await connect()
    await client.send({type: 'subscribe', topics: [secret]})
    broadcast(secret, {notification: 'private'})
    expect(await flush(client)).toEqual([])
  })

  it('lets old clients through when enforcement is switched off', async () => {
    process.env.WS_ENFORCE_TOPIC_AUTH = 'false'
    const client = await connect()
    await client.send({type: 'subscribe', topics: [secret]})
    broadcast(secret, {notification: 'private'})
    expect(await flush(client)).toHaveLength(1)
  })

  // Anyone can open a connection, with no account, so each of these keeps a stranger from filling the
  // instance's memory. See docs/websocket-auth.md ("Limits").
  describe('limits', () => {
    const closeCode = (ws: WebSocket) =>
      new Promise<number>((resolve) => ws.once('close', (code) => resolve(code)))

    // The status of a refused upgrade, or 101 once it has opened.
    const upgradeStatus = (headers?: Record<string, string>) =>
      new Promise<number>((resolve) => {
        const ws = new WebSocket(url(), {headers})
        sockets.push(ws)
        ws.once('open', () => resolve(101))
        ws.once('error', (err) => resolve(Number(err.message.match(/\d{3}/)?.[0])))
      })

    const waitFor = async (condition: () => boolean) => {
      for (let i = 0; i < 400 && !condition(); i++) await new Promise((r) => setTimeout(r, 5))
      return condition()
    }

    const padded = (bytes: number) => {
      const empty = JSON.stringify({type: 'ping', txid: 0, pad: ''})
      return JSON.stringify({type: 'ping', txid: 0, pad: 'a'.repeat(bytes - empty.length)})
    }

    describe('message size', () => {
      it('takes a message of exactly the limit', async () => {
        const {ws} = await connect()
        const ack = new Promise<any>((resolve) =>
          ws.once('message', (raw) => resolve(JSON.parse(raw.toString()))),
        )
        ws.send(padded(WS_MAX_PAYLOAD_BYTES))
        expect(await ack).toMatchObject({type: 'ack', success: true})
      })

      it('closes the connection over one byte more, with 1009', async () => {
        const {ws} = await connect()
        const code = closeCode(ws)
        ws.send(padded(WS_MAX_PAYLOAD_BYTES + 1))
        expect(await code).toBe(1009)
        expect(await waitFor(() => wss.clients.size === 0)).toBe(true)
      })
    })

    describe('bad frames', () => {
      it.each([
        ['is not JSON', 'hello'],
        ['is JSON of no known type', JSON.stringify({type: 'shout', txid: 1})],
        ['misses a field', JSON.stringify({type: 'subscribe', txid: 1})],
        [
          'subscribes to more topics than one message may hold',
          JSON.stringify({
            type: 'subscribe',
            txid: 1,
            topics: range(WS_MAX_TOPICS_PER_MESSAGE + 1).map((i) => `user/${i}/comment`),
          }),
        ],
        [
          'unsubscribes from more topics than one message may hold',
          JSON.stringify({
            type: 'unsubscribe',
            txid: 1,
            topics: range(WS_MAX_TOPICS_PER_MESSAGE + 1).map((i) => `user/${i}/comment`),
          }),
        ],
        [
          'names a topic that is too long',
          JSON.stringify({
            type: 'subscribe',
            txid: 1,
            topics: [`user/${'a'.repeat(WS_MAX_TOPIC_LENGTH)}/comment`],
          }),
        ],
        [
          'carries a token that is too long',
          JSON.stringify({type: 'identify', txid: 1, uid: 'alice', token: 'a'.repeat(8193)}),
        ],
        [
          'carries a uid that is too long',
          JSON.stringify({type: 'identify', txid: 1, uid: 'a'.repeat(129)}),
        ],
      ])('closes a connection whose message %s, with 1008 and no ack', async (_, frame) => {
        const {ws} = await connect()
        const acks: unknown[] = []
        ws.on('message', (raw) => acks.push(raw))
        const code = closeCode(ws)
        ws.send(frame)
        expect(await code).toBe(1008)
        expect(acks).toEqual([])
      })

      it('takes the most topics one message may hold', async () => {
        const client = await connect()
        const topics = range(WS_MAX_TOPICS_PER_MESSAGE).map((i) => `user/${i}/comment`)
        expect(await client.send({type: 'subscribe', topics})).toMatchObject({success: true})
      })

      it('reads nothing more once it has closed a connection', async () => {
        const {ws} = await connect()
        const acks: unknown[] = []
        ws.on('message', (raw) => acks.push(raw))
        const code = closeCode(ws)
        ws.send('hello')
        ws.send(JSON.stringify({type: 'ping', txid: 7}))
        await code
        expect(acks).toEqual([])
      })
    })

    describe('subscriptions per connection', () => {
      it('keeps the first ones and drops the rest, still acking', async () => {
        const client = await connect()
        const topic = (i: number) => `user/${i}/comment`
        const half = WS_MAX_SUBSCRIPTIONS / 2
        // One short of the limit, to leave room for the topic `flush` adds.
        await client.send({type: 'subscribe', topics: range(half).map(topic)})
        await client.send({
          type: 'subscribe',
          topics: range(half, WS_MAX_SUBSCRIPTIONS - 1).map(topic),
        })
        await client.send({type: 'subscribe', topics: ['vote/flush/comment']})
        const ack = await client.send({type: 'subscribe', topics: ['user/one-too-many/comment']})
        expect(ack.success).toBe(true)

        broadcast(topic(0), {})
        broadcast(topic(WS_MAX_SUBSCRIPTIONS - 2), {})
        broadcast('user/one-too-many/comment', {})
        expect((await flush(client)).map((m) => m.topic)).toEqual([
          topic(0),
          topic(WS_MAX_SUBSCRIPTIONS - 2),
        ])
      })

      it('does not count a topic twice, and frees the place of one that is dropped', async () => {
        const client = await connect()
        const topic = (i: number) => `user/${i}/comment`
        const most = range(WS_MAX_SUBSCRIPTIONS - 1).map(topic)
        await client.send({type: 'subscribe', topics: most.slice(0, WS_MAX_TOPICS_PER_MESSAGE)})
        // The same ones again: still one place left.
        await client.send({type: 'subscribe', topics: most.slice(0, WS_MAX_TOPICS_PER_MESSAGE)})
        await client.send({type: 'unsubscribe', topics: [topic(0)]})
        await client.send({type: 'subscribe', topics: ['user/late/comment']})

        broadcast('user/late/comment', {})
        expect(await flush(client)).toHaveLength(1)
      })
    })

    describe('message rate', () => {
      it('acks up to the limit, then closes the connection with 1008', async () => {
        const client = await connect()
        for (const _ of range(WS_MAX_MESSAGES_PER_WINDOW)) {
          expect(await client.send({type: 'ping'})).toMatchObject({success: true})
        }

        const code = closeCode(client.ws)
        client.ws.send(JSON.stringify({type: 'ping', txid: -1}))
        expect(await code).toBe(1008)
      })

      it('counts ping frames too', async () => {
        const {ws} = await connect()
        // One at a time: `ws` itself ends a connection with more than 60 pongs waiting to be sent.
        for (const _ of range(WS_MAX_MESSAGES_PER_WINDOW)) {
          const pong = new Promise((resolve) => ws.once('pong', resolve))
          ws.ping()
          await pong
        }
        const code = closeCode(ws)
        ws.ping()
        expect(await code).toBe(1008)
      })
    })

    describe('a connection that does not read', () => {
      it('is ended once what it has not taken passes the limit', async () => {
        const client = await connect()
        await client.send({type: 'subscribe', topics: ['vote/9/comment']})
        expect(wss.clients.size).toBe(1)
        client.ws.pause()

        // The kernel takes the first megabytes on both sides; past that they wait in the server.
        // Bounded: 600 broadcasts of 64 kB is under 40 MB even if the check were missing.
        const data = {comment: 'a'.repeat(64 * 1024)}
        let sent = 0
        while (wss.clients.size > 0 && sent < 600) {
          broadcast('vote/9/comment', data)
          sent++
          await new Promise((resolve) => setImmediate(resolve))
        }
        expect(wss.clients.size).toBe(0)
        expect(sent).toBeLessThan(600)
      })

      it('leaves a connection that keeps up alone', async () => {
        const client = await connect()
        await client.send({type: 'subscribe', topics: ['vote/9/comment']})
        const data = {comment: 'a'.repeat(WS_MAX_BUFFERED_BYTES)}
        for (const _ of range(20)) {
          broadcast('vote/9/comment', data)
          await waitFor(() => [...wss.clients][0]?.bufferedAmount === 0)
        }
        expect(await flush(client)).toHaveLength(20)
      })
    })

    describe('upgrades a minute', () => {
      it('refuses the upgrade with a 429 when the address has asked too often, on any instance', async () => {
        mockAllowUpgrade.mockResolvedValueOnce(false)
        expect(await upgradeStatus({'x-forwarded-for': '198.51.100.9, 2001:db8:1:2:abcd::1'})).toBe(
          429,
        )
        // Asked by the rightmost entry, an IPv6 line as its /64.
        expect(mockAllowUpgrade).toHaveBeenCalledWith('2001:db8:1:2::/64')
        expect(wss.clients.size).toBe(0)
        // The next one is asked again, and taken.
        expect(await upgradeStatus({'x-forwarded-for': '2001:db8:1:2:abcd::1'})).toBe(101)
      })

      it('takes the upgrade when the count cannot be read', async () => {
        mockAllowUpgrade.mockRejectedValueOnce(new Error('no database'))
        expect(await upgradeStatus({'x-forwarded-for': '203.0.113.7'})).toBe(101)
      })
    })

    describe('connections per address', () => {
      const from = (forwarded: string) => ({'x-forwarded-for': forwarded})

      beforeEach(() => {
        process.env.WS_MAX_CONNECTIONS_PER_ADDRESS = '2'
      })

      it('refuses the upgrade past the limit with a 429, and takes it again once one has closed', async () => {
        const first = await connect(from('203.0.113.7'))
        await connect(from('203.0.113.7'))
        expect(await upgradeStatus(from('203.0.113.7'))).toBe(429)
        // Another address is not affected.
        expect(await upgradeStatus(from('203.0.113.8'))).toBe(101)

        first.ws.close()
        expect(await waitFor(() => wss.clients.size === 2)).toBe(true)
        expect(await upgradeStatus(from('203.0.113.7'))).toBe(101)
      })

      it('goes by the rightmost X-Forwarded-For entry, which a client cannot choose', async () => {
        await connect(from('203.0.113.7'))
        await connect(from('203.0.113.7'))
        // A made-up entry on the left does not make it another address...
        expect(await upgradeStatus(from('198.51.100.99, 203.0.113.7'))).toBe(429)
        expect(await upgradeStatus(from('198.51.100.1,198.51.100.2 , 203.0.113.7'))).toBe(429)
        // ...and naming a full address on the left does not get anyone else refused.
        await connect(from('203.0.113.7, 192.0.2.1'))
        await connect(from('203.0.113.7, 192.0.2.1'))
        expect(await upgradeStatus(from('203.0.113.7, 192.0.2.1'))).toBe(429)
        expect(await upgradeStatus(from('192.0.2.1, 192.0.2.2'))).toBe(101)
      })

      it('counts an IPv6 /64 as one address', async () => {
        await connect(from('2001:db8:1:2::1'))
        await connect(from('2001:db8:1:2:ffff:ffff:ffff:9'))
        expect(await upgradeStatus(from('2001:db8:1:2:abcd::1'))).toBe(429)
        expect(await upgradeStatus(from('2001:0DB8:0001:0002:0:0:0:5'))).toBe(429)
        // The next /64 is another line.
        expect(await upgradeStatus(from('2001:db8:1:3::1'))).toBe(101)
      })

      it('falls back on the socket address when nothing is forwarded', async () => {
        await connect()
        await connect()
        expect(await upgradeStatus()).toBe(429)
      })

      it(`allows ${WS_MAX_CONNECTIONS_PER_ADDRESS} when nothing overrides it`, async () => {
        delete process.env.WS_MAX_CONNECTIONS_PER_ADDRESS
        for (const _ of range(WS_MAX_CONNECTIONS_PER_ADDRESS)) await connect(from('203.0.113.7'))
        expect(await upgradeStatus(from('203.0.113.7'))).toBe(429)
      })
    })
  })
})

describe('clientAddress', () => {
  const request = (forwarded: string | string[] | undefined, remoteAddress?: string) =>
    ({headers: {'x-forwarded-for': forwarded}, socket: {remoteAddress}}) as any

  it('takes the rightmost forwarded entry', () => {
    expect(clientAddress(request('1.1.1.1, 2.2.2.2,3.3.3.3 '))).toBe('3.3.3.3')
    expect(clientAddress(request(['1.1.1.1', '2.2.2.2, 3.3.3.3']))).toBe('3.3.3.3')
  })

  it('falls back on the socket', () => {
    expect(clientAddress(request(undefined, '127.0.0.1'))).toBe('127.0.0.1')
    expect(clientAddress(request(' , ', '127.0.0.1'))).toBe('127.0.0.1')
    expect(clientAddress(request(undefined))).toBe('')
  })
})

describe('addressGroup', () => {
  it('leaves an IPv4 address as it is', () => {
    expect(addressGroup('203.0.113.7')).toBe('203.0.113.7')
  })

  it('reads an IPv4 address written as IPv6 as that IPv4 address', () => {
    expect(addressGroup('::ffff:203.0.113.7')).toBe('203.0.113.7')
    expect(addressGroup('::FFFF:cb00:7107')).toBe('203.0.113.7')
    expect(addressGroup('0:0:0:0:0:ffff:203.0.113.7')).toBe('203.0.113.7')
  })

  it.each([
    ['2001:db8:1:2::1', '2001:db8:1:2::/64'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'],
    ['2001:0DB8:0001:0002:0000:0000:0000:0001', '2001:db8:1:2::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['2001:db8:1::', '2001:db8:1:0::/64'],
    ['::1', '0:0:0:0::/64'],
    ['::', '0:0:0:0::/64'],
    ['fe80::1%eth0', 'fe80:0:0:0::/64'],
    ['64:ff9b::203.0.113.7', '64:ff9b:0:0::/64'],
  ])('groups %s as %s', (address, group) => {
    expect(addressGroup(address)).toBe(group)
  })

  it('leaves anything else as it is', () => {
    expect(addressGroup('')).toBe('')
    expect(addressGroup('unknown')).toBe('unknown')
  })
})
