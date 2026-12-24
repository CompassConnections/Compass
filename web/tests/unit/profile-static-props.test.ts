jest.mock('web/lib/api', () => ({api: jest.fn()}))

import {APIError} from 'common/api/utils'
import {api} from 'web/lib/api'
import {loadProfileForStaticPage} from 'web/lib/profile-static-props'

// What `getStaticProps` of a profile page gets from the API. A page built from "no member" replaces
// the one Next already has, so the answer to a refused call must not be "no member".
describe('loadProfileForStaticPage', () => {
  const found = {user: {id: 'u1', username: 'nora'}, profile: {id: 1}}

  beforeEach(() => {
    ;(api as jest.Mock).mockReset()
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
  })
  afterEach(() => jest.restoreAllMocks())

  it('returns the member and the profile', async () => {
    ;(api as jest.Mock).mockResolvedValue(found)
    await expect(loadProfileForStaticPage('nora')).resolves.toBe(found)
    expect(api).toHaveBeenCalledWith('get-user-and-profile', {username: 'nora'})
  })

  it('throws when the rate limiter refused the call, so that Next keeps the page it has', async () => {
    const refused = new APIError(429, 'Too Many Requests: rate limit exceeded.')
    ;(api as jest.Mock).mockRejectedValue(refused)
    await expect(loadProfileForStaticPage('nora')).rejects.toBe(refused)
  })

  it('answers no member for any other failure, as before', async () => {
    ;(api as jest.Mock).mockRejectedValue(new APIError(500, 'Internal server error'))
    await expect(loadProfileForStaticPage('nora')).resolves.toEqual({profile: null, user: null})
    ;(api as jest.Mock).mockRejectedValue(new TypeError('fetch failed'))
    await expect(loadProfileForStaticPage('nora')).resolves.toEqual({profile: null, user: null})
  })
})
