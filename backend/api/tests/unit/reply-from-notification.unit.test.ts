jest.mock('shared/utils')
jest.mock('shared/supabase/init')
jest.mock('shared/supabase/blocks')
jest.mock('api/helpers/private-messages')
jest.mock('api/helpers/first-message')
// As in create-private-user-message.unit.test.ts: `isAdminId` is true for everyone locally.
jest.mock('common/envs/constants', () => ({
  ...jest.requireActual('common/envs/constants'),
  isAdminId: jest.fn(),
  isModId: jest.fn(),
}))

import * as firstMessage from 'api/helpers/first-message'
import * as privateMessages from 'api/helpers/private-messages'
import {
  plainTextToMessageContent,
  REPLY_DEVICE_SIGNED_OUT_CODE,
  REPLY_TOKEN_EXPIRED_CODE,
  REPLY_TOKEN_REFUSED_CODE,
  replyFromNotification,
} from 'api/reply-from-notification'
import {APIError} from 'common/api/utils'
import {CONVERSATION_CLOSED_CODE} from 'common/closed-conversations'
import * as constants from 'common/envs/constants'
import * as suspicious from 'common/moderation/suspicious'
import {REPLY_TOKEN_TTL_MS, signReplyToken} from 'shared/push-reply-token'
import * as blocks from 'shared/supabase/blocks'
import * as supabaseInit from 'shared/supabase/init'
import * as sharedUtils from 'shared/utils'

const SECRET = 's'.repeat(48)
const ME = 'bob'
const OTHER = 'alice'
const CHANNEL = 42
const DEVICE = 9

const tokenFor = (
  claims: Partial<{userId: string; channelId: number; subscriptionId: number}> = {},
) =>
  signReplyToken(
    {userId: ME, channelId: CHANNEL, subscriptionId: DEVICE, ...claims},
    {secret: SECRET},
  )!

const call = (props: {token: string; text: string}) =>
  replyFromNotification(props, undefined as any, {} as any)

const errorOf = async (p: Promise<unknown>) =>
  p.then(() => null).catch((e: unknown) => e as APIError)

let mockPg: any
const savedSecret = process.env.PUSH_REPLY_TOKEN_SECRET

beforeEach(() => {
  jest.resetAllMocks()
  process.env.PUSH_REPLY_TOKEN_SECRET = SECRET
  mockPg = {
    // The device's subscription row is still there.
    oneOrNone: jest.fn().mockResolvedValue({'?column?': 1}),
    // The other member of the conversation.
    manyOrNone: jest.fn().mockResolvedValue([{user_id: OTHER}]),
  }
  ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  ;(sharedUtils.getUser as jest.Mock).mockResolvedValue({id: ME, name: 'Bob'})
  ;(sharedUtils.getPrivateUser as jest.Mock).mockImplementation(async (id: string) => ({
    id,
    blockedUserIds: [],
    blockedByUserIds: [],
  }))
  // No block between the two, unless a test says so.
  ;(blocks.getBlockedAmong as jest.Mock).mockResolvedValue([])
  ;(constants.isAdminId as jest.Mock).mockReturnValue(false)
  ;(constants.isModId as jest.Mock).mockReturnValue(false)
  ;(firstMessage.isOpener as jest.Mock).mockResolvedValue(false)
})

afterAll(() => {
  if (savedSecret === undefined) delete process.env.PUSH_REPLY_TOKEN_SECRET
  else process.env.PUSH_REPLY_TOKEN_SECRET = savedSecret
})

describe('replyFromNotification', () => {
  it('sends the reply as the member the token names, and marks the conversation read', async () => {
    const result = await call({token: tokenFor(), text: '  Yes, Saturday works!\n'})

    expect(result).toEqual({success: true})
    expect(mockPg.oneOrNone).toBeCalledWith(expect.stringContaining('push_subscriptions_mobile'), [
      DEVICE,
      ME,
    ])
    expect(sharedUtils.getUser).toBeCalledWith(ME)
    expect(privateMessages.createPrivateUserMessageMain).toBeCalledWith(
      expect.objectContaining({id: ME}),
      CHANNEL,
      {
        type: 'doc',
        content: [{type: 'paragraph', content: [{type: 'text', text: 'Yes, Saturday works!'}]}],
      },
      mockPg,
      'private',
      {markSeen: true},
    )
  })

  describe('refuses the token', () => {
    const expectRefused = async (token: string, context: string) => {
      const error = await errorOf(call({token, text: 'hi'}))
      expect(error?.code).toBe(401)
      expect(error?.details).toEqual({context})
      expect(privateMessages.createPrivateUserMessageMain).not.toBeCalled()
    }

    it('when it was tampered with', async () => {
      const [v, , s] = tokenFor().split('.')
      const [, payload] = tokenFor({channelId: 43}).split('.')
      await expectRefused(`${v}.${payload}.${s}`, REPLY_TOKEN_REFUSED_CODE)
    })

    it('when it has expired', async () => {
      const old = signReplyToken(
        {userId: ME, channelId: CHANNEL, subscriptionId: DEVICE},
        {secret: SECRET, now: Date.now() - REPLY_TOKEN_TTL_MS - 1000},
      )!
      await expectRefused(old, REPLY_TOKEN_EXPIRED_CODE)
    })

    it('when the server has no secret to check it with', async () => {
      const token = tokenFor()
      delete process.env.PUSH_REPLY_TOKEN_SECRET
      await expectRefused(token, REPLY_TOKEN_REFUSED_CODE)
    })

    it('when the device signed out (its subscription is gone) or is another one', async () => {
      mockPg.oneOrNone.mockResolvedValue(null)
      await expectRefused(tokenFor({subscriptionId: 10}), REPLY_DEVICE_SIGNED_OUT_CODE)
      expect(mockPg.oneOrNone).toBeCalledWith(expect.any(String), [10, ME])
    })
  })

  describe('refuses the message, with the checks of create-private-user-message', () => {
    it('when the text is only blank', async () => {
      const error = await errorOf(call({token: tokenFor(), text: ' \n \n'}))
      expect(error?.code).toBe(400)
      expect(privateMessages.createPrivateUserMessageMain).not.toBeCalled()
    })

    it('when the message is too long', async () => {
      const error = await errorOf(call({token: tokenFor(), text: 'x'.repeat(20000)}))
      expect(error?.code).toBe(400)
      expect(error?.message).toContain('Message JSON should be less than')
    })

    it('when the account is gone', async () => {
      ;(sharedUtils.getUser as jest.Mock).mockResolvedValue(null)
      const error = await errorOf(call({token: tokenFor(), text: 'hi'}))
      expect(error?.code).toBe(401)
      expect(error?.message).toBe('Your account was not found')
    })

    it('when the member is banned from writing', async () => {
      ;(sharedUtils.getUser as jest.Mock).mockResolvedValue({id: ME, isBannedFromPosting: true})
      const error = await errorOf(call({token: tokenFor(), text: 'hi'}))
      expect(error?.code).toBe(403)
      expect(privateMessages.createPrivateUserMessageMain).not.toBeCalled()
    })

    it('when the account is suspicious', async () => {
      jest.spyOn(suspicious, 'isSuspiciousId').mockReturnValue(true)
      const error = await errorOf(call({token: tokenFor(), text: 'hi'}))
      expect(error?.code).toBe(403)
      expect(error?.message).toBe('Suspicious users cannot send messages')
      ;(suspicious.isSuspiciousId as jest.Mock).mockRestore()
    })

    it('when either member blocked the other', async () => {
      ;(blocks.getBlockedAmong as jest.Mock).mockResolvedValue([OTHER])
      const error = await errorOf(call({token: tokenFor(), text: 'hi'}))
      expect(error?.code).toBe(403)
      expect(error?.message).toBe('You can no longer interact with this person')
      expect(privateMessages.createPrivateUserMessageMain).not.toBeCalled()
    })

    it('when the conversation is closed (the lock in createPrivateUserMessageMain)', async () => {
      const closed = new APIError(403, 'Alice closed this conversation.', {
        context: CONVERSATION_CLOSED_CODE,
      })
      ;(privateMessages.createPrivateUserMessageMain as jest.Mock).mockRejectedValue(closed)
      const error = await errorOf(call({token: tokenFor(), text: 'hi'}))
      expect(error).toBe(closed)
    })

    it('holds a first message to the first-message rules', async () => {
      ;(firstMessage.isOpener as jest.Mock).mockResolvedValue(true)
      ;(firstMessage.assertAcceptableOpener as jest.Mock).mockRejectedValue(
        new APIError(400, 'Too short'),
      )
      const error = await errorOf(call({token: tokenFor(), text: 'hi'}))
      expect(error?.message).toBe('Too short')
      expect(privateMessages.createPrivateUserMessageMain).not.toBeCalled()
    })
  })
})

describe('plainTextToMessageContent', () => {
  it('makes a paragraph of each line, as Enter does in the app composer', () => {
    expect(plainTextToMessageContent('First line\r\nSecond\n\nAfter a blank')).toEqual({
      type: 'doc',
      content: [
        {type: 'paragraph', content: [{type: 'text', text: 'First line'}]},
        {type: 'paragraph', content: [{type: 'text', text: 'Second'}]},
        {type: 'paragraph'},
        {type: 'paragraph', content: [{type: 'text', text: 'After a blank'}]},
      ],
    })
  })

  it('is null for a blank text', () => {
    expect(plainTextToMessageContent('  \n\t ')).toBeNull()
  })
})
