import {parseSimulatedApp, readSimulatedApp} from 'web/lib/app-update-simulation'

describe('parseSimulatedApp', () => {
  it('reads a platform and a version', () => {
    expect(parseSimulatedApp('android@1.0.0')).toEqual({platform: 'android', version: '1.0.0'})
    expect(parseSimulatedApp(' ios@2.1 ')).toEqual({platform: 'ios', version: '2.1'})
  })

  it('refuses anything else, which clears the simulation', () => {
    for (const value of ['off', '', 'web@1.0.0', 'android', 'android@soon', 'ios@1@2', null]) {
      expect(parseSimulatedApp(value)).toBeUndefined()
    }
  })
})

describe('readSimulatedApp', () => {
  it('is inert outside next dev, whatever the address says', () => {
    // Jest runs with NODE_ENV=test, like a production build in this respect: not 'development'.
    expect(process.env.NODE_ENV).not.toBe('development')
    ;(global as any).window = {location: {search: '?simulateApp=android@0.0.1'}}
    try {
      expect(readSimulatedApp()).toBeUndefined()
    } finally {
      delete (global as any).window
    }
  })
})
