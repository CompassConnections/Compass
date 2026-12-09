jest.mock('shared/supabase/init')
jest.mock('shared/spaces')

import {AuthedUser} from 'api/helpers/endpoint'
import {updateSpaceSettings} from 'api/update-space-settings'
import * as spaces from 'shared/spaces'
import * as supabaseInit from 'shared/supabase/init'

const auth = {uid: 'member1'} as AuthedUser

/** A database where the update touches `rowCount` rows: one for a member of the space, none otherwise. */
const mockDatabase = (rowCount: number) => {
  const pg = {result: jest.fn().mockResolvedValue({rowCount})}
  ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
  return pg
}

// "Only verified members can write to me first" (docs/spaces.md §5.3). The rule itself is covered
// against real Postgres in tests/integration/spaces.integration.test.ts.
describe('updateSpaceSettings', () => {
  beforeEach(() => jest.resetAllMocks())

  it("turns the setting on for the caller's own active membership, and returns it", async () => {
    const pg = mockDatabase(1)
    const membership = {space: 'impact', verifiedSendersOnly: true}
    ;(spaces.getSpaceMemberships as jest.Mock).mockResolvedValue([membership])

    await expect(
      updateSpaceSettings({space: 'impact', verifiedSendersOnly: true}, auth, {} as any),
    ).resolves.toEqual({membership})

    const [sql, values] = pg.result.mock.calls[0]
    expect(sql).toContain('removed_until is null')
    expect(values).toEqual({userId: 'member1', space: 'impact', verifiedSendersOnly: true})
  })

  it('is refused in a space that does not verify, before anything is written', async () => {
    const pg = mockDatabase(1)

    await expect(
      updateSpaceSettings({space: 'vegan', verifiedSendersOnly: true}, auth, {} as any),
    ).rejects.toMatchObject({code: 400})
    expect(pg.result).not.toHaveBeenCalled()
  })

  it('is refused to someone who is not in the space', async () => {
    mockDatabase(0)

    await expect(
      updateSpaceSettings({space: 'impact', verifiedSendersOnly: true}, auth, {} as any),
    ).rejects.toMatchObject({code: 403})
  })
})
