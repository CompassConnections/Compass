import {ButtonHTMLAttributes, ReactNode} from 'react'
import {FcGoogle} from 'react-icons/fc'
import {Row} from 'web/components/layout/row'
import {cn} from 'web/lib/util/cn'
import {startSignup} from 'web/lib/util/signup'

import {Col} from '../layout/col'
import {Button, buttonClass} from './button'

/**
 * The one look both social buttons wear.
 *
 * Shared rather than duplicated because the constraint that drives it is a *comparison*: Apple's
 * guideline is that Sign in with Apple be no smaller and no less prominent than any other sign-in
 * option on the screen. Two independently-styled buttons drift, and the drift is only ever noticed
 * by App Review. One constant means the question cannot be got wrong by editing one of them.
 *
 * The fill flips with the theme — black on the light canvas, white on the dark one — because Apple
 * ships three button appearances (black, white, white-with-outline) precisely so one of them
 * contrasts with whatever it sits on, and the guideline is to use the one that does. Our dark canvas
 * is very nearly black, so a black button all but vanished into it; what little edge it had came
 * from the mark inside it rather than from the control.
 *
 * Google is happy either way round: their branding permits the full-colour G on both a light and a
 * dark button, and these two fills are in substance their light and dark themes.
 */
const SOCIAL_BUTTON_CLASSES = cn(
  // gap 10px: Apple's rendered button puts about a quarter of the control's height between mark and
  // label. `h-12` (48px) is the height `AuthSubmitButton` uses too, so the three sign-in buttons read
  // as one set — and it clears Apple's 44px floor.
  'relative w-full gap-2.5 whitespace-nowrap',
  // `rounded-xl`, matching `AuthSubmitButton` — the email button directly above these two. Apple
  // permits any radius from square to fully rounded, so the constraint here is ours: three sign-up
  // buttons stacked in a column look like three unrelated controls if only one of them is a pill.
  // 15px bold, the same as the filled `AuthSubmitButton` ("Sign in with Email") above the pair, so the
  // three ways in read as one set. Earlier it was sized from the proportions of Apple's own rendered
  // button (19px, then 17px), which made the pair louder than the page's primary action. Equal size
  // still meets the guideline: the Apple button may not be *less* prominent than any other option.
  //
  // `leading-none` because Tailwind's arbitrary font sizes do not carry a line-height, and the height
  // is set by `h-12`, not by the text.
  'leading-none font-bold',
  // The primary button, by construction: shape, height (`lg`, 48px), radius, focus ring, the 500ms
  // transition and the hover (gold fill, dark label) all come from `buttonClass`, as they do for the
  // email button above the pair. The three were written out separately: this pair went to a dark
  // grey on hover in the dark theme with its label still dark, so "Sign up with Google" all but
  // disappeared, and the email button lifted on hover while these did not.
  buttonClass('lg', 'primary'),
  // Two things are kept from before, both for Apple's rules (see above). At rest in the light theme
  // the fill is true black, not the navy of `primary`: the button must be black, white or white with
  // an outline. In the dark theme `primary` is already white. And on hover the label and the mark go
  // to black in both themes, so the mark is never drawn in a third colour.
  // `dark:hover:` is spelt out because `dark:bg-primary` otherwise outranks the plain `hover:` fill,
  // and the pair stayed white under the pointer in the dark theme.
  'bg-black dark:bg-primary dark:hover:bg-primary-hover hover:text-black',
  'disabled:opacity-70 disabled:cursor-not-allowed',
)

/**
 * The platform's own UI font, which on iOS is SF Pro — what Apple's Sign-in-with-Apple guidance asks
 * for, and what the app's branded font would otherwise override on that one button. Google's button
 * takes it too, since the pair are meant to be indistinguishable apart from the mark and the word.
 */
const SYSTEM_FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'

export const SidebarSignUpButton = (props: {className?: string}) => {
  const {className} = props

  return (
    <Col className={cn('mt-4', className)}>
      <Button size="xl" onClick={startSignup} className="w-full">
        Sign up
      </Button>
    </Col>
  )
}

export const GoogleSignInButton = (props: {onClick: () => any}) => {
  return (
    <Button
      onClick={props.onClick}
      color={'secondary'}
      size={'lg'}
      className="whitespace-nowrap outline-2 "
    >
      <Row className={'items-center gap-2 p-2'}>
        <img src="/google.svg" alt="" width={24} height={24} className="rounded-full bg-white" />
        <span>Sign in with Google</span>
      </Row>
    </Button>
  )
}

type GoogleButtonProps = {
  onClick: () => void
  isLoading?: boolean
  /** As with Apple: `/register` says "Sign up with Google", `/signin` takes the default. */
  label?: string
  /** A `LastUsedBadge`, pinned to the top edge. */
  badge?: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>

/**
 * Sign in with Google, styled to match `AppleButton` exactly — see `SOCIAL_BUTTON_CLASSES` for why
 * they share one definition rather than two similar ones.
 *
 * The label used to be the bare word "Google", which is a mismatch on two counts: it left the Apple
 * button visually longer and heavier than this one, and Google's own branding asks for a full phrase
 * ("Sign in with", "Sign up with" or "Continue with"). `FcGoogle` is the standard full-colour G,
 * which Google permits on either fill, so it needs no theme handling of its own.
 */
export function GoogleButton({
  onClick,
  isLoading = false,
  label,
  badge,
  ...props
}: GoogleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isLoading}
      style={{fontFamily: SYSTEM_FONT_STACK}}
      className={SOCIAL_BUTTON_CLASSES}
      // The two buttons are otherwise identical in the DOM, so a Sentry click breadcrumb cannot say
      // which was pressed — which is what made a Google failure and an Apple one read as two Apple taps.
      data-provider="google"
      {...props}
    >
      {/* Sized to sit level with `AppleMark` beside it — the G is square where the Apple mark is
          taller than it is wide, so matching optically rather than numerically. Boxed in white so
          the G's own white counters stay legible on the black fill. */}
      <FcGoogle className="size-icon-sm rounded-full bg-white" />
      {isLoading ? 'Loading...' : (label ?? 'Sign in with Google')}
      {badge}
    </button>
  )
}

type AppleButtonProps = {
  onClick: () => void
  isLoading?: boolean
  /**
   * Apple permits exactly three labels — "Sign in with Apple", "Sign up with Apple" and "Continue
   * with Apple" — and nothing else. `/register` passes the second; the default suits `/signin`.
   */
  label?: string
  /** A `LastUsedBadge`, pinned to the top edge. */
  badge?: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>

/**
 * The Apple logo mark, taken verbatim from Apple Design Resources.
 *
 * Source: the "Sign in with Apple Logo" download from https://developer.apple.com/design/resources/,
 * file `Logo - SIWA - Logo-only - Black.svg`. The `d` below is Apple's, byte for byte. This replaced
 * `FaApple` from `react-icons` — Font Awesome's *redrawing* of the mark — which is what got 1.42.0
 * rejected under guideline 4, and it is a genuinely different shape rather than a near-miss: Apple's
 * Sign-in-with-Apple glyph is its own simplified drawing, not the marketing logo.
 *
 * The mark may not be redrawn, recoloured beyond black and white, rotated, or given effects. If it
 * ever needs to change, re-download it — do not edit this path.
 *
 * Two things about the shape as Apple ships it, both deliberate here:
 *
 * - Apple's file is a 56×56 square containing a 44×44 button plate and the glyph centred on it. The
 *   plate is the *button*, which we draw ourselves, so `viewBox` crops to the glyph's own box —
 *   x 20.5→35.5, y 16→35, i.e. 15×19. The numbers are measured off Apple's path, not chosen.
 * - Apple ships a black file and a white one, and their paths are identical: only `fill` differs.
 *   So `currentColor` here is exactly equivalent to shipping both, and lets the one copy follow the
 *   button's text colour through the light/dark flip.
 */
function AppleMark({className}: {className?: string}) {
  return (
    <svg className={className} viewBox="20.5 16 15 19" fill="currentColor" aria-hidden="true">
      <path
        fillRule="nonzero"
        d="M28.2226562,20.3846154 C29.0546875,20.3846154 30.0976562,19.8048315 30.71875,19.0317864 C31.28125,18.3312142 31.6914062,17.352829 31.6914062,16.3744437 C31.6914062,16.2415766 31.6796875,16.1087095 31.65625,16 C30.7304687,16.0362365 29.6171875,16.640178 28.9492187,17.4494596 C28.421875,18.06548 27.9414062,19.0317864 27.9414062,20.0222505 C27.9414062,20.1671964 27.9648438,20.3121424 27.9765625,20.3604577 C28.0351562,20.3725366 28.1289062,20.3846154 28.2226562,20.3846154 Z M25.2929688,35 C26.4296875,35 26.9335938,34.214876 28.3515625,34.214876 C29.7929688,34.214876 30.109375,34.9758423 31.375,34.9758423 C32.6171875,34.9758423 33.4492188,33.792117 34.234375,32.6325493 C35.1132812,31.3038779 35.4765625,29.9993643 35.5,29.9389701 C35.4179688,29.9148125 33.0390625,28.9122695 33.0390625,26.0979021 C33.0390625,23.6579784 34.9140625,22.5588048 35.0195312,22.474253 C33.7773438,20.6382708 31.890625,20.5899555 31.375,20.5899555 C29.9804688,20.5899555 28.84375,21.4596313 28.1289062,21.4596313 C27.3554688,21.4596313 26.3359375,20.6382708 25.1289062,20.6382708 C22.8320312,20.6382708 20.5,22.5950413 20.5,26.2911634 C20.5,28.5861411 21.3671875,31.013986 22.4335938,32.5842339 C23.3476562,33.9129053 24.1445312,35 25.2929688,35 Z"
      />
    </svg>
  )
}

/**
 * Sign in with Apple. Rendered wherever `canAppleLogin()` allows: inside the iOS app, where Apple
 * requires it and `@capgo/capacitor-social-login` runs the native flow, and in browsers once the
 * Services ID is configured, where it goes through Firebase's popup handler instead.
 *
 * Everything about the shape is dictated rather than chosen, so it is worth saying what each part is
 * answering. The label is one of the three permitted strings, spelled in full — "Apple" on its own,
 * which is what this button used to say, is not among them. `min-h-[44px]` is Apple's floor for the
 * control, and the mark is sized against it rather than against the text. The font is deliberately
 * the *system* stack and not the app's: on an iPhone that resolves to SF Pro, which is what the
 * guideline asks for.
 *
 * Fill, size and radius all come from `SOCIAL_BUTTON_CLASSES`, which `GoogleButton` also uses — the
 * pill radius is ours (Apple allows anything from square to fully rounded) and the theme-flipping
 * fill is the contrast rule. Sharing the constant is what keeps the two providers identical, which
 * is itself the requirement: the Apple button may not be smaller or less prominent than any other
 * sign-in option on the screen.
 *
 * `AppleMark` paints with `currentColor`, so it follows the text colour through the flip on its own.
 */
export function AppleButton({
  onClick,
  isLoading = false,
  label,
  badge,
  ...props
}: AppleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isLoading}
      style={{fontFamily: SYSTEM_FONT_STACK}}
      className={SOCIAL_BUTTON_CLASSES}
      // See `GoogleButton` — this is what tells the two apart in a click breadcrumb.
      data-provider="apple"
      {...props}
    >
      {/* 15px tall, width following the artwork's own 15:19 box so nothing is stretched.
          Left alone deliberately when the label grew: measured against Apple's rendered 44px button
          our mark is 0.340 of the control's height and theirs is 0.341, so this was never the part
          that was off. The lockup read small because the *label* was undersized at 0.302 against
          their 0.386, which is what dragged the whole thing down. */}
      <AppleMark className="h-4 w-3" />
      {isLoading ? 'Loading...' : (label ?? 'Sign in with Apple')}
      {badge}
    </button>
  )
}
