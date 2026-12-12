jest.mock('common/envs/constants', () => ({isAdminId: (id: string) => id === 'admin'}))

import {
  mayScopeToSpace,
  mayUseCompatibilityOf,
  scopeSearchToSearcher,
} from 'api/helpers/search-scope'

describe('search scope', () => {
  it('lets a member search only the spaces they are in', () => {
    expect(mayScopeToSpace('me', undefined, [])).toBe(true)
    expect(mayScopeToSpace('me', 'vegan', ['vegan'])).toBe(true)
    expect(mayScopeToSpace('me', 'impact', ['vegan'])).toBe(false)
    expect(mayScopeToSpace('admin', 'impact', [])).toBe(true)
  })

  it("keeps another member's compatibility scores for admins", () => {
    expect(mayUseCompatibilityOf('me', undefined)).toBe(true)
    expect(mayUseCompatibilityOf('me', 'me')).toBe(true)
    expect(mayUseCompatibilityOf('me', 'someone-else')).toBe(false)
    expect(mayUseCompatibilityOf('admin', 'someone-else')).toBe(true)
  })

  it('drops the space and its Verified filter for a searcher outside the space', () => {
    expect(
      scopeSearchToSearcher({genders: ['female'], space: 'impact', verified_only: true}, 'me', [
        'vegan',
      ]),
    ).toEqual({genders: ['female']})
  })

  it('drops "include people open to precautions" with the Covid-conscious space', () => {
    const props = {space: 'covid-conscious', include_covid_open: true}
    expect(scopeSearchToSearcher(props, 'me', ['vegan'])).toEqual({})
    expect(scopeSearchToSearcher(props, 'me', ['covid-conscious'])).toEqual(props)
  })

  it('leaves an allowed search as it was', () => {
    const props = {space: 'impact', verified_only: true, compatibleWithUserId: 'me'}
    expect(scopeSearchToSearcher(props, 'me', ['impact'])).toEqual(props)
  })

  it("drops someone else's compatibility scores and does not touch the input", () => {
    const props = {genders: ['male'], compatibleWithUserId: 'someone-else'}
    expect(scopeSearchToSearcher(props, 'me', [])).toEqual({genders: ['male']})
    expect(props.compatibleWithUserId).toBe('someone-else')
  })
})
