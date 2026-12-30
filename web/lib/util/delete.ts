import Router from 'next/router'
import posthog from 'posthog-js'
import {clearUserCookie} from 'web/components/auth-context'
import {setDeletingAccount} from 'web/lib/account-deletion'
import {api} from 'web/lib/api'
import {clearLocalStoragePreservingConsent} from 'web/lib/consent'
import {firebaseLogout, revokeAppleToken} from 'web/lib/firebase/users'
import {track} from 'web/lib/service/analytics'

export async function deleteAccount(reasons?: {
  reasonCategory?: string | null
  reasonDetails?: string
  /**
   * A parting testimonial, sent on the deletion call itself so it is written before the account it
   * belongs to stops existing. See the `me/delete` schema entry for why it is not a separate request.
   */
  testimonial?: {
    body: string
    headline?: string | null
    rating?: number | null
    showAuthor?: boolean
  }
  /** Consent to one follow-up email after deletion — see the `me/delete` schema entry. */
  followUpEmailConsent?: boolean
}) {
  track('delete account', {wroteTestimonial: !!reasons?.testimonial})

  // Held until the home page is drawn: the sign-out below would otherwise send the page to
  // `/signin` first (`web/lib/account-deletion.ts`).
  setDeletingAccount(true)
  try {
    // Before the account stops existing, not after: revocation needs a live Firebase user to
    // re-authenticate, and `me/delete` removes the auth record. Best-effort — see
    // `revokeAppleToken` for why a failure must not block the deletion.
    const appleRevocation = await revokeAppleToken()
    track('delete account apple revocation', {result: appleRevocation})

    await api('me/delete', reasons || {})
    await firebaseLogout()
    clearUserCookie()
    clearLocalStoragePreservingConsent()
    sessionStorage.clear()
    posthog.reset()
    // Here and not in the caller: the page that called is taken down by the sign-out above.
    await Router.push('/')
  } finally {
    setDeletingAccount(false)
  }
}
