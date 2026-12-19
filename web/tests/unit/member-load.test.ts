import {APIError} from 'common/api/utils'
import {api} from 'web/lib/api'
import {loadMember} from 'web/lib/member-load'

jest.mock('web/lib/api', () => ({api: jest.fn()}))
jest.mock('common/util/time', () => ({
  ...jest.requireActual('common/util/time'),
  sleep: jest.fn(() => Promise.resolve()),
}))

const user = {id: 'me', username: 'me'}
const privateUser = {id: 'me', blockedUserIds: []}

/** What each endpoint answers, call after call: a value is returned, an Error is thrown. */
const answers = (byPath: Record<string, unknown[]>) => {
  ;(api as jest.Mock).mockImplementation(async (path: string) => {
    const next = byPath[path].length > 1 ? byPath[path].shift() : byPath[path][0]
    if (next instanceof Error) throw next
    return next
  })
}

const always = () => true

describe('loadMember', () => {
  beforeEach(() => jest.resetAllMocks())

  it("returns the member's two records", async () => {
    answers({'user/by-id/:id': [user], 'me/private': [privateUser]})

    expect(await loadMember('me', always)).toEqual({user, privateUser})
    expect(api).toHaveBeenCalledWith('user/by-id/:id', {id: 'me'})
  })

  it('asks again when the API did not answer, and not when it did', async () => {
    answers({
      'user/by-id/:id': [new TypeError('Failed to fetch'), new APIError(503, 'Starting'), user],
      'me/private': [privateUser],
    })

    expect(await loadMember('me', always)).toEqual({user, privateUser})
    expect(
      (api as jest.Mock).mock.calls.filter(([path]) => path === 'user/by-id/:id'),
    ).toHaveLength(3)
  })

  it('asks again when the private record alone failed, where it used to mean "no account"', async () => {
    answers({
      'user/by-id/:id': [user],
      'me/private': [new APIError(429, 'Too Many Requests'), privateUser],
    })

    expect(await loadMember('me', always)).toEqual({user, privateUser})
  })

  it('says there is no member behind the session when the public record is not found', async () => {
    answers({
      'user/by-id/:id': [new APIError(404, 'User not found')],
      'me/private': [new APIError(401, 'Your account was not found')],
    })

    expect(await loadMember('me', always)).toEqual({user: null, privateUser: null})
    expect(api).toHaveBeenCalledTimes(2)
  })

  it('stops asking once the caller no longer wants the answer', async () => {
    answers({'user/by-id/:id': [new TypeError('Failed to fetch')], 'me/private': [privateUser]})
    let attempts = 0

    expect(await loadMember('me', () => attempts++ < 2)).toBeUndefined()
  })
})
