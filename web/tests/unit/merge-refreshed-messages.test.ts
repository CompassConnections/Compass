import {ChatMessage} from 'common/chat-message'
import {mergeRefreshedMessages} from 'web/lib/supabase/chat-messages'

const message = (id: number, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  userId: 'a',
  channelId: '1',
  content: {type: 'doc', content: []},
  createdTime: id * 1000,
  visibility: 'private',
  isEdited: false,
  reactions: {},
  ...extra,
})
// Newest first, as the API and the list have them.
const range = (from: number, to: number) =>
  Array.from({length: to - from + 1}, (_, i) => message(to - i))
const ids = (messages: ChatMessage[]) => messages.map((m) => m.id)

describe('mergeRefreshedMessages', () => {
  it('keeps the older pages loaded by scrolling up when the newest page is fetched again', () => {
    const prev = range(1, 6)
    const fresh = range(4, 7)
    expect(ids(mergeRefreshedMessages(prev, fresh, 4))).toEqual([7, 6, 5, 4, 3, 2, 1])
  })

  it('takes the fresh page as the truth for the stretch it covers', () => {
    // 5 was deleted and 6 edited since; 2 and 3 are older than the fresh page and stay.
    const prev = range(2, 7)
    const fresh = [message(8), message(7), message(6, {isEdited: true}), message(4)]
    const merged = mergeRefreshedMessages(prev, fresh, 4)
    expect(ids(merged)).toEqual([8, 7, 6, 4, 3, 2])
    expect(merged.find((m) => m.id === 6)?.isEdited).toBe(true)
  })

  it('keeps nothing when the fresh page is the whole conversation', () => {
    // Fewer than a page came back, so anything else the list held is no longer in the conversation.
    expect(ids(mergeRefreshedMessages(range(1, 6), [message(6), message(4)], 4))).toEqual([6, 4])
    expect(mergeRefreshedMessages(range(1, 6), [], 4)).toEqual([])
  })

  it('is the fresh page alone when there was nothing before', () => {
    expect(ids(mergeRefreshedMessages(undefined, range(4, 7), 4))).toEqual([7, 6, 5, 4])
  })

  it('returns the messages newest first', () => {
    const fresh = [message(5), message(7), message(6), message(4)]
    expect(ids(mergeRefreshedMessages(range(1, 3), fresh, 4))).toEqual([7, 6, 5, 4, 3, 2, 1])
  })
})
