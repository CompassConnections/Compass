/** @jest-environment jsdom */
import {describeSignInFailure} from 'web/lib/firebase/users'

jest.mock('firebase/auth', () => ({initializeAuth: () => ({}), connectAuthEmulator: jest.fn()}))
jest.mock('web/lib/firebase/init', () => ({app: {}}))

describe('describeSignInFailure', () => {
  it('says what to do when the browser blocked the sign-in window', () => {
    const error = {code: 'auth/popup-blocked', message: 'Firebase: Error (auth/popup-blocked).'}
    expect(describeSignInFailure(error, 'Google')).toBe(
      'Your browser blocked the sign-in window. Tap the button again, or continue with email.',
    )
  })

  it('sends people out of the browser built into Instagram, where a second tap fails too', () => {
    const error = {code: 'auth/popup-blocked', message: 'Firebase: Error (auth/popup-blocked).'}
    const agent = jest.spyOn(navigator, 'userAgent', 'get')
    agent.mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0_1 like Mac OS X) Instagram 458.0.0',
    )
    expect(describeSignInFailure(error, 'Google')).toBe(
      'Google sign-in does not work inside Instagram. Open this page in Safari, or continue with email.',
    )
    agent.mockReturnValue('Mozilla/5.0 (Linux; Android 16; Pixel 9) [FB_IAB/FB4A;FBAV/500.0.0;]')
    expect(describeSignInFailure(error, 'Google')).toBe(
      'Google sign-in does not work inside Facebook. Open this page in your browser, or continue with email.',
    )
    agent.mockRestore()
  })

  it('names the provider and the error for any other failure', () => {
    expect(describeSignInFailure({message: 'Firebase: Error (x).'}, 'Google')).toBe(
      'Failed to sign in with Google: Firebase: Error (x).',
    )
  })
})
