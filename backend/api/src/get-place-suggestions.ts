import {
  PLACE_SUGGESTIONS_PAGE_SIZE,
  PlaceSuggestion,
  PlaceSuggestionSource,
} from 'common/place-suggestions'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIHandler} from './helpers/endpoint'

type PlaceSuggestionRow = {
  id: number | string
  created_time: Date
  source: PlaceSuggestionSource
  place: string
  note: string | null
  channel: string | null
  user_id: string
  name: string | null
  username: string | null
  avatar_url: string | null
}

/**
 * Where members heard about Compass (`signup`) and the places they suggest posting it
 * (`referrals`), newest first, for `/admin/places`.
 *
 * Admins only, not mods: the answers are free text and often name people ("my friend Anna").
 */
export const getPlaceSuggestions: APIHandler<'get-place-suggestions'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()
  const limit = props.limit ?? PLACE_SUGGESTIONS_PAGE_SIZE

  const [rows, counts] = await Promise.all([
    pg.manyOrNone<PlaceSuggestionRow>(
      `select s.id,
              s.created_time,
              s.source,
              s.place,
              s.note,
              s.channel,
              s.user_id,
              u.name,
              u.username,
              u.avatar_url
       from place_suggestions s
                left join users u on u.id = s.user_id
       order by s.created_time desc, s.id desc
       limit $(limit)`,
      {limit},
    ),
    pg.one<{total: number}>(`select count(*)::int as total from place_suggestions`),
  ])

  return {suggestions: rows.map(toPlaceSuggestion), total: counts.total}
}

function toPlaceSuggestion(row: PlaceSuggestionRow): PlaceSuggestion {
  return {
    id: Number(row.id),
    createdTime: new Date(row.created_time).valueOf(),
    source: row.source,
    place: row.place,
    note: row.note,
    channel: row.channel,
    member: row.username
      ? {
          id: row.user_id,
          name: row.name ?? row.username,
          username: row.username,
          avatarUrl: row.avatar_url ?? undefined,
        }
      : null,
  }
}
