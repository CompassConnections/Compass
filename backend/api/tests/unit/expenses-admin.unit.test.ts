jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')

import {createExpense} from 'api/create-expense'
import {deleteExpense} from 'api/delete-expense'
import {getExpensesAdmin} from 'api/get-expenses-admin'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'

// The expense half of the public accounts, entered at /admin/expenses. Admins only.
describe('admin expenses', () => {
  let pg: any
  const auth = {uid: 'admin'} as any

  const row = {
    id: '3',
    spent_on: '2026-09-01',
    label: 'Cloud 1 month',
    category: 'api-hosting',
    amount_cents: 2075,
    note: null,
    admin_id: 'admin',
    created_time: '2026-09-02T10:00:00Z',
  }

  beforeEach(() => {
    jest.resetAllMocks()
    pg = {one: jest.fn(), manyOrNone: jest.fn(), result: jest.fn()}
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockResolvedValue(undefined)
  })

  const valid = {
    label: 'Cloud 1 month',
    category: 'api-hosting' as const,
    amountUsd: 20.75,
    spentOn: '2026-09-01',
  }

  it('records an expense in cents, on the day as typed, and returns it', async () => {
    pg.one.mockResolvedValue(row)

    const res: any = await createExpense(valid, auth, {} as any)

    const [sql, params] = pg.one.mock.calls[0]
    expect(sql).toContain('insert into expenses')
    expect(sql).toContain('returning')
    expect(params).toMatchObject({spentOn: '2026-09-01', amountCents: 2075, adminId: 'admin'})
    expect(res.expense).toEqual({
      id: 3,
      date: '2026-09-01',
      label: 'Cloud 1 month',
      category: 'api-hosting',
      amountCents: 2075,
      note: null,
      adminId: 'admin',
      createdTime: '2026-09-02T10:00:00.000Z',
    })
  })

  it('refuses a day that is not on the calendar, or in the future', async () => {
    await expect(
      createExpense({...valid, spentOn: '2026-02-30'}, auth, {} as any),
    ).rejects.toMatchObject({code: 400})
    await expect(
      createExpense({...valid, spentOn: '2999-01-01'}, auth, {} as any),
    ).rejects.toMatchObject({code: 400})
    expect(pg.one).not.toHaveBeenCalled()
  })

  it('lists every expense newest first, the day as text', async () => {
    pg.manyOrNone.mockResolvedValue([row])
    const res: any = await getExpensesAdmin({}, auth, {} as any)
    expect(pg.manyOrNone.mock.calls[0][0]).toContain('spent_on::text as spent_on')
    expect(pg.manyOrNone.mock.calls[0][0]).toContain('order by spent_on desc')
    expect(res.expenses[0].date).toBe('2026-09-01')
  })

  it('deletes one, and answers 404 for an unknown id', async () => {
    pg.result.mockResolvedValueOnce(1).mockResolvedValueOnce(0)
    await expect(deleteExpense({id: 3}, auth, {} as any)).resolves.toEqual({success: true})
    await expect(deleteExpense({id: 4}, auth, {} as any)).rejects.toMatchObject({code: 404})
  })

  it('is for admins only, every one of them', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('Forbidden'))
    const member = {uid: 'member'} as any
    await expect(createExpense(valid, member, {} as any)).rejects.toThrow('Forbidden')
    await expect(deleteExpense({id: 3}, member, {} as any)).rejects.toThrow('Forbidden')
    await expect(getExpensesAdmin({}, member, {} as any)).rejects.toThrow('Forbidden')
    expect(pg.one).not.toHaveBeenCalled()
    expect(pg.result).not.toHaveBeenCalled()
    expect(pg.manyOrNone).not.toHaveBeenCalled()
  })
})
