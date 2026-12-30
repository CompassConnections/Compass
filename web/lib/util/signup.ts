import * as Sentry from '@sentry/nextjs'
import {debug} from 'common/logger'
import {getProfileRowWithFrontendSupabase} from 'common/profiles/profile'
import {isSpaceSlug, type SpaceSlug} from 'common/spaces'
import Router from 'next/router'
import toast from 'react-hot-toast'
import {
  appleLogin,
  auth,
  describeSignInFailure,
  googleLogin,
  isSignInCancellation,
} from 'web/lib/firebase/users'
import {db} from 'web/lib/supabase/db'
import {safeLocalStorage} from 'web/lib/util/local'
import {safeRedirectPath} from 'web/lib/util/safe-redirect'

export function setOnboardingFlag() {
  debug('setOnboardingFlag')
  safeLocalStorage?.setItem(`is-onboarding`, 'true')
}

export function clearOnboardingFlag() {
  debug('clearOnboardingFlag')
  safeLocalStorage?.removeItem(`is-onboarding`)
}

export function isOnboardingFlag() {
  debug('isOnboardingFlag')
  return safeLocalStorage?.getItem(`is-onboarding`)
}

export type SignInMethod = SocialProvider | 'email'

const LAST_SIGN_IN_METHOD_KEY = 'last-sign-in-method'
const SIGN_IN_METHODS: SignInMethod[] = ['google', 'apple', 'email']

/**
 * Remembers which way in worked, so `/signin` can mark that button "Last used". Someone who signed up
 * with Apple months ago and now sees three buttons otherwise has to guess — and guessing wrong means a
 * second, unrelated account, or `auth/account-exists-with-different-credential`.
 *
 * Kept per device in localStorage and deliberately not cleared on sign-out: the hint is for the *next*
 * sign-in, which only ever happens after one.
 */
export function rememberSignInMethod(method: SignInMethod) {
  safeLocalStorage?.setItem(LAST_SIGN_IN_METHOD_KEY, method)
}

export function getLastSignInMethod(): SignInMethod | undefined {
  const value = safeLocalStorage?.getItem(LAST_SIGN_IN_METHOD_KEY)
  return SIGN_IN_METHODS.find((m) => m === value)
}

/** Counts the calls of `socialSigninSignup`, so an attempt can tell whether a later one has started. */
let socialAttempts = 0

/**
 * The one path from a social button into an account. Both `/register` and `/signin` go through it.
 *
 * They used not to. `/signin` had its own copy that called the provider and then redirected, and the
 * copy was missing `setOnboardingFlag()` — so signing up with Google or Apple from the sign-in page
 * produced a *different* app state than pressing the identical button one page over. Without the
 * flag, `auth-context.tsx` takes the branch that loads the user from the database, finds nothing
 * (the row does not exist until `/signup` finishes), logs "should redirect to /onboarding" and
 * leaves `useUser()` null. The redirect still happened, so it mostly looked fine; the two entry
 * points simply disagreed about what a half-created account is, which is the sort of difference that
 * only shows up in someone else's bug report.
 *
 * The flag is set *before* the provider sheet opens rather than after it returns: the Firebase
 * listener can fire the moment the credential is exchanged, which is inside `login()`, and a flag set
 * afterwards would be too late to stop that first load attempt.
 *
 * `path` is where to land once an existing account is recognised — `/signin`'s `?redirect=` — and is
 * ignored for a new one, which always goes to onboarding.
 *
 * Throws rather than swallowing, so each page can present the failure the way it already does:
 * a toast on `/register`, the inline `AuthError` on `/signin`. The state handling either side of the
 * failure is what has to match, and now does.
 *
 * One exception: closing the provider's sheet returns quietly. Both pages would otherwise report a
 * deliberate act as a failure — see `isSignInCancellation`, and the guideline 2.1 rejection it is
 * there to answer. Handled here rather than in each page so neither can forget.
 */
export async function socialSigninSignup(
  login: () => Promise<any>,
  provider: SocialProvider,
  path?: string | null,
) {
  // A breadcrumb per attempt, because the DOM ones cannot tell these apart: both buttons render from
  // `SOCIAL_BUTTON_CLASSES`, so a click on either serialises to the same selector. A Sentry report
  // showing two identical clicks and two different errors is exactly what that ambiguity looks like.
  Sentry.addBreadcrumb({category: 'auth', level: 'info', message: `${provider} sign-in tapped`})
  const attempt = ++socialAttempts
  setOnboardingFlag()
  try {
    const creds = await login()
    rememberSignInMethod(provider)
    await signinSignupRedirect(creds?.user?.uid, path)
  } catch (e) {
    // Cleared on the way out, or a failed attempt would leave every later session convinced it is
    // mid-onboarding and stop `auth-context` loading anyone at all. Cancelling counts: the flag has
    // to go whether they backed out or it broke.
    //
    // Unless a later attempt has started. Pressing a button while a popup is still open makes
    // Firebase cancel the first attempt, and this catch then runs after the second one has set the
    // flag: clearing it here would take it from the attempt that is about to sign someone in.
    if (attempt === socialAttempts) clearOnboardingFlag()
    if (isSignInCancellation(e)) {
      debug('Social sign-in dismissed by the user')
      return
    }
    // Reported here rather than per-provider. Only Apple was instrumented before, so a Google failure
    // left nothing but a `console.error` breadcrumb — which is why "Unable to open Safari." (AppAuth,
    // via GoogleSignIn) arrived with no stack, no tags and no way to tell which button produced it.
    Sentry.captureException(e, {tags: {flow: 'social-signin', provider}})
    throw e
  }
}

const toastSocialFailure = (label: string) => (e: any) => {
  console.error(e)
  toast.error(describeSignInFailure(e, label))
}

export type SocialProvider = 'google' | 'apple'

/**
 * `login`, telling `onSignedIn` once the provider has accepted them, which is before the redirect:
 * from there a page draws the loading mark in place of its form. These are also click handlers, so
 * an event passed as `onSignedIn` counts as none.
 */
const tellingSignedIn = (login: () => Promise<any>, onSignedIn?: unknown) => async () => {
  const creds = await login()
  if (typeof onSignedIn === 'function') onSignedIn()
  return creds
}

export const googleSigninSignup = async (onSignedIn?: (() => void) | unknown) =>
  socialSigninSignup(tellingSignedIn(googleLogin, onSignedIn), 'google').catch(
    toastSocialFailure('Google'),
  )

export const appleSigninSignup = async (onSignedIn?: (() => void) | unknown) =>
  socialSigninSignup(tellingSignedIn(appleLogin, onSignedIn), 'apple').catch(
    toastSocialFailure('Apple'),
  )

/**
 * The space a visitor is signing up into, carried from a space's landing page to the moment the
 * profile is created (docs/spaces.md §7). Kept in localStorage like the referral: the way from
 * `/register` through a provider's sign-in and back does not preserve a query parameter, and for a new
 * account `signinSignupRedirect` ignores the redirect path altogether.
 *
 * A later sign-up from the general page clears it, so a visitor who looked at `/vegan` last week and
 * joins from the home page today is not asked "are you vegan?".
 */
const SIGNUP_SPACE_KEY = 'signup-space'

export function setSignupSpace(space: SpaceSlug | undefined) {
  if (space) safeLocalStorage?.setItem(SIGNUP_SPACE_KEY, space)
  else safeLocalStorage?.removeItem(SIGNUP_SPACE_KEY)
}

export function getSignupSpace(): SpaceSlug | undefined {
  const value = safeLocalStorage?.getItem(SIGNUP_SPACE_KEY)
  return isSpaceSlug(value) ? value : undefined
}

/**
 * Starts sign-up, into `space` when it is given. Without one it starts a general sign-up, and says
 * so by clearing any space left from an earlier visit. It is also what a click handler calls, so an
 * event passed as the first argument counts as no space.
 */
export async function startSignup(space?: SpaceSlug | unknown) {
  const slug = isSpaceSlug(space) ? space : undefined
  setSignupSpace(slug)
  await Router.push(slug ? `/register?space=${slug}` : '/register')
}

/**
 * Send a logged-out user to `/signin` rather than straight into a provider popup.
 *
 * The inline "sign in to continue" prompts (comment boxes, message buttons) used to call
 * `firebaseLogin()` directly, which is Google-only on every platform. That is fine while Google is the
 * only social provider, and broken as soon as it is not: someone whose account was created with Apple
 * — in the iOS app, likely with a `@privaterelay.appleid.com` address — would be offered Google, and
 * signing in there either creates a second, unrelated account or fails outright with
 * `auth/account-exists-with-different-credential`.
 *
 * `/signin` offers every provider the platform supports (see `canAppleLogin`) plus email, and carries
 * `?redirect=` so the person lands back where they were.
 */
export async function promptSignIn() {
  const from = Router.asPath
  await Router.push(
    from && from !== '/' ? `/signin?redirect=${encodeURIComponent(from)}` : '/signin',
  )
}

export async function signinSignupRedirect(
  userId: string | undefined,
  path?: string | null | undefined,
) {
  debug('postSignupRedirect', userId)
  if (userId) {
    const profile = await getProfileRowWithFrontendSupabase(userId, db)
    if (profile) {
      // Account already exists
      clearOnboardingFlag()
      // force refresh of AuthContext to load user and privateUser
      await auth.currentUser?.getIdToken(true)
      await Router.push(safeRedirectPath(path) ?? '/')
    } else {
      await Router.push('/onboarding')
    }
  }
}
