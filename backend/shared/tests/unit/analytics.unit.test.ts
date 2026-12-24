/** PostHog has one project, the production one: only the deployed production API may write to it. */

const mockCapture = jest.fn()

jest.mock('posthog-node', () => ({
  PostHog: jest.fn().mockImplementation(() => ({capture: mockCapture})),
}))
jest.mock('shared/utils', () => ({log: {error: jest.fn()}}))

async function trackBoth(env: Record<string, string>) {
  jest.resetModules()
  for (const name of ['K_SERVICE', 'GOOGLE_CLOUD_PROJECT', 'NEXT_PUBLIC_VERCEL']) {
    delete process.env[name]
  }
  Object.assign(process.env, env)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const {track, trackPublicEvent} = require('shared/analytics')
  await track('user', 'an event')
  await trackPublicEvent('user', 'a public event')
}

describe('track', () => {
  const originalEnv = process.env

  beforeEach(() => {
    process.env = {...originalEnv}
    mockCapture.mockClear()
  })
  afterAll(() => {
    process.env = originalEnv
  })

  it('sends to PostHog from the production API', async () => {
    await trackBoth({ENVIRONMENT: 'PROD', K_SERVICE: 'api'})
    expect(mockCapture).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['a local API', {ENVIRONMENT: 'DEV'}],
    ['a local API against production', {ENVIRONMENT: 'PROD'}],
    ['the dev API', {ENVIRONMENT: 'DEV', K_SERVICE: 'api'}],
  ])('sends nothing from %s', async (_, env) => {
    await trackBoth(env)
    expect(mockCapture).not.toHaveBeenCalled()
  })
})
