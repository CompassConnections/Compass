import {LocalDensity, OUTREACH_RADIUS_KM} from 'common/outreach/outreach'
import {findableBySql} from 'shared/spaces'
import {createSupabaseDirectClient, SupabaseDirectClient} from 'shared/supabase/init'

/** How many nearby members to name. Three is what the "link three profiles" ask asks for. */
const NEARBY_SAMPLE_SIZE = 3

type DensityRow = {
  city: string | null
  count: string
  nearby: {name: string; username: string}[] | null
  nearby_public: {name: string; username: string}[] | null
}

/**
 * The honest local number for one member, plus a few of the people it is made of.
 *
 * This is the figure Contact #3a and Contact #E are both built on, and the reason it is one helper
 * rather than a count in each caller: the number a member is quoted must be the same number the
 * dashboard shows next to their name, or the founder ends up contradicting his own email.
 *
 * Returns null when the member has no city coordinates. That is not zero — zero is a claim about the
 * world, and "we don't know where you are" is a claim about the profile — and quoting a nearby count
 * of zero to someone who simply never set a city is the kind of wrong number that costs the candour
 * the whole approach runs on.
 */
export const getLocalDensity = async (
  userId: string,
  opts?: {radiusKm?: number; pg?: SupabaseDirectClient},
): Promise<LocalDensity | null> => {
  const pg = opts?.pg ?? createSupabaseDirectClient()
  const radiusKm = opts?.radiusKm ?? OUTREACH_RADIUS_KM

  const row = await pg.oneOrNone<DensityRow>(
    `
        with me as (select city, city_latitude as lat, city_longitude as lon
                    from profiles
                    where user_id = $(userId))
           , near as (select u.name, u.username, p.visibility,
                             -- Who may see where they live: the field's own choice, else the
                             -- profile-wide default (docs/profile-visibility.md). Naming someone as
                             -- "near you" says where they live, so the samples below go by this.
                             coalesce(p.field_visibility ->> 'location', p.visibility::text)
                                                                            as location_audience,
                             -- A block either way (blockedUserIds is the authoritative side; see
                             -- api/helpers/blocks.ts). Kept out of the samples, not the count, which
                             -- has to stay the number the outreach dashboard shows.
                             (exists (select 1
                                      from private_users pu
                                      where pu.id = $(userId)
                                        and coalesce(pu.data -> 'blockedUserIds', '[]'::jsonb) ? p.user_id)
                                 or exists (select 1
                                            from private_users pu
                                            where pu.id = p.user_id
                                              and coalesce(pu.data -> 'blockedUserIds', '[]'::jsonb) ? $(userId)))
                                                                            as blocked
                      from profiles p
                               join users u on u.id = p.user_id
                               cross join me
                      where p.user_id != $(userId)
                        and p.looking_for_matches
                        and not coalesce(u.is_banned_from_posting, false)
                        and not coalesce(p.disabled, false)
                        and not u.is_demo
                        -- Only the people this member could find in a search (docs/spaces.md §6).
                        and ${findableBySql(userId, 'p')}
                        and p.city_latitude is not null
                        and p.city_longitude is not null
                        and calculate_earth_distance_km(me.lat, me.lon, p.city_latitude,
                                                        p.city_longitude) < $(radiusKm)
                      -- Nearest first, so the handful we name are the ones actually worth writing to.
                      order by calculate_earth_distance_km(me.lat, me.lon, p.city_latitude,
                                                           p.city_longitude))
        select me.city,
               (select count(*) from near)                                     as count,
               -- Named to the member, so only people whose location members may see.
               (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
                from (select name, username
                      from near
                      where not blocked
                        and location_audience in ('public', 'member')
                      limit $(sampleSize)) s)                                  as nearby,
               -- The same sample among public profiles only: these are the ones an email may
               -- suggest posting outside Compass. The count stays everyone.
               -- Public means the location too: the email names them as living near the reader,
               -- with a link to post outside Compass.
               (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
                from (select name, username
                      from near
                      where visibility = 'public'
                        and location_audience = 'public'
                        and not blocked
                      limit $(sampleSize)) s)                                  as nearby_public
        from me
        where me.lat is not null
          and me.lon is not null
    `,
    {userId, radiusKm, sampleSize: NEARBY_SAMPLE_SIZE},
  )

  if (!row) return null

  return {
    count: Number(row.count),
    city: row.city,
    nearby: row.nearby ?? [],
    nearbyPublic: row.nearby_public ?? [],
  }
}
