import {
  ELSEWHERE_CATEGORIES,
  ELSEWHERE_CATEGORY_OF_SPACE,
  ELSEWHERE_PLACES,
  elsewhereHref,
} from 'common/elsewhere'
import {uniq} from 'lodash'

// The list on /elsewhere is typed by hand (docs/elsewhere.md). This holds it to what the page and
// the translations rely on.
describe('ELSEWHERE_PLACES', () => {
  it('gives each place its own id, since the id is the translation key', () => {
    const ids = ELSEWHERE_PLACES.map((place) => place.id)
    expect(uniq(ids)).toEqual(ids)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/)
  })

  it('links over https, and nowhere twice', () => {
    const urls = ELSEWHERE_PLACES.map((place) => place.url)
    expect(uniq(urls)).toEqual(urls)
    for (const url of urls) expect(new URL(url).protocol).toBe('https:')
  })

  it('never links back to Compass: the page is about other places', () => {
    for (const {url} of ELSEWHERE_PLACES) expect(new URL(url).hostname).not.toMatch(/compassmeet/)
  })

  it('leaves no category empty', () => {
    for (const category of ELSEWHERE_CATEGORIES)
      expect(ELSEWHERE_PLACES.some((place) => place.category === category)).toBe(true)
  })

  it('describes every place, without an em dash and with its full stop', () => {
    for (const {description} of ELSEWHERE_PLACES) {
      expect(description.trim()).not.toBe('')
      expect(description).not.toContain('—')
      expect(description.endsWith('.')).toBe(true)
    }
  })

  it('does not say the same sentence under two places', () => {
    const descriptions = ELSEWHERE_PLACES.map((place) => place.description)
    expect(uniq(descriptions)).toEqual(descriptions)
  })
})

describe('elsewhereHref', () => {
  it('leads to the page from the general directory', () => {
    expect(elsewhereHref()).toBe('/elsewhere')
  })

  it("leads to a space's own category", () => {
    expect(elsewhereHref('vegan')).toBe('/elsewhere#vegan')
    expect(elsewhereHref('impact')).toBe('/elsewhere#long-profiles')
  })

  it('gives no link for a space with no places listed', () => {
    expect(elsewhereHref('covid-conscious')).toBeUndefined()
  })

  it('only sends a space to a category that exists', () => {
    for (const category of Object.values(ELSEWHERE_CATEGORY_OF_SPACE))
      expect(ELSEWHERE_CATEGORIES).toContain(category)
  })
})
