// "Cannot contact again", one way (docs/closed-conversations.md): while A has closed a 1:1
// conversation with B, B cannot reach A by any write that reaches or notifies A. The guard itself
// (`closedOnBy`), then each handler it was added to. Channel creation is covered in
// create-private-user-message-channel.unit.test.ts, posting into the closed channel in
// closed-conversations.unit.test.ts.
jest.mock('shared/supabase/init')
jest.mock('shared/utils')
jest.mock('shared/create-profile-notification')
jest.mock('shared/supabase/notifications')
jest.mock('shared/websockets/helpers')
jest.mock('email/functions/helpers')
jest.mock('api/helpers/comment')
jest.mock('api/has-free-like')
jest.mock('api/helpers/blocks', () => ({
  ...jest.requireActual('api/helpers/blocks'),
  assertCanInteract: jest.fn(),
  assertCanReach: jest.fn(),
  assertNotBlocked: jest.fn(),
  assertNotClosedOn: jest.fn(),
}))

import {createComment} from 'api/create-comment'
import {createVoteComment} from 'api/create-vote-comment'
import * as blocks from 'api/helpers/blocks'
import * as comment from 'api/helpers/comment'
import {AuthedUser} from 'api/helpers/endpoint'
import {likeProfile} from 'api/like-profile'
import {requestProfileAccess} from 'api/request-profile-access'
import {setProfileAccess} from 'api/set-profile-access'
import {shipProfiles} from 'api/ship-profiles'
import {starProfile} from 'api/star-profile'
import {updateConnectionInterests} from 'api/update-connection-interests'
import {APIErrors} from 'common/api/utils'
import {CLOSED_CONTACT_CODE, CLOSED_CONTACT_MESSAGE} from 'common/closed-conversations'
import {sqlMatch} from 'common/test-utils'
import * as supabaseInit from 'shared/supabase/init'
import * as sharedUtils from 'shared/utils'

const ME = 'b'
const CLOSER = 'a'
const auth = {uid: ME} as AuthedUser
const req = {} as any

let mockPg: any
const closedError = () =>
  APIErrors.forbidden(CLOSED_CONTACT_MESSAGE, {context: CLOSED_CONTACT_CODE})

beforeEach(() => {
  jest.resetAllMocks()
  mockPg = {
    one: jest.fn(),
    oneOrNone: jest.fn().mockResolvedValue(null),
    none: jest.fn(),
    map: jest.fn(),
    manyOrNone: jest.fn().mockResolvedValue([]),
    query: jest.fn(),
  }
  ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  ;(blocks.assertNotClosedOn as jest.Mock).mockRejectedValue(closedError())
})

describe('closedOnBy', () => {
  const {closedOnBy, assertNotClosedOn} = jest.requireActual('api/helpers/blocks')

  it('asks for 1:1 conversations with the caller that the other member left', async () => {
    mockPg.map.mockResolvedValue([CLOSER])
    await expect(closedOnBy(ME, [CLOSER, 'c'])).resolves.toEqual([CLOSER])
    const [sql, params] = mockPg.map.mock.calls[0]
    expect(params).toEqual([ME, [CLOSER, 'c']])
    expect(sql).toEqual(sqlMatch(`closer.status = 'left'`))
    expect(sql).toEqual(sqlMatch('me.channel_id = closer.channel_id and me.user_id = $1'))
    expect(sql).toEqual(sqlMatch('where m.channel_id = closer.channel_id) = 2'))
  })

  it('never asks about the caller themselves', async () => {
    await expect(closedOnBy(ME, [ME])).resolves.toEqual([])
    expect(mockPg.map).not.toBeCalled()
  })

  it('refuses with a readable sentence and a code', async () => {
    mockPg.map.mockResolvedValue([CLOSER])
    const error = await assertNotClosedOn(ME, [CLOSER]).catch((e: unknown) => e)
    expect(error.code).toBe(403)
    expect(error.message).toBe(CLOSED_CONTACT_MESSAGE)
    expect(error.details).toEqual({context: CLOSED_CONTACT_CODE})

    mockPg.map.mockResolvedValue([])
    await expect(assertNotClosedOn(ME, [CLOSER])).resolves.toBeUndefined()
  })
})

describe('each write that reaches the closer is refused', () => {
  const expectRefused = async (p: Promise<unknown>, otherIds: string[]) => {
    await expect(p).rejects.toThrow(CLOSED_CONTACT_MESSAGE)
    expect(blocks.assertNotClosedOn).toBeCalledWith(ME, otherIds)
  }

  it('a like', async () => {
    await expectRefused(likeProfile({targetUserId: CLOSER}, auth, req), [CLOSER])
  })

  it('taking a like back is still allowed', async () => {
    await likeProfile({targetUserId: CLOSER, remove: true}, auth, req)
    expect(blocks.assertNotClosedOn).not.toBeCalled()
  })

  it('a ship naming them', async () => {
    await expectRefused(shipProfiles({targetUserId1: CLOSER, targetUserId2: 'c'}, auth, req), [
      CLOSER,
      'c',
    ])
  })

  it('a declared interest', async () => {
    await expectRefused(
      updateConnectionInterests(
        {targetUserId: CLOSER, connectionType: 'relationship', seeking: true},
        auth,
        req,
      ),
      [CLOSER],
    )
  })

  it('an access request to them', async () => {
    await expectRefused(requestProfileAccess({userId: CLOSER}, auth, req), [CLOSER])
  })

  it('adding them to your circle, while removing stays open', async () => {
    ;(sharedUtils.getUser as jest.Mock).mockResolvedValue({id: CLOSER})
    await expectRefused(setProfileAccess({userId: CLOSER, action: 'approve'}, auth, req), [CLOSER])

    jest.clearAllMocks()
    await setProfileAccess({userId: CLOSER, action: 'revoke'}, auth, req)
    expect(blocks.assertNotClosedOn).not.toBeCalled()
  })

  it('an endorsement on their profile', async () => {
    ;(comment.validateCommentAuthor as jest.Mock).mockResolvedValue({
      creator: {id: ME},
      content: {},
    })
    mockPg.oneOrNone.mockResolvedValue({comments_enabled: true})
    await expectRefused(createComment({userId: CLOSER, content: {}}, auth, req), [CLOSER])
    expect(mockPg.one).not.toBeCalled()
  })

  it('a reply aimed at their comment on a proposal', async () => {
    ;(comment.validateCommentAuthor as jest.Mock).mockResolvedValue({
      creator: {id: ME},
      content: {type: 'doc', content: []},
    })
    mockPg.oneOrNone
      .mockResolvedValueOnce({id: 1, status: 'voting_open'})
      .mockResolvedValueOnce({id: 9, user_id: CLOSER, reply_to_comment_id: null})
    await expectRefused(
      createVoteComment({voteId: 1, content: {}, replyToCommentId: 9} as any, auth, req),
      [CLOSER],
    )
    expect(mockPg.one).not.toBeCalled()
  })

  // A star is a private bookmark that tells nobody, so it reaches no one and is not guarded.
  it('not a star, which reaches nobody', async () => {
    await starProfile({targetUserId: CLOSER}, auth, req).catch(() => undefined)
    expect(blocks.assertNotClosedOn).not.toBeCalled()
  })
})
