import {
  getReplyTokenSecret,
  REPLY_TOKEN_TTL_MS,
  signReplyToken,
  verifyReplyToken,
} from 'shared/push-reply-token'

const secret = 'a'.repeat(48)
const claims = {userId: 'user-1', channelId: 42, subscriptionId: 7}
const now = Date.UTC(2026, 11, 4, 12)

describe('the reply token of a message notification', () => {
  it('names the member, the conversation and the device until it expires', () => {
    const token = signReplyToken(claims, {now, secret})!
    expect(token).toMatch(/^v1\.[\w-]+\.[\w-]+$/)

    const check = verifyReplyToken(token, {now: now + 60_000, secret})
    expect(check).toEqual({
      ok: true,
      claims: {...claims, expiresAt: now + REPLY_TOKEN_TTL_MS},
    })
  })

  it('is refused once expired', () => {
    const token = signReplyToken(claims, {now, secret})!
    expect(verifyReplyToken(token, {now: now + REPLY_TOKEN_TTL_MS, secret})).toEqual({
      ok: false,
      reason: 'expired',
    })
  })

  it('is refused when any part was changed', () => {
    const token = signReplyToken(claims, {now, secret})!
    const [version, payload, signature] = token.split('.')

    // Another conversation, with the signature of the first.
    const otherPayload = Buffer.from(
      JSON.stringify({u: 'user-1', c: 43, s: 7, e: Math.floor(now / 1000) + 3600}),
    ).toString('base64url')
    expect(verifyReplyToken(`${version}.${otherPayload}.${signature}`, {now, secret})).toEqual({
      ok: false,
      reason: 'signature',
    })

    // One character of the signature.
    const flipped = (signature[0] === 'A' ? 'B' : 'A') + signature.slice(1)
    expect(verifyReplyToken(`${version}.${payload}.${flipped}`, {now, secret}).ok).toBe(false)
    // A truncated signature.
    expect(verifyReplyToken(`${version}.${payload}.${signature.slice(1)}`, {now, secret}).ok).toBe(
      false,
    )
    // Signed with another secret.
    expect(verifyReplyToken(token, {now, secret: 'b'.repeat(48)})).toEqual({
      ok: false,
      reason: 'signature',
    })
  })

  it('carries the subscription it was made for, so it cannot pass for another device', () => {
    const token = signReplyToken(claims, {now, secret})!
    const check = verifyReplyToken(token, {now, secret})
    // The endpoint looks this id up together with the member: another device's row does not match.
    expect(check.ok && check.claims.subscriptionId).toBe(7)
    const other = signReplyToken({...claims, subscriptionId: 8}, {now, secret})!
    expect(other).not.toEqual(token)
  })

  it('refuses what is not a token', () => {
    for (const junk of ['', 'v1', 'v1.a', 'v2.a.b', 'a.b.c.d', 'not a token']) {
      expect(verifyReplyToken(junk, {now, secret}).ok).toBe(false)
    }
    // Well signed, but not the expected claims.
    const payload = Buffer.from(JSON.stringify({u: 'x', c: 'one', s: 1, e: 9e9})).toString(
      'base64url',
    )
    const {createHmac} = jest.requireActual('node:crypto')
    const signature = createHmac('sha256', secret).update(`v1.${payload}`).digest('base64url')
    expect(verifyReplyToken(`v1.${payload}.${signature}`, {now, secret})).toEqual({
      ok: false,
      reason: 'malformed',
    })
  })

  describe('without a secret', () => {
    const saved = process.env.PUSH_REPLY_TOKEN_SECRET
    afterEach(() => {
      if (saved === undefined) delete process.env.PUSH_REPLY_TOKEN_SECRET
      else process.env.PUSH_REPLY_TOKEN_SECRET = saved
    })

    it('makes no token and accepts none', () => {
      delete process.env.PUSH_REPLY_TOKEN_SECRET
      expect(getReplyTokenSecret()).toBeNull()
      expect(signReplyToken(claims)).toBeNull()
      const token = signReplyToken(claims, {now, secret})!
      expect(verifyReplyToken(token, {now})).toEqual({ok: false, reason: 'no-secret'})
    })

    it('treats a short secret as none', () => {
      process.env.PUSH_REPLY_TOKEN_SECRET = 'short'
      expect(getReplyTokenSecret()).toBeNull()
      process.env.PUSH_REPLY_TOKEN_SECRET = secret
      expect(getReplyTokenSecret()).toBe(secret)
    })
  })
})
