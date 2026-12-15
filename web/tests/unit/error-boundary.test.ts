/** @jest-environment jsdom */
import * as Sentry from '@sentry/nextjs'
import {render, screen} from '@testing-library/react'
import {createElement} from 'react'
import {ErrorBoundary} from 'web/components/error-boundary'

// The error screen is the only report of a crash while a page is drawn: React hands the error to the
// boundary, so the browser never sees it as unhandled. It has to go through the Sentry the web starts
// (`@sentry/nextjs`, instrumentation-client.ts). From 2.0.0 to 2.2.0 it went through `@sentry/node`,
// which holds no client in the browser, and no such crash reached Sentry (docs/sentry.md §5).
jest.mock('@sentry/nextjs', () => ({captureException: jest.fn()}))
jest.mock('web/components/game/whack-a-bug', () => ({__esModule: true, default: () => null}))

function Crashes(): never {
  throw new Error("undefined is not an object (evaluating 'w.D[e].href')")
}

describe('ErrorBoundary', () => {
  let consoleError: jest.SpyInstance
  beforeEach(() => {
    jest.clearAllMocks()
    // React and the boundary both log the crash; that is expected here.
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => consoleError.mockRestore())

  it('reports a crash of what it wraps to the Sentry the web starts, and shows the error', () => {
    render(createElement(ErrorBoundary, null, createElement(Crashes)))

    expect(screen.getByText('Something went wrong')).toBeTruthy()
    expect(screen.getByText(/w\.D\[e\]\.href/)).toBeTruthy()
    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [error, hint] = (Sentry.captureException as jest.Mock).mock.calls[0]
    expect((error as Error).message).toContain('w.D[e].href')
    expect(hint.contexts.react.componentStack).toContain('Crashes')
  })

  it('draws what it wraps, and reports nothing, when nothing crashes', () => {
    render(createElement(ErrorBoundary, null, createElement('p', null, 'fine')))

    expect(screen.getByText('fine')).toBeTruthy()
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })
})
