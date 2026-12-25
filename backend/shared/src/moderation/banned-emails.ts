import {type BanReason, isPermanentBan} from 'common/moderation/ban'
import {keyedFingerprint} from 'shared/encryption'
import {log} from 'shared/monitoring/log'
import {SupabaseDirectClient} from 'shared/supabase/init'

/**
 * The email addresses of accounts that were deleted while banned or on hold, so that deleting an
 * account and signing up again with the same address does not clear the ban
 * (docs/automatic-moderation.md, "A banned account that deletes itself").
 *
 * An account can always be deleted, banned or not: that is the member's right. What is kept is a
 * fingerprint of the address (`keyedFingerprint`), never the address: enough to recognise it when
 * it comes back, and nothing anyone can read or write to. `removeAccount` records it, a signup looks
 * it up (`create-user-and-profile`), and `ban-user` forgets it when a moderator lifts the ban of the
 * account that came back.
 *
 * It closes one door only. A banned person with a second address walks in through it; the device
 * and network list (`banned-networks.ts`) is what stands there.
 */

/**
 * How long the fingerprint of an account deleted under a provisional hold is kept. Nobody ever
 * judged that account, so it is not kept for good: as long as an address copied from a ban
 * (`BANNED_IP_TTL_DAYS`). A confirmed ban, and the full lockout of a banned device, do not expire.
 */
export const BANNED_EMAIL_HOLD_TTL_DAYS = 90

/**
 * The address as one mailbox is written, so the same inbox is not let back in under another
 * spelling: lower case, without a `+tag`, and for Gmail without the dots it ignores. Null when
 * there is nothing to normalise.
 *
 * The `+tag` is dropped for every provider. The large ones all deliver `name+anything@` to `name@`,
 * and for a provider that does not, the cost is that one stranger with the other spelling of a
 * banned address starts on hold and is reviewed.
 */
export function normalizeEmail(email: string | null | undefined): string | null {
  const trimmed = email?.trim().toLowerCase()
  if (!trimmed) return null
  const at = trimmed.lastIndexOf('@')
  if (at <= 0 || at === trimmed.length - 1) return null
  let local = trimmed.slice(0, at).split('+')[0]
  let domain = trimmed.slice(at + 1)
  if (domain === 'googlemail.com') domain = 'gmail.com'
  if (domain === 'gmail.com') local = local.replace(/\./g, '')
  if (!local) return null
  return `${local}@${domain}`
}

/** The fingerprint a banned address is stored and looked up under; null when there is no address. */
export function emailFingerprint(email: string | null | undefined): string | null {
  const normalized = normalizeEmail(email)
  return normalized ? keyedFingerprint('banned-email', normalized) : null
}

/**
 * Keeps the fingerprint of a banned account's address, with the ban it was under. Called when the
 * account is deleted. A second deletion under the same address replaces the first, so the ban kept
 * is the latest one.
 */
export async function rememberBannedEmail(
  pg: SupabaseDirectClient,
  email: string | null | undefined,
  banReason: BanReason | null | undefined,
) {
  const hash = emailFingerprint(email)
  if (!hash) return false
  // A provisional hold expires; a verdict, and the null-reason lockout of a banned device, do not.
  const provisional = banReason === 'auto_rate_limit' || banReason === 'under_review'
  await pg.none(
    `insert into banned_emails (email_hash, ban_reason, expires_at)
     values ($(hash), $(banReason),
             case when $(provisional) then now() + make_interval(days => $(days)) end)
     on conflict (email_hash) do update
       set ban_reason = excluded.ban_reason,
           expires_at = excluded.expires_at,
           created_time = now()`,
    {hash, banReason: banReason ?? null, provisional, days: BANNED_EMAIL_HOLD_TTL_DAYS},
  )
  return true
}

/** The ban a deleted account with this address was under, when one is on record and not expired. */
export type BannedEmailMatch = {
  /** `users.ban_reason` of the deleted account; null for the full lockout of a banned device. */
  banReason: BanReason | null
  /** Whether the new account is locked out entirely, as opposed to held for a moderator. */
  lockedOut: boolean
}

export async function findBannedEmail(
  pg: SupabaseDirectClient,
  email: string | null | undefined,
): Promise<BannedEmailMatch | null> {
  let hash: string | null
  try {
    hash = emailFingerprint(email)
  } catch (e) {
    // No key on this deployment: nothing was ever recorded either, and a signup must not fail on it.
    log.error('Could not fingerprint an address for the banned-email check', {error: String(e)})
    return null
  }
  if (!hash) return null
  const row = await pg.oneOrNone<{ban_reason: BanReason | null}>(
    `select ban_reason
     from banned_emails
     where email_hash = $(hash)
       and (expires_at is null or expires_at > now())`,
    {hash},
  )
  if (!row) return null
  return {
    banReason: row.ban_reason,
    // A hold is what a moderator had not looked at yet, so the account that comes back is held for
    // them. Anything else was a decision (or the device lockout), and stays one.
    lockedOut: row.ban_reason == null || isPermanentBan(row.ban_reason),
  }
}

/** A moderator lifted the ban of the account that came back: its address is clean again. */
export async function forgetBannedEmail(
  pg: SupabaseDirectClient,
  email: string | null | undefined,
) {
  const hash = emailFingerprint(email)
  if (!hash) return
  await pg.none(`delete from banned_emails where email_hash = $(hash)`, {hash})
}
