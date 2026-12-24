import {
  APIRealtimeClient,
  onWebsocketFailure,
  RealtimeIdentity,
  WebsocketUnavailableError,
} from 'common/api/websocket-client'

class FakeSocket {
  static OPEN = 1
  static CONNECTING = 0
  static CLOSING = 2
  static CLOSED = 3
  static last: FakeSocket
  static count = 0
  readyState = 1
  sent: any[] = []
  onopen?: (ev: unknown) => void
  onmessage?: (ev: {data: string}) => void
  onclose?: (ev: unknown) => void
  onerror?: (ev: unknown) => void
  constructor() {
    FakeSocket.last = this
    FakeSocket.count++
  }
  close() {}
  send(raw: string) {
    const msg = JSON.parse(raw)
    this.sent.push(msg)
    // Acked on a later tick, like a real server.
    setTimeout(() =>
      this.onmessage?.({data: JSON.stringify({type: 'ack', txid: msg.txid, success: true})}),
    )
  }
}

const sentOfType = (type: string) => FakeSocket.last.sent.filter((m) => m.type === type)

describe('APIRealtimeClient identity', () => {
  let identity: RealtimeIdentity | undefined

  const open = async () => {
    const client = new APIRealtimeClient('ws://test', async () => identity)
    FakeSocket.last.onopen?.({})
    await client.identityQueue
    return client
  }

  beforeEach(() => {
    ;(global as any).WebSocket = FakeSocket
    ;(global as any).window = {setInterval: () => 0}
    identity = {uid: 'alice', token: 'token-1'}
  })

  afterEach(() => {
    delete (global as any).WebSocket
    delete (global as any).window
  })

  it('identifies on connect, then subscribes again so private topics are not lost', async () => {
    const client = await open()
    await client.subscribe(['user/alice'], () => {})
    await client.refreshIdentity()

    expect(sentOfType('identify').at(-1)).toMatchObject({uid: 'alice', token: 'token-1'})
    const last = FakeSocket.last.sent.at(-1)
    expect(last).toMatchObject({type: 'subscribe', topics: ['user/alice']})
  })

  it('sends a tokenless identify on sign-out', async () => {
    const client = await open()
    identity = undefined
    await client.refreshIdentity()

    const last = sentOfType('identify').at(-1)
    expect(last.token).toBeUndefined()
  })

  it('stays quiet for a visitor who never signed in', async () => {
    identity = undefined
    await open()
    expect(sentOfType('identify')).toEqual([])
  })
})

describe('APIRealtimeClient reconnection', () => {
  const SESSION_MS = 4 * 60 * 1000
  const ONE_MINUTE = 60 * 1000
  let listeners: Record<string, () => void>
  let client: APIRealtimeClient

  const serverCloses = (code = 1000) => {
    FakeSocket.last.readyState = 3
    FakeSocket.last.onclose?.({code})
  }
  const flushMicrotasks = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve()
  }

  beforeEach(() => {
    jest.useFakeTimers()
    listeners = {}
    const addEventListener = (event: string, handler: () => void) => {
      listeners[event] = handler
    }
    ;(global as any).WebSocket = FakeSocket
    ;(global as any).window = {setInterval: () => 0, addEventListener}
    ;(global as any).document = {visibilityState: 'visible', addEventListener}
    FakeSocket.count = 0
    client = new APIRealtimeClient('ws://test')
    FakeSocket.last.onopen?.({})
  })

  afterEach(() => {
    jest.useRealTimers()
    delete (global as any).WebSocket
    delete (global as any).window
    delete (global as any).document
  })

  it('reconnects after the session limit for a tab in use', () => {
    jest.advanceTimersByTime(ONE_MINUTE)
    listeners.pointerdown()
    jest.advanceTimersByTime(SESSION_MS - ONE_MINUTE)
    serverCloses()
    jest.advanceTimersByTime(5000)
    expect(FakeSocket.count).toBe(2)
  })

  it('lets go of a visible tab nobody has touched', () => {
    jest.advanceTimersByTime(SESSION_MS)
    serverCloses()
    jest.advanceTimersByTime(60 * ONE_MINUTE)
    expect(FakeSocket.count).toBe(1)
  })

  it('stops within two sessions of the last activity', () => {
    jest.advanceTimersByTime(SESSION_MS - 1000)
    listeners.keydown()
    jest.advanceTimersByTime(1000)
    serverCloses()
    jest.advanceTimersByTime(5000)
    expect(FakeSocket.count).toBe(2)

    FakeSocket.last.onopen?.({})
    jest.advanceTimersByTime(SESSION_MS)
    serverCloses()
    jest.advanceTimersByTime(60 * ONE_MINUTE)
    expect(FakeSocket.count).toBe(2)
  })

  it('comes back on the next activity', () => {
    jest.advanceTimersByTime(SESSION_MS)
    serverCloses()
    listeners.pointerdown()
    jest.advanceTimersByTime(5000)
    expect(FakeSocket.count).toBe(2)
  })

  it('lets go of a hidden tab, and comes back when it is shown', () => {
    ;(global as any).document.visibilityState = 'hidden'
    serverCloses()
    jest.advanceTimersByTime(60 * ONE_MINUTE)
    expect(FakeSocket.count).toBe(1)
    ;(global as any).document.visibilityState = 'visible'
    listeners.visibilitychange()
    jest.advanceTimersByTime(5000)
    expect(FakeSocket.count).toBe(2)
  })

  it('does not retry an abnormal close for a tab nobody is using', () => {
    jest.advanceTimersByTime(SESSION_MS)
    serverCloses(1006)
    jest.advanceTimersByTime(60 * ONE_MINUTE)
    expect(FakeSocket.count).toBe(1)
  })

  it('stays closed after a manual close, whatever the activity', () => {
    client.close()
    serverCloses()
    listeners.pointerdown()
    jest.advanceTimersByTime(5000)
    expect(FakeSocket.count).toBe(1)
  })

  it('calls onReconnect after a reconnect but not the first connect', async () => {
    const handler = jest.fn()
    client.onReconnect(handler)
    await flushMicrotasks()
    expect(handler).not.toBeCalled()

    serverCloses()
    jest.advanceTimersByTime(5000)
    FakeSocket.last.onopen?.({})
    await flushMicrotasks()
    expect(handler).toBeCalledTimes(1)
  })

  // The server refuses the upgrade past its limit of connections per address, and closes a connection
  // that breaks its limits. Asking again every five seconds changes neither.
  describe('when the server refuses', () => {
    // How long each new socket took to be opened after the one before it went.
    const waits = (refuse: () => void, times: number) => {
      const result: number[] = []
      for (let i = 0; i < times; i++) {
        const before = FakeSocket.count
        refuse()
        let waited = 0
        while (FakeSocket.count === before && waited < 120_000) {
          jest.advanceTimersByTime(1000)
          waited += 1000
        }
        result.push(waited)
      }
      return result
    }

    // What a browser reports for an upgrade answered with a 429: an error, then a close.
    const upgradeRefused = () => {
      FakeSocket.last.readyState = 3
      FakeSocket.last.onerror?.({})
      FakeSocket.last.onclose?.({code: 1006})
    }

    beforeEach(() => {
      jest.spyOn(console, 'error').mockImplementation(() => {})
    })

    afterEach(() => {
      jest.restoreAllMocks()
    })

    it('waits twice as long after each refused upgrade, up to 30 seconds', () => {
      serverCloses(1006)
      jest.advanceTimersByTime(5000)
      expect(FakeSocket.count).toBe(2)

      expect(waits(upgradeRefused, 6)).toEqual([5000, 5000, 10_000, 20_000, 30_000, 30_000])
    })

    it.each([1008, 1009])('waits longer each time it is closed with %d', (code) => {
      const closedForALimit = () => {
        FakeSocket.last.onopen?.({})
        serverCloses(code)
      }
      expect(waits(closedForALimit, 5)).toEqual([5000, 10_000, 20_000, 30_000, 30_000])
    })

    it('goes back to five seconds once a connection has held', () => {
      serverCloses(1006)
      jest.advanceTimersByTime(5000)
      waits(upgradeRefused, 4)

      const droppedAfterOpening = () => {
        FakeSocket.last.onopen?.({})
        serverCloses(1006)
      }
      expect(waits(droppedAfterOpening, 2)).toEqual([5000, 5000])
    })
  })
})

describe('APIRealtimeClient lost messages', () => {
  // A server that never answers, so a message stays pending until the socket closes or times out.
  class SilentSocket extends FakeSocket {
    send(raw: string) {
      this.sent.push(JSON.parse(raw))
    }
  }

  let client: APIRealtimeClient

  beforeEach(() => {
    jest.useFakeTimers()
    const addEventListener = () => {}
    ;(global as any).WebSocket = SilentSocket
    ;(global as any).window = {setInterval: () => 0, addEventListener}
    ;(global as any).document = {visibilityState: 'visible', addEventListener}
    client = new APIRealtimeClient('ws://test')
  })

  afterEach(() => {
    jest.useRealTimers()
    delete (global as any).WebSocket
    delete (global as any).window
    delete (global as any).document
  })

  it('rejects a pending message as unavailable when the socket closes', async () => {
    const pending = client.subscribe(['user/alice'], () => {})
    FakeSocket.last.readyState = 3
    FakeSocket.last.onclose?.({code: 1006})

    const error = await pending.catch((e) => e)
    expect(error).toBeInstanceOf(WebsocketUnavailableError)
    expect(error.reason).toBe('closed')
    expect(error.message).toBe('Websocket was closed.')
  })

  it('rejects a message nobody answered as unavailable, with the same text every time', async () => {
    const first = client.subscribe(['user/alice'], () => {}).catch((e) => e)
    const second = client.subscribe(['user/bob'], () => {}).catch((e) => e)
    jest.advanceTimersByTime(5000)

    const [a, b] = await Promise.all([first, second])
    expect(a).toBeInstanceOf(WebsocketUnavailableError)
    expect(a.reason).toBe('timeout')
    expect(a.message).toBe('Websocket message timed out.')
    // The id that used to be in the message, and split one error into many, is a property now.
    expect(b.message).toBe(a.message)
    expect(b.txid).not.toBe(a.txid)
  })

  it('keeps the subscription, so it is sent again when the socket reopens', async () => {
    const pending = client.subscribe(['user/alice'], () => {}).catch(onWebsocketFailure())
    FakeSocket.last.readyState = 3
    FakeSocket.last.onclose?.({code: 1006})

    // Handled: the promise settles without a rejection reaching anyone.
    await expect(pending).resolves.toBeUndefined()
    expect(client.subscriptions.has('user/alice')).toBe(true)
  })
})

describe('onWebsocketFailure', () => {
  it('drops a lost connection without calling onError', () => {
    const onError = jest.fn()
    expect(() => onWebsocketFailure(onError)(new WebsocketUnavailableError('closed'))).not.toThrow()
    expect(() => onWebsocketFailure()(new WebsocketUnavailableError('timeout', 3))).not.toThrow()
    expect(onError).not.toHaveBeenCalled()
  })

  it('hands any other failure to onError', () => {
    const onError = jest.fn()
    const refused = new Error('Not allowed to subscribe to this topic.')
    onWebsocketFailure(onError)(refused)
    expect(onError).toHaveBeenCalledWith(refused)
  })

  it('throws any other failure again when there is no onError', () => {
    const refused = new Error('Not allowed to subscribe to this topic.')
    expect(() => onWebsocketFailure()(refused)).toThrow(refused)
  })
})
