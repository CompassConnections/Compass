import {ANDROID_APK_URL, ANDROID_APP_URL, IOS_APP_URL} from 'common/constants'

/**
 * Where "Update Compass" sends an installed app (the nudge, the required-update screen and "Update
 * Compass to see this"). An APK install sent to Play is a dead end, but a wrong guess the other way
 * would send a Play install off to GitHub, so only a definite installer other than Play counts.
 * See docs/apk-distribution.md.
 */

type Bridge = {installerPackage?: () => string}

const withBridge = (bridge: Bridge | undefined) => {
  Object.defineProperty(globalThis, 'window', {
    value: bridge === undefined ? {} : {AndroidBridge: bridge},
    configurable: true,
    writable: true,
  })
}

const load = async (published: boolean) => {
  let mod: typeof import('web/hooks/use-app-update') | undefined
  await jest.isolateModulesAsync(async () => {
    jest.doMock('common/constants', () => ({
      ...jest.requireActual('common/constants'),
      IS_ANDROID_APK_PUBLISHED: published,
    }))
    mod = await import('web/hooks/use-app-update')
  })
  jest.dontMock('common/constants')
  return mod!
}

afterEach(() => {
  delete (globalThis as {window?: unknown}).window
})

describe('appStoreUrl', () => {
  it('sends an APK install to the APK once it is published', async () => {
    const {appStoreUrl} = await load(true)
    for (const installer of [
      'org.fdroid.fdroid',
      'dev.imranr.obtainium',
      'com.google.android.packageinstaller',
    ]) {
      withBridge({installerPackage: () => installer})
      expect(appStoreUrl('android')).toBe(ANDROID_APK_URL)
    }
  })

  it('keeps a Play install on Play', async () => {
    const {appStoreUrl} = await load(true)
    withBridge({installerPackage: () => 'com.android.vending'})
    expect(appStoreUrl('android')).toBe(ANDROID_APP_URL)
  })

  it('keeps today’s behaviour when it cannot tell', async () => {
    const {appStoreUrl} = await load(true)
    // Store builds from before the bridge method, an adb install, a bridge that throws, a browser.
    const cases: (Bridge | undefined)[] = [
      {},
      {installerPackage: () => ''},
      {
        installerPackage: () => {
          throw new Error('no')
        },
      },
      undefined,
    ]
    for (const bridge of cases) {
      withBridge(bridge)
      expect(appStoreUrl('android')).toBe(ANDROID_APP_URL)
    }
    delete (globalThis as {window?: unknown}).window
    expect(appStoreUrl('android')).toBe(ANDROID_APP_URL)
  })

  it('never sends iOS or an unknown platform to the APK', async () => {
    const {appStoreUrl} = await load(true)
    withBridge({installerPackage: () => 'org.fdroid.fdroid'})
    expect(appStoreUrl('ios')).toBe(IOS_APP_URL)
    expect(appStoreUrl(undefined)).toBe(ANDROID_APP_URL)
  })

  it('links to Play alone while no release carries the APK', async () => {
    const {appStoreUrl} = await load(false)
    withBridge({installerPackage: () => 'org.fdroid.fdroid'})
    expect(appStoreUrl('android')).toBe(ANDROID_APP_URL)
  })
})
