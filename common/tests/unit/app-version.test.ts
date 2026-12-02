import {
  APP_VERSIONS,
  appUpdateStatus,
  appVersionEnvName,
  compareVersions,
  parseVersion,
  readAppVersionPolicy,
  withAppVersionOverrides,
} from 'common/app-version'

describe('parseVersion', () => {
  it('reads each segment as a number', () => {
    expect(parseVersion('2.1.0')).toEqual([2, 1, 0])
    expect(parseVersion('10')).toEqual([10])
    expect(parseVersion(' v1.48.0 ')).toEqual([1, 48, 0])
  })

  it('ignores a pre-release or build suffix', () => {
    expect(parseVersion('2.1.0-beta.1')).toEqual([2, 1, 0])
    expect(parseVersion('2.1.0+205')).toEqual([2, 1, 0])
  })

  it('refuses what is not a version', () => {
    for (const value of ['', 'abc', '2..1', '2.1.', '.2', '2.x', undefined, null, 2, {}]) {
      expect(parseVersion(value)).toBeUndefined()
    }
  })
})

describe('compareVersions', () => {
  it('compares numerically, not as strings', () => {
    expect(compareVersions('2.10.0', '2.9.0')).toBe(1)
    expect(compareVersions('1.48.0', '2.0.0')).toBe(-1)
    expect(compareVersions('2.0.0', '2.0.0')).toBe(0)
  })

  it('reads a missing segment as zero', () => {
    expect(compareVersions('2.1', '2.1.0')).toBe(0)
    expect(compareVersions('2', '2.0.1')).toBe(-1)
  })

  it('is undefined when either side is not a version', () => {
    expect(compareVersions('2.0.0', 'garbage')).toBeUndefined()
    expect(compareVersions(undefined, '2.0.0')).toBeUndefined()
  })
})

describe('appUpdateStatus', () => {
  const policy = {minimum: '1.48.0', recommended: '2.0.0', latest: '2.1.0'}

  it('requires an update below the minimum', () => {
    expect(appUpdateStatus('1.47.9', policy)).toEqual({gate: 'required', behindLatest: true})
  })

  it('recommends one between the minimum and the recommended version', () => {
    expect(appUpdateStatus('1.48.0', policy)).toEqual({gate: 'recommended', behindLatest: true})
  })

  it('lets a version at or above the recommended one through, and says whether it is behind', () => {
    expect(appUpdateStatus('2.0.0', policy)).toEqual({gate: 'none', behindLatest: true})
    expect(appUpdateStatus('2.1.0', policy)).toEqual({gate: 'none', behindLatest: false})
    // A dev build of the next, unreleased version.
    expect(appUpdateStatus('2.2.0', policy)).toEqual({gate: 'none', behindLatest: false})
  })

  it('fails open when the version or the policy is unknown', () => {
    expect(appUpdateStatus(undefined, policy)).toEqual({gate: 'none', behindLatest: false})
    expect(appUpdateStatus('', policy)).toEqual({gate: 'none', behindLatest: false})
    expect(appUpdateStatus('1.0.0', undefined)).toEqual({gate: 'none', behindLatest: false})
    expect(appUpdateStatus('1.0.0', {})).toEqual({gate: 'none', behindLatest: false})
    expect(appUpdateStatus('1.0.0', {minimum: 'soon'})).toEqual({
      gate: 'none',
      behindLatest: false,
    })
  })

  it('blocks and nudges nobody with the shipped thresholds', () => {
    for (const platform of ['android', 'ios'] as const) {
      for (const version of ['1.0.0', '1.42.0', '1.48.0', '2.0.0']) {
        expect(appUpdateStatus(version, APP_VERSIONS[platform]).gate).toBe('none')
      }
    }
  })
})

describe('readAppVersionPolicy', () => {
  it('reads the platform asked for', () => {
    expect(readAppVersionPolicy(APP_VERSIONS, 'ios')).toEqual(APP_VERSIONS.ios)
  })

  it('keeps the thresholds it can read and drops the rest', () => {
    const response = {android: {minimum: '2.0.0', recommended: 7, latest: 'soon', extra: '1'}}
    expect(readAppVersionPolicy(response, 'android')).toEqual({minimum: '2.0.0'})
  })

  it('is undefined for a platform or a response it does not understand', () => {
    expect(readAppVersionPolicy(APP_VERSIONS, 'web')).toBeUndefined()
    expect(readAppVersionPolicy(null, 'android')).toBeUndefined()
    expect(readAppVersionPolicy('oops', 'android')).toBeUndefined()
    expect(readAppVersionPolicy({ios: APP_VERSIONS.ios}, 'android')).toBeUndefined()
  })
})

describe('withAppVersionOverrides', () => {
  it('names one variable per platform and threshold', () => {
    expect(appVersionEnvName('android', 'minimum')).toBe('APP_MINIMUM_VERSION_ANDROID')
    expect(appVersionEnvName('ios', 'latest')).toBe('APP_LATEST_VERSION_IOS')
  })

  it('replaces only the thresholds whose variable holds a version', () => {
    const result = withAppVersionOverrides(APP_VERSIONS, {
      APP_MINIMUM_VERSION_IOS: ' 3.0.0 ',
      APP_RECOMMENDED_VERSION_IOS: '',
      APP_LATEST_VERSION_ANDROID: 'next',
    })
    expect(result.ios).toEqual({...APP_VERSIONS.ios, minimum: '3.0.0'})
    expect(result.android).toEqual(APP_VERSIONS.android)
  })

  it('does not change the constants it starts from', () => {
    const before = JSON.stringify(APP_VERSIONS)
    withAppVersionOverrides(APP_VERSIONS, {APP_MINIMUM_VERSION_ANDROID: '9.0.0'})
    expect(JSON.stringify(APP_VERSIONS)).toBe(before)
  })
})
