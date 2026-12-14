import {isDeclineOfferedFor} from 'common/closed-conversations'
import {getNotificationDestinationsForUser} from 'common/user-notification-preferences'
import {DAY_MS} from 'common/util/time'
import {ANSWER_REMINDER_AFTER_DAYS, ANSWER_REMINDER_UNTIL_DAYS} from 'common/waiting-answers'
import {sendAnswerReminderEmail} from 'email/functions/helpers'
import {createT} from 'shared/locale'
import {sendMobileNotifications, sendWebNotifications} from 'shared/mobile'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient, type SupabaseDirectClient} from 'shared/supabase/init'
import {getPrivateUser, getUser} from 'shared/utils'

import {isBlockedBetween} from './helpers/blocks'

/** Reminders per run. Each is an email, and Resend's plan allows two a second. */
const DEFAULT_BATCH_SIZE = 50

export type AnswerReminderCandidate = {
  channel_id: number
  opener_id: string
  receiver_id: string
  opened_time: Date
}

/**
 * The first messages due their one reminder (docs/waiting-answers.md), oldest first: written between
 * `ANSWER_REMINDER_AFTER_DAYS` and `ANSWER_REMINDER_UNTIL_DAYS` ago in a 1:1 conversation, where
 *
 *   - no reminder was sent yet (`answer_reminder_time`);
 *   - the member written to has written nothing, a decline included (system lines apart);
 *   - neither member closed the conversation, and the receiver has not muted it;
 *   - neither is banned, and the receiver has not reported the sender.
 *
 * Blocks are checked by the caller: they live in the JSON of `private_users`. Only metadata is read,
 * nothing is decrypted.
 *
 * The channels are narrowed by their own age first, so the first message is looked up for the recent
 * ones only. A channel is made with its first message; the extra day covers one held for review.
 */
export const getAnswerReminderCandidates = (pg: SupabaseDirectClient, limit: number) =>
  pg.manyOrNone<AnswerReminderCandidate>(
    `select c.id           as channel_id,
            fm.user_id      as opener_id,
            r.user_id       as receiver_id,
            fm.created_time as opened_time
     from private_user_message_channels c
              cross join lateral (select m.user_id, m.created_time
                                  from private_user_messages m
                                  where m.channel_id = c.id
                                    and m.visibility != 'system_status'
                                  order by m.created_time, m.id
                                  limit 1) fm
              join private_user_message_channel_members o
                   on o.channel_id = c.id and o.user_id = fm.user_id
              join private_user_message_channel_members r
                   on r.channel_id = c.id and r.user_id != fm.user_id
              join users ou on ou.id = o.user_id
              join users ru on ru.id = r.user_id
     where c.answer_reminder_time is null
       and c.created_time > now() - make_interval(days => $(untilDays) + 1)
       and fm.created_time <= now() - make_interval(days => $(afterDays))
       and fm.created_time > now() - make_interval(days => $(untilDays))
       and (select count(*)
            from private_user_message_channel_members m
            where m.channel_id = c.id) = 2
       and o.status != 'left'
       and r.status != 'left'
       and r.notify_after_time <= now()
       and not coalesce(ou.is_banned_from_posting, false)
       and not coalesce(ru.is_banned_from_posting, false)
       and not exists (select 1
                       from private_user_messages a
                       where a.channel_id = c.id
                         and a.user_id = r.user_id
                         and a.visibility != 'system_status')
       and not exists (select 1
                       from reports rp
                       where rp.user_id = r.user_id
                         and rp.content_owner_id = o.user_id)
     order by fm.created_time
     limit $(limit)`,
    {afterDays: ANSWER_REMINDER_AFTER_DAYS, untilDays: ANSWER_REMINDER_UNTIL_DAYS, limit},
  )

/**
 * Marks the conversation as reminded, and says whether this call is the one that did: a second run,
 * or two at once, then send nothing. Before the sending and not after, so a send that fails costs a
 * reminder rather than risking two.
 */
export const claimAnswerReminder = async (pg: SupabaseDirectClient, channelId: number) =>
  !!(await pg.oneOrNone(
    `update private_user_message_channels
     set answer_reminder_time = now()
     where id = $1
       and answer_reminder_time is null
     returning id`,
    [channelId],
  ))

/**
 * The daily pass behind "{name} is still waiting for an answer" (docs/waiting-answers.md,
 * docs/reply-rates.md §4 A3): one reminder per conversation, by email and push, to the member a first
 * message was written to, once it has waited three days. 84% of answers come within three days and
 * almost none after a week, so this is the moment an answer is still likely.
 *
 * Each channel follows the member's own setting for new messages: no email to someone who turned
 * those off, no push to a device they turned off. A member with every channel off is not reminded,
 * and the conversation is left unclaimed, which changes nothing: the window closes by itself.
 */
export const sendAnswerReminders = async (opts: {batchSize?: number; dryRun?: boolean} = {}) => {
  const {batchSize = DEFAULT_BATCH_SIZE, dryRun = false} = opts
  const pg = createSupabaseDirectClient()
  const candidates = await getAnswerReminderCandidates(pg, batchSize)

  let reminded = 0
  let skipped = 0
  for (const candidate of candidates) {
    const {channel_id: channelId, opener_id: openerId, receiver_id: receiverId} = candidate
    try {
      const [opener, receiver, privateUser] = await Promise.all([
        getUser(openerId),
        getUser(receiverId),
        getPrivateUser(receiverId),
      ])
      if (
        !opener ||
        !receiver ||
        !privateUser ||
        (await isBlockedBetween(receiverId, [openerId]))
      ) {
        skipped++
        continue
      }
      const {sendToEmail, sendToBrowser, sendToMobile} = getNotificationDestinationsForUser(
        privateUser,
        'new_message',
      )
      const byEmail = sendToEmail && !!privateUser.email
      if (!byEmail && !sendToBrowser && !sendToMobile) {
        skipped++
        continue
      }
      if (dryRun) {
        reminded++
        continue
      }
      if (!(await claimAnswerReminder(pg, channelId))) {
        skipped++
        continue
      }
      reminded++

      const days = Math.floor((Date.now() - new Date(candidate.opened_time).getTime()) / DAY_MS)
      if (byEmail) await sendAnswerReminderEmail(privateUser, opener, receiver, channelId, days)

      // A plain push, the shape every build shows: no reply action and no grouping with the
      // conversation's messages, since it is not one of them (docs/push-notifications.md).
      const t = createT(privateUser.locale)
      const payload = {
        title: opener.name,
        // Nothing about a short no under an admin's first message: the kind decline is not offered
        // there (`isDeclineOfferedFor`), and the email leaves it out the same way.
        body: isDeclineOfferedFor(openerId)
          ? t(
              'push.answer_reminder.body',
              'Still waiting for your answer. A short "no" is a fine answer too.',
            )
          : t('push.answer_reminder.body_plain', 'Still waiting for your answer.'),
        url: `/messages/${channelId}`,
      }
      if (sendToBrowser) {
        await sendWebNotifications(pg, receiverId, JSON.stringify(payload)).catch((e) =>
          log.error('Answer reminder: web push failed', {channelId, e}),
        )
      }
      if (sendToMobile) {
        await sendMobileNotifications(pg, receiverId, payload).catch((e) =>
          log.error('Answer reminder: mobile push failed', {channelId, e}),
        )
      }
    } catch (e) {
      // One conversation failing must not cost the others their reminder.
      log.error('Answer reminder failed', {channelId, e})
    }
  }

  log.info('Answer reminders', {candidates: candidates.length, reminded, skipped, dryRun})
  return {status: 'success', candidates: candidates.length, reminded, skipped, dryRun}
}
