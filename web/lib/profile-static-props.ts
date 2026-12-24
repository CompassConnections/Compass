import {APIError} from 'common/api/utils'
import {api} from 'web/lib/api'

/**
 * The member and profile a profile page is built from on the web server (`getStaticProps` of
 * `/[username]`), or nulls when there is no such member or the API could not say.
 *
 * Except when the API's rate limiter refused the call (a 429): that says nothing about the member,
 * and returning nulls would have Next replace the page it already built with one that has no
 * profile and no preview tags, for a crawler as for a link preview. It is thrown instead, so that
 * Next keeps serving the page it has and builds it again at the next visit
 * (docs/rate-limiting.md, "The web server's calls").
 */
export async function loadProfileForStaticPage(username: string) {
  try {
    return await api('get-user-and-profile', {username})
  } catch (e) {
    if (e instanceof APIError && e.code === 429) throw e
    console.error('Error in getStaticProps of /[username]:', e)
    return {profile: null, user: null}
  }
}
