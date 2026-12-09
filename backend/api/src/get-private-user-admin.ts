import {APIHandler} from 'api/helpers/endpoint'
import {type MemberSignupOrigin} from 'common/signup-source'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getPrivateUser, log} from 'shared/utils'

type SignupOriginRow = {
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  referring_host: string | null
  referred_by_username: string | null
  referrer_username: string | null
  referrer_name: string | null
  heard_about: string | null
}

export const getPrivateUserAdmin: APIHandler<'get-private-user-admin'> = async (body, auth) => {
  await throwErrorIfNotAdmin(auth.uid)
  log('admin viewed private user', {adminId: auth.uid, userId: body.userId})
  const pg = createSupabaseDirectClient()
  const [privateUser, origin] = await Promise.all([
    getPrivateUser(body.userId),
    // How they arrived, from the three places it is recorded at sign-up (docs/user-acquisition.md
    // §4.9): the tags and site of the link (`signup_sources`), who invited them (`profiles`) and
    // their answer to "Where did you hear about Compass?" (`place_suggestions`). The referrer is
    // joined on the id pinned at sign-up, so it is still the right member after a username change.
    pg.oneOrNone<SignupOriginRow>(
      `select s.utm_source,
              s.utm_medium,
              s.utm_campaign,
              s.referring_host,
              p.referred_by_username,
              r.username as referrer_username,
              r.name as referrer_name,
              (select ps.place
               from place_suggestions ps
               where ps.user_id = u.id
                 and ps.source = 'signup'
               order by ps.created_time
               limit 1) as heard_about
       from users u
                left join profiles p on p.user_id = u.id
                left join users r on r.id = p.referred_by_user_id
                left join signup_sources s on s.user_id = u.id
       where u.id = $(userId)`,
      {userId: body.userId},
    ),
  ])
  return {privateUser, signupOrigin: origin ? toSignupOrigin(origin) : null}
}

function toSignupOrigin(row: SignupOriginRow): MemberSignupOrigin {
  return {
    utmSource: row.utm_source,
    utmMedium: row.utm_medium,
    utmCampaign: row.utm_campaign,
    referringHost: row.referring_host,
    referredByUsername: row.referred_by_username,
    referrer: row.referrer_username
      ? {username: row.referrer_username, name: row.referrer_name ?? row.referrer_username}
      : null,
    heardAbout: row.heard_about,
  }
}
