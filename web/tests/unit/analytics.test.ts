/** PostHog has one project, the production one: only a deployed production build may write to it. */

const mockInit = jest.fn()

jest.mock('posthog-js', () => ({__esModule: true, default: {init: mockInit}}))
jest.mock('@sentry/nextjs', () => ({}))
jest.mock('web/lib/sentry-config', () => ({SENTRY_REPLAY_ENABLED: false}))
jest.mock('web/lib/supabase/db', () => ({db: {}}))
jest.mock('web/lib/util/webview', () => ({isIosApp: () => false}))

function startTracking(env: Record<string, string>) {
  jest.resetModules()
  for (const name of ['ENVIRONMENT', 'NEXT_PUBLIC_VERCEL', 'NEXT_PUBLIC_WEBVIEW']) {
    delete process.env[name]
  }
  Object.assign(process.env, env)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const analytics = require('web/lib/service/analytics')
  analytics.initTracking()
  return analytics
}

describe('initTracking', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = {...originalEnv}
    mockInit.mockClear()
  })
  afterAll(() => {
    process.env = originalEnv
  })

  it.each([
    ['the production website', {NEXT_PUBLIC_FIREBASE_ENV: 'PROD', NEXT_PUBLIC_VERCEL: '1'}],
    // Served from `https://localhost`, so it must not be taken for a dev server.
    ['the Android app', {NEXT_PUBLIC_FIREBASE_ENV: 'prod', NEXT_PUBLIC_WEBVIEW: '1'}],
  ])('starts PostHog in %s', (_, env) => {
    expect(startTracking(env).isTrackingStarted()).toBe(true)
    expect(mockInit).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['yarn dev', {NEXT_PUBLIC_FIREBASE_ENV: 'DEV'}],
    ['yarn prod on a laptop', {NEXT_PUBLIC_FIREBASE_ENV: 'PROD'}],
    ['the dev website', {NEXT_PUBLIC_FIREBASE_ENV: 'DEV', NEXT_PUBLIC_VERCEL: '1'}],
  ])('does not start PostHog in %s, and still asks for consent', (_, env) => {
    const analytics = startTracking(env)
    expect(analytics.isTrackingStarted()).toBe(false)
    expect(mockInit).not.toHaveBeenCalled()
    expect(analytics.consentRequired()).toBe(true)
  })
})
