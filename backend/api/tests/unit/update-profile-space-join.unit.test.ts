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

  // docs/covid-conscious-space.md §4, §6: the Covid-conscious tick opens and closes its space the
  // way vegan in the diet does the Vegan space.
  describe('and the Covid-conscious space', () => {
    it('joins it with the save that ticks covid-conscious', async () => {
      await save({covid_conscious: true, space_join: 'covid-conscious'})

      expect(sharedSpaces.upsertSpaceMember).toBeCalledWith(tx, {
        userId: 'member1',
        space: 'covid-conscious',
        source: 'invited',
      })
      expect(supabaseUsers.updateProfile).toBeCalledWith('member1', {covid_conscious: true}, tx)
    })

    it('joins both spaces when one save ticks both answers', async () => {
      await save({
        diet: ['vegan'],
        covid_conscious: true,
        space_join: ['vegan', 'covid-conscious'],
      })

      expect(
        (sharedSpaces.upsertSpaceMember as jest.Mock).mock.calls.map((c) => c[1].space),
      ).toEqual(['vegan', 'covid-conscious'])
    })

    it('leaves it with the save that unticks covid-conscious, and only that space', async () => {
      ;(sharedSpaces.getSpaceMemberships as jest.Mock).mockResolvedValue([
        {space: 'vegan'},
        {space: 'covid-conscious'},
      ])
      ;(sharedSpaces.removeSpaceMember as jest.Mock).mockResolvedValue(true)
      tx.oneOrNone.mockResolvedValue(savedRow)

      await save({covid_conscious: null})

      expect(sharedSpaces.removeSpaceMember).toBeCalledTimes(1)
      expect(sharedSpaces.removeSpaceMember).toBeCalledWith(tx, {
        userId: 'member1',
        space: 'covid-conscious',
        exit: undefined,
      })
    })

    it('leaves nothing on a save that does not write the tick', async () => {
      ;(sharedSpaces.getSpaceMemberships as jest.Mock).mockResolvedValue([
        {space: 'covid-conscious'},
      ])

      await save({headline: 'Hello'})

      expect(sharedSpaces.removeSpaceMember).not.toBeCalled()
    })

    it('asks what happens next when a space-only member unticks out of their last space', async () => {
      ;(sharedSpaces.getSpaceMemberships as jest.Mock).mockResolvedValue([
        {space: 'covid-conscious'},
      ])
      ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue({
        oneOrNone: jest
          .fn()
          .mockResolvedValue({id: 1, user_id: 'member1', discoverable_outside_spaces: false}),
        tx: (run: (t: typeof tx) => unknown) => run(tx),
      })

      await expect(save({covid_conscious: false})).rejects.toThrow(
        'Choose what happens to your profile when you leave the Covid-conscious space',
      )
      expect(supabaseUsers.updateProfile).not.toBeCalled()
    })
  })
})
