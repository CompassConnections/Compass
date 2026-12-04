import {messageNotificationTag} from 'common/notifications'
import {
  buildPushMessage,
  MAX_RENDERED_BODY_BYTES,
  PushPayload,
  truncateNotificationText,
} from 'shared/mobile'
import {verifyReplyToken} from 'shared/push-reply-token'

const tag = messageNotificationTag(42)

const conversationPayload: PushPayload = {
  title: 'Alice',
  body: 'Are you free on Saturday?',
  url: '/messages/42',
  collapseKey: tag,
  conversation: true,
}

describe('buildPushMessage', () => {
  // An Android build with CompassMessagingService draws the notification itself and appends each
  // message to the conversation's notification.
  it('sends a conversation message to an app that draws message notifications as data only', () => {
    const message = buildPushMessage('token', conversationPayload, {
      rendersMessageNotifications: true,
    })

    expect(message.android).toEqual({priority: 'high'})
    expect(message.android).not.toHaveProperty('notification')
    // No collapseKey: the messages queued while the phone was offline must all arrive.
    expect(message.android).not.toHaveProperty('collapseKey')
    expect(message.data).toEqual({
      endpoint: '/messages/42',
      tag,
      style: 'messaging',
      title: 'Alice',
      body: 'Are you free on Saturday?',
    })
    // FCM rejects data keys it reserves.
    for (const key of Object.keys(message.data!)) {
      expect(key).not.toMatch(/^(from|notification|message_type|google|gcm)/)
    }
  })

  // An older Android build shows nothing for a data-only push, and iOS never sends the flag.
  // The Android app shows the sender's photo; nothing else reads it, so nobody else is sent it.
  it("sends the sender's photo only to an app that draws message notifications", () => {
    const payload = {...conversationPayload, avatarUrl: 'https://example.com/alice.jpg'}

    expect(buildPushMessage('token', payload, {rendersMessageNotifications: true}).data).toEqual(
      expect.objectContaining({avatar: 'https://example.com/alice.jpg'}),
    )
    expect(buildPushMessage('token', payload).data).not.toHaveProperty('avatar')
  })

  it('sends a conversation message to any other token as a notification grouped per conversation', () => {
    const message = buildPushMessage('token', conversationPayload)

    expect(message.android).toEqual({
      collapseKey: tag,
      notification: {
        title: 'Alice',
        body: 'Are you free on Saturday?',
        imageUrl: undefined,
        tag,
      },
    })
    // iOS: each message is its own notification, stacked under the conversation.
    expect(message.apns?.headers).toEqual({'apns-priority': '10'})
    expect(message.apns?.payload?.aps).toEqual({
      alert: {title: 'Alice', body: 'Are you free on Saturday?'},
      sound: 'default',
      threadId: tag,
    })
    // The tag in data is how the app finds the conversation's notifications again on iOS.
    expect(message.data).toEqual({endpoint: '/messages/42', tag})
  })

  it('leaves every other push replacing the previous one of the same key, on both platforms', () => {
    const payload: PushPayload = {
      title: 'New matches',
      body: '3 new profiles match your search',
      url: '/search',
      collapseKey: 'search-alerts',
    }

    // The flag only matters for conversation messages.
    const message = buildPushMessage('token', payload, {rendersMessageNotifications: true})

    expect(message.android).toEqual({
      collapseKey: 'search-alerts',
      notification: {
        title: 'New matches',
        body: '3 new profiles match your search',
        imageUrl: undefined,
        tag: 'search-alerts',
      },
    })
    expect(message.apns?.headers).toEqual({
      'apns-priority': '10',
      'apns-collapse-id': 'search-alerts',
    })
    expect(message.apns?.payload?.aps).not.toHaveProperty('threadId')
    expect(message.data).toEqual({endpoint: '/search'})
  })

  describe('the actions of the Android notification', () => {
    const secret = 'k'.repeat(48)
    const saved = process.env.PUSH_REPLY_TOKEN_SECRET
    beforeEach(() => {
      process.env.PUSH_REPLY_TOKEN_SECRET = secret
    })
    afterEach(() => {
      if (saved === undefined) delete process.env.PUSH_REPLY_TOKEN_SECRET
      else process.env.PUSH_REPLY_TOKEN_SECRET = saved
    })

    const opener: PushPayload = {
      ...conversationPayload,
      avatarUrl: 'https://example.com/alice.jpg',
      replyChannelId: 42,
      profilePath: '/alice',
    }
    const rendering = {rendersMessageNotifications: true, userId: 'bob', subscriptionId: 9}

    it('gives an app that draws message notifications a reply token for this device', () => {
      const message = buildPushMessage('token', opener, rendering)
      const check = verifyReplyToken(message.data!.replyToken)
      expect(check).toEqual({
        ok: true,
        claims: expect.objectContaining({userId: 'bob', channelId: 42, subscriptionId: 9}),
      })
      expect(message.data!.profilePath).toBe('/alice')
    })

    it('sends no token without the secret, so the notification has no Reply action', () => {
      delete process.env.PUSH_REPLY_TOKEN_SECRET
      const message = buildPushMessage('token', opener, rendering)
      expect(message.data).not.toHaveProperty('replyToken')
      // View profile needs no secret.
      expect(message.data!.profilePath).toBe('/alice')
    })

    it('sends no token for a message that cannot be answered, nor a profile after the first', () => {
      const {replyChannelId: _r, profilePath: _p, ...plain} = opener
      const message = buildPushMessage('token', plain, rendering)
      expect(message.data).not.toHaveProperty('replyToken')
      expect(message.data).not.toHaveProperty('profilePath')
    })

    // Only the Android build that draws its own notifications changes. What an iOS token, an older
    // Android build and the web receive is exactly what they received before the actions existed.
    it('leaves the message of an iOS token or a non-rendering Android build unchanged', () => {
      const longBody = 'word '.repeat(1000)
      const payload = {...opener, body: longBody}
      const before = buildPushMessage('token', {
        title: payload.title,
        body: payload.body,
        url: payload.url,
        collapseKey: payload.collapseKey,
        conversation: true,
        avatarUrl: payload.avatarUrl,
      })
      for (const target of [
        {},
        {rendersMessageNotifications: false, userId: 'bob', subscriptionId: 9},
      ]) {
        const message = buildPushMessage('token', payload, target)
        expect(message).toEqual(before)
        expect(message).toEqual({
          token: 'token',
          android: {
            collapseKey: tag,
            notification: {title: 'Alice', body: longBody, imageUrl: undefined, tag},
          },
          apns: {
            headers: {'apns-priority': '10'},
            payload: {
              aps: {alert: {title: 'Alice', body: longBody}, sound: 'default', threadId: tag},
            },
            fcmOptions: undefined,
          },
          data: {endpoint: '/messages/42', tag},
        })
      }
    })

    it('cuts a long text at a word, for the rendering app only, and keeps the iOS alert whole', () => {
      const longBody = 'Lorem ipsum dolor sit amet, '.repeat(200)
      const message = buildPushMessage('token', {...opener, body: longBody}, rendering)
      const body = message.data!.body
      expect(Buffer.byteLength(body, 'utf8')).toBeLessThanOrEqual(MAX_RENDERED_BODY_BYTES)
      expect(body.endsWith('…')).toBe(true)
      expect(longBody.startsWith(body.slice(0, -1))).toBe(true)
      // At a word: what precedes the ellipsis is a whole word of the text.
      expect(body).toMatch(/(Lorem|ipsum|dolor|sit|amet,)…$/)
      expect(message.apns?.payload?.aps?.alert).toEqual({title: 'Alice', body: longBody})
      // With everything else, the data stays inside FCM's 4 KB.
      const dataBytes = Object.entries(message.data!).reduce(
        (n, [k, v]) => n + Buffer.byteLength(k) + Buffer.byteLength(v),
        0,
      )
      expect(dataBytes).toBeLessThan(4096)
    })
  })
})

describe('truncateNotificationText', () => {
  it('leaves a text that fits alone', () => {
    expect(truncateNotificationText('Hello there', 20)).toBe('Hello there')
  })

  it('cuts at the last word with an ellipsis', () => {
    expect(truncateNotificationText('one two three four', 13)).toBe('one two…')
  })

  it('cuts a single long word where it is, and never inside a character', () => {
    expect(truncateNotificationText('abcdefghij', 6)).toBe('abc…')
    // Each emoji is four bytes: two fit in 11 bytes beside the three of the ellipsis.
    expect(truncateNotificationText('😀😀😀😀', 11)).toBe('😀😀…')
  })
})
