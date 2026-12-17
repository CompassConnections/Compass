import {
  PREBUILT_PROFILE_PATH,
  PREBUILT_PROFILE_TOKEN,
  prebuiltProfileHash,
  PrebuiltProfileLink,
  readPrebuiltProfileHash,
} from 'common/prebuilt-profiles'
import {safeLocalStorage, safeSessionStorage} from 'web/lib/util/local'

/** The key to a draft profile (docs/prebuilt-profiles.md) while its author looks at it and claims it. */

const OPEN_DRAFT_KEY = 'open-draft'
const CLAIMED_DRAFT_KEY = 'claimed-draft'

/**
 * The link `/your-draft` was opened with. Its token is taken out of the address at once, since analytics
 * and error reports quote the address of the page, and kept for this tab only, so that a reload still
 * shows the draft.
 */
export function takeDraftLink(): {kind: PrebuiltProfileLink; token: string} | undefined {
  const found = readPrebuiltProfileHash(window.location.hash)
  if (found) {
    safeSessionStorage?.setItem(OPEN_DRAFT_KEY, prebuiltProfileHash('draft', found.token))
    hideDraftLink()
    return found
  }
  return readPrebuiltProfileHash(safeSessionStorage?.getItem(OPEN_DRAFT_KEY) ?? '')
}

/**
 * Takes the token out of the address. The page calls it again once the router is ready: right after
 * hydration Next navigates to the address it was opened with, which puts the token back.
 */
export function hideDraftLink() {
  if (!readPrebuiltProfileHash(window.location.hash)) return
  // The `utm_source` stays: it says which email brought the person.
  const address = PREBUILT_PROFILE_PATH + window.location.search
  // The state is Next's own bookkeeping, and holds the address too.
  window.history.replaceState(
    {...window.history.state, url: address, as: address},
    '',
    address,
  )
}

/**
 * The draft a visitor chose to claim, carried from `/your-draft` to the sign-up form. In localStorage
 * like the space being joined: the way through a provider's sign-in and back preserves no query
 * parameter.
 */
export const setClaimedDraftToken = (token: string) =>
  safeLocalStorage?.setItem(CLAIMED_DRAFT_KEY, token)

export const getClaimedDraftToken = () => {
  const token = safeLocalStorage?.getItem(CLAIMED_DRAFT_KEY)
  return token && PREBUILT_PROFILE_TOKEN.test(token) ? token : undefined
}

/** The draft was deleted, or became a profile. */
export const forgetDraftTokens = () => {
  safeLocalStorage?.removeItem(CLAIMED_DRAFT_KEY)
  safeSessionStorage?.removeItem(OPEN_DRAFT_KEY)
}
