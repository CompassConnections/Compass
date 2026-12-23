import {
  browserUserAgents,
  chromeMajorVersion,
  chromeUserAgent,
  firefoxMajorVersion,
} from 'shared/browser-user-agent'

const at = (date: string) => new Date(`${date}T12:00:00Z`)

describe('the browser versions we claim', () => {
  it('are current on the day the hard-coded ones were found out', () => {
    // 23 December 2026: Google was refusing Chrome 120 and Firefox 121, and takes 130 and up.
    expect(chromeMajorVersion(at('2026-12-23'))).toBe(159)
    expect(firefoxMajorVersion(at('2026-12-23'))).toBe(158)
  })

  it('move on with the date, which a constant never did', () => {
    // A Chrome every two weeks and a Firefox every four.
    expect(chromeMajorVersion(at('2027-12-23')) - chromeMajorVersion(at('2026-12-23'))).toBe(26)
    expect(firefoxMajorVersion(at('2027-12-23')) - firefoxMajorVersion(at('2026-12-23'))).toBe(13)
  })

  it('stay one release behind, so that the version exists', () => {
    // Chrome 153 came out on 8 September 2026 and 154 two weeks later.
    expect(chromeMajorVersion(at('2026-09-23'))).toBe(153)
    expect(chromeMajorVersion(at('2026-10-07'))).toBe(154)
  })

  it('never go below the release they are counted from', () => {
    expect(chromeMajorVersion(at('2020-01-01'))).toBe(153)
    expect(firefoxMajorVersion(at('2020-01-01'))).toBe(146)
  })

  it('are written into every string a page is tried with', () => {
    const agents = browserUserAgents(at('2026-12-23'))
    expect(agents).toHaveLength(4)
    expect(agents.filter((agent) => agent.includes('Chrome/159.0.0.0'))).toHaveLength(3)
    expect(
      agents.filter((agent) => agent.includes('rv:158.0) Gecko/20100101 Firefox/158.0')),
    ).toHaveLength(1)
    expect(chromeUserAgent('linux', at('2026-12-23'))).toBe(
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
    )
  })
})
