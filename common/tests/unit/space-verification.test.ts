import {isLinkedinUrl, isOwnVerificationFile, toLinkedinUrl} from 'common/space-verification'

// LinkedIn is the main way a verification request is checked (docs/spaces.md §5.2): the form asks
// for it first, and what is stored has to be a link the moderator can open.
describe('a LinkedIn address', () => {
  it('is kept as a link, with or without https://', () => {
    expect(toLinkedinUrl('https://www.linkedin.com/in/jane-doe')).toBe(
      'https://www.linkedin.com/in/jane-doe',
    )
    expect(toLinkedinUrl('  linkedin.com/in/jane-doe/  ')).toBe('https://linkedin.com/in/jane-doe/')
    expect(toLinkedinUrl('http://linkedin.com/in/jane')).toBe('https://linkedin.com/in/jane')
  })

  it('may be on a country subdomain', () => {
    expect(isLinkedinUrl('fr.linkedin.com/in/jeanne')).toBe(true)
    expect(isLinkedinUrl('https://uk.linkedin.com/in/jane')).toBe(true)
  })

  it('is not another site, a look-alike domain or a bare handle', () => {
    expect(toLinkedinUrl('https://example.org/in/jane')).toBeNull()
    expect(toLinkedinUrl('https://notlinkedin.com/in/jane')).toBeNull()
    expect(toLinkedinUrl('https://linkedin.com.example.org/in/jane')).toBeNull()
    expect(toLinkedinUrl('jane-doe')).toBeNull()
    expect(toLinkedinUrl('javascript:alert(1)//linkedin.com/in/jane')).toBeNull()
  })

  it('has to name a page', () => {
    expect(toLinkedinUrl('linkedin.com')).toBeNull()
    expect(toLinkedinUrl('https://www.linkedin.com/')).toBeNull()
    expect(toLinkedinUrl('')).toBeNull()
    expect(toLinkedinUrl(undefined)).toBeNull()
  })
})

describe('an evidence file', () => {
  it("is the member's own only directly inside their folder", () => {
    expect(isOwnVerificationFile('private-images/u1/verification/a.pdf', 'u1')).toBe(true)
    expect(isOwnVerificationFile('private-images/u2/verification/a.pdf', 'u1')).toBe(false)
    expect(isOwnVerificationFile('private-images/u1/verification/x/a.pdf', 'u1')).toBe(false)
  })
})
