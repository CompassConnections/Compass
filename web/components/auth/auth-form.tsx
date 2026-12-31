import {Children, InputHTMLAttributes, ReactNode, useEffect, useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {HomeLoadingAnimation} from 'web/components/home/home-loading-animation'
import {prepareSignInWindow} from 'web/lib/firebase/users'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {deviceOS, inAppBrowser} from 'web/lib/util/webview'

// Shared building blocks for the /register and /signin pages so the two stay in
// visual lockstep. Mirrors the home page design language: warm tokens, a soft
// radial glow for depth, and staggered fade-up entrances.

/**
 * The `PageBase` classes that go with `AuthLoading`, as on the loading page (`pages/loading.tsx`):
 * the mark has the whole content area.
 */
export const AUTH_LOADING_MAIN = 'col-span-10 lg:mt-0! xl:px-0!'

/**
 * What `/signin` and `/register` draw in place of the form once the credentials are accepted, until
 * the redirect: the mark the home page loads with, so it carries on turning there. The form stayed
 * up for as long as the account took to load, as if nothing had happened.
 */
export function AuthLoading() {
  return <HomeLoadingAnimation />
}

/** Page wrapper: centers the card and paints the hero-style radial glow behind it. */
export function AuthShell({children}: {children: ReactNode}) {
  return (
    <div className="relative min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      {/* Soft radial glow behind the card for depth — mirrors the home hero.
          Dark mode uses a brighter, lighter-hued, faster-falloff core so it reads
          as light, not brown haze. */}
      {/*<div*/}
      {/*  aria-hidden*/}
      {/*  className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(ellipse_60%_55%_at_50%_28%,rgba(193,127,62,0.16),transparent_70%)] dark:h-[360px] dark:bg-[radial-gradient(ellipse_48%_42%_at_50%_22%,rgba(224,162,102,0.22),rgba(193,127,62,0.06)_45%,transparent_64%)]"*/}
      {/*/>*/}
      <div className="max-w-md w-full space-y-8">{children}</div>
    </div>
  )
}

/** Favicon + title + optional subtitle. */
export function AuthHeader({title, subtitle}: {title: string; subtitle?: string}) {
  return (
    <div className="animate-fade-up">
      {/*<div className="flex justify-center mb-6">*/}
      {/*  <FavIconBlack className="dark:invert" />*/}
      {/*</div>*/}
      <h2 className="text-center text-headline tracking-tight text-fg">{title}</h2>
      {subtitle && <p className="mt-3 text-center text-fg-muted">{subtitle}</p>}
    </div>
  )
}

/** The form element, with the standard entrance animation. */
export function AuthForm({
  onSubmit,
  children,
}: {
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  children: ReactNode
}) {
  return (
    <form
      className="mt-8 space-y-6 animate-fade-up"
      style={{animationDelay: '80ms'}}
      onSubmit={onSubmit}
    >
      {children}
    </form>
  )
}

/** Wraps stacked inputs so adjacent borders collapse into one. */
export function AuthFieldGroup({children}: {children: ReactNode}) {
  return <div className="-space-y-px">{children}</div>
}

const authInputBase =
  'bg-surface appearance-none relative block w-full px-4 py-3 border-[1.5px] border-line text-fg placeholder-fg-subtle transition-colors focus:outline-hidden focus:border-accent focus:ring-1 focus:ring-focus focus:z-10 sm:text-small'

/** Email/password input with a screen-reader label. `position` rounds the outer corner. */
export function AuthInput({
  position,
  label,
  below,
  className,
  ...props
}: {
  position: 'top' | 'bottom'
  label: string
  below?: ReactNode
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={props.id} className="sr-only">
        {label}
      </label>
      <input
        className={cn(
          authInputBase,
          position === 'top' ? 'rounded-t-card' : 'rounded-b-card',
          className,
        )}
        {...props}
      />
      {below}
    </div>
  )
}

/** Gradient rule with a centered label. */
export function AuthDivider({label}: {label: string}) {
  return (
    <div className="relative">
      <div className="absolute inset-0 flex items-center" aria-hidden>
        <div className="w-full h-px bg-linear-to-r from-transparent via-surface-sunken to-transparent" />
      </div>
      <div className="relative flex justify-center text-small">
        <span className="px-3 bg-page text-fg-subtle">{label}</span>
      </div>
    </div>
  )
}

/** Primary CTA, matching the home hero button (amber, shadow, hover lift). */
// No longer amber, shadowed or lifting: it is the shared `primary` button now (see below).
export function AuthSubmitButton({
  isLoading,
  badge,
  children,
}: {
  isLoading?: boolean
  /** A `LastUsedBadge`, pinned to the top edge. */
  badge?: ReactNode
  children: ReactNode
}) {
  return (
    <button
      type="submit"
      disabled={isLoading}
      className={cn(
        // The shared primary button at `lg` (48px), as the Google and Apple buttons under it are
        // (`SOCIAL_BUTTON_CLASSES`), so the three ways in look and hover alike. It was written out by
        // hand and lifted 2px on hover, which the other two did not, and which the guidelines list
        // among the things not to do.
        buttonClass('lg', 'primary'),
        'group relative w-full font-bold',
        isLoading && 'opacity-70 cursor-not-allowed',
      )}
    >
      {children}
      {badge}
    </button>
  )
}

/**
 * Small pill pinned to the top-right edge of a sign-in button, marking the method this device last
 * signed in with (see `getLastSignInMethod`). The button it sits in must be `relative`.
 */
export function LastUsedBadge({label}: {label: string}) {
  return (
    <span
      // Solid, not a tint: the badge straddles the button's top edge, so half of it sits on the button
      // and half on the page. A translucent fill took a different colour on each half, and in dark mode
      // put gold text on a white button. The page-coloured ring cuts it out from whatever is behind.
      className="absolute -top-2.5 right-4 px-2.5 py-1 rounded-full text-caption leading-none font-semibold bg-accent text-fg-on-accent ring-2 ring-page pointer-events-none"
    >
      {label}
    </span>
  )
}

/**
 * Google and Apple, side by side from `sm` up and stacked on phones, where the full labels no longer
 * fit in half the width. Side by side halves the white area the pair takes on the dark canvas, and it
 * keeps the two exactly equal, which Apple requires. With only one provider it spans the full width.
 *
 * Showing them also gets their window ready, so that it can open right at the tap.
 */
export function AuthSocialButtons({children}: {children: ReactNode}) {
  const count = Children.toArray(children).length
  useEffect(() => prepareSignInWindow(), [])
  return <div className={cn('grid gap-3', count > 1 && 'sm:grid-cols-2')}>{children}</div>
}

/**
 * Said above the Google and Apple buttons, before the tap, to someone who opened the page inside
 * Instagram or Facebook, where the sign-in window can be blocked (`inAppBrowser`). Nothing elsewhere.
 */
export function InAppBrowserNote() {
  const t = useT()
  // After mount: the server and the first client render do not know the browser.
  const [app, setApp] = useState<ReturnType<typeof inAppBrowser>>()
  useEffect(() => setApp(inAppBrowser()), [])
  if (!app) return null
  return (
    <p className="text-center text-small text-fg-muted text-balance">
      {deviceOS() === 'ios'
        ? t(
            'auth.in_app_browser.ios',
            'These buttons may not work inside {app}. Open this page in Safari, or continue with email.',
            {app},
          )
        : t(
            'auth.in_app_browser.other',
            'These buttons may not work inside {app}. Open this page in your browser, or continue with email.',
            {app},
          )}
    </p>
  )
}

/** Centered error message. Renders nothing when empty. */
export function AuthError({children}: {children: ReactNode}) {
  if (!children) return null
  return <div className="text-danger-fg text-small text-center">{children}</div>
}

/** Footer line ("Already have an account?" etc.) with link styling + entrance. */
export function AuthFooter({children}: {children: ReactNode}) {
  return (
    <div
      className="text-center text-fg-muted custom-link animate-fade-up"
      style={{animationDelay: '160ms'}}
    >
      <p>{children}</p>
    </div>
  )
}
