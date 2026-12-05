import {sendDiscordMessage} from 'common/discord/core'
import {DOMAIN} from 'common/envs/constants'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'
import {getUser} from 'shared/utils'

import {APIHandler} from './helpers/endpoint'

/**
 * "Know a place where Compass would fit?" on /referrals (common/src/place-suggestions.ts).
 *
 * Stored for the admins to read at /admin/places, and posted to the staff contact channel on Discord
 * so the founder, who the form says will read it, learns of it without opening the list. Nothing
 * public, and nothing posted in the member's name. The member is the token, never a prop.
 *
 * Only this form posts: the answer to "Where did you hear about Compass?" at signup lands in the
 * same table without a post.
 */
export const createPlaceSuggestion: APIHandler<'create-place-suggestion'> = async (props, auth) => {
  const place = props.place.trim()
  // An empty note is no note.
  const note = props.note?.trim() || null

  const pg = createSupabaseDirectClient()
  await insert(pg, 'place_suggestions', {
    user_id: auth.uid,
    source: 'referrals',
    place,
    note,
  })

  // Before the response: work left to a continuation is not reliably run in production.
  try {
    const user = await getUser(auth.uid)
    await sendDiscordMessage(
      `**New place suggested** by ${user?.name ?? auth.uid} (https://${DOMAIN}/${user?.username ?? ''})\n` +
        `**The place:** ${place}` +
        (note ? `\n**Anything we should know?** ${note}` : '') +
        `\nhttps://${DOMAIN}/admin/places`,
      'contact',
    )
  } catch (error) {
    log.error('Failed to post a place suggestion to Discord', {error})
  }

  return {success: true}
}
