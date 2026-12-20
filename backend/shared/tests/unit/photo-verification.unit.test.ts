jest.mock('shared/monitoring/log')

import {
  diditConfigured,
  diditCredentials,
  diditProvider,
  toFaceComparison,
  toSessionDecision,
} from 'shared/photo-verification/didit'
import {fetchProfilePhoto, isVerifiablePhotoUrl} from 'shared/photo-verification/photos'

// The provider of the photo verification (docs/photo-verification.md): how Didit's answers are
// read, what is sent to it, and which photo addresses the server agrees to fetch.

const OWN = 'https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/a.jpg'

const fetchMock = jest.fn()
const realFetch = global.fetch
const saved = {key: process.env.DIDIT_API_KEY, workflow: process.env.DIDIT_WORKFLOW_ID}

const json = (body: unknown, status = 200) =>
  ({ok: status < 400, status, json: async () => body}) as unknown as Response
const image = (bytes: number, contentType = 'image/jpeg') =>
  ({
    ok: true,
    status: 200,
    headers: {get: () => contentType},
    arrayBuffer: async () => new ArrayBuffer(bytes),
  }) as unknown as Response

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock as unknown as typeof fetch
  // A sandbox key: the tests run as dev, which takes no other kind (`diditCredentials`).
  process.env.DIDIT_API_KEY = 'sk_test_key'
  process.env.DIDIT_WORKFLOW_ID = 'workflow'
})

afterAll(() => {
  global.fetch = realFetch
  process.env.DIDIT_API_KEY = saved.key
  process.env.DIDIT_WORKFLOW_ID = saved.workflow
})

describe('whether the provider is set up', () => {
  it('needs both the key and the workflow', () => {
    expect(diditConfigured()).toBe(true)
    delete process.env.DIDIT_WORKFLOW_ID
    expect(diditConfigured()).toBe(false)
    process.env.DIDIT_WORKFLOW_ID = 'workflow'
    delete process.env.DIDIT_API_KEY
    expect(diditConfigured()).toBe(false)
  })

  const sandbox = {DIDIT_API_KEY: 'sk_test_key', DIDIT_WORKFLOW_ID: 'sandbox-workflow'}
  const live = {DIDIT_API_KEY: 'live_key', DIDIT_WORKFLOW_ID: 'live-workflow'}

  it('takes the sandbox pair in dev and the live pair in production', () => {
    expect(diditCredentials(sandbox, false)).toEqual({
      apiKey: 'sk_test_key',
      workflowId: 'sandbox-workflow',
    })
    expect(diditCredentials(live, true)).toEqual({apiKey: 'live_key', workflowId: 'live-workflow'})
  })

  it('refuses a sandbox key in production, where it would approve everyone', () => {
    expect(diditCredentials(sandbox, true)).toBeNull()
  })

  it('refuses a live key in dev', () => {
    expect(diditCredentials(live, false)).toBeNull()
  })
})

describe("a session's decision", () => {
  it('passes on "Approved" alone, however it is cased', () => {
    expect(toSessionDecision({status: 'Approved'})).toEqual({status: 'passed'})
    expect(toSessionDecision({status: 'APPROVED'})).toEqual({status: 'passed'})
  })

  it('is still pending while the member has not finished, and for a status it does not know', () => {
    for (const status of [
      'Not Started',
      'In Progress',
      'Resubmitted',
      'Something New',
      undefined,
    ]) {
      expect(toSessionDecision({status})).toEqual({status: 'pending'})
    }
    expect(toSessionDecision(null)).toEqual({status: 'pending'})
  })

  it('names the check that declined: liveness before the face match', () => {
    expect(
      toSessionDecision({
        status: 'Declined',
        liveness_checks: [{status: 'Declined'}],
        face_matches: [{status: 'Declined'}],
      }),
    ).toEqual({status: 'failed', failure: 'not_live'})
    expect(
      toSessionDecision({
        status: 'Declined',
        liveness_checks: [{status: 'Approved'}],
        face_matches: [{status: 'Declined'}],
      }),
    ).toEqual({status: 'failed', failure: 'no_match'})
    expect(toSessionDecision({status: 'Declined'})).toEqual({status: 'failed', failure: 'unclear'})
  })

  it('does not pass a session the provider wants a person to review', () => {
    expect(toSessionDecision({status: 'In Review'})).toEqual({status: 'failed', failure: 'unclear'})
  })

  it('reads a session left or timed out as abandoned', () => {
    for (const status of ['Abandoned', 'Expired', 'Kyc Expired']) {
      expect(toSessionDecision({status})).toEqual({status: 'failed', failure: 'abandoned'})
    }
  })
})

describe('two photos compared', () => {
  it('matches on an approved face match only', () => {
    expect(toFaceComparison({face_match: {status: 'Approved', score: 91}})).toBe('match')
    expect(toFaceComparison({face_match: {status: 'Declined', score: 12}})).toBe('no_match')
  })

  it('tells a photo with no face from a face that is someone else', () => {
    expect(
      toFaceComparison({
        face_match: {status: 'Declined', warnings: [{risk: 'NO_REFERENCE_IMAGE'}]},
      }),
    ).toBe('no_face')
  })

  it('is an error, to be asked again, for an answer it cannot read', () => {
    expect(toFaceComparison({})).toBe('error')
    expect(toFaceComparison({face_match: {status: 'In Review'}})).toBe('error')
  })
})

describe('what is sent to the provider', () => {
  const reference = {bytes: Buffer.from('main photo'), contentType: 'image/jpeg'}

  it('opens a session with the workflow, the photo and an opaque id', async () => {
    fetchMock.mockResolvedValue(json({session_id: 's1', url: 'https://verify.didit.me/s1'}, 201))
    const session = await diditProvider.createSession({
      reference,
      vendorData: 'opaque',
      callbackUrl: 'https://compassmeet.com/verify-photo',
      language: 'fr',
    })
    expect(session).toEqual({sessionId: 's1', url: 'https://verify.didit.me/s1'})

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://verification.didit.me/v3/session/')
    expect(init.headers['x-api-key']).toBe('sk_test_key')
    expect(JSON.parse(init.body)).toEqual({
      workflow_id: 'workflow',
      vendor_data: 'opaque',
      callback: 'https://compassmeet.com/verify-photo',
      portrait_image: reference.bytes.toString('base64'),
      language: 'fr',
    })
  })

  it('throws when the session is refused', async () => {
    fetchMock.mockResolvedValue(json({detail: 'no'}, 400))
    await expect(
      diditProvider.createSession({reference, vendorData: 'x', callbackUrl: 'https://x'}),
    ).rejects.toThrow()
  })

  it('reads the decision of a session', async () => {
    fetchMock.mockResolvedValue(json({status: 'Approved'}))
    expect(await diditProvider.getDecision('s 1')).toEqual({status: 'passed'})
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://verification.didit.me/v3/session/s%201/decision/',
    )
  })

  it('compares two photos without having the call saved', async () => {
    fetchMock.mockResolvedValue(json({face_match: {status: 'Approved'}}))
    expect(await diditProvider.compareFaces(reference, reference)).toBe('match')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://verification.didit.me/v3/face-match/')
    expect(init.body.get('save_api_request')).toBe('false')
    expect(init.body.get('user_image')).toBeTruthy()
    expect(init.body.get('ref_image')).toBeTruthy()
  })

  it('answers "error", and does not throw, when a comparison fails', async () => {
    fetchMock.mockResolvedValue(json({}, 500))
    expect(await diditProvider.compareFaces(reference, reference)).toBe('error')
    fetchMock.mockRejectedValue(new Error('timeout'))
    expect(await diditProvider.compareFaces(reference, reference)).toBe('error')
  })

  it('deletes a session with its face data, and never throws', async () => {
    fetchMock.mockResolvedValue(json({}, 200))
    await diditProvider.deleteSession('s1')
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://verification.didit.me/v3/session/s1/delete/')
    expect(init.method).toBe('DELETE')
    expect(JSON.parse(init.body)).toEqual({retain_face_embeddings: false})

    fetchMock.mockRejectedValue(new Error('down'))
    await expect(diditProvider.deleteSession('s1')).resolves.toBeUndefined()
  })
})

describe('fetching a profile photo', () => {
  it('never fetches an address that is not in our own storage', async () => {
    for (const url of [
      'https://evil.example/a.jpg',
      'https://firebasestorage.googleapis.com/v0/b/someone-else.appspot.com/o/a.jpg',
      '/images/default-avatar.png',
      // One of our own pages is not a photo in storage.
      'https://compassmeet.com/images/default-avatar.png',
      '',
    ]) {
      expect(await fetchProfilePhoto(url, 1000)).toBeNull()
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('in production, does not verify a photo kept in the dev bucket', async () => {
    const devPhoto =
      'https://firebasestorage.googleapis.com/v0/b/compass-57c3c.firebasestorage.app/o/a.jpg'
    let verifiableInProd: ((url: string) => boolean) | undefined
    jest.isolateModules(() => {
      jest.doMock('common/envs/is-prod', () => ({isProd: () => true}))
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      verifiableInProd = require('shared/photo-verification/photos').isVerifiablePhotoUrl
    })
    jest.dontMock('common/envs/is-prod')
    expect(verifiableInProd?.(devPhoto)).toBe(false)
    expect(verifiableInProd?.(OWN)).toBe(true)
    // On dev both are, since the dev data carries production photos.
    expect(isVerifiablePhotoUrl(devPhoto)).toBe(true)
    expect(isVerifiablePhotoUrl(OWN)).toBe(true)
  })

  it('returns the bytes of a photo within the limit', async () => {
    fetchMock.mockResolvedValue(image(500))
    const photo = await fetchProfilePhoto(OWN, 1000)
    expect(photo?.bytes.length).toBe(500)
    expect(photo?.contentType).toBe('image/jpeg')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe(OWN)
  })

  it('asks our own image optimizer for a smaller copy of a photo over the limit', async () => {
    fetchMock.mockResolvedValueOnce(image(5000)).mockResolvedValueOnce(image(800, 'image/webp'))
    const photo = await fetchProfilePhoto(OWN, 1000)
    expect(photo?.bytes.length).toBe(800)
    expect(fetchMock.mock.calls[1][0]).toContain(`/_next/image?url=${encodeURIComponent(OWN)}`)
  })

  it('gives up on a photo that is too large every way, or is not an image', async () => {
    fetchMock.mockResolvedValue(image(5000))
    expect(await fetchProfilePhoto(OWN, 1000)).toBeNull()
    fetchMock.mockResolvedValue(image(10, 'text/html'))
    expect(await fetchProfilePhoto(OWN, 1000)).toBeNull()
  })
})
