import {useSaveReferral} from 'web/hooks/use-save-referral'
import {useSaveSignupSource} from 'web/hooks/use-save-signup-source'
import {useUser} from 'web/hooks/use-user'

/**
 * Records the `?referrer=` (or base64 `?r=`) query param on whatever page the visitor lands on.
 *
 * Mounted app-wide on purpose: referral links point at the home page (`/?referrer=alice`), the
 * about page, an event — not just profiles. `useSaveReferral` used to run only on `/[username]`,
 * so every share that wasn't a profile link lost its attribution.
 *
 * The same goes for where the visitor came from (`utm_*` and the referring site,
 * `web/lib/signup-source.ts`): a link posted somewhere can point at any page.
 */
export function SaveReferral() {
  const user = useUser()
  useSaveReferral(user)
  useSaveSignupSource(user)
  return null
}
