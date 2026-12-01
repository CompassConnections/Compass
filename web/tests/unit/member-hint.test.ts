/**
 * The script that marks the page as probably a member's runs in `<head>`, before anything else and
 * outside the bundle: nothing type-checks it and a mistake in it is silent, the home page simply
 * flashes the visitor's page at members again. So it is run here as the string the document inlines.
 *
 * `testEnvironment` is `node`, so `document` and `localStorage` are stubbed by hand.
 */

import {MEMBER_HINT_CLASS, MEMBER_HINT_KEY, MEMBER_HINT_SCRIPT} from 'web/lib/member-hint'

function runInHead(storage: {getItem: (key: string) => string | null}) {
  const classes = new Set<string>()
  const document = {documentElement: {classList: {add: (c: string) => classes.add(c)}}}
  new Function('localStorage', 'document', MEMBER_HINT_SCRIPT)(storage, document)
  return classes
}

describe('the member hint script', () => {
  it('marks the page when a member was signed in at the last visit', () => {
    const classes = runInHead({getItem: (key) => (key === MEMBER_HINT_KEY ? '1' : null)})
    expect([...classes]).toEqual([MEMBER_HINT_CLASS])
  })

  it('leaves a visitor’s page alone', () => {
    expect(runInHead({getItem: () => null}).size).toBe(0)
  })

  it('does not throw where the browser denies site storage', () => {
    const denied = {
      getItem: () => {
        throw new Error('SecurityError')
      },
    }
    expect(runInHead(denied).size).toBe(0)
  })
})
