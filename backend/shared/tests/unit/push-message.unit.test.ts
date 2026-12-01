import {messageNotificationTag} from 'common/notifications'
import {buildPushMessage, PushPayload} from 'shared/mobile'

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
})
