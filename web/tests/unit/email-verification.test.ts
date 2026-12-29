/** @jest-environment jsdom */
import {sendVerificationEmail} from 'web/lib/firebase/email-verification'

jest.mock('firebase/auth', () => ({sendEmailVerification: jest.fn().mockResolvedValue(undefined)}))
jest.mock('react-hot-toast', () => ({
  __esModule: true,
  default: {promise: (p: Promise<unknown>) => p, success: jest.fn(), error: jest.fn()},
}))

const t = (_: string, fallback: string) => fallback
const userWhoseReload = (reload: jest.Mock) => ({emailVerified: false, reload}) as any

describe('waiting for the email to be verified', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('stops when the account is gone', async () => {
    const reload = jest.fn().mockRejectedValue({code: 'auth/user-token-expired'})
    await sendVerificationEmail(userWhoseReload(reload), t)
    await jest.advanceTimersByTimeAsync(10_000)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('keeps asking after a lost connection', async () => {
    const reload = jest
      .fn()
      .mockRejectedValueOnce({code: 'auth/network-request-failed'})
      .mockResolvedValue(undefined)
    await sendVerificationEmail(userWhoseReload(reload), t)
    await jest.advanceTimersByTimeAsync(5_000)
    expect(reload).toHaveBeenCalledTimes(3)
  })
})
