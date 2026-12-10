import {toUserAPIResponse} from 'common/api/user-types'
import {isAdminId} from 'common/envs/constants'
import {convertUser} from 'common/supabase/users'
import {uniqBy} from 'lodash'
import {constructPrefixTsQuery} from 'shared/helpers/search'
import {findableBySql} from 'shared/spaces'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {from, limit, orderBy, renderSql, select, where} from 'shared/supabase/sql-builder'

import {type APIHandler} from './helpers/endpoint'

export const searchUsers: APIHandler<'search-users'> = async (props, auth) => {
  const {term, page, limit} = props

  const pg = createSupabaseDirectClient()

  const offset = page * limit
  // const userId = auth?.uid
  // const searchFollowersSQL = getSearchUserSQL({ term, offset, limit, userId })
  const searchAllSQL = getSearchUserSQL({term, offset, limit, viewerId: auth.uid})
  const [all] = await Promise.all([
    // pg.map(searchFollowersSQL, null, convertUser),
    pg.map(searchAllSQL, null, convertUser),
  ])

  return uniqBy([...all], 'id')
    .map(toUserAPIResponse)
    .slice(0, limit)
}

function getSearchUserSQL(props: {
  term: string
  offset: number
  limit: number
  userId?: string // search only this user's followers
  viewerId: string
}) {
  const {term, viewerId} = props

  return renderSql(
    // userId
    //   ? [
    //       select('users.*'),
    //       from('users'),
    //       join('user_follows on user_follows.follow_id = users.id'),
    //       where('user_follows.user_id = $1', [userId]),
    //     ]
    //   :
    [select('*'), from('users')],
    where(
      `not users.is_banned_from_posting
         and not exists (select 1
                         from profiles
                         where profiles.user_id = users.id
                           and profiles.disabled)`,
    ),
    // The store reviewers' account is nobody's to find or to write to, whatever its pause switch
    // says (docs/demo-account.md). An administrator still can: the conversation it is given to try
    // messaging in is one with them.
    !isAdminId(viewerId) && where(`not users.is_demo`),
    // Finding someone by name is finding them: the rule of docs/spaces.md §6 applies here as in
    // the directory, or the recipient picker would list members who are only open to their space.
    !isAdminId(viewerId) &&
      where(
        `not exists (select 1 from profiles
                     where profiles.user_id = users.id and not ${findableBySql(viewerId)})`,
      ),
    term
      ? [
          where(
            `name_username_vector @@ websearch_to_tsquery('english', $1)
             or name_username_vector @@ to_tsquery('english', $2)`,
            [term, constructPrefixTsQuery(term)],
          ),

          orderBy(
            `ts_rank(name_username_vector, websearch_to_tsquery($1)) desc,
             data->>'lastBetTime' desc nulls last`,
            [term],
          ),
        ]
      : orderBy(`data->'creatorTraders'->'allTime' desc nulls last`),
    limit(props.limit, props.offset),
  )
}
