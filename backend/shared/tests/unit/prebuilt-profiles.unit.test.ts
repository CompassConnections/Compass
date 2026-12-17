import {readPrebuiltProfileHash} from 'common/prebuilt-profiles'
import {newPrebuiltToken, prebuiltProfileUrl} from 'shared/prebuilt-profiles'

describe('prebuiltProfileUrl', () => {
  it('writes links the page can read', () => {
    const token = newPrebuiltToken()
    for (const kind of ['draft', 'delete'] as const) {
      const {hash, pathname} = new URL(prebuiltProfileUrl(kind, token))
      expect(pathname).toBe('/your-draft')
      expect(readPrebuiltProfileHash(hash)).toEqual({kind, token})
    }
    expect(readPrebuiltProfileHash('#draft=short')).toBeUndefined()
  })
})
