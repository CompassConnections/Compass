jest.mock('shared/supabase/init')

import {validateUsername} from 'api/validate-username'
import * as supabaseInit from 'shared/supabase/init'

describe('validateUsername', () => {
  let mockPg = {} as any
  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {one: jest.fn().mockResolvedValue(0)}
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })

  it('accepts a free username', async () => {
    await expect(validateUsername('ada_l')).resolves.toEqual({
      valid: true,
      suggestedUsername: 'ada_l',
    })
  })

  it('refuses a reserved name', async () => {
    const result = await validateUsername('twitch')
    expect(result).toMatchObject({valid: false, message: 'This username is reserved'})
    expect(mockPg.one).not.toHaveBeenCalled()
  })

  // "Twitch" got an account whose profile page then answered "Page not found", since the page
  // refuses reserved names without regard to case.
  it('refuses a reserved name in another casing, and suggests a free one', async () => {
    for (const name of ['Twitch', 'VEGAN', 'Help']) {
      const result = await validateUsername(name)
      expect(result).toMatchObject({valid: false, message: 'This username is reserved'})
      expect(result.suggestedUsername).toMatch(new RegExp(`^${name}.{4}$`))
    }
    expect(mockPg.one).not.toHaveBeenCalled()
  })

  it('refuses a username someone has', async () => {
    mockPg.one.mockResolvedValue(1)
    await expect(validateUsername('ada_l')).resolves.toMatchObject({
      valid: false,
      message: 'This username is already taken',
    })
  })
})
