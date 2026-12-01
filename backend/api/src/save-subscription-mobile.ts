import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIErrors, APIHandler} from './helpers/endpoint'

export const saveSubscriptionMobile: APIHandler<'save-subscription-mobile'> = async (
  body,
  auth,
) => {
  const {token} = body
  // Defaulted rather than required: Android builds shipped before iOS existed send only a token, and
  // 'android' is the truthful answer for every one of them. Everything newer sends its own platform.
  const platform = body.platform ?? 'android'
  // Sent on every launch, so a row saved by an older build is updated once the app is updated (and
  // set back to false if a dev build without the native service runs against the same token).
  const rendersMessageNotifications = body.rendersMessageNotifications ?? false

  if (!token) {
    throw APIErrors.badRequest('Invalid subscription object')
  }

  const userId = auth?.uid

  try {
    const pg = createSupabaseDirectClient()
    // A token that already belongs to another member is left alone. It used to be reassigned to
    // whoever sent it, so anyone holding someone else's token could redirect their notifications to
    // an account of their own choosing. The response is the same either way, so it does not say whose
    // token it was.
    await pg.none(
      `
                insert into push_subscriptions_mobile(token, platform, user_id, renders_message_notifications)
                values ($1, $2, $3, $4)
                on conflict(token) do update set platform                      = excluded.platform,
                                                 renders_message_notifications = excluded.renders_message_notifications
                where push_subscriptions_mobile.user_id = excluded.user_id
      `,
      [token, platform, userId, rendersMessageNotifications],
    )
    return {success: true}
  } catch (err) {
    console.error('Error saving subscription', err)
    throw APIErrors.internalServerError('Failed to save subscription')
  }
}
