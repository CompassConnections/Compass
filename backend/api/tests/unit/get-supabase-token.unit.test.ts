jest.mock('jsonwebtoken')

import {getSupabaseToken} from 'api/get-supabase-token'
import {AuthedUser} from 'api/helpers/endpoint'
import {ENV_CONFIG} from 'common/envs/constants'
import {sign} from 'jsonwebtoken'

describe.skip('getSupabaseToken (earlier draft)', () => {
  // const originalSupabaseJwtSecret = process.env.SUPABASE_JWT_SECRET
  // const originalInstanceId = constants.ENV_CONFIG.supabaseInstanceId
  // const originalProjectId = constants.ENV_CONFIG.firebaseConfig.projectId
  // describe('should', () => {
  //     beforeEach(() => {
  //         jest.resetAllMocks();
  //         process.env.SUPABASE_JWT_SECRET = 'test-jwt-secret-123';
  //         constants.ENV_CONFIG.supabaseInstanceId = 'test-instance-id';
  //         constants.ENV_CONFIG.firebaseConfig.projectId = 'test-project-id';
  //         (jsonWebtokenModules.sign as jest.Mock).mockReturnValue('fake-jwt-token-abc123');
  //     });
  //     afterEach(() => {
  //         if (originalSupabaseJwtSecret === undefined) {
  //             delete process.env.SUPABASE_JWT_SECRET;
  //         } else {
  //             process.env.SUPABASE_JWT_SECRET = originalSupabaseJwtSecret;
  //         }
  //         constants.ENV_CONFIG.supabaseInstanceId = originalInstanceId;
  //         constants.ENV_CONFIG.firebaseConfig.projectId = originalProjectId;
  //         jest.restoreAllMocks();
  //     });
  //     it('successfully generate a JTW token with correct parameters', async () => {
  //         const mockParams = {} as any;
  //         const mockAuth = {uid: '321'} as AuthedUser;
  //         const result = await getSupabaseToken(mockParams, mockAuth, mockParams)
  //         expect(result).toEqual({
  //             jwt: 'fake-jwt-token-abc123'
  //         })
  //     })
  // });
})

describe('getSupabaseToken', () => {
  const originalSecret = process.env.SUPABASE_JWT_SECRET
  const mockAuth = {uid: '321'} as AuthedUser
  const call = () => getSupabaseToken({} as any, mockAuth, {} as any)

  beforeEach(() => {
    process.env.SUPABASE_JWT_SECRET = 'test-jwt-secret-123'
    ;(sign as jest.Mock).mockReturnValue('fake-jwt-token-abc123')
  })

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.SUPABASE_JWT_SECRET
    else process.env.SUPABASE_JWT_SECRET = originalSecret
  })

  it('should sign a one-day token for the anon role, in the name of the caller', async () => {
    const result = await call()

    expect(result).toEqual({jwt: 'fake-jwt-token-abc123'})
    expect(sign).toHaveBeenCalledTimes(1)
    expect(sign).toHaveBeenCalledWith({role: 'anon'}, 'test-jwt-secret-123', {
      algorithm: 'HS256',
      expiresIn: '1d',
      audience: ENV_CONFIG.supabaseInstanceId,
      issuer: ENV_CONFIG.firebaseConfig.projectId,
      subject: '321',
    })
  })

  it('should refuse, and sign nothing, without the secret', async () => {
    delete process.env.SUPABASE_JWT_SECRET

    await expect(call()).rejects.toThrow('SUPABASE_JWT_SECRET')
    expect(sign).not.toHaveBeenCalled()
  })
})
