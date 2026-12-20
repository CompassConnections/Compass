// How `get-profile` attaches a member's reply figures (docs/first-messages.md, "Reply statistics").
// The SQL itself is covered against real Postgres in
// tests/integration/first-message-replies.integration.test.ts; here the counts are stubbed and what is
// tested is who gets what.
let mockReachable = true
// Nobody in these tests asks for first messages from verified photos only
// (docs/photo-verification.md §5.2); the rule has its own integration test.
jest.mock('shared/photo-verification/senders', () => ({
  verifiedPhotoSendersOnlyAmong: async () => [],
}))
jest.mock('shared/spaces', () => ({
  canReachUsers: async () => mockReachable,
  verifiedSendersOnlyAmong: async () => [],
  getProfileSpaces: async () => ({}),
  getSpaceMemberships: async () => [],
}))
jest.mock('shared/supabase/init')
jest.mock('api/helpers/blocks')
jest.mock('api/helpers/first-message-replies')
jest.mock('api/helpers/profile-visibility')

import {getProfileHandler, getUserAndProfile} from 'api/get-user-and-profile'
import * as blocks from 'api/helpers/blocks'
import * as replies from 'api/helpers/first-message-replies'
import * as visibility from 'api/helpers/profile-visibility'
import * as supabaseInit from 'shared/supabase/init'

const OWNER = 'owner-id'
const READER = 'reader-id'

const user = {id: OWNER, username: 'owner', name: 'Owner', data: {}}
const profileRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  user_id: OWNER,
  visibility: 'member',
  disabled: false,
  bio: 'Bio',
  ...overrides,
})

const counts = (received: number, replied: number, medianReplyMs: number | null = null) =>
  (replies.getFirstMessageReplyCounts as jest.Mock).mockResolvedValue({
    received,
    replied,
    medianReplyMs,
  })

describe('reply stats on get-profile', () => {
  let mockPg: any

  beforeEach(() => {
    jest.resetAllMocks()
    mockReachable = true
    mockPg = {oneOrNone: jest.fn(), any: jest.fn().mockResolvedValue([])}
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
    ;(blocks.isBlockedBetween as jest.Mock).mockResolvedValue(false)
    ;(visibility.getProfileViewer as jest.Mock).mockImplementation(
      async (viewerId: string | undefined, ownerId: string) => ({
        id: viewerId,
        isOwner: viewerId === ownerId,
        isAdmin: false,
        isConnected: false,
      }),
    )
    mockPg.oneOrNone.mockResolvedValueOnce(user).mockResolvedValueOnce(profileRow())
  })

  const read = (viewerId: string | undefined, opts = {withReplyStats: true}, viewAs?: any) =>
    getUserAndProfile('owner', viewerId, viewAs, opts)

  it('is not computed unless asked for', async () => {
    counts(10, 8, 3600_000)
    const result: any = await getProfileHandler(
      {username: 'owner'},
      {uid: READER} as any,
      {} as any,
    )
    expect(result.profile).not.toHaveProperty('reply_stats')
    expect(replies.getFirstMessageReplyCounts).not.toHaveBeenCalled()
  })

  it('passes withReplyStats through the handler', async () => {
    counts(6, 4, 2 * 86_400_000)
    const result: any = await getProfileHandler(
      {username: 'owner', withReplyStats: true},
      {uid: READER} as any,
      {} as any,
    )
    expect(result.profile?.reply_stats).toEqual({replyRate: 67, medianReplyMs: 2 * 86_400_000})
    expect(replies.getFirstMessageReplyCounts).toHaveBeenCalledWith(mockPg, OWNER)
  })

  it('gives another member the percentage and median only, never the counts', async () => {
    counts(6, 4, 5000)
    const result = await read(READER)
    expect(result?.profile).toMatchObject({reply_stats: {replyRate: 67, medianReplyMs: 5000}})
    expect((result?.profile as any).reply_stats).not.toHaveProperty('own')
    expect(JSON.stringify(result)).not.toMatch(/"received"|"replied"/)
  })

  it('sends null to another member under the minimum', async () => {
    counts(4, 4, 1000)
    const result = await read(READER)
    expect((result?.profile as any).reply_stats).toBeNull()
  })

  it('gives the owner their own counts, under the minimum too', async () => {
    counts(2, 1, null)
    const result = await read(OWNER)
    expect((result?.profile as any).reply_stats).toEqual({
      replyRate: null,
      medianReplyMs: null,
      own: {received: 2, replied: 1},
    })
  })

  it('gives nothing to a reader with a block between them and the member', async () => {
    counts(10, 10, 1000)
    ;(blocks.isBlockedBetween as jest.Mock).mockResolvedValue(true)
    const result = await read(READER)
    expect(result?.profile).not.toHaveProperty('reply_stats')
    expect(replies.getFirstMessageReplyCounts).not.toHaveBeenCalled()
  })

  it('gives nothing to a signed-out reader of a members-only profile', async () => {
    counts(10, 10, 1000)
    const result = await read(undefined)
    expect(result?.profile).not.toHaveProperty('reply_stats')
    expect(replies.getFirstMessageReplyCounts).not.toHaveBeenCalled()
  })

  it('gives nothing to a signed-out reader of a public profile either', async () => {
    mockPg.oneOrNone.mockReset()
    mockPg.oneOrNone
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(profileRow({visibility: 'public'}))
    counts(10, 10, 1000)
    const result = await read(undefined)
    expect(result?.profile).not.toHaveProperty('reply_stats')
  })

  it('gives nothing on a paused profile', async () => {
    mockPg.oneOrNone.mockReset()
    mockPg.oneOrNone.mockResolvedValueOnce(user).mockResolvedValueOnce(profileRow({disabled: true}))
    counts(10, 10, 1000)
    const result = await read(READER)
    expect(result?.profile).not.toHaveProperty('reply_stats')
  })

  it('gives nothing where the reader cannot write to the member', async () => {
    mockReachable = false
    counts(10, 10, 1000)
    const result = await read(READER)
    expect(result?.profile).not.toHaveProperty('reply_stats')
  })

  it("previews the owner's profile as a member sees it, and as a visitor without it", async () => {
    counts(6, 4, 5000)
    const asMember = await read(OWNER, {withReplyStats: true}, 'member')
    expect((asMember?.profile as any).reply_stats).toEqual({replyRate: 67, medianReplyMs: 5000})

    mockPg.oneOrNone
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(profileRow({visibility: 'public'}))
    const asVisitor = await read(OWNER, {withReplyStats: true}, 'public')
    expect(asVisitor?.profile).not.toHaveProperty('reply_stats')
  })
})
