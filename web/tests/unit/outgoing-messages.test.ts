import {ChatMessage} from 'common/chat-message'
import {
  getOutgoingMessages,
  noteStoredMessages,
  OutgoingMessage,
  sendOutgoingMessage,
  takeFailedMessages,
  withOutgoing,
} from 'web/lib/outgoing-messages'

const ME = 'me'
const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})
const stored = (id: number, text: string, userId = ME): ChatMessage => ({
  id,
  userId,
  channelId: '1',
  content: doc(text),
  createdTime: id * 1000,
  visibility: 'private',
  isEdited: false,
  reactions: {},
})
const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve()
}
const deferred = () => {
  let resolve!: () => void
  let reject!: (e: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return {promise, resolve, reject}
}
const statuses = (channelId: number) => getOutgoingMessages(channelId).map((m) => m.status)

// A conversation per test: the store lives as long as the module.
let channelId = 100
beforeEach(() => {
  channelId++
})

describe('withOutgoing', () => {
  const out = (extra: Partial<OutgoingMessage> = {}): OutgoingMessage => ({
    key: 'outgoing-1',
    id: -1,
    content: doc('hello'),
    createdTime: 9000,
    sentAt: 9000,
    afterId: 5,
    status: 'sending',
    ...extra,
  })

  it('draws a message on its way after the stored ones', () => {
    const list = withOutgoing([stored(5, 'hi', 'ana')], [out()], ME, 1)!
    expect(list.map((m) => m.id)).toEqual([-1, 5])
    expect(list[0]).toMatchObject({sending: true, clientKey: 'outgoing-1', enteredAt: 9000})
  })

  it('gives the stored message the bubble it was sent in, even before the API has answered', () => {
    const list = withOutgoing([stored(6, 'hello'), stored(5, 'hi', 'ana')], [out()], ME, 1)!
    expect(list.map((m) => m.id)).toEqual([6, 5])
    expect(list[0].clientKey).toBe('outgoing-1')
    expect(list[0].sending).toBeUndefined()
  })

  it('does not take an older message with the same text, nor someone else’s, for it', () => {
    const messages = [stored(6, 'hello', 'ana'), stored(4, 'hello')]
    expect(withOutgoing(messages, [out()], ME, 1)!.map((m) => m.id)).toEqual([-1, 6, 4])
  })

  it('matches the same text sent twice in the order it was sent', () => {
    const twice = [out(), out({key: 'outgoing-2', id: -2})]
    const one = withOutgoing([stored(6, 'hello')], twice, ME, 1)!
    expect(one.map((m) => m.clientKey)).toEqual(['outgoing-2', 'outgoing-1'])
    expect(one[0].sending).toBe(true)
    const both = withOutgoing([stored(7, 'hello'), stored(6, 'hello')], twice, ME, 1)!
    expect(both.map((m) => [m.id, m.clientKey])).toEqual([
      [7, 'outgoing-2'],
      [6, 'outgoing-1'],
    ])
  })

  it('keeps the bubble of a message edited since', () => {
    const list = withOutgoing(
      [stored(6, 'edited')],
      [out({storedId: 6, status: 'settled'})],
      ME,
      1,
    )!
    expect(list.map((m) => [m.id, m.clientKey])).toEqual([[6, 'outgoing-1']])
  })

  it('draws neither a failed message nor one the conversation was fetched after', () => {
    // The second is one stored with other content than was sent: the stored one is drawn alone.
    const list = withOutgoing([stored(6, 'other')], [out({status: 'settled'})], ME, 1)!
    expect(list.map((m) => m.id)).toEqual([6])
    expect(withOutgoing([], [out({status: 'failed'})], ME, 1)).toEqual([])
  })
})

describe('sendOutgoingMessage', () => {
  it('sends one message at a time, in the order they were written', async () => {
    const first = deferred()
    const sent: string[] = []
    const post = (content: any) => {
      const text = content.content[0].content[0].text
      sent.push(text)
      return text === 'one' ? first.promise : Promise.resolve()
    }
    const delivery = {post, refresh: () => Promise.resolve(), onError: () => false}
    sendOutgoingMessage(channelId, doc('one'), undefined, delivery)
    sendOutgoingMessage(channelId, doc('two'), undefined, delivery)
    await flush()
    expect(sent).toEqual(['one'])
    expect(statuses(channelId)).toEqual(['sending', 'sending'])
    first.resolve()
    await flush()
    expect(sent).toEqual(['one', 'two'])
    expect(statuses(channelId)).toEqual(['settled', 'settled'])
  })

  it('hands back a message that failed, and those waiting behind it, once', async () => {
    const first = deferred()
    const post = jest.fn(() => first.promise)
    const onError = jest.fn(() => false)
    const delivery = {post, refresh: () => Promise.resolve(), onError}
    sendOutgoingMessage(channelId, doc('one'), undefined, delivery)
    sendOutgoingMessage(channelId, doc('two'), undefined, delivery)
    first.reject(new Error('offline'))
    await flush()
    expect(post).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledTimes(1)
    expect(takeFailedMessages(channelId)).toEqual([doc('one'), doc('two')])
    expect(takeFailedMessages(channelId)).toEqual([])

    // And the conversation is not stuck.
    sendOutgoingMessage(channelId, doc('three'), undefined, {...delivery, post: async () => {}})
    await flush()
    expect(statuses(channelId)).toEqual(['settled'])
  })

  it('does not hand back a message that was dealt with where it failed', async () => {
    sendOutgoingMessage(channelId, doc('one'), undefined, {
      post: () => Promise.reject(new Error('refused')),
      refresh: () => Promise.resolve(),
      onError: () => true,
    })
    await flush()
    expect(takeFailedMessages(channelId)).toEqual([])
    expect(statuses(channelId)).toEqual([])
  })

  it('is placed after the newest message when this clock is behind', () => {
    const newest = {id: 9, createdTime: Date.now() + 60_000}
    sendOutgoingMessage(channelId, doc('one'), newest, {
      post: () => new Promise(() => {}),
      refresh: () => Promise.resolve(),
      onError: () => false,
    })
    const [message] = getOutgoingMessages(channelId)
    expect(message.createdTime).toBe(newest.createdTime + 1)
    expect(message.sentAt).toBeLessThan(newest.createdTime)
  })
})

describe('noteStoredMessages', () => {
  it('remembers the stored message, so a later edit does not lose its bubble', async () => {
    sendOutgoingMessage(channelId, doc('one'), undefined, {
      post: () => Promise.resolve(),
      refresh: () => Promise.resolve(),
      onError: () => false,
    })
    await flush()
    const shown = withOutgoing([stored(1, 'one')], getOutgoingMessages(channelId), ME, channelId)!
    noteStoredMessages(channelId, shown)
    expect(getOutgoingMessages(channelId)[0].storedId).toBe(1)
  })
})
