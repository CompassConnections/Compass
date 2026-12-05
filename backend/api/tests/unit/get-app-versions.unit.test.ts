import {getAppVersions} from 'api/get-app-versions'
import {AuthedUser} from 'api/helpers/endpoint'
import {APP_ROUTES, readAppRoutes} from 'common/app-routes'
import {
  APP_VERSIONS,
  appUpdateStatus,
  type AppVersions,
  readAppVersionPolicy,
} from 'common/app-version'

describe('getAppVersions', () => {
  const env = process.env
  afterEach(() => {
    process.env = env
  })

  it('serves the thresholds from common/src/app-version.ts', async () => {
    const result = await getAppVersions({} as any, {} as AuthedUser, {} as any)
    expect(result).toEqual({...APP_VERSIONS, routes: APP_ROUTES})
  })

  it('serves the pages and their versions, in a form the app reads', async () => {
    const result = await getAppVersions({} as any, {} as AuthedUser, {} as any)
    expect(readAppRoutes(result)).toEqual(APP_ROUTES)
  })

  it('serves a response the app reads for both platforms', async () => {
    const result = await getAppVersions({} as any, {} as AuthedUser, {} as any)
    for (const platform of ['android', 'ios'] as const) {
      const policy = readAppVersionPolicy(result, platform)
      expect(policy).toEqual(APP_VERSIONS[platform])
      // The newest release is never told to update by its own server.
      expect(appUpdateStatus(policy!.latest, policy)).toEqual({gate: 'none', behindLatest: false})
    }
  })

  it('lets an environment variable raise a threshold, for testing against a local API', async () => {
    process.env = {
      ...env,
      APP_MINIMUM_VERSION_ANDROID: '99.0.0',
      APP_RECOMMENDED_VERSION_IOS: 'oops',
    }
    const result = (await getAppVersions({} as any, {} as AuthedUser, {} as any)) as AppVersions
    expect(result.android).toEqual({...APP_VERSIONS.android, minimum: '99.0.0'})
    // Not a version: ignored rather than applied.
    expect(result.ios).toEqual(APP_VERSIONS.ios)
  })
})
