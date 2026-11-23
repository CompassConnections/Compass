import {githubRepo} from 'common/constants'
import {resolveReleaseLink} from 'web/lib/util/release-links'

describe('resolveReleaseLink', () => {
  const blob = `${githubRepo}/blob/v1.20.0`

  it.each([
    ['docs/releases.md', `${blob}/docs/releases.md`],
    ['./docs/releases.md', `${blob}/docs/releases.md`],
    ['../docs/releases.md', `${blob}/docs/releases.md`],
    ['docs/first-messages.md#rules', `${blob}/docs/first-messages.md#rules`],
    ['CHANGELOG.md', `${blob}/CHANGELOG.md`],
    ['backend/api', `${blob}/backend/api`],
  ])('points the repo-relative link %s at GitHub', (href, expected) => {
    expect(resolveReleaseLink(href, 'v1.20.0')).toBe(expected)
  })

  it.each([
    ['https://example.com/a'],
    ['http://example.com'],
    ['//example.com/a'],
    ['mailto:hello@example.com'],
    ['/news'],
    ['#section'],
    [''],
  ])('leaves %s untouched', (href) => {
    expect(resolveReleaseLink(href, 'v1.20.0')).toBe(href)
  })
})
