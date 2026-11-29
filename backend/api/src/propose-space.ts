import {sendDiscordMessage} from 'common/discord/core'
import {DOMAIN} from 'common/envs/constants'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'
import {getUser} from 'shared/utils'

import {type APIHandler} from './helpers/endpoint'

/**
 * A proposal for a new space, from the form at the foot of /spaces (docs/spaces.md §2). Stored, and
 * posted to the suggestions channel so a person reads it; the page promises an answer.
 */
export const proposeSpace: APIHandler<'propose-space'> = async ({whoFor, why}, auth) => {
  const pg = createSupabaseDirectClient()
  await insert(pg, 'space_proposals', {user_id: auth.uid, who_for: whoFor, why})

  // Before the response: work left to a continuation is not reliably run in production.
  try {
    const user = await getUser(auth.uid)
    await sendDiscordMessage(
      `**New space proposed** by ${user?.name ?? auth.uid} (https://${DOMAIN}/${user?.username ?? ''})\n` +
        `**Who is it for?** ${whoFor}\n**Why would they mostly want to meet each other?** ${why}`,
      'suggestions',
    )
  } catch (error) {
    log.error('Failed to post a space proposal to Discord', {error})
  }
  return {status: 'success' as const}
}
