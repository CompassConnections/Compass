/** @jest-environment jsdom */
import {render, screen} from '@testing-library/react'
import {createElement} from 'react'
import {AccountOnHoldNotice} from 'web/components/moderation/account-on-hold'

jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string) => fallback,
}))

let storedCause: string | undefined
jest.mock('web/hooks/use-user', () => ({
  usePrivateUser: () => ({holdCause: storedCause}),
}))

type Props = Parameters<typeof AccountOnHoldNotice>[0]
const renderNotice = (reason: Props['reason'], cause?: Props['cause']) =>
  render(createElement(AccountOnHoldNotice, {reason, cause}))

beforeEach(() => {
  storedCause = undefined
})

describe('AccountOnHoldNotice', () => {
  it('calls a provisional hold a hold', () => {
    renderNotice('under_review')
    expect(screen.getByText('Your account is on hold')).toBeTruthy()
  })

  it('says a rate limit is being looked at', () => {
    renderNotice('auto_rate_limit')
    expect(screen.getByText('Your account is on hold while we take a look')).toBeTruthy()
  })

  // A member held for a message mostly about looks must not be told they started too many conversations.
  it('names the one thing that tripped an automatic hold', () => {
    const {container} = renderNotice('auto_rate_limit', 'opener_looks')
    expect(container.textContent).toMatch(
      /more about the other person's looks than about what they wrote/,
    )
    expect(container.textContent).not.toMatch(/new conversations|nearly identical/)
  })

  it('reads the cause stored on the member when the caller has none', () => {
    storedCause = 'duplicate_opener'
    const {container} = renderNotice('auto_rate_limit')
    expect(container.textContent).toMatch(/nearly identical/)
    expect(container.textContent).not.toMatch(/new conversations|person's looks/)
  })

  it('does not say what a scam-pattern hold saw', () => {
    const {container} = renderNotice('auto_rate_limit', 'opener_review')
    expect(container.textContent).toMatch(/flagged by our automatic checks/)
    expect(container.textContent).not.toMatch(/scam/i)
  })

  // A signup from a listed VPN (a quiet hold): read only when the member tries to write.
  it('tells a signup under review that some new accounts are checked, and not why this one', () => {
    storedCause = 'signup_review'
    const {container} = renderNotice('under_review')
    expect(screen.getByText('Your account is being reviewed')).toBeTruthy()
    expect(container.textContent).toMatch(/We check some new accounts by hand/)
    expect(container.textContent).not.toMatch(/VPN|network|spam|scam/i)
  })

  // The inbox composer passes `auto_rate_limit` for every hold.
  it('says the same when the caller names the rate limit', () => {
    storedCause = 'signup_review'
    const {container} = renderNotice('auto_rate_limit')
    expect(container.textContent).toMatch(/We check some new accounts by hand/)
    expect(container.textContent).not.toMatch(/new conversations|automatic checks paused/)
  })

  // A moderator asked for a verified main photo (docs/photo-verification.md): the one hold the
  // member lifts alone, so it carries the way to do it and promises no review.
  it('tells a member asked to verify their photo how to lift the hold themselves', () => {
    storedCause = 'photo_verification'
    const {container} = renderNotice('under_review')
    expect(screen.getByText('Please verify your main photo')).toBeTruthy()
    expect(container.textContent).toMatch(/lifted as soon as your selfie matches/)
    expect(container.textContent).not.toMatch(/reviews every paused account|spam|scam/i)
    const button = screen.getByTestId('account-on-hold-verify-photo')
    expect(button.getAttribute('href')).toBe('/verify-photo')
    // The check is new: where to write when it gets it wrong.
    expect(container.textContent).toMatch(/This check is new and may get it wrong/)
    expect(container.querySelector('a[href="/contact"]')).toBeTruthy()
  })

  it('says the same when the caller names the rate limit', () => {
    storedCause = 'photo_verification'
    renderNotice('auto_rate_limit')
    expect(screen.getByText('Please verify your main photo')).toBeTruthy()
  })

  it('stays general when the cause is not known', () => {
    const {container} = renderNotice('auto_rate_limit')
    expect(container.textContent).toMatch(/Our automatic checks paused your account/)
  })

  // The stored cause belongs to an automatic hold; a moderator's own hold has its own text.
  it('ignores a stale cause on a hold a moderator placed', () => {
    storedCause = 'opener_looks'
    const {container} = renderNotice('under_review')
    expect(container.textContent).not.toMatch(/person's looks/)
  })

  // A hold placed by reports is stored as `under_review` with its own cause
  // (docs/automatic-moderation.md).
  it('says other members reported the account, without saying who or how many', () => {
    storedCause = 'reports'
    const {container} = renderNotice('under_review')
    expect(container.textContent).toMatch(/Other members reported your account/)
    expect(container.textContent).toMatch(/before anyone has judged them/)
    expect(container.textContent).not.toMatch(/\d+ (members|reports)/)
  })

  // Nobody is left to review it, and the copy must not promise otherwise or say what gave them away.
  it('calls a confirmed ban final, with no promise of a review', () => {
    const {container} = renderNotice('confirmed_abuse')
    expect(screen.getByText('This account has been closed')).toBeTruthy()
    expect(container.textContent).not.toMatch(/review|hours/i)
  })
})
