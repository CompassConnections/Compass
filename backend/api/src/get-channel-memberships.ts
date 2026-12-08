import {APIHandler} from 'api/helpers/endpoint'
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {groupBy, mapValues} from 'lodash'
import {createSupabaseDirectClient} from 'shared/supabase/init'

export const getChannelMemberships: APIHandler<'get-channel-memberships'> = async (props, auth) => {
  const pg = createSupabaseDirectClient()
  const {channelId, lastUpdatedTime, createdTime, limit, includeClosed} = props

  let channels: PrivateMessageChannel[]
  const convertRow = (r: any): PrivateMessageChannel => ({
    channel_id: r.channel_id as number,
    notify_after_time: r.notify_after_time as string,
    created_time: r.created_time as string,
    last_updated_time: r.last_updated_time as string,
    status: r.status as string,
  })

  if (channelId) {
    // One conversation, for its page: with what the page draws from metadata alone — the kind
    // decline under a first message and the closed notices (docs/closed-conversations.md). Nothing is
    // decrypted.
    channels = await pg.map(
      `select channel_id,
              notify_after_time,
              pumcm.created_time,
              last_updated_time,
              pumcm.status,
              pumc.opener_review_passed,
              pumc.short_no_welcome,
              (select m.user_id
               from private_user_messages m
               where m.channel_id = pumc.id
                 and m.visibility != 'system_status'
               order by m.created_time, m.id
               limit 1) as first_message_user_id,
              exists (select 1
                      from private_user_messages m
                      where m.channel_id = pumc.id
                        and m.user_id = $1
                        and m.visibility != 'system_status') as has_written,
              exists (select 1
                      from private_user_messages m
                               join private_user_message_channel_members closer
                                    on closer.channel_id = m.channel_id and closer.user_id = m.user_id
                      where m.channel_id = pumc.id
                        and closer.user_id != $1
                        and closer.status = 'left'
                        and m.visibility != 'system_status'
                        and m.kind is distinct from 'decline') as closed_after_exchange
       from private_user_message_channel_members pumcm
                join private_user_message_channels pumc on pumc.id = pumcm.channel_id
       where user_id = $1
         and channel_id = $2
       limit $3
      `,
      [auth.uid, channelId, limit],
      (r) => ({
        ...convertRow(r),
        opener_review_passed: r.opener_review_passed as boolean | null,
        short_no_welcome: r.short_no_welcome as boolean | null,
        first_message_user_id: r.first_message_user_id as string | null,
        has_written: r.has_written as boolean,
        closed_after_exchange: r.closed_after_exchange as boolean,
      }),
    )
  } else {
    // A channel the member left is not listed, except, when asked, a 1:1 conversation: there 'left'
    // means they closed it, and it is listed under Closed conversations. Not by default, so a build
    // from before closed conversations keeps the inbox it had.
    channels = await pg.map(
      `with latest_channels as (select distinct on (pumc.id) pumc.id                as channel_id,
                                                             notify_after_time,
                                                             pumc.created_time,
                                                             pumcm.status,
                                                             (select created_time
                                                              from private_user_messages
                                                              where channel_id = pumc.id
                                                                and visibility != 'system_status'
                                                                and user_id != $1
                                                              order by created_time desc
                                                              limit 1)              as last_updated_time,        -- last_updated_time is the last possible unseen message time
                                                             pumc.last_updated_time as last_updated_channel_time -- last_updated_channel_time is the last time the channel was updated
                                from private_user_message_channels pumc
                                         join private_user_message_channel_members pumcm on pumcm.channel_id = pumc.id
                                         inner join private_user_messages pum on pumc.id = pum.channel_id
                                    and (pum.visibility != 'introduction' or pum.user_id != $1)
                                where pumcm.user_id = $1
                                  and (not status = 'left'
                                    or ($5 and (select count(*)
                                                from private_user_message_channel_members m
                                                where m.channel_id = pumc.id) = 2))
                                  and ($2 is null or pumcm.created_time > $2)
                                  and ($4 is null or pumc.last_updated_time > $4)
                                order by pumc.id, pumc.last_updated_time desc)
       -- What says whether a first message is waiting for the caller's answer
       -- (docs/waiting-answers.md): who opened the conversation and when, and whether the caller
       -- ever wrote in it. Here, on the channels kept, and not in the CTE, where they would be
       -- worked out for every message joined. Metadata only: nothing is decrypted.
       select lc.*,
              fm.user_id      as first_message_user_id,
              fm.created_time as first_message_time,
              exists (select 1
                      from private_user_messages m
                      where m.channel_id = lc.channel_id
                        and m.user_id = $1
                        and m.visibility != 'system_status') as has_written
       from latest_channels lc
                left join lateral (select m.user_id, m.created_time
                                   from private_user_messages m
                                   where m.channel_id = lc.channel_id
                                     and m.visibility != 'system_status'
                                   order by m.created_time, m.id
                                   limit 1) fm on true
       order by lc.last_updated_channel_time desc
       limit $3
      `,
      [auth.uid, createdTime ?? null, limit, lastUpdatedTime ?? null, !!includeClosed],
      (r) => ({
        ...convertRow(r),
        first_message_user_id: r.first_message_user_id as string | null,
        first_message_time: r.first_message_time as string | null,
        has_written: r.has_written as boolean,
      }),
    )
  }
  if (!channels || channels.length === 0)
    return {channels: [], memberIdsByChannelId: {}, leftMemberIdsByChannelId: {}}
  const channelIds = channels.map((c) => c.channel_id)

  // Members who left are returned separately rather than dropped: the chat still shows who you were
  // talking to (name, avatar), it just can't be replied to anymore.
  const allMembers = await pg.map(
    `select channel_id, user_id, status
     from private_user_message_channel_members
     where not user_id = $1
       and channel_id in ($2:list)
    `,
    [auth.uid, channelIds],
    (r) => ({
      channel_id: r.channel_id as number,
      user_id: r.user_id as string,
      status: r.status as string,
    }),
  )
  const members = allMembers.filter((m) => m.status !== 'left')
  const leftMembers = allMembers.filter((m) => m.status === 'left')

  const idsByChannelId = (rows: typeof allMembers) =>
    mapValues(groupBy(rows, 'channel_id'), (members) => members.map((m) => m.user_id))

  return {
    channels,
    memberIdsByChannelId: idsByChannelId(members),
    leftMemberIdsByChannelId: idsByChannelId(leftMembers),
  }
}
