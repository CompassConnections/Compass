/** @jest-environment jsdom */
import * as Sentry from '@sentry/nextjs'
import {fireEvent, render, screen} from '@testing-library/react'
import {createElement} from 'react'
import {ErrorBoundary} from 'web/components/error-boundary'
import {formatBuildLabel} from 'web/lib/build-label'
import SentryExamplePage from 'web/pages/sentry-example-page'

// The error screen is the only report of a crash while a page is drawn: React hands the error to the
// boundary, so the browser never sees it as unhandled. It has to go through the Sentry the web starts
// (`@sentry/nextjs`, instrumentation-client.ts). From 2.0.0 to 2.2.0 it went through `@sentry/node`,
// which holds no client in the browser, and no such crash reached Sentry (docs/sentry.md §5).
jest.mock('@sentry/nextjs', () => ({
  captureException: jest.fn(),
  logger: {info: jest.fn()},
  diagnoseSdkConnectivity: jest.fn().mockResolvedValue(undefined),
}))
jest.mock('next/head', () => ({__esModule: true, default: () => null}))
jest.mock('web/components/game/whack-a-bug', () => ({__esModule: true, default: () => null}))
jest.mock('web/lib/util/webview', () => ({
  isNativeApp: () => true,
  nativePlatform: () => 'ios',
}))

function Crashes(): never {
  throw new Error("undefined is not an object (evaluating 'w.D[e].href')")
}

describe('ErrorBoundary', () => {
  let consoleError: jest.SpyInstance
  const builtAt = process.env.NEXT_PUBLIC_APP_VERSION
  beforeAll(() => {
    process.env.NEXT_PUBLIC_APP_VERSION = '2.2.0'
  })
  afterAll(() => {
    process.env.NEXT_PUBLIC_APP_VERSION = builtAt
  })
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
    // The build is on the screen itself, not folded with the error's details.
    const label = screen.getByTestId('error-build-label')
    expect(label.textContent).toBe('Compass 2.2.0 · iOS')
    expect(label.closest('details')).toBeNull()
    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [error, hint] = (Sentry.captureException as jest.Mock).mock.calls[0]
    expect((error as Error).message).toContain('w.D[e].href')
    expect(hint.contexts.react.componentStack).toContain('Crashes')
  })

  // The way to check the report from a real build: /sentry-example-page, "Crash While Rendering".
  it('is what the test page lands on when its render-crash button is pressed', () => {
    render(createElement(ErrorBoundary, null, createElement(SentryExamplePage)))
    expect(Sentry.captureException).not.toHaveBeenCalled()

    fireEvent.click(screen.getByText('Crash While Rendering'))

    expect(screen.getByText('Something went wrong')).toBeTruthy()
    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    const [error] = (Sentry.captureException as jest.Mock).mock.calls[0]
    expect((error as Error).name).toBe('SentryExampleRenderError')
  })

  it('draws what it wraps, and reports nothing, when nothing crashes', () => {
    render(createElement(ErrorBoundary, null, createElement('p', null, 'fine')))

    expect(screen.getByText('fine')).toBeTruthy()
    expect(Sentry.captureException).not.toHaveBeenCalled()
  })
})

describe('formatBuildLabel', () => {
  it('names the app by the version its bundle was built at, and its platform', () => {
    expect(formatBuildLabel({native: true, platform: 'ios', version: '2.2.0'})).toBe(
      'Compass 2.2.0 · iOS',
    )
    expect(formatBuildLabel({native: true, platform: 'android', version: '2.3.0'})).toBe(
      'Compass 2.3.0 · Android',
    )
  })

  it('names the website by its commit, which says more than a version it does not have', () => {
    expect(
      formatBuildLabel({
        native: false,
        platform: 'web',
        version: '2.3.0',
        sha: '32c14bc4aa11bb22cc33dd44ee55ff6600112233',
      }),
    ).toBe('Web · 32c14bc')
  })

  it('still says something when the build did not record its version or commit', () => {
    expect(formatBuildLabel({native: true, platform: 'ios'})).toBe('Compass · iOS')
    expect(formatBuildLabel({native: false})).toBe('Web')
  })
})
