import {defaultLocale, supportedLocales, toSupportedLocale} from 'common/constants'

describe('toSupportedLocale', () => {
  it('keeps a language the interface is offered in', () => {
    for (const locale of supportedLocales) expect(toSupportedLocale(locale)).toBe(locale)
  })

  // German was offered until 2026-12-19, and is still what some cookies, member records and
  // installed apps hold.
  it('reads a language that is no longer offered as English', () => {
    expect(supportedLocales).not.toContain('de')
    expect(toSupportedLocale('de')).toBe(defaultLocale)
  })

  it('reads a missing or unknown locale as English', () => {
    expect(toSupportedLocale(undefined)).toBe('en')
    expect(toSupportedLocale(null)).toBe('en')
    expect(toSupportedLocale('')).toBe('en')
    expect(toSupportedLocale('xx')).toBe('en')
  })
})
