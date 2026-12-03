jest.mock('shared/supabase/init')
jest.mock('shared/monitoring/log')

import {checkDatabaseLiveness, livenessProbe} from 'api/helpers/liveness'
import * as supabaseInit from 'shared/supabase/init'

const mockResponse = () => {
  const res: any = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

describe('liveness probe', () => {
  beforeEach(() => {
    jest.resetAllMocks()
  })

  it('answers 200 when the database answers', async () => {
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue({
      one: jest.fn().mockResolvedValue({'?column?': 1}),
    })
    const res = mockResponse()

    await livenessProbe({} as any, res)

    expect(res.status).toHaveBeenCalledWith(200)
  })

  it('answers 503 when connecting to the database fails', async () => {
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue({
      one: jest.fn().mockRejectedValue(new Error('connect ETIMEDOUT')),
    })
    const res = mockResponse()

    await livenessProbe({} as any, res)

    expect(res.status).toHaveBeenCalledWith(503)
  })

  it('gives up on a database that never answers instead of hanging with it', async () => {
    const pg = {one: jest.fn().mockReturnValue(new Promise(() => {}))} as any

    await expect(checkDatabaseLiveness(pg, 20)).rejects.toThrow('did not answer within 20 ms')
  })
})
