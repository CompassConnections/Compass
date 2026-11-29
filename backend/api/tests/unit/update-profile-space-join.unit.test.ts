jest.mock('shared/spaces')
jest.mock('api/helpers/spaces')
jest.mock('shared/supabase/init')
jest.mock('shared/compatibility/compute-scores')
jest.mock('shared/profiles/parse-photos')
jest.mock('shared/supabase/users')
jest.mock('api/update-options')

import {AuthedUser} from 'api/helpers/endpoint'
import * as spaceHelpers from 'api/helpers/spaces'
import {updateProfileEndpoint} from 'api/update-profile'
import * as sharedSpaces from 'shared/spaces'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUsers from 'shared/supabase/users'

/**
 * Joining the Vegan space with the save that ticks vegan (`space_join`, docs/spaces.md §7.2). The
 * "Join" button under the diet field used to call `join-space` before the tick was saved, which the
 * server could only refuse.
 */
describe('updateProfile, joining the Vegan space with the save', () => {
  const auth = {uid: 'member1'} as AuthedUser
  const savedRow = {id: 1, user_id: 'member1', diet: ['vegan']}
  const tx = {none: jest.fn(), oneOrNone: jest.fn()}

  const save = (props: Record<string, unknown>) =>
    updateProfileEndpoint(props as any, auth, {} as any) as Promise<any>

  beforeEach(() => {
    jest.resetAllMocks()
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue({
      oneOrNone: jest.fn().mockResolvedValue({id: 1, user_id: 'member1'}),
      tx: (run: (t: typeof tx) => unknown) => run(tx),
    })
    ;(supabaseUsers.updateProfile as jest.Mock).mockResolvedValue(savedRow)
    ;(sharedSpaces.getSpaceMemberships as jest.Mock).mockResolvedValue([])
    ;(spaceHelpers.assertCanJoinSpace as jest.Mock).mockResolvedValue(undefined)
  })

  it('joins in the same transaction as the save, checking the rule on what was just saved', async () => {
    const result = await save({diet: ['vegan'], space_join: 'vegan'})

    expect(result.result).toEqual(savedRow)
    expect(spaceHelpers.assertCanJoinSpace).toBeCalledWith(tx, {
      userId: 'member1',
      space: 'vegan',
      paths: [],
    })
    expect(sharedSpaces.upsertSpaceMember).toBeCalledWith(tx, {
      userId: 'member1',
      space: 'vegan',
      source: 'invited',
    })
    // The flag is an instruction, not a column.
    expect(supabaseUsers.updateProfile).toBeCalledWith('member1', {diet: ['vegan']}, tx)
  })

  it('keeps the save and joins nothing when the member may not join', async () => {
    ;(spaceHelpers.assertCanJoinSpace as jest.Mock).mockRejectedValue(new Error('not vegan'))

    const result = await save({diet: ['vegetarian'], space_join: 'vegan'})

    expect(result.result).toEqual(savedRow)
    expect(sharedSpaces.upsertSpaceMember).not.toBeCalled()
  })

  it('does nothing for a member already in the space', async () => {
    ;(sharedSpaces.getSpaceMemberships as jest.Mock).mockResolvedValue([{space: 'vegan'}])

    await save({diet: ['vegan'], space_join: 'vegan'})

    expect(spaceHelpers.assertCanJoinSpace).not.toBeCalled()
    expect(sharedSpaces.upsertSpaceMember).not.toBeCalled()
  })

  it('joins nothing on an ordinary save', async () => {
    await save({diet: ['vegan']})

    expect(sharedSpaces.upsertSpaceMember).not.toBeCalled()
  })
})
