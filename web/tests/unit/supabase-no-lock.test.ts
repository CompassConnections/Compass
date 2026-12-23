/**
 * The web's Supabase client must not take the lock that Supabase shares between the tabs of a browser.
 *
 * Supabase takes it around every read of its session, and reads the session before every request. A tab
 * that waits 5 seconds for the lock takes it by force, and the tab that held it fails with "Lock broken
 * by another request with the 'steal' option" (Sentry COMPASS-2S). The web has no Supabase session, so
 * `web/lib/supabase/db.ts` turns it off, and with it the lock.
 */

const request = jest.fn(async (_name: string, _options: unknown, run: (lock: unknown) => unknown) =>
  run({name: _name}),
)
const fetchMock = jest.fn(
  async (_input?: unknown, _init?: {headers?: HeadersInit}) =>
    new Response('[]', {status: 200, headers: {'content-type': 'application/json'}}),
)

describe('the Supabase client of the web', () => {
  const saved = {
    window: (globalThis as any).window,
    document: (globalThis as any).document,
    locks: Object.getOwnPropertyDescriptor(globalThis.navigator, 'locks'),
    fetch: globalThis.fetch,
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  }

  beforeAll(() => {
    // What Supabase looks at to decide that it runs in a browser that has the lock.
    ;(globalThis as any).window = globalThis
    ;(globalThis as any).document = {}
    Object.defineProperty(globalThis.navigator, 'locks', {value: {request}, configurable: true})
    globalThis.fetch = fetchMock as unknown as typeof fetch
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://supabase.test'
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key'
  })

  afterAll(() => {
    ;(globalThis as any).window = saved.window
    ;(globalThis as any).document = saved.document
    if (saved.locks) Object.defineProperty(globalThis.navigator, 'locks', saved.locks)
    else delete (globalThis.navigator as any).locks
    globalThis.fetch = saved.fetch
    process.env.NEXT_PUBLIC_SUPABASE_URL = saved.url
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = saved.key
  })

  it('sends a request without taking the lock shared between tabs', async () => {
    const {db} = await import('web/lib/supabase/db')

    const {error} = await db.from('users').select('id').limit(1)

    expect(error).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(request).not.toHaveBeenCalled()
  })

  it('still sends the anon key when no member is signed in', async () => {
    const {db} = await import('web/lib/supabase/db')

    await db.from('users').select('id').limit(1)

    const headers = new Headers(fetchMock.mock.calls[0][1]?.headers)
    expect(headers.get('apikey')).toBe('anon-key')
    expect(headers.get('authorization')).toBe('Bearer anon-key')
  })
})
