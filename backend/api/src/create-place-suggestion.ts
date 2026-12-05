import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'

import {APIHandler} from './helpers/endpoint'

/**
 * "Know a place where Compass would fit?" on /referrals (common/src/place-suggestions.ts).
 *
 * Stored for the admins to read at /admin/places, and nothing else: no post to Discord, nothing
 * public, and nothing posted in the member's name. The member is the token, never a prop.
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

  return {success: true}
}
