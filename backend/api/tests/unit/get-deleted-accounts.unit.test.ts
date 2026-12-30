jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')

import {getDeletedAccounts} from 'api/get-deleted-accounts'
import {API} from 'common/api/schema'
import {DELETED_ACCOUNTS_PAGE_SIZE} from 'common/deletion'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'

// The list behind /admin/deleted-accounts (docs/account-deletion.md).
describe('getDeletedAccounts', () => {
  const auth = {uid: 'admin1'} as any
  const req = {} as any
  const pg = {manyOrNone: jest.fn(), one: jest.fn()}

  beforeEach(() => {
    jest.resetAllMocks()
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
    pg.manyOrNone.mockResolvedValue([])
    pg.one.mockResolvedValue({total: 0, last_30_days: 0})
  })

  it('refuses anyone who is not an administrator, before reading anything', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('Not an admin'))

    await expect(getDeletedAccounts({}, auth, req)).rejects.toThrow('Not an admin')
    expect(authHelpers.throwErrorIfNotAdmin).toHaveBeenCalledWith('admin1')
    expect(pg.manyOrNone).not.toHaveBeenCalled()
    expect(pg.one).not.toHaveBeenCalled()
  })

  it('returns the rows newest first with the counts, and times in milliseconds', async () => {
    const deleted = new Date('2026-12-20T10:00:00Z')
    const sent = new Date('2026-12-28T09:00:00Z')
    pg.manyOrNone.mockResolvedValue([
      {
        id: 'a',
        deleted_time: deleted,
        username: 'nora',
        reason_category: 'found_connection_on_compass',
        reason_details: ' We met in March. ',
        follow_up_requested: true,
        follow_up_sent_time: sent,
      },
      {
        id: 'b',
        deleted_time: deleted,
        username: null,
        reason_category: null,
        reason_details: '',
        follow_up_requested: false,
        follow_up_sent_time: null,
      },
    ])
    pg.one.mockResolvedValue({total: 12, last_30_days: 2})

    const result = await getDeletedAccounts({}, auth, req)

    expect(result).toEqual({
      accounts: [
        {
          id: 'a',
          deletedTime: deleted.valueOf(),
          username: 'nora',
          reasonCategory: 'found_connection_on_compass',
          reasonDetails: 'We met in March.',
          followUpRequested: true,
          followUpSentTime: sent.valueOf(),
        },
        {
          id: 'b',
          deletedTime: deleted.valueOf(),
          username: null,
          reasonCategory: null,
          reasonDetails: null,
          followUpRequested: false,
          followUpSentTime: null,
        },
      ],
      total: 12,
      last30Days: 2,
    })

    const [sql, params] = pg.manyOrNone.mock.calls[0]
    expect(sql).toContain('order by deleted_time desc')
    expect(params).toEqual({limit: DELETED_ACCOUNTS_PAGE_SIZE})
  })

  it('never selects the address kept for the follow-up email', async () => {
    await getDeletedAccounts({}, auth, req)

    const [sql] = pg.manyOrNone.mock.calls[0]
    // Only as a test of presence, never as a column of the answer.
    expect(sql.match(/follow_up_email/g)).toHaveLength(1)
    expect(sql).toContain('follow_up_email is not null')
  })

  it('asks for the number of rows the page wants, within bounds', async () => {
    await getDeletedAccounts({limit: 300}, auth, req)
    expect(pg.manyOrNone.mock.calls[0][1]).toEqual({limit: 300})

    const props = API['get-deleted-accounts'].props
    expect(props.safeParse({limit: 0}).success).toBe(false)
    expect(props.safeParse({limit: 1001}).success).toBe(false)
    expect(props.safeParse({limit: '200'}).success).toBe(true)
    expect(props.safeParse({username: 'nora'}).success).toBe(false)
  })
})
