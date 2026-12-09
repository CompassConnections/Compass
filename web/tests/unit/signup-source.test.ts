import {readFileSync} from 'fs'
import {join} from 'path'

/**
 * Where a visitor came from, held in the browser until they sign up (`web/lib/signup-source.ts`).
 *
 * Like `?referrer=`, this is invisible when it breaks: the sign-up works and the row is simply not
 * there. It is kept on the device for a signed-out visitor without asking, whatever they answered to
 * the analytics prompt (see the module's comment for the decision).
 *
 * `testEnvironment` is `node`, so the browser is stubbed by hand and the module is loaded afresh for
 * each landing: it reads the address once, as it loads.
 */

type Lib = typeof import('web/lib/signup-source')

async function land(url: string, referrer: string, stored: Record<string, string> = {}) {
  const store = new Map(Object.entries(stored))
  const {search, hostname} = new URL(url)
  const stubs = {
    window: {location: {search, hostname}},
    document: {referrer},
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    },
  }
  for (const [name, value] of Object.entries(stubs)) {
    Object.defineProperty(globalThis, name, {configurable: true, value})
  }
  jest.resetModules()
  const lib: Lib = await import('web/lib/signup-source')
  return {lib, store}
}

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', '..', ...parts), 'utf8')

describe('signup source in the browser', () => {
  afterEach(() => {
    for (const name of ['window', 'document', 'localStorage']) {
      Reflect.deleteProperty(globalThis, name)
    }
  })

  it('reads the landing page as it loads, before anything asks it to keep the source', async () => {
    const {lib, store} = await land(
      'https://www.compassmeet.com/vegan?utm_source=EAForum&utm_campaign=december',
      'https://forum.effectivealtruism.org/posts/abc',
    )

    expect(lib.getSignupSource()).toEqual({
      utmSource: 'eaforum',
      utmCampaign: 'december',
      referringHost: 'forum.effectivealtruism.org',
    })
    expect(store.size).toBe(0)
  })

  it('has nothing to send for a visitor who typed the address', async () => {
    const {lib, store} = await land('https://www.compassmeet.com/', '')

    expect(lib.getSignupSource()).toBeUndefined()
    lib.keepSignupSource()
    expect(store.size).toBe(0)
  })

  it('keeps the source on the device when asked, and a later visit reads it back', async () => {
    const first = await land('https://www.compassmeet.com/?utm_source=eaforum', '')
    first.lib.keepSignupSource()
    expect(first.store.get(first.lib.SIGNUP_SOURCE_KEY)).toBe('{"utmSource":"eaforum"}')

    // Another day, straight to the address: the forum is still where they came from.
    const later = await land('https://www.compassmeet.com/', '', Object.fromEntries(first.store))
    expect(later.lib.getSignupSource()).toEqual({utmSource: 'eaforum'})
  })

  it('lets the first source win over the one of a later visit', async () => {
    const {lib, store} = await land(
      'https://www.compassmeet.com/?utm_source=newsletter',
      'https://www.google.com/',
      {'signup-source': '{"utmSource":"eaforum"}'},
    )

    lib.keepSignupSource()

    expect(store.get('signup-source')).toBe('{"utmSource":"eaforum"}')
    expect(lib.getSignupSource()).toEqual({utmSource: 'eaforum'})
  })

  it('falls back to this visit when what the device holds is not a source', async () => {
    const {lib} = await land('https://www.compassmeet.com/?utm_source=feed', '', {
      'signup-source': 'not json',
    })

    expect(lib.getSignupSource()).toEqual({utmSource: 'feed'})
  })

  it('forgets both once the account exists', async () => {
    const {lib, store} = await land('https://www.compassmeet.com/?utm_source=feed', '')
    lib.keepSignupSource()

    lib.forgetSignupSource()

    expect(lib.getSignupSource()).toBeUndefined()
    expect(store.size).toBe(0)
  })

  it('is written to the device for a signed-out visitor, without waiting for the analytics prompt', () => {
    const hook = read('hooks', 'use-save-signup-source.ts')

    // `user === null` is Firebase saying nobody is signed in; `undefined` is "not known yet".
    expect(hook).toContain('if (user === null) keepSignupSource()')
    expect(hook).not.toContain('getConsent')
  })

  it('is mounted app-wide, sent with the sign-up and forgotten after it', () => {
    // `SaveReferral` is in `_app.tsx` (see save-referral.test.ts).
    expect(read('components', 'save-referral.tsx')).toContain('useSaveSignupSource(user)')

    const signup = read('pages', 'signup.tsx')
    expect(signup).toContain('signupSource: getSignupSource()')
    expect(signup).toContain('forgetSignupSource()')
  })
})
