import {APIHandler} from 'api/helpers/endpoint'
import {type IpLookup, type StatedLocation} from 'common/ip-lookup'
import {type MemberSignupOrigin} from 'common/signup-source'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {greatCircleKm, lookupIp} from 'shared/moderation/ip-lookup'
import {getBlockLists} from 'shared/supabase/blocks'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getPrivateUser, log} from 'shared/utils'

type SignupOriginRow = {
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  utm_content: string | null
  referring_host: string | null
  referred_by_username: string | null
  referrer_username: string | null
  referrer_name: string | null
  heard_about: string | null
  heard_about_channel: string | null
  heard_about_post: string | null
  city: string | null
  region_code: string | null
  country: string | null
  city_latitude: number | null
  city_longitude: number | null
}

export const getPrivateUserAdmin: APIHandler<'get-private-user-admin'> = async (body, auth) => {
  await throwErrorIfNotAdmin(auth.uid)
  log('admin viewed private user', {adminId: auth.uid, userId: body.userId})
  const pg = createSupabaseDirectClient()
  const [{privateUser, ipLookup}, origin] = await Promise.all([
    // Where the signup address is and whether it is a VPN or a proxy, asked of an outside provider
    // (shared/moderation/ip-lookup.ts) now that an admin has opened the panel. It never throws: a
    // lookup that fails is a missing line, and the rest of the panel still comes back.
    getPrivateUser(body.userId).then(async (privateUser) => ({
      // The two block lists come from `user_blocks` (docs/blocks.md), as in `me/private`: the panel
      // counts them ("blocked", "blocked by").
      privateUser: privateUser && {...privateUser, ...(await getBlockLists(pg, body.userId))},
      ipLookup: await lookupIp(privateUser?.initialIpAddress),
    })),
    // How they arrived, from the three places it is recorded at sign-up (docs/user-acquisition.md
    // §4.9): the tags and site of the link (`signup_sources`), who invited them (`profiles`) and
    // their answer to "Where did you hear about Compass?" (`place_suggestions`). The referrer is
    // joined on the id pinned at sign-up, so it is still the right member after a username change.
    pg.oneOrNone<SignupOriginRow>(
      `select s.utm_source,
              s.utm_medium,
              s.utm_campaign,
              s.utm_content,
              s.referring_host,
              p.referred_by_username,
              r.username as referrer_username,
              r.name as referrer_name,
              p.city,
              p.region_code,
              p.country,
              p.city_latitude,
              p.city_longitude,
              ps.place as heard_about,
              ps.channel as heard_about_channel,
              ps.note as heard_about_post
       from users u
                left join profiles p on p.user_id = u.id
                left join users r on r.id = p.referred_by_user_id
                left join signup_sources s on s.user_id = u.id
                left join lateral (select h.place, h.channel, h.note
                                   from place_suggestions h
                                   where h.user_id = u.id
                                     and h.source = 'signup'
                                   order by h.created_time
                                   limit 1) ps on true
       where u.id = $(userId)`,
      {userId: body.userId},
    ),
  ])
  return {
    privateUser,
    signupOrigin: origin ? toSignupOrigin(origin) : null,
    ipLookup,
    statedLocation: origin ? toStatedLocation(origin, ipLookup) : null,
  }
}

/**
 * The place on the profile, to read beside the place of the signup address, and the distance between
 * the two when both have coordinates. Null for a member who has not said where they are.
 */
function toStatedLocation(row: SignupOriginRow, ipLookup: IpLookup | null): StatedLocation | null {
  const {city, region_code, country, city_latitude, city_longitude} = row
  if (!city && !country) return null
  const hasBothEnds =
    city_latitude != null &&
    city_longitude != null &&
    ipLookup?.latitude != null &&
    ipLookup.longitude != null
  return {
    city,
    regionCode: region_code,
    country,
    distanceKm: hasBothEnds
      ? Math.round(
          greatCircleKm(city_latitude, city_longitude, ipLookup.latitude!, ipLookup.longitude!),
        )
      : null,
  }
}

function toSignupOrigin(row: SignupOriginRow): MemberSignupOrigin {
  return {
    utmSource: row.utm_source,
    utmMedium: row.utm_medium,
    utmCampaign: row.utm_campaign,
    utmContent: row.utm_content,
    referringHost: row.referring_host,
    referredByUsername: row.referred_by_username,
    referrer: row.referrer_username
      ? {username: row.referrer_username, name: row.referrer_name ?? row.referrer_username}
      : null,
    heardAbout: row.heard_about,
    heardAboutChannel: row.heard_about_channel,
    heardAboutPost: row.heard_about_post,
  }
}
