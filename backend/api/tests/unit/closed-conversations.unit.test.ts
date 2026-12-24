// Closed conversations (docs/closed-conversations.md): the lock on a closed 1:1 conversation, reopening
// it, and the kind decline. The one-way contact rule is in closed-contact.unit.test.ts.
jest.mock('shared/supabase/init')
jest.mock('shared/supabase/blocks')
jest.mock('shared/utils')
jest.mock('shared/websockets/server')
jest.mock('shared/websockets/helpers')
jest.mock('shared/encryption', () => ({
  encryptMessage: () => ({ciphertext: 'c', iv: 'i', tag: 't'}),
}))
jest.mock('shared/mobile')
jest.mock('shared/analytics')
jest.mock('email/functions/helpers')

import {declineFirstMessage} from 'api/decline-first-message'
import {assertChannelOpen, getChannelCloseState} from 'api/helpers/closed-conversation'
import {AuthedUser} from 'api/helpers/endpoint'
import {createPrivateUserMessageMain, insertPrivateMessage} from 'api/helpers/private-messages'
import {reopenPrivateUserMessageChannel} from 'api/reopen-private-user-message-channel'
import {setChannelTyping} from 'api/set-channel-typing'
import {
  CLOSED_BY_YOU_MESSAGE,
  CONVERSATION_CLOSED_BY_YOU_CODE,
  CONVERSATION_CLOSED_CODE,
} from 'common/closed-conversations'
import {sqlMatch} from 'common/test-utils'
import {User} from 'common/user'
import * as blocks from 'shared/supabase/blocks'
import * as supabaseInit from 'shared/supabase/init'
import * as sharedUtils from 'shared/utils'
import {broadcast} from 'shared/websockets/server'

const ME = 'me'
const OTHER = 'other'
const CHANNEL = 42

const members = (myStatus: string, otherStatus: string, extra: {status: string}[] = []) => [
  {user_id: ME, status: myStatus, name: 'Me Myself'},
  {user_id: OTHER, status: otherStatus, name: 'Anna Other'},
  ...extra.map((m, i) => ({user_id: `extra${i}`, status: m.status, name: `Extra ${i}`})),
]

const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: text ? [{type: 'text', text}] : []}],
})

let mockPg: any

beforeEach(() => {
  jest.resetAllMocks()
  mockPg = {
    manyOrNone: jest.fn(),
    oneOrNone: jest.fn(),
    one: jest.fn(),
    none: jest.fn(),
    map: jest.fn(),
    tx: jest.fn(),
  }
  mockPg.tx.mockImplementation((fn: (tx: any) => unknown) => fn(mockPg))
  ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  // No block between anyone, unless a test says so.
  ;(blocks.getBlockedAmong as jest.Mock).mockResolvedValue([])
})

const errorOf = async (p: Promise<unknown>) => p.then(() => null).catch((e) => e)

describe('getChannelCloseState and the lock', () => {
  it('reads a 1:1 conversation the caller closed', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('left', 'joined'))
    const state = await getChannelCloseState(mockPg, CHANNEL, ME)
    expect(state).toMatchObject({
      isOneOnOne: true,
      myStatus: 'left',
      closedByMe: true,
      closedByOther: false,
      otherIds: [OTHER],
    })
    const error = await errorOf(Promise.resolve().then(() => assertChannelOpen(state)))
    expect(error.code).toBe(403)
    expect(error.message).toBe(CLOSED_BY_YOU_MESSAGE)
    expect(error.details).toEqual({context: CONVERSATION_CLOSED_BY_YOU_CODE})
  })

  it('names the member who closed it to the other side', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('joined', 'left'))
    const state = await getChannelCloseState(mockPg, CHANNEL, ME)
    const error = await errorOf(Promise.resolve().then(() => assertChannelOpen(state)))
    expect(error.code).toBe(403)
    expect(error.message).toBe('Anna closed this conversation.')
    expect(error.details).toEqual({context: CONVERSATION_CLOSED_CODE})
  })

  it('leaves an open 1:1 conversation and every group alone', async () => {
    mockPg.manyOrNone.mockResolvedValueOnce(members('joined', 'proposed'))
    const open = await getChannelCloseState(mockPg, CHANNEL, ME)
    expect(() => assertChannelOpen(open)).not.toThrow()

    // In a group 'left' is the plain "left the chat": nobody is locked out by it.
    mockPg.manyOrNone.mockResolvedValueOnce(members('joined', 'left', [{status: 'joined'}]))
    const group = await getChannelCloseState(mockPg, CHANNEL, ME)
    expect(group).toMatchObject({isOneOnOne: false, closedByOther: false, closedByMe: false})
    expect(() => assertChannelOpen(group)).not.toThrow()
  })
})

describe('the lock on posting (createPrivateUserMessageMain)', () => {
  const creator = {id: ME, name: 'Me Myself'} as User

  it('refuses the member who closed the conversation, with the reopen hint', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('left', 'joined'))
    const error = await errorOf(
      createPrivateUserMessageMain(creator, CHANNEL, doc('hello'), mockPg, 'private'),
    )
    expect(error.message).toBe(CLOSED_BY_YOU_MESSAGE)
    expect(mockPg.one).not.toBeCalled()
  })

  it('refuses the member still in it, though their own status is fine', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('joined', 'left'))
    const error = await errorOf(
      createPrivateUserMessageMain(creator, CHANNEL, doc('hello'), mockPg, 'private'),
    )
    expect(error.message).toBe('Anna closed this conversation.')
    expect(error.details).toEqual({context: CONVERSATION_CLOSED_CODE})
    expect(mockPg.one).not.toBeCalled()
  })
})

describe('insertPrivateMessage', () => {
  it('stores the opener facts on the channel with the first message', async () => {
    mockPg.one.mockResolvedValue({created_time: 'now'})
    await insertPrivateMessage(doc('hi'), CHANNEL, ME, 'private', mockPg, {
      opener: {reviewPassed: true, shortNoWelcome: null},
    })
    expect(mockPg.one.mock.calls[0][1]).toEqual(['c', 'i', 't', CHANNEL, ME, 'private', null])
    expect(mockPg.none).toBeCalledWith(sqlMatch('opener_review_passed = $3'), [
      'now',
      CHANNEL,
      true,
      null,
    ])
  })

  it('marks a decline on the message row', async () => {
    mockPg.one.mockResolvedValue({created_time: 'now'})
    await insertPrivateMessage(doc('no'), CHANNEL, ME, 'private', mockPg, {kind: 'decline'})
    expect(mockPg.one.mock.calls[0][1][6]).toBe('decline')
    expect(mockPg.none.mock.calls[0][0]).not.toContain('opener_review_passed')
  })
})

describe('setChannelTyping', () => {
  it('refuses a typing ping into a closed conversation', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('joined', 'left'))
    const error = await errorOf(
      setChannelTyping({channelId: CHANNEL}, {uid: ME} as AuthedUser, {} as any) as Promise<void>,
    )
    expect(error.message).toBe('Anna closed this conversation.')
    expect(mockPg.map).not.toBeCalled()
  })
})

describe('reopenPrivateUserMessageChannel', () => {
  const auth = {uid: ME} as AuthedUser

  it('sets the closer back to joined and tells both members', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('left', 'joined'))
    mockPg.map.mockResolvedValue([ME, OTHER])

    const result = await reopenPrivateUserMessageChannel({channelId: CHANNEL}, auth, {} as any)

    expect(result).toEqual({status: 'success', channelId: CHANNEL})
    expect(mockPg.none).toBeCalledWith(sqlMatch(`set status = 'joined'`), [CHANNEL, ME])
    expect(broadcast).toBeCalledWith(`private-user-messages/${ME}`, {})
    expect(broadcast).toBeCalledWith(`private-user-messages/${OTHER}`, {})
  })

  it('reopens only the caller’s own side when both closed', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('left', 'left'))
    mockPg.map.mockResolvedValue([ME, OTHER])
    await reopenPrivateUserMessageChannel({channelId: CHANNEL}, auth, {} as any)
    // The update names the caller only; the other member's close stands.
    expect(mockPg.none).toBeCalledTimes(1)
    expect(mockPg.none.mock.calls[0][1]).toEqual([CHANNEL, ME])
  })

  it('cannot undo the other member’s close', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('joined', 'left'))
    const result: any = await reopenPrivateUserMessageChannel({channelId: CHANNEL}, auth, {} as any)
    expect(result.status).toBe('success')
    expect(mockPg.none).not.toBeCalled()
  })

  it('refuses a group and a stranger', async () => {
    mockPg.manyOrNone.mockResolvedValue(members('left', 'joined', [{status: 'joined'}]))
    expect(
      (await errorOf(reopenPrivateUserMessageChannel({channelId: CHANNEL}, auth, {} as any)))
        .message,
    ).toBe('Only a conversation between two can be reopened')

    mockPg.manyOrNone.mockResolvedValue([{user_id: OTHER, status: 'left', name: 'A'}])
    expect(
      (await errorOf(reopenPrivateUserMessageChannel({channelId: CHANNEL}, auth, {} as any))).code,
    ).toBe(403)
    expect(mockPg.none).not.toBeCalled()
  })
})

describe('declineFirstMessage', () => {
  const auth = {uid: ME} as AuthedUser
  const content = doc('Thank you for your message. I don’t think we are a fit. I wish you well.')

  beforeEach(() => {
    ;(sharedUtils.getUser as jest.Mock).mockResolvedValue({id: ME, name: 'Me Myself'})
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue({
      id: ME,
      blockedUserIds: [],
      blockedByUserIds: [],
    })
    mockPg.manyOrNone.mockResolvedValue(members('proposed', 'joined'))
    mockPg.one.mockImplementation((sql: string) =>
      Promise.resolve(
        sql.includes('first_user_id')
          ? {first_user_id: OTHER, has_written: false}
          : {created_time: 'now'},
      ),
    )
    mockPg.map.mockResolvedValue([ME, OTHER])
  })

  it('sends the answer as a decline and closes the conversation, in one transaction', async () => {
    const result = await declineFirstMessage({channelId: CHANNEL, content}, auth, {} as any)

    expect(result).toEqual({status: 'success', channelId: CHANNEL})
    expect(mockPg.tx).toBeCalledTimes(1)
    const insert = mockPg.one.mock.calls.find(([sql]: [string]) =>
      sql.includes('insert into private_user_messages'),
    )
    expect(insert[1]).toEqual(['c', 'i', 't', CHANNEL, ME, 'private', 'decline'])
    expect(mockPg.none).toBeCalledWith(sqlMatch(`set status = 'left'`), [CHANNEL, ME])
    expect(broadcast).toBeCalledWith(`private-user-messages/${OTHER}`, {})
  })

  const refusals: [string, () => void, string][] = [
    [
      'empty text',
      () => undefined,
      'Write a few words before sending', // content replaced below
    ],
    [
      'a member who already closed it',
      () => mockPg.manyOrNone.mockResolvedValue(members('left', 'joined')),
      'You are not in this conversation',
    ],
    [
      'a stranger to the channel',
      () => mockPg.manyOrNone.mockResolvedValue([{user_id: OTHER, status: 'joined', name: 'A'}]),
      'You are not in this conversation',
    ],
    [
      'a group',
      () => mockPg.manyOrNone.mockResolvedValue(members('joined', 'joined', [{status: 'joined'}])),
      'Only a conversation between two can be declined',
    ],
    [
      'a conversation the other member closed',
      () => mockPg.manyOrNone.mockResolvedValue(members('joined', 'left')),
      'This conversation is already closed',
    ],
    [
      'a block between the two',
      () => (blocks.getBlockedAmong as jest.Mock).mockResolvedValue([OTHER]),
      'You can no longer interact with this person',
    ],
    [
      'a member who has already written',
      () => mockPg.one.mockResolvedValue({first_user_id: OTHER, has_written: true}),
      'Only a first message you have not answered yet can be declined',
    ],
    [
      'a conversation the caller opened',
      () => mockPg.one.mockResolvedValue({first_user_id: ME, has_written: true}),
      'Only a first message you have not answered yet can be declined',
    ],
    [
      'an empty conversation',
      () => mockPg.one.mockResolvedValue({first_user_id: null, has_written: false}),
      'Only a first message you have not answered yet can be declined',
    ],
    [
      'a banned member',
      () =>
        (sharedUtils.getUser as jest.Mock).mockResolvedValue({
          id: ME,
          isBannedFromPosting: true,
        }),
      'suspended',
    ],
  ]

  it.each(refusals)('refuses %s, and stores nothing', async (name, arrange, message) => {
    arrange()
    const body = {channelId: CHANNEL, content: name === 'empty text' ? doc('  ') : content}
    const error = await errorOf(declineFirstMessage(body, auth, {} as any))
    expect(error?.message).toContain(message)
    expect(mockPg.tx).not.toBeCalled()
    expect(broadcast).not.toBeCalled()
  })
})
