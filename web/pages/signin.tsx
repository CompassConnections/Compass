'use client'

import {debug} from 'common/logger'
import {signInWithEmailAndPassword} from 'firebase/auth'
import Link from 'next/link'
import {useSearchParams} from 'next/navigation'
import React, {Suspense, useEffect, useRef, useState} from 'react'
import {
  AUTH_LOADING_MAIN,
  AuthDivider,
  AuthError,
  AuthFieldGroup,
  AuthFooter,
  AuthForm,
  AuthHeader,
  AuthInput,
  AuthLoading,
  AuthShell,
  AuthSocialButtons,
  AuthSubmitButton,
  InAppBrowserNote,
  LastUsedBadge,
} from 'web/components/auth/auth-form'
import {AppleButton, GoogleButton} from 'web/components/buttons/sign-up-button'
import {InfoIcon} from 'web/components/icons'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {useUser} from 'web/hooks/use-user'
import {sendPasswordReset} from 'web/lib/firebase/password'
import {
  appleLogin,
  auth,
  canAppleLogin,
  describeSignInFailure,
  googleLogin,
} from 'web/lib/firebase/users'
import {useT} from 'web/lib/locale'
import {watchReturnToPage} from 'web/lib/util/return-to-page'
import {safeRedirectPath} from 'web/lib/util/safe-redirect'
import {
  getLastSignInMethod,
  rememberSignInMethod,
  type SignInMethod,
  signinSignupRedirect,
  type SocialProvider,
  socialSigninSignup,
} from 'web/lib/util/signup'
import {isNativeApp} from 'web/lib/util/webview'

/** How long someone is back on the page before the buttons are given back: see `watchReturnToPage`. */
const POPUP_RETURN_DELAY_MS = 1000

export default function LoginPage() {
  return (
    <Suspense fallback={<div></div>}>
      <RegisterComponent />
    </Suspense>
  )
}

function RegisterComponent() {
  const t = useT()
  const searchParams = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const [redirectPath, setRedirectPath] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [_, setIsLoadingGoogle] = useState(false)
  // The credentials were accepted, or a member opened this page: until the redirect the page is the
  // loading mark (`AuthLoading`), not the form. A refused sign-in never sets it, so the form and
  // what was typed in it are still there under the error.
  const [accepted, setAccepted] = useState(false)
  // The social attempt the buttons are waiting on, and whether its popup is still to be answered.
  const socialAttempt = useRef(0)
  const [popupOpen, setPopupOpen] = useState(false)
  const user = useUser()
  // Resolved after mount: `canAppleLogin` reads the Capacitor bridge, which the server and the
  // first client render do not have — deciding during render would be a hydration mismatch.
  const [showApple, setShowApple] = useState(false)
  useEffect(() => setShowApple(canAppleLogin()), [])
  // Also after mount: localStorage does not exist on the server.
  const [lastMethod, setLastMethod] = useState<SignInMethod | undefined>()
  useEffect(() => setLastMethod(getLastSignInMethod()), [])
  const badgeFor = (method: SignInMethod) =>
    lastMethod === method ? <LastUsedBadge label={t('signin.last_used', 'Last used')} /> : undefined

  useEffect(() => {
    const error = searchParams.get('error')
    if (error === 'OAuthAccountNotLinked') {
      setError('This email is already registered with a different provider')
    } else if (error) {
      setError('An error occurred during login')
    }
    // Checked here as well as at the redirect, because the banner below prints this value.
    setRedirectPath(safeRedirectPath(searchParams.get('redirect')))
  }, [searchParams, t])

  const checkAndRedirect = async (userId: string | undefined) => {
    if (userId) {
      debug('User signed in:', userId)
      setAccepted(true)
      try {
        await signinSignupRedirect(userId, redirectPath)
      } catch (error) {
        console.error('Error fetching profile:', error)
        // Back to the form, with a reason: the mark would otherwise turn for good.
        setAccepted(false)
        setError('An error occurred during login')
      }
      setIsLoading(false)
      setIsLoadingGoogle(false)
    }
  }

  useEffect(() => {
    checkAndRedirect(user?.id)
  }, [user])

  /**
   * Google and Apple, which on this page can just as easily *create* an account as sign into one —
   * App Review does exactly that, and so does anyone who taps "Sign in" out of habit.
   *
   * Delegates to `socialSigninSignup` so that is byte-for-byte the same path as pressing the same
   * button on `/register`. It used to be a near-copy that skipped `setOnboardingFlag()`, which left
   * a brand-new account in a state `auth-context` handles differently — see the comment on
   * `socialSigninSignup`. `redirectPath` still gets through, so `?redirect=` keeps working for
   * someone who already has an account.
   *
   * Only the error presentation stays local: the reason is shown inline rather than swallowed. App
   * Review rejected 1.42.0 for "got an error when trying to login with Apple login", and the generic
   * string that used to be here is why that was all they could say — `appleNativeLogin` now tags the
   * failing leg and its code, and that is only useful if it reaches the screen someone can
   * photograph.
   */
  const handleSocialSignIn = async (login: () => Promise<any>, provider: SocialProvider) => {
    const attempt = ++socialAttempt.current
    const isCurrent = () => attempt === socialAttempt.current
    setIsLoading(true)
    setIsLoadingGoogle(true)
    setError(null)
    // The apps show a sheet of their own, which answers the moment it is closed.
    setPopupOpen(!isNativeApp())
    try {
      await socialSigninSignup(
        async () => {
          const creds = await login()
          // Signed in. What is left is the redirect, and the form is replaced through it.
          if (isCurrent()) {
            setPopupOpen(false)
            setAccepted(true)
          }
          return creds
        },
        provider,
        redirectPath,
      )
    } catch (error: any) {
      console.error('Error signing in:', error)
      const label = provider === 'apple' ? 'Apple' : 'Google'
      setError(describeSignInFailure(error, label))
      setAccepted(false)
    } finally {
      // `finally`, not the catch: the success path navigates away, and on the rare occasion it does
      // not — an existing account whose redirect is a no-op — a spinner left running forever is
      // worse than a moment of flicker.
      //
      // Only for the attempt the buttons are waiting on. One that was given up on (see below) ends
      // seconds later, and by then they may be busy with the next attempt or with the email form.
      if (isCurrent()) {
        setIsLoading(false)
        setIsLoadingGoogle(false)
        setPopupOpen(false)
        setAccepted(false)
      }
    }
  }

  /**
   * Gives the buttons back when the person returns to the page with the popup still unanswered:
   * they closed it, or it went behind the window. Without this the three buttons stay disabled for
   * the 8 seconds Firebase takes to report a closed popup, and for good when it is only hidden.
   *
   * The attempt itself is left running. If they go back to the popup and finish, it signs them in
   * and redirects as usual; pressing a button again opens a new popup, and Firebase closes the old one.
   */
  useEffect(() => {
    if (!popupOpen) return
    return watchReturnToPage(() => {
      socialAttempt.current++
      setPopupOpen(false)
      setIsLoading(false)
      setIsLoadingGoogle(false)
    }, POPUP_RETURN_DELAY_MS)
  }, [popupOpen])

  const handleGoogleSignIn = () => handleSocialSignIn(googleLogin, 'google')
  const handleAppleSignIn = () => handleSocialSignIn(appleLogin, 'apple')

  const handleEmailPasswordSignIn = async (email: string, password: string) => {
    try {
      const creds = await signInWithEmailAndPassword(auth, email, password)
      setAccepted(true)
      rememberSignInMethod('email')
      await checkAndRedirect(creds?.user?.uid)
      debug(creds)
    } catch (error) {
      console.error('Error signing in:', error)
      const message = t(
        'signin.failed_credentials',
        'Failed to sign in with your email and password',
      )
      setError(message)
      setIsLoading(false)
      setIsLoadingGoogle(false)
      setAccepted(false)
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    try {
      event.preventDefault()
      setIsLoading(true)
      setError(null)

      const formData = new FormData(event.currentTarget)
      const email = formData.get('email') as string
      const password = formData.get('password') as string
      await handleEmailPasswordSignIn(email, password)

      // if (response?.error) {
      //   setError("Invalid email or password")
      //   setIsLoading(false)
      //   return
      // }

      // router.push("/")
      // router.refresh()
    } catch {
      setError('An error occurred during login')
      setIsLoading(false)
    }
  }

  // The same `PageBase` as below, at the same place: it stays as it is, and only what is in it changes.
  if (accepted) {
    return (
      <PageBase trackPageView={'signin'} className={AUTH_LOADING_MAIN} hideFooter>
        <SEO
          title={t('signin.seo.title', 'Sign in')}
          description={t('signin.seo.description', 'Sign in to your account')}
          url={`/signin`}
        />
        <AuthLoading />
      </PageBase>
    )
  }

  return (
    <PageBase trackPageView={'signin'}>
      <SEO
        title={t('signin.seo.title', 'Sign in')}
        description={t('signin.seo.description', 'Sign in to your account')}
        url={`/signin`}
      />
      <AuthShell>
        {redirectPath && (
          <div className="bg-accent-soft border border-accent/30 rounded-field p-4 flex items-center gap-3">
            <InfoIcon className="size-icon text-accent-fg shrink-0" />
            <p className="text-accent-fg text-small">
              {t(
                'signin.prompt.sign_in_to_access',
                'Please sign in to access the {redirectPath} page',
                {redirectPath: redirectPath.replace('/', '')},
              )}
            </p>
          </div>
        )}
        <AuthHeader
          title={t('signin.title', 'Sign in')}
          subtitle={t('signin.subtitle', 'Welcome back. Pick up where you left off.')}
        />
        <AuthForm onSubmit={handleSubmit}>
          <AuthFieldGroup>
            <AuthInput
              id="email"
              name="email"
              type="email"
              required
              position="top"
              label="Email"
              placeholder="Email"
            />
            <AuthInput
              id="password"
              name="password"
              type="password"
              required
              position="bottom"
              label="Password"
              placeholder={t('signin.password_placeholder', 'Your password')}
              below={
                <div className="text-right mt-1 custom-link">
                  <button
                    type="button"
                    onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                      e.preventDefault()
                      const form = e.currentTarget.closest('form')
                      if (form) {
                        const emailInput = form.querySelector(
                          'input[type="email"]',
                        ) as HTMLInputElement
                        if (emailInput?.value) {
                          sendPasswordReset(emailInput.value)
                        } else {
                          // If no email is entered, show an error
                          setError(t('signin.enter_email', 'Please enter your email first'))
                        }
                      }
                    }}
                    className="text-small focus:outline-hidden"
                  >
                    {t('signin.forgot_password', 'Forgot password?')}
                  </button>
                </div>
              }
            />
          </AuthFieldGroup>

          <AuthError>{error}</AuthError>

          <div className="space-y-4">
            <AuthSubmitButton isLoading={isLoading} badge={badgeFor('email')}>
              {isLoading ? 'Signing in...' : t('signin.submit', 'Sign in with Email')}
            </AuthSubmitButton>
            <AuthDivider label={t('signin.continue', 'Or')} />
            <InAppBrowserNote />
            <AuthSocialButtons>
              <GoogleButton
                onClick={handleGoogleSignIn}
                isLoading={isLoading}
                badge={badgeFor('google')}
              />
              {/* App Store guideline 4.8: an app offering third-party social login must also offer
                  Sign in with Apple. Shown in the iOS app (native flow) and in browsers once the
                  Services ID is configured, so an account created on iOS is not locked to it. */}
              {showApple && (
                <AppleButton
                  onClick={handleAppleSignIn}
                  isLoading={isLoading}
                  badge={badgeFor('apple')}
                />
              )}
            </AuthSocialButtons>
          </div>
        </AuthForm>
        <AuthFooter>
          {t('signin.no_account', "Don't have an account?")}{' '}
          <Link href="/register">{t('signin.link_sign_up', 'Register')}</Link>
        </AuthFooter>
      </AuthShell>
    </PageBase>
  )
}
