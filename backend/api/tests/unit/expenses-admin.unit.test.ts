jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')
jest.mock('shared/monitoring/log')

import {createExpense} from 'api/create-expense'
import {deleteExpense} from 'api/delete-expense'
import {getExpensesAdmin} from 'api/get-expenses-admin'
import {EUR_USD_RATE_URL, parseEurUsdRate} from 'api/helpers/eur-usd-rate'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'

// The expense half of the public accounts, entered at /admin/expenses. Admins only.
describe('admin expenses', () => {
  let pg: any
  // Never the real rate service: every test that reaches it says what it answers.
  let fetchSpy: jest.SpyInstance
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
    fetchSpy = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('No network in unit tests'))
  })

  afterEach(() => {
    fetchSpy.mockRestore()
  })

  const rateAnswer = (body: unknown, status = 200) =>
    ({ok: status >= 200 && status < 300, status, json: async () => body}) as Response

  // As the handler receives it, after the schema: `currency` has its default. `amountUsd` is the
  // amount's name a tab on the previous release still sends.
  const valid = {
    label: 'Cloud 1 month',
    category: 'api-hosting' as const,
    amountUsd: 20.75,
    currency: 'USD' as const,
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

  it('stores dollars as typed, without asking for a rate', async () => {
    pg.one.mockResolvedValue(row)

    await createExpense(
      {...valid, amountUsd: undefined, amount: 20.75, currency: 'USD', note: 'Invoice 7'},
      auth,
      {} as any,
    )

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(pg.one.mock.calls[0][1]).toMatchObject({amountCents: 2075, note: 'Invoice 7'})
  })

  it('needs the amount once, and `amountUsd` only in dollars', async () => {
    const {amountUsd: _, ...noAmount} = valid
    await expect(createExpense(noAmount, auth, {} as any)).rejects.toMatchObject({code: 400})
    await expect(
      createExpense({...valid, amount: 20.75, currency: 'USD'}, auth, {} as any),
    ).rejects.toMatchObject({code: 400})
    await expect(createExpense({...valid, currency: 'EUR'}, auth, {} as any)).rejects.toMatchObject(
      {code: 400},
    )
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(pg.one).not.toHaveBeenCalled()
  })

  it('converts euros at the latest ECB rate, to the cent, and notes the euros and the rate', async () => {
    fetchSpy.mockResolvedValue(
      rateAnswer({amount: 1.0, base: 'EUR', date: '2026-11-27', rates: {USD: 1.0957}}),
    )
    pg.one.mockResolvedValue({...row, amount_cents: 1370})
    const {amountUsd: _, ...rest} = valid

    const res: any = await createExpense(
      {...rest, amount: 12.5, currency: 'EUR', note: 'Invoice 7'},
      auth,
      {} as any,
    )

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]
    // Only the two currencies go out, and the request cannot hang.
    expect(url).toBe('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD')
    expect(url).toBe(EUR_USD_RATE_URL)
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(pg.one.mock.calls[0][1]).toMatchObject({
      amountCents: 1370, // 12.50 × 1.0957 = 13.69625
      note: 'Invoice 7. Entered as 12.50 EUR at 1.0957 USD per EUR (ECB, 2026-11-27)',
    })
    expect(res.expense.amountCents).toBe(1370)
  })

  it('saves nothing when the rate cannot be had, and says what to do', async () => {
    const {amountUsd: _, ...rest} = valid
    const eur = {...rest, amount: 12, currency: 'EUR' as const}
    const failures = [
      () => fetchSpy.mockRejectedValue(new Error('timeout')),
      () => fetchSpy.mockResolvedValue(rateAnswer({message: 'Bad gateway'}, 502)),
      () => fetchSpy.mockResolvedValue(rateAnswer({base: 'EUR', date: '2026-11-27', rates: {}})),
      () =>
        fetchSpy.mockResolvedValue(
          rateAnswer({base: 'EUR', date: '2026-11-27', rates: {USD: 'one'}}),
        ),
      () =>
        fetchSpy.mockResolvedValue(rateAnswer({base: 'EUR', date: '2026-11-27', rates: {USD: 0}})),
      () =>
        fetchSpy.mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => {
            throw new SyntaxError('Unexpected token <')
          },
        } as unknown as Response),
    ]
    for (const fail of failures) {
      fail()
      await expect(createExpense(eur, auth, {} as any)).rejects.toMatchObject({
        code: 503,
        message: expect.stringMatching(/not saved.*Try again.*enter the amount in dollars/),
      })
    }
    expect(pg.one).not.toHaveBeenCalled()
  })

  it('reads only an answer for one euro in dollars', () => {
    const ok = {amount: 1.0, base: 'EUR', date: '2026-11-27', rates: {USD: 1.0957}}
    expect(parseEurUsdRate(ok)).toEqual({usdPerEur: 1.0957, date: '2026-11-27'})
    expect(parseEurUsdRate({...ok, base: 'USD'})).toBeNull()
    expect(parseEurUsdRate({...ok, amount: 10})).toBeNull()
    expect(parseEurUsdRate({...ok, date: 'yesterday'})).toBeNull()
    expect(parseEurUsdRate({...ok, rates: {USD: -1}})).toBeNull()
    expect(parseEurUsdRate({...ok, rates: {USD: Infinity}})).toBeNull()
    expect(parseEurUsdRate({...ok, rates: {GBP: 0.83}})).toBeNull()
    expect(parseEurUsdRate(null)).toBeNull()
    expect(parseEurUsdRate('1.0957')).toBeNull()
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
