jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')

import {createDonation} from 'api/create-donation'
import {updateDonation} from 'api/update-donation'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'

// Recording and completing gifts at /admin/donations: with or without a member, with the provider
// and the fee, never a fee above the gift, and admins only.
const row = (overrides: Record<string, unknown> = {}) => ({
  id: '7',
  user_id: null,
  name: null,
  username: null,
  avatar_url: null,
  amount_cents: 2500,
  fee_cents: 145,
  provider: 'paypal',
  donated_at: '2026-10-01T12:00:00Z',
  note: null,
  admin_id: 'admin',
  created_time: '2026-10-01T12:00:00Z',
  ...overrides,
})

describe('admin donations', () => {
  let tx: any
  const auth = {uid: 'admin'} as any

  beforeEach(() => {
    jest.resetAllMocks()
    tx = {oneOrNone: jest.fn(), one: jest.fn(), none: jest.fn()}
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue({
      tx: (fn: (t: any) => unknown) => fn(tx),
    })
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockResolvedValue(undefined)
  })

  describe('create-donation', () => {
    it('records a gift without an account, with its provider and fee in cents', async () => {
      tx.one.mockResolvedValueOnce({id: '7'}).mockResolvedValueOnce(row())

      const res: any = await createDonation(
        {amountUsd: 25, feeUsd: 1.45, provider: 'paypal'},
        auth,
        {} as any,
      )

      // No member to look up.
      expect(tx.oneOrNone).not.toHaveBeenCalled()
      const [sql, params] = tx.one.mock.calls[0]
      expect(sql).toContain('insert into donations (user_id, amount_cents, fee_cents, provider')
      expect(params).toMatchObject({
        userId: null,
        amountCents: 2500,
        feeCents: 145,
        provider: 'paypal',
      })
      // The admin read is a left join, so the guest row comes back.
      expect(tx.one.mock.calls[1][0]).toContain('left join users u on u.id = d.user_id')
      expect(res.donation).toMatchObject({userId: null, name: null, feeCents: 145})
    })

    it('records a member gift once the member exists, with no fee by default', async () => {
      tx.oneOrNone.mockResolvedValue({id: 'u1'})
      tx.one.mockResolvedValueOnce({id: '8'}).mockResolvedValueOnce(row({user_id: 'u1'}))

      await createDonation({userId: 'u1', amountUsd: 10}, auth, {} as any)

      expect(tx.one.mock.calls[0][1]).toMatchObject({userId: 'u1', feeCents: 0, provider: null})
    })

    it('refuses a fee larger than the gift', async () => {
      await expect(
        createDonation({amountUsd: 5, feeUsd: 6}, auth, {} as any),
      ).rejects.toMatchObject({code: 400})
      expect(tx.one).not.toHaveBeenCalled()
    })

    it('refuses an unknown member', async () => {
      tx.oneOrNone.mockResolvedValue(null)
      await expect(
        createDonation({userId: 'nobody', amountUsd: 5}, auth, {} as any),
      ).rejects.toMatchObject({code: 404})
    })

    it('is for admins only', async () => {
      ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('Forbidden'))
      await expect(
        createDonation({amountUsd: 5}, {uid: 'member'} as any, {} as any),
      ).rejects.toThrow('Forbidden')
      expect(tx.one).not.toHaveBeenCalled()
    })
  })

  describe('update-donation', () => {
    it('attaches a guest gift to a member and fills in provider and fee', async () => {
      tx.oneOrNone
        .mockResolvedValueOnce({amount_cents: 2500}) // the gift
        .mockResolvedValueOnce({id: 'u1'}) // the member
      tx.one.mockResolvedValue(row({user_id: 'u1', name: 'Ada', username: 'ada'}))

      const res: any = await updateDonation(
        {id: 7, userId: 'u1', feeUsd: 1.2, provider: 'open-collective'},
        auth,
        {} as any,
      )

      const [sql, params] = tx.none.mock.calls[0]
      expect(sql).toContain('update donations')
      expect(params).toMatchObject({
        id: 7,
        setUser: true,
        userId: 'u1',
        setProvider: true,
        provider: 'open-collective',
        feeCents: 120,
      })
      expect(res.donation.username).toBe('ada')
    })

    it('leaves alone what is not sent', async () => {
      tx.oneOrNone.mockResolvedValueOnce({amount_cents: 2500})
      tx.one.mockResolvedValue(row())

      await updateDonation({id: 7, feeUsd: 0.5}, auth, {} as any)

      expect(tx.none.mock.calls[0][1]).toMatchObject({setUser: false, setProvider: false})
    })

    it('refuses a fee larger than the gift', async () => {
      tx.oneOrNone.mockResolvedValueOnce({amount_cents: 500})
      await expect(updateDonation({id: 7, feeUsd: 5.01}, auth, {} as any)).rejects.toMatchObject({
        code: 400,
      })
      expect(tx.none).not.toHaveBeenCalled()
    })

    it('answers 404 for an unknown gift', async () => {
      tx.oneOrNone.mockResolvedValueOnce(null)
      await expect(updateDonation({id: 99, feeUsd: 0}, auth, {} as any)).rejects.toMatchObject({
        code: 404,
      })
    })

    it('is for admins only', async () => {
      ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('Forbidden'))
      await expect(updateDonation({id: 7}, {uid: 'member'} as any, {} as any)).rejects.toThrow(
        'Forbidden',
      )
      expect(tx.none).not.toHaveBeenCalled()
    })
  })
})
