/**
 * The theme script runs in `<head>` as a string, outside the bundle: nothing type-checks it, and a
 * mistake in it is a flash of the light page. So it is run here as the string the document inlines.
 *
 * `testEnvironment` is `node`, so the browser's globals are stubbed by hand.
 */

import {INIT_THEME_SCRIPT} from 'web/lib/init-theme'

function runInHead(options: {
  stored?: Record<string, string>
  systemDark?: boolean
  denied?: boolean
}) {
  const {stored = {}, systemDark = false, denied} = options
  const classes = new Set<string>()
  const styles: Record<string, string> = {}
  const localStorage = {
    getItem: (key: string) => {
      if (denied) throw new Error('SecurityError')
      return stored[key] ?? null
    },
  }
  const window = {matchMedia: () => ({matches: systemDark})}
  const document = {
    documentElement: {
      classList: {add: (c: string) => classes.add(c)},
      style: {setProperty: (key: string, value: string) => (styles[key] = value)},
    },
  }
  new Function('localStorage', 'window', 'document', INIT_THEME_SCRIPT)(
    localStorage,
    window,
    document,
  )
  return {dark: classes.has('dark'), font: styles['--font-main']}
}

describe('the theme script', () => {
  it('follows the system when no theme was chosen', () => {
    expect(runInHead({systemDark: true}).dark).toBe(true)
    expect(runInHead({systemDark: false}).dark).toBe(false)
  })

  it('puts the chosen theme before the system one, in both stored shapes', () => {
    expect(runInHead({stored: {theme: '"dark"'}}).dark).toBe(true)
    expect(runInHead({stored: {theme: '{"value":"light"}'}, systemDark: true}).dark).toBe(false)
  })

  it('sets the chosen font', () => {
    expect(runInHead({stored: {'font-preference': '"classic-serif"'}}).font).toMatch(/^Georgia/)
  })

  it('falls back to the defaults where the browser denies site storage', () => {
    const {dark, font} = runInHead({denied: true, systemDark: true})
    expect(dark).toBe(true)
    expect(font).toMatch(/Atkinson/)
  })
})
