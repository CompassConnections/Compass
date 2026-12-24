import {Row} from 'common/supabase/utils'
import {PrivateUser} from 'common/user'
import {tryCatch} from 'common/util/try-catch'
import {getBlockLists} from 'shared/supabase/blocks'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIErrors, APIHandler} from './helpers/endpoint'

export const getCurrentPrivateUser: APIHandler<'me/private'> = async (_, auth) => {
  const pg = createSupabaseDirectClient()

  const {data, error} = await tryCatch(
    pg.oneOrNone<Row<'private_users'>>('select * from private_users where id = $1', [auth.uid]),
  )

  if (error) {
    throw APIErrors.internalServerError('Error fetching private user data: ' + error.message)
  }

  if (!data) {
    throw APIErrors.unauthorized('Your account was not found')
  }

  // `blockedUserIds` and `blockedByUserIds` are sent as they always were, but read from
  // `user_blocks` (docs/blocks.md): the web client and the installed apps go by them to hide a
  // blocked member's profile, conversation and messages. The copies still stored in the record are
  // written for older releases and are not what is sent.
  return {...(data.data as PrivateUser), ...(await getBlockLists(pg, auth.uid))}
}
