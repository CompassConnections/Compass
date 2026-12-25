import {type Profile} from 'common/profiles/profile'
import {type User} from 'common/user'
import {updatePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {apiRecent} from 'web/lib/api'

/** The page uses a read started at the tap only this long after. */
const EARLY_READ_MS = 10_000

let earlyRead: {username: string; at: number; read: Promise<Profile | null>} | undefined

/**
 * Starts reading a member's full profile when their card is tapped, ahead of the page change. The page
 * takes this read in place of its own (`useProfileByUser`), so the profile is still read once.
 */
export function readProfileEarly(user: User) {
  const read = apiRecent('get-profile', {username: user.username, withReplyStats: true}).then(
    (r) => (r.profile ?? null) as Profile | null,
  )
  earlyRead = {username: user.username, at: Date.now(), read}
  // In place before the page is drawn, when it lands before. A failure is the page's to handle.
  read
    .then((profile) => {
      if (profile)
        updatePersistentInMemoryState(`profile-user-${user.id}`, () => ({...profile, user}))
    })
    .catch(() => undefined)
}

export function takeEarlyRead(username: string) {
  const early = earlyRead
  earlyRead = undefined
  return early?.username === username && Date.now() - early.at < EARLY_READ_MS
    ? early.read
    : undefined
}
