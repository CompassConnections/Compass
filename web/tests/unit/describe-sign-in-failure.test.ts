/** @jest-environment jsdom */
import {describeSignInFailure} from 'web/lib/firebase/users'

jest.mock('firebase/auth', () => ({getAuth: () => ({}), connectAuthEmulator: jest.fn()}))
jest.mock('web/lib/firebase/init', () => ({app: {}}))

describe('describeSignInFailure', () => {
  it('says what to do when the browser blocked the sign-in window', () => {
    const error = {code: 'auth/popup-blocked', message: 'Firebase: Error (auth/popup-blocked).'}
    expect(describeSignInFailure(error, 'Google')).toBe(
      'Your browser blocked the sign-in window. Tap the button again, or continue with email.',
    )
  })

  it('names the provider and the error for any other failure', () => {
    expect(describeSignInFailure({message: 'Firebase: Error (x).'}, 'Google')).toBe(
      'Failed to sign in with Google: Firebase: Error (x).',
    )
  })
})
