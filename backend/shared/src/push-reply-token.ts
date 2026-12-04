import {createHmac, timingSafeEqual} from 'node:crypto'

/**
 * The reply token of a message notification (docs/push-notifications.md, "Replying from the
 * notification").
 *
 * The Android app answers a message from its notification without being opened, and so without the
 * member's Firebase session, which lives only in the WebView. The server puts this token in the
 * message's push instead, and `reply-from-notification` takes it in place of a sign-in. It allows one
 * thing: writing as `userId` in `channelId`, from the device whose `push_subscriptions_mobile` row is
 * `subscriptionId`, until `expiresAt`. The endpoint also checks that the row still exists, so the
 * token dies with it (sign-out deletes it, `delete-subscription`).
 *
 * Format: `v1.<payload>.<signature>`, both base64url. The payload is the JSON of the claims below
 * (short keys: the token rides in a 4 KB push next to the message), the signature an HMAC-SHA256 of
 * `v1.<payload>` with `PUSH_REPLY_TOKEN_SECRET`. Not encrypted: it says nothing the device does not
 * already know.
 *
 * Without the secret (or with one shorter than {@link MIN_SECRET_LENGTH}), `signReplyToken` returns
 * null and the push goes out without a token, so the notification has no Reply action; nothing fails.
 */

export const REPLY_TOKEN_VERSION = 'v1'

/** How long a notification can be answered. A token is refreshed with every message pushed. */
export const REPLY_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

/** A shorter secret is treated as missing. `openssl rand -base64 48` gives 64 characters. */
export const MIN_SECRET_LENGTH = 32

export type ReplyTokenClaims = {
  userId: string
  channelId: number
  subscriptionId: number
  /** Ms since the epoch. */
  expiresAt: number
}

export type ReplyTokenCheck =
  | {ok: true; claims: ReplyTokenClaims}
  | {ok: false; reason: 'no-secret' | 'malformed' | 'signature' | 'expired'}

type WireClaims = {u: string; c: number; s: number; e: number}

export function getReplyTokenSecret(): string | null {
  const secret = process.env.PUSH_REPLY_TOKEN_SECRET
  return secret && secret.length >= MIN_SECRET_LENGTH ? secret : null
}

const sign = (signed: string, secret: string) =>
  createHmac('sha256', secret).update(signed).digest('base64url')

export function signReplyToken(
  claims: Omit<ReplyTokenClaims, 'expiresAt'>,
  {now = Date.now(), secret = getReplyTokenSecret()}: {now?: number; secret?: string | null} = {},
): string | null {
  if (!secret) return null
  const wire: WireClaims = {
    u: claims.userId,
    c: claims.channelId,
    s: claims.subscriptionId,
    // Seconds: a shorter token.
    e: Math.floor((now + REPLY_TOKEN_TTL_MS) / 1000),
  }
  const payload = Buffer.from(JSON.stringify(wire)).toString('base64url')
  const signed = `${REPLY_TOKEN_VERSION}.${payload}`
  return `${signed}.${sign(signed, secret)}`
}

export function verifyReplyToken(
  token: string,
  {now = Date.now(), secret = getReplyTokenSecret()}: {now?: number; secret?: string | null} = {},
): ReplyTokenCheck {
  if (!secret) return {ok: false, reason: 'no-secret'}
  const parts = token.split('.')
  if (parts.length !== 3 || parts[0] !== REPLY_TOKEN_VERSION)
    return {ok: false, reason: 'malformed'}
  const [version, payload, signature] = parts

  // The signature first, compared in constant time, and only then is anything in the payload read.
  const expected = Buffer.from(sign(`${version}.${payload}`, secret))
  const given = Buffer.from(signature)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return {ok: false, reason: 'signature'}
  }

  let wire: Partial<WireClaims>
  try {
    wire = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return {ok: false, reason: 'malformed'}
  }
  if (
    !wire ||
    typeof wire.u !== 'string' ||
    !wire.u ||
    !Number.isSafeInteger(wire.c) ||
    !Number.isSafeInteger(wire.s) ||
    !Number.isSafeInteger(wire.e)
  ) {
    return {ok: false, reason: 'malformed'}
  }
  const expiresAt = wire.e! * 1000
  if (expiresAt <= now) return {ok: false, reason: 'expired'}
  return {
    ok: true,
    claims: {userId: wire.u, channelId: wire.c!, subscriptionId: wire.s!, expiresAt},
  }
}
