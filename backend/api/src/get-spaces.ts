import {createSupabaseDirectClient} from 'shared/supabase/init'

import {type APIHandler} from './helpers/endpoint'
import {getSpaceStatuses} from './helpers/spaces'

/**
 * The spaces, and where the caller stands with each (docs/spaces.md §9.1). Public: the /spaces page
 * and the landing pages read the counts signed out. A signed-in caller also gets their memberships,
 * what they can join and their "who can find me" setting, which is everything the navigation, the
 * settings block and the join prompts need, in one request.
 */
export const getSpaces: APIHandler<'get-spaces'> = async (_props, auth) =>
  getSpaceStatuses(createSupabaseDirectClient(), auth?.uid)
