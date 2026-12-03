import {APIHandler} from 'api/helpers/endpoint'
import {CONTACT_MESSAGES_PAGE_SIZE, ContactMessage, parseContactContent} from 'common/contact'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

type ContactRow = {
  id: string
  created_time: Date | null
  subject: string | null
  content: unknown
  name: string | null
  email: string | null
  user_id: string | null
  user_name: string | null
  username: string | null
  avatar_url: string | null
  account_email: string | null
  channel_id: string | number | null
}

// `$(sender)` and `$(search)` are null when not filtered on. The search runs over `content::text`:
// the message is stored as a JSON string, so this also matches the TipTap markup around the words,
// which is harmless for a word search.
const FILTER = `
  ($(sender) is null
    or ($(sender) = 'members' and c.user_id is not null)
    or ($(sender) = 'visitors' and c.user_id is null))
  and ($(search) is null
    or c.subject ilike $(search)
    or c.content::text ilike $(search)
    or c.name ilike $(search)
    or c.email ilike $(search)
    or u.name ilike $(search)
    or u.username ilike $(search))
`

/**
 * Messages sent through the `/contact` form, for `/admin/contact`.
 *
 * Admins only, not mods: the rows hold what visitors typed about themselves, email addresses
 * included, and a member's account address is added for the reply.
 */
export const getContactMessages: APIHandler<'get-contact-messages'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()
  const params = {
    adminId: auth.uid,
    sender: props.sender && props.sender !== 'all' ? props.sender : null,
    search: props.search ? `%${escapeLike(props.search)}%` : null,
    limit: props.limit ?? CONTACT_MESSAGES_PAGE_SIZE,
  }

  const [rows, counts] = await Promise.all([
    pg.manyOrNone<ContactRow>(
      `select c.id,
              c.created_time,
              c.subject,
              c.content,
              c.name,
              c.email,
              c.user_id,
              u.name                    as user_name,
              u.username,
              u.avatar_url,
              pu.data ->> 'email'       as account_email,
              -- The 1:1 conversation with the admin reading the page, so the reply can go there.
              (select m1.channel_id
               from private_user_message_channel_members m1
                        join private_user_message_channel_members m2
                             on m2.channel_id = m1.channel_id and m2.user_id = c.user_id
               where m1.user_id = $(adminId)
                 and (select count(*)
                      from private_user_message_channel_members m3
                      where m3.channel_id = m1.channel_id) = 2
               order by m1.channel_id desc
               limit 1)                 as channel_id
       from contact c
                left join users u on u.id = c.user_id
                left join private_users pu on pu.id = c.user_id
       where ${FILTER}
       order by c.created_time desc nulls last, c.id
       limit $(limit)`,
      params,
    ),
    pg.one<{matching: number; total: number; last_30_days: number}>(
      `select (select count(*)::int
               from contact c
                        left join users u on u.id = c.user_id
               where ${FILTER})                                             as matching,
              (select count(*)::int from contact)                           as total,
              (select count(*)::int
               from contact
               where created_time > now() - interval '30 days')            as last_30_days`,
      params,
    ),
  ])

  return {
    messages: rows.map(toContactMessage),
    matching: counts.matching,
    total: counts.total,
    last30Days: counts.last_30_days,
  }
}

function toContactMessage(row: ContactRow): ContactMessage {
  return {
    id: row.id,
    createdTime: row.created_time ? new Date(row.created_time).valueOf() : null,
    subject: row.subject,
    content: parseContactContent(row.content),
    name: row.name,
    email: row.email,
    // A member who has since deleted their account leaves `user_id` set and no `users` row.
    member:
      row.user_id && row.username
        ? {
            id: row.user_id,
            name: row.user_name ?? row.username,
            username: row.username,
            avatarUrl: row.avatar_url ?? undefined,
            accountEmail: row.account_email,
            channelId: row.channel_id == null ? null : Number(row.channel_id),
          }
        : null,
  }
}

/** So a `%` or `_` typed into the search box is looked for, not treated as a wildcard. */
function escapeLike(text: string) {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`)
}
