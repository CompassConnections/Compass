import {decideSpaceVerification} from 'api/decide-space-verification'
import {getSpaceMembersAdmin} from 'api/get-space-members-admin'
import {getSpaceVerificationRequests} from 'api/get-space-verification-requests'
import {getSpaces} from 'api/get-spaces'
import {AuthedUser} from 'api/helpers/endpoint'
import {requestSpaceVerification} from 'api/request-space-verification'
import {ENV_CONFIG} from 'common/envs/constants'

import {asAnon, getTestDb, resetDb, seedUser} from './helpers/db'

// The private bucket: every file handed out gets a signed URL, every delete is recorded.
const deleted: string[] = []
const mockFile = jest.fn((path: string) => ({
  getSignedUrl: jest.fn(async () => [`https://signed.example/${path}`]),
  delete: jest.fn(async () => {
    deleted.push(path)
  }),
}))
jest.mock('shared/firebase-utils', () => ({
  getBucket: jest.fn(),
  getPrivateBucket: jest.fn(() => ({file: mockFile})),
}))
jest.mock('email/functions/helpers', () => ({sendSpaceAddedEmail: jest.fn()}))
jest.mock('shared/mobile', () => ({
  sendWebNotifications: jest.fn(),
  sendMobileNotifications: jest.fn(),
}))

// Verification of the Impact space (docs/spaces.md §5.2), against real Postgres. What a member sends
// as evidence is private: only an admin reads it, and it is gone once the request is decided.

const MEMBER = 'impact_member'
const OTHER_MEMBER = 'other_impact_member'
const OUTSIDER = 'outsider'
const VEGAN = 'vegan_member'
const [ADMIN] = ENV_CONFIG.adminIds

const as = (uid: string) => ({uid}) as AuthedUser
const call = (handler: any, props: unknown, uid?: string) =>
  handler(props, uid ? as(uid) : undefined, {} as any)

const ownFile = (uid: string, name: string) => `private-images/${uid}/verification/${name}`

const join = (userId: string, space: string, paths: string[] = []) =>
  getTestDb().none(
    `insert into space_members (user_id, space, source, paths) values ($1, $2, 'self', $3)`,
    [userId, space, paths],
  )

const requestsOf = (userId: string) =>
  getTestDb().manyOrNone(
    `select * from space_verification_requests where user_id = $1 order by id`,
    [userId],
  )

const memberRow = (userId: string) =>
  getTestDb().one(`select * from space_members where user_id = $1 and space = 'impact'`, [userId])

const notificationsOf = (userId: string) =>
  getTestDb().map(
    `select data from user_notifications where user_id = $1 order by notification_id`,
    [userId],
    (row) => row.data,
  )

const sendReceipts = (uid = MEMBER) =>
  call(
    requestSpaceVerification,
    {
      space: 'impact',
      path: 'giving',
      evidenceFiles: [ownFile(uid, 'abc-receipt.pdf')],
      statedIncome: '40 000 EUR',
      note: 'Receipts for last year',
    },
    uid,
  )

beforeEach(async () => {
  await resetDb()
  jest.clearAllMocks()
  deleted.length = 0
  await seedUser(MEMBER)
  await seedUser(OTHER_MEMBER)
  await seedUser(OUTSIDER)
  await seedUser(VEGAN, {profile: {diet: ['vegan']}})
  await seedUser(ADMIN)
  await join(MEMBER, 'impact', ['work'])
  await join(OTHER_MEMBER, 'impact', ['time'])
  await join(VEGAN, 'vegan')
})

describe('asking for verification', () => {
  it('a member of the Impact space can send a link', async () => {
    await call(
      requestSpaceVerification,
      {space: 'impact', path: 'work', evidenceUrl: 'https://example.org/staff/me', note: 'My page'},
      MEMBER,
    )
    const [request, ...rest] = await requestsOf(MEMBER)
    expect(rest).toEqual([])
    expect(request).toMatchObject({
      space: 'impact',
      path: 'work',
      status: 'pending',
      evidence_url: 'https://example.org/staff/me',
      evidence_files: [],
      note: 'My page',
    })
  })

  it('a member can send files from their own folder, with their income', async () => {
    await sendReceipts()
    const [request] = await requestsOf(MEMBER)
    expect(request).toMatchObject({
      path: 'giving',
      evidence_files: [ownFile(MEMBER, 'abc-receipt.pdf')],
      stated_income: '40 000 EUR',
    })
  })

  it('is refused to someone who is not in the space', async () => {
    await expect(
      call(
        requestSpaceVerification,
        {space: 'impact', path: 'work', evidenceUrl: 'https://example.org'},
        OUTSIDER,
      ),
    ).rejects.toMatchObject({code: 403})
    expect(await requestsOf(OUTSIDER)).toEqual([])
  })

  it('is refused to a member a moderator removed', async () => {
    await getTestDb().none(
      `update space_members set removed_until = now() + interval '3 months' where user_id = $1`,
      [MEMBER],
    )
    await expect(sendReceipts()).rejects.toMatchObject({code: 403})
  })

  it('is refused for the Vegan space, which has no verification', async () => {
    await expect(
      call(
        requestSpaceVerification,
        {space: 'vegan', path: 'work', evidenceUrl: 'https://example.org'},
        VEGAN,
      ),
    ).rejects.toMatchObject({code: 400})
    expect(await requestsOf(VEGAN)).toEqual([])
  })

  it('needs a link or a file', async () => {
    await expect(
      call(requestSpaceVerification, {space: 'impact', path: 'work', note: 'Trust me'}, MEMBER),
    ).rejects.toMatchObject({code: 400})
  })

  it('refuses a link that is not http or https', async () => {
    for (const evidenceUrl of ['javascript:alert(1)', 'ftp://example.org/x', 'example.org']) {
      await expect(
        call(requestSpaceVerification, {space: 'impact', path: 'work', evidenceUrl}, MEMBER),
      ).rejects.toMatchObject({code: 400})
    }
  })

  it('refuses a file outside the caller’s own verification folder', async () => {
    const elsewhere = [
      ownFile(OTHER_MEMBER, 'abc-receipt.pdf'),
      `private-images/${MEMBER}/other/abc-receipt.pdf`,
      `private-images/${MEMBER}/verification/../../${OTHER_MEMBER}/verification/x.pdf`,
      `private-images/${MEMBER}/verification/`,
      `user-images/${MEMBER}/photo.jpg`,
    ]
    for (const file of elsewhere) {
      await expect(
        call(
          requestSpaceVerification,
          {space: 'impact', path: 'giving', evidenceFiles: [file]},
          MEMBER,
        ),
      ).rejects.toMatchObject({code: 400})
    }
    expect(await requestsOf(MEMBER)).toEqual([])
  })

  it('sending again replaces the request that is waiting, and deletes the files it replaced', async () => {
    await sendReceipts()
    const [first] = await requestsOf(MEMBER)
    await call(
      requestSpaceVerification,
      {space: 'impact', path: 'work', evidenceUrl: 'https://example.org/me'},
      MEMBER,
    )
    const requests = await requestsOf(MEMBER)
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({
      id: first.id,
      path: 'work',
      evidence_url: 'https://example.org/me',
      evidence_files: [],
      stated_income: null,
      note: null,
      status: 'pending',
    })
    // The place in the queue is kept: the promised week counts from the first send.
    expect(requests[0].created_time).toEqual(first.created_time)
    expect(deleted).toEqual([ownFile(MEMBER, 'abc-receipt.pdf')])
  })

  it('a new request can follow a decided one', async () => {
    await sendReceipts()
    const [first] = await requestsOf(MEMBER)
    await call(
      decideSpaceVerification,
      {requestId: first.id, approve: false, reason: 'Unreadable'},
      ADMIN,
    )
    await sendReceipts()
    const requests = await requestsOf(MEMBER)
    expect(requests.map((r) => r.status)).toEqual(['declined', 'pending'])
  })
})

describe('who reads a request', () => {
  beforeEach(async () => {
    await sendReceipts()
  })

  it('only an admin reads the queue or decides', async () => {
    const [request] = await requestsOf(MEMBER)
    for (const uid of [MEMBER, OTHER_MEMBER, OUTSIDER]) {
      await expect(call(getSpaceVerificationRequests, {}, uid)).rejects.toMatchObject({code: 403})
      await expect(
        call(decideSpaceVerification, {requestId: request.id, approve: true}, uid),
      ).rejects.toMatchObject({code: 403})
    }
    expect((await requestsOf(MEMBER))[0].status).toBe('pending')
    expect((await memberRow(MEMBER)).verified_paths).toEqual([])
  })

  it('the admin gets the queue oldest first, with signed links, the count and the oldest age', async () => {
    await call(
      requestSpaceVerification,
      {space: 'impact', path: 'time', evidenceUrl: 'https://example.org/volunteers'},
      OTHER_MEMBER,
    )
    await getTestDb().none(
      `update space_verification_requests set created_time = now() - interval '9 days'
       where user_id = $1`,
      [OTHER_MEMBER],
    )
    const {requests, count, oldestAgeDays} = await call(getSpaceVerificationRequests, {}, ADMIN)
    expect(count).toBe(2)
    expect(oldestAgeDays).toBeGreaterThan(8.9)
    expect(oldestAgeDays).toBeLessThan(9.1)
    expect(requests.map((r: any) => r.userId)).toEqual([OTHER_MEMBER, MEMBER])
    expect(requests[1]).toMatchObject({
      username: `username_${MEMBER}`,
      name: `Name ${MEMBER}`,
      space: 'impact',
      path: 'giving',
      currentPaths: ['work'],
      verifiedPaths: [],
      isMember: true,
      evidenceUrl: null,
      statedIncome: '40 000 EUR',
      note: 'Receipts for last year',
      evidenceFiles: [
        {
          name: 'abc-receipt.pdf',
          url: `https://signed.example/${ownFile(MEMBER, 'abc-receipt.pdf')}`,
        },
      ],
    })
  })

  it('an empty queue has no age', async () => {
    await getTestDb().none(`delete from space_verification_requests`)
    expect(await call(getSpaceVerificationRequests, {}, ADMIN)).toEqual({
      requests: [],
      count: 0,
      oldestAgeDays: null,
    })
  })

  it('the member gets back only that a request is waiting', async () => {
    const {spaces} = await call(getSpaces, {}, MEMBER)
    const impact = spaces.find((s: any) => s.space === 'impact')
    expect(impact.verificationPending).toBe(true)
    const sent = JSON.stringify(spaces)
    for (const secret of ['receipt', '40 000', 'Receipts for last year']) {
      expect(sent).not.toContain(secret)
    }
  })

  it('the anon key cannot read or write the table', async () => {
    await expect(
      asAnon((tx) => tx.manyOrNone(`select * from space_verification_requests`)),
    ).rejects.toMatchObject({code: '42501'})
    await expect(
      asAnon((tx) =>
        tx.none(`update space_verification_requests set status = 'approved' where true`),
      ),
    ).rejects.toMatchObject({code: '42501'})
  })
})

describe('the decision', () => {
  const pendingId = async (userId = MEMBER) =>
    (await requestsOf(userId)).find((r) => r.status === 'pending').id

  beforeEach(async () => {
    await sendReceipts()
  })

  it('approving verifies the path, adds it to the member’s paths and clears the evidence', async () => {
    const requestId = await pendingId()
    await call(decideSpaceVerification, {requestId, approve: true}, ADMIN)

    const member = await memberRow(MEMBER)
    expect(member.verified_paths).toEqual(['giving'])
    expect(member.paths).toEqual(['work', 'giving'])
    expect(member.verified_via).toBe('request')
    expect(member.verified_by).toBe(ADMIN)
    expect(member.verified_at).not.toBeNull()

    const [request] = await requestsOf(MEMBER)
    expect(request).toMatchObject({
      status: 'approved',
      path: 'giving',
      decided_by: ADMIN,
      evidence_url: null,
      evidence_files: [],
      stated_income: null,
      note: null,
      reason: null,
    })
    expect(request.decided_at).not.toBeNull()
    expect(deleted).toEqual([ownFile(MEMBER, 'abc-receipt.pdf')])

    const {members} = await call(getSpaceMembersAdmin, {userId: MEMBER}, ADMIN)
    expect(members[0]).toMatchObject({verifiedPaths: ['giving'], verifiedVia: 'request'})
  })

  it('approving a second path keeps the first', async () => {
    await call(decideSpaceVerification, {requestId: await pendingId(), approve: true}, ADMIN)
    await call(
      requestSpaceVerification,
      {space: 'impact', path: 'work', evidenceUrl: 'https://example.org/me'},
      MEMBER,
    )
    await call(decideSpaceVerification, {requestId: await pendingId(), approve: true}, ADMIN)
    expect((await memberRow(MEMBER)).verified_paths).toEqual(['work', 'giving'])
  })

  it('declining needs a reason', async () => {
    const requestId = await pendingId()
    for (const reason of [undefined, '']) {
      await expect(
        call(decideSpaceVerification, {requestId, approve: false, reason}, ADMIN),
      ).rejects.toMatchObject({code: 400})
    }
    const [request] = await requestsOf(MEMBER)
    expect(request.status).toBe('pending')
    expect(request.evidence_files).toHaveLength(1)
    expect(deleted).toEqual([])
    expect(await notificationsOf(MEMBER)).toEqual([])
  })

  it('declining keeps the member unverified, clears the evidence and keeps the reason', async () => {
    const requestId = await pendingId()
    await call(
      decideSpaceVerification,
      {requestId, approve: false, reason: 'The receipts do not show a name'},
      ADMIN,
    )
    const member = await memberRow(MEMBER)
    expect(member.verified_paths).toEqual([])
    expect(member.paths).toEqual(['work'])
    expect(member.verified_at).toBeNull()

    const [request] = await requestsOf(MEMBER)
    expect(request).toMatchObject({
      status: 'declined',
      decided_by: ADMIN,
      reason: 'The receipts do not show a name',
      evidence_url: null,
      evidence_files: [],
      stated_income: null,
      note: null,
    })
    expect(deleted).toEqual([ownFile(MEMBER, 'abc-receipt.pdf')])
    expect((await call(getSpaceVerificationRequests, {}, ADMIN)).count).toBe(0)
  })

  it('a request is decided once', async () => {
    const requestId = await pendingId()
    await call(decideSpaceVerification, {requestId, approve: false, reason: 'No'}, ADMIN)
    await expect(
      call(decideSpaceVerification, {requestId, approve: true}, ADMIN),
    ).rejects.toMatchObject({code: 404})
    expect((await memberRow(MEMBER)).verified_paths).toEqual([])
  })

  it('cannot approve a member who has left the space since, and leaves the request waiting', async () => {
    await getTestDb().none(`delete from space_members where user_id = $1`, [MEMBER])
    const requestId = await pendingId()
    await expect(
      call(decideSpaceVerification, {requestId, approve: true}, ADMIN),
    ).rejects.toMatchObject({code: 400})
    expect((await requestsOf(MEMBER))[0].status).toBe('pending')
    const {requests} = await call(getSpaceVerificationRequests, {}, ADMIN)
    expect(requests[0]).toMatchObject({isMember: false, currentPaths: []})
  })

  it('tells the member of an approval', async () => {
    const requestId = await pendingId()
    await call(decideSpaceVerification, {requestId, approve: true}, ADMIN)
    const [notification, ...rest] = await notificationsOf(MEMBER)
    expect(rest).toEqual([])
    expect(notification).toMatchObject({
      userId: MEMBER,
      sourceType: 'space',
      reason: 'space_verification_approved',
      isSeen: false,
      data: {space: 'impact', path: 'giving', reason: null},
    })
  })

  it('tells the member of a decline, with the reason and nothing of what they sent', async () => {
    const requestId = await pendingId()
    await call(
      decideSpaceVerification,
      {requestId, approve: false, reason: 'The receipts do not show a name'},
      ADMIN,
    )
    const [notification, ...rest] = await notificationsOf(MEMBER)
    expect(rest).toEqual([])
    expect(notification).toMatchObject({
      sourceType: 'space',
      reason: 'space_verification_declined',
      data: {space: 'impact', path: 'giving', reason: 'The receipts do not show a name'},
    })
    expect(JSON.stringify(notification)).not.toContain('40 000')
    expect(await notificationsOf(OTHER_MEMBER)).toEqual([])
  })
})
