import {sendDiscordMessage} from 'common/discord/core'
import {DOMAIN} from 'common/envs/constants'
import {jsonToMarkdown} from 'common/md'
import {tryCatch} from 'common/util/try-catch'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'

import {APIErrors, APIHandler} from './helpers/endpoint'

// Stores a contact message into the `contact` table
// Web sends TipTap JSON in `content`; we store it as string in `description`.
// If optional content metadata is provided, we include it; otherwise we fall back to user-centric defaults.
export const contact: APIHandler<'contact'> = async ({content, name, email, subject}, auth) => {
  const pg = createSupabaseDirectClient()
  // Open to visitors, so there may be no sender; when there is one it is the token, never a field
  // in the body, or a message could be made to look like it came from any member.
  const userId = auth?.uid

  const {error} = await tryCatch(
    insert(pg, 'contact', {
      user_id: userId,
      content: JSON.stringify(content),
      // What the sender typed into the form, unverified. A member is `user_id`; the form only asks a
      // visitor for these two.
      name,
      email,
      subject,
    }),
  )

  if (error) throw APIErrors.internalServerError('Failed to submit contact message')

  const continuation = async () => {
    try {
      let user = null
      if (userId) {
        user = await pg.oneOrNone(` select name, username from users where id = $1 `, [userId])
      }
      const md = jsonToMarkdown(content)
      // A visitor's name and address are self-declared, so they are labelled as such and never
      // rendered like the profile link a signed-in sender gets.
      const visitor = [name, email && `<${email}>`].filter(Boolean).join(' ')
      const tile = user
        ? `New message from [@${user.name}](https://${DOMAIN}/${user.username})`
        : visitor
          ? `New message from ${visitor} (visitor, unverified)`
          : 'New message'
      const replyTo = user && email ? `\nReply to: <${email}>` : ''
      const subjectLine = subject ? `\nSubject: ${subject}` : ''
      const message: string = `**${tile}**${replyTo}${subjectLine}\n${md}`
      await sendDiscordMessage(message, 'contact')
    } catch (e) {
      console.error('Failed to send discord contact', e)
    }
  }

  return {
    success: true,
    result: {},
    continue: continuation,
  }
}
