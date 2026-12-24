import {WEB_SERVER_KEY_HEADER} from 'common/rate-limit'
import {typedAPICall} from 'common/util/api'

// The web server signs the calls it makes while rendering a page, so that the API's rate limiter
// counts them in a bucket of their own (docs/rate-limiting.md). A browser never does: it has no key.
describe('the web server key on an API call', () => {
  const fetchMock = jest.fn()
  const headerSent = () =>
    (fetchMock.mock.calls[0][0] as Request).headers.get(WEB_SERVER_KEY_HEADER)
  const call = () => typedAPICall('get-user-and-profile', {username: 'nora'}, null)

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(new Response('{}', {status: 200}))
    global.fetch = fetchMock as any
    delete process.env.WEB_SERVER_KEY
  })
  afterEach(() => {
    delete (global as any).window
    delete process.env.WEB_SERVER_KEY
  })

  it('is sent from the server when the variable is set', async () => {
    process.env.WEB_SERVER_KEY = 'the-key'
    await call()
    expect(headerSent()).toBe('the-key')
  })

  it('is not sent without the variable', async () => {
    await call()
    expect(headerSent()).toBeNull()
  })

  it('is never sent from a browser', async () => {
    process.env.WEB_SERVER_KEY = 'the-key'
    ;(global as any).window = {}
    await call()
    expect(headerSent()).toBeNull()
  })
})
