import {type ProfileRow} from 'common/profiles/profile'
import {type User} from 'common/user'
import {api} from 'web/lib/api'
import {getPageData} from 'web/lib/util/page-data'

export type ProfileLoad =
  | {status: 'found'; user: User; profile: ProfileRow}
  /** The API answered: there is no such member, or no profile. */
  | {status: 'missing'}
  /** Nobody answered. Says nothing about the profile, so the page must not either. */
  | {status: 'failed'}

/**
 * The profile a page shows, read in the browser: always in the mobile app, whose pages are built
 * with no data, and on the website when the page was built without the member.
 *
 * `fromWebsite` is for the app: it asks the website first, which keeps profile pages built. The
 * website is a second server that can be down, or closed to this connection, while the API answers
 * (2026-12-24: Vercel's firewall challenged one IP address, and every profile opened in the app from
 * it said "Page not found"). So its silence, or an answer without the profile, is never the last
 * word: the API's is.
 */
export async function loadProfilePage(
  username: string,
  opts: {fromWebsite: boolean},
): Promise<ProfileLoad> {
  if (opts.fromWebsite) {
    try {
      const props = await getPageData(username)
      if (props?.user && props?.profile)
        return {status: 'found', user: props.user, profile: props.profile}
    } catch (e) {
      console.error('Failed to fetch the profile page from the website', e)
    }
  }
  try {
    const {user, profile} = await api('get-user-and-profile', {username})
    // A deleted member has no page, as in `getStaticProps` of `/[username]`.
    if (!user || !profile || user.userDeleted) return {status: 'missing'}
    return {status: 'found', user, profile}
  } catch (e) {
    console.error('Failed to load the profile from the API', e)
    return {status: 'failed'}
  }
}
