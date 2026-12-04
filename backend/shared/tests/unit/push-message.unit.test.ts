import {messageNotificationTag} from 'common/notifications'
import {
  boundWebPushPayload,
  buildPushMessage,
  MAX_ALERT_BODY_BYTES,
  MAX_LINK_BYTES,
  MAX_RENDERED_BODY_BYTES,
  MAX_TITLE_BYTES,
  PushPayload,
  PushTarget,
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
    // Only the Android app saves the flag, so its token gets the Android block alone.
    expect(message).not.toHaveProperty('apns')
    const ios = buildPushMessage('token', payload, {platform: 'ios'})

    expect(message.android).toEqual({
      collapseKey: 'search-alerts',
      notification: {
        title: 'New matches',
        body: '3 new profiles match your search',
        imageUrl: undefined,
        tag: 'search-alerts',
      },
    })
    expect(ios.apns?.headers).toEqual({
      'apns-priority': '10',
      'apns-collapse-id': 'search-alerts',
    })
    expect(ios.apns?.payload?.aps).not.toHaveProperty('threadId')
    expect(message.data).toEqual({endpoint: '/search'})
    expect(ios.data).toEqual({endpoint: '/search'})
  })

  // FCM checks every block against its 4 KB, whatever the token: an iOS alert sent along to an
  // Android token made the send fail. Each token now gets its own platform's block only.
  describe('the block of each platform', () => {
    const both = buildPushMessage('token', conversationPayload)

    it('sends an iOS token the apns block alone', () => {
      const message = buildPushMessage('token', conversationPayload, {platform: 'ios'})
      expect(message).not.toHaveProperty('android')
      expect(message).toEqual({token: 'token', apns: both.apns, data: both.data})
    })

    it('sends an Android token the android block alone', () => {
      const message = buildPushMessage('token', conversationPayload, {platform: 'android'})
      expect(message).not.toHaveProperty('apns')
      expect(message).toEqual({token: 'token', android: both.android, data: both.data})
      const rendering = buildPushMessage('token', conversationPayload, {
        platform: 'android',
        rendersMessageNotifications: true,
      })
      expect(rendering).not.toHaveProperty('apns')
      expect(rendering.android).toEqual({priority: 'high'})
    })

    it('sends both blocks when the platform is not known', () => {
      expect(both.android).toBeDefined()
      expect(both.apns).toBeDefined()
    })
  })

  describe('the size caps', () => {
    it('sends texts and links within the caps exactly as given', () => {
      const payload: PushPayload = {
        ...conversationPayload,
        title: 'é'.repeat(MAX_TITLE_BYTES / 2),
        body: 'word '.repeat(MAX_ALERT_BODY_BYTES / 5),
        imageUrl: 'https://example.com/' + 'i'.repeat(MAX_LINK_BYTES.imageUrl - 20),
      }
      const message = buildPushMessage('token', payload)
      expect(message.android?.notification).toEqual(
        expect.objectContaining({
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl,
        }),
      )
      expect(message.apns?.payload?.aps?.alert).toEqual({title: payload.title, body: payload.body})
      expect(message.apns?.fcmOptions).toEqual({imageUrl: payload.imageUrl})
    })

    it('cuts a long title and an alert text at a word, and leaves out an oversized link', () => {
      const payload: PushPayload = {
        ...conversationPayload,
        title: 'Name '.repeat(100),
        body: 'Lorem ipsum dolor sit amet, '.repeat(200),
        imageUrl: 'https://example.com/' + 'i'.repeat(MAX_LINK_BYTES.imageUrl),
      }
      const message = buildPushMessage('token', payload)
      const notification = message.android!.notification!
      const alert = message.apns!.payload!.aps!.alert as {title: string; body: string}
      for (const [text, cap] of [
        [notification.title!, MAX_TITLE_BYTES],
        [notification.body!, MAX_ALERT_BODY_BYTES],
        [alert.title, MAX_TITLE_BYTES],
        [alert.body, MAX_ALERT_BODY_BYTES],
      ] as const) {
        expect(Buffer.byteLength(text, 'utf8')).toBeLessThanOrEqual(cap)
        expect(text.endsWith('…')).toBe(true)
      }
      expect(notification.body).toBe(alert.body)
      expect(notification.imageUrl).toBeUndefined()
      expect(message.apns?.fcmOptions).toBeUndefined()
    })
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

    // Previously each of these got the whole text, however long, in both blocks. A text over the
    // cap is now cut for the system-drawn notification too, and each token gets its own block.
    it('cuts a long text for an iOS token and a non-rendering Android build', () => {
      const longBody = 'word '.repeat(1000)
      const payload = {...opener, body: longBody}
      const cut = truncateNotificationText(longBody, MAX_ALERT_BODY_BYTES)
      expect(Buffer.byteLength(cut, 'utf8')).toBeLessThanOrEqual(MAX_ALERT_BODY_BYTES)
      const android = {
        collapseKey: tag,
        notification: {title: 'Alice', body: cut, imageUrl: undefined, tag},
      }
      const apns = {
        headers: {'apns-priority': '10'},
        payload: {aps: {alert: {title: 'Alice', body: cut}, sound: 'default', threadId: tag}},
        fcmOptions: undefined,
      }
      const data = {endpoint: '/messages/42', tag}
      const target = {userId: 'bob', subscriptionId: 9}

      expect(buildPushMessage('token', payload, {...target, platform: 'ios'})).toEqual({
        token: 'token',
        apns,
        data,
      })
      expect(
        buildPushMessage('token', payload, {
          ...target,
          platform: 'android',
          rendersMessageNotifications: false,
        }),
      ).toEqual({token: 'token', android, data})
      // Not known: both blocks, as before.
      expect(buildPushMessage('token', payload)).toEqual({token: 'token', android, apns, data})
    })

    it('cuts a long text at a word for the rendering app, and sends it no apns block', () => {
      const longBody = 'Lorem ipsum dolor sit amet, '.repeat(200)
      const message = buildPushMessage('token', {...opener, body: longBody}, rendering)
      const body = message.data!.body
      expect(Buffer.byteLength(body, 'utf8')).toBeLessThanOrEqual(MAX_RENDERED_BODY_BYTES)
      expect(body.endsWith('…')).toBe(true)
      expect(longBody.startsWith(body.slice(0, -1))).toBe(true)
      // At a word: what precedes the ellipsis is a whole word of the text.
      expect(body).toMatch(/(Lorem|ipsum|dolor|sit|amet,)…$/)
      expect(message).not.toHaveProperty('apns')
    })

    // The worst case of every target: a 10 KB text of multi-byte characters and emoji, a title over
    // its cap, every optional field at its longest. FCM refuses a message over 4096 bytes. It does
    // not measure the JSON sent to it (in a validate-only send it accepted a message whose JSON was
    // some 5 KB, the data and one platform's block being what counts), so the whole JSON under 4096
    // bytes is a stricter bound than FCM's own.
    it('keeps every message under 4096 bytes, whatever the text', () => {
      const tenKb = 'Ça va? Привет, 你好 😀 '.repeat(400)
      expect(Buffer.byteLength(tenKb, 'utf8')).toBeGreaterThan(10_000)
      const longest: PushPayload = {
        title: 'Ŵ'.repeat(200),
        body: tenKb,
        url: '/messages/2147483647',
        collapseKey: messageNotificationTag(2147483647),
        conversation: true,
        imageUrl: 'https://example.com/' + 'i'.repeat(MAX_LINK_BYTES.imageUrl - 20),
        avatarUrl: 'https://example.com/' + 'a'.repeat(MAX_LINK_BYTES.avatarUrl - 20),
        replyChannelId: 2147483647,
        profilePath: '/' + 'p'.repeat(MAX_LINK_BYTES.profilePath - 1),
      }
      // FCM tokens are some 150 to 165 characters; a Firebase uid is 28.
      const token = 't'.repeat(250)
      const owner = {userId: 'u'.repeat(28), subscriptionId: 2147483647}
      const targets: Record<string, PushTarget> = {
        ios: {...owner, platform: 'ios'},
        'self-drawing Android': {...owner, platform: 'android', rendersMessageNotifications: true},
        'FCM-drawn Android': {...owner, platform: 'android', rendersMessageNotifications: false},
        'platform not known': owner,
        'platform not known, self-drawing': {...owner, rendersMessageNotifications: true},
      }
      for (const payload of [longest, {...longest, conversation: false}]) {
        for (const [name, target] of Object.entries(targets)) {
          const message = buildPushMessage(token, payload, target)
          const size = Buffer.byteLength(JSON.stringify(message), 'utf8')
          expect({name, conversation: payload.conversation, fits: size < 4096, size}).toEqual(
            expect.objectContaining({fits: true}),
          )
        }
      }
      // The reply token was in: it is part of the budget.
      const rendered = buildPushMessage(token, longest, targets['self-drawing Android'])
      expect(rendered.data!.replyToken).toBeTruthy()
      expect(rendered.data!.avatar).toBe(longest.avatarUrl)
      expect(rendered.data!.profilePath).toBe(longest.profilePath)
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

describe('boundWebPushPayload', () => {
  // Web Push encrypts the payload into one 4096-byte record, about 3990 bytes of it for the payload.
  const MAX_WEB_PUSH_PAYLOAD_BYTES = 3990

  it('leaves a payload within the caps exactly as it was', () => {
    const payload = JSON.stringify({...conversationPayload, avatarUrl: 'https://example.com/a.jpg'})
    expect(boundWebPushPayload(payload)).toBe(payload)
    expect(boundWebPushPayload('not json')).toBe('not json')
  })

  it('cuts a long text and title so the payload fits a push', () => {
    const tenKb = 'Ça va? Привет, 你好 😀 '.repeat(400)
    const payload = JSON.stringify({
      ...conversationPayload,
      title: 'Ŵ'.repeat(200),
      body: tenKb,
      avatarUrl: 'https://example.com/' + 'a'.repeat(MAX_LINK_BYTES.avatarUrl - 20),
    })
    const bounded = boundWebPushPayload(payload)
    expect(Buffer.byteLength(bounded, 'utf8')).toBeLessThan(MAX_WEB_PUSH_PAYLOAD_BYTES)
    const parsed = JSON.parse(bounded)
    expect(Buffer.byteLength(parsed.body, 'utf8')).toBeLessThanOrEqual(MAX_ALERT_BODY_BYTES)
    expect(parsed.body.endsWith('…')).toBe(true)
    expect(tenKb.startsWith(parsed.body.slice(0, -1))).toBe(true)
    expect(Buffer.byteLength(parsed.title, 'utf8')).toBeLessThanOrEqual(MAX_TITLE_BYTES)
    // What the service worker reads is untouched.
    expect(parsed).toEqual(
      expect.objectContaining({url: '/messages/42', collapseKey: tag, conversation: true}),
    )
  })
})
