import {ProfileWithoutUser} from 'common/profiles/profile'

/**
 * Draft profiles built from someone's public date-me doc before they have an account, and offered to
 * them by email. See docs/prebuilt-profiles.md.
 *
 * Not to be confused with the profile drafts of docs/profile-drafts.md, which are a member's own
 * unsaved edits in their browser.
 */

/** How long an unclaimed draft is kept. The email and the privacy policy both state it. */
export const PREBUILT_PROFILE_TTL_DAYS = 30

/** How many members the email names. */
export const PREBUILT_PROFILE_MATCHES = 3

/**
 * Where the links of the email land. The token travels in the fragment (`#draft=…`), which browsers
 * keep to themselves: it is in no server log and no referrer. The page takes it out of the address as
 * soon as it has read it (`takeDraftLink`), so that analytics and error reports do not quote it.
 */
export const PREBUILT_PROFILE_PATH = '/your-draft'

/** 32 random bytes, hex. */
export const PREBUILT_PROFILE_TOKEN = /^[0-9a-f]{64}$/

export type PrebuiltProfileLink = 'draft' | 'delete'

export const prebuiltProfileHash = (kind: PrebuiltProfileLink, token: string) => `#${kind}=${token}`

/** Reads the fragment of a link in the email; undefined when it is not one of ours. */
export const readPrebuiltProfileHash = (
  hash: string,
): {kind: PrebuiltProfileLink; token: string} | undefined => {
  const match = /^#(draft|delete)=(.+)$/.exec(hash)
  if (!match || !PREBUILT_PROFILE_TOKEN.test(match[2])) return undefined
  return {kind: match[1] as PrebuiltProfileLink, token: match[2]}
}

export type PrebuiltProfileView =
  | {
      status: 'ok'
      firstName: string
      sourceUrl: string
      expiresAt: Date
      profile: Partial<ProfileWithoutUser>
    }
  /** Unknown, expired, deleted and already claimed all read the same. */
  | {status: 'gone'}
