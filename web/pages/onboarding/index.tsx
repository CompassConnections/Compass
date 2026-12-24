import {ArrowRightIcon, CheckIcon} from '@heroicons/react/24/outline'
import Router, {useRouter} from 'next/router'
import {useEffect, useRef, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {HouseRulesList} from 'web/components/house-rules'
import {Col} from 'web/components/layout/col'
import {screenTitle} from 'web/components/widgets/headings'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {StepProgress} from 'web/components/widgets/step-progress'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {runStepTransition, supportsStepTransition} from 'web/lib/util/step-transition'

const TOTAL_STEPS = 4

interface OnboardingStepProps {
  onNext: () => void
  onSkip: () => void
}

interface OnboardingScreenProps {
  step: number
  title: string
  content: React.ReactNode
  footerText?: string
  onNext: () => void
  onSkip: () => void
  onBack?: () => void
  continueText?: string
  welcomeTitle?: string
}

/**
 * Bulleted list for the onboarding screens.
 *
 * The steps used to render bare `<li>`s inside a `space-y-2` `<ul>` with the browser's list markers
 * suppressed by the CSS reset — so they read as loose unrelated sentences rather than a list. A ticked
 * marker also says something the plain text does not: these are things you get, not things you must do.
 */
function Bullets({items}: {items: string[]}) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3">
          <span className="mt-0.5 size-icon rounded-full bg-accent-soft ring-1 ring-accent/30 flex items-center justify-center shrink-0">
            <CheckIcon className="size-icon-xs text-accent-fg" strokeWidth={2.5} />
          </span>
          <span className="text-fg-muted">{item}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * The shell every onboarding step renders into.
 *
 * **Left-aligned body, centred nothing.** Every screen here is multi-line paragraphs plus a list, and
 * the old layout centred the paragraphs while left-aligning the lists inside them — so the text block
 * changed alignment mid-screen. Centred ragged-both-edges copy at this length is hard to read anyway;
 * left-aligning all of it resolves the inconsistency in the direction that reads better.
 *
 * The screen is now a `surface` card on the page background rather than bare text floating in the
 * viewport, which gives the flow the same material as /home and /about.
 *
 * The `step-card*` classes name the four parts that move apart from one another between two steps
 * (`styles/globals.css`): the card changes size, the text slides, the bar and the buttons stay.
 */
function OnboardingScreen({
  step,
  title,
  content,
  footerText,
  onNext,
  onSkip,
  onBack,
  continueText = undefined,
  welcomeTitle,
}: OnboardingScreenProps) {
  const t = useT()

  return (
    <div className={cn(surface, 'step-card w-full max-w-2xl p-6 sm:p-10')}>
      <StepProgress
        current={step}
        total={TOTAL_STEPS}
        label={t('common.step_progress', 'Step {current} of {total}', {
          current: step,
          total: TOTAL_STEPS,
        })}
        className="step-card-progress mb-8"
      />

      <div className="step-card-content">
        {/* The welcome used to replace the title for two seconds and then swap out. Now it is a
          permanent line above the title, so the screen reads the same whenever you look at it. */}
        {welcomeTitle && (
          <p className="mb-2 text-body sm:text-lead font-semibold text-accent-fg">{welcomeTitle}</p>
        )}
        <h1 className={cn(screenTitle, 'mb-5')}>{title}</h1>

        <div className="text-body sm:text-lead/7 text-fg-muted leading-relaxed space-y-4">
          {content}
        </div>

        {footerText && (
          // Was `italic text-ink-500` — 3.5:1, and italic at 14px is the least legible thing on the
          // screen. Now a bounded aside that reads as a footnote through position and rule, not slant.
          <p className="mt-7 pl-4 border-l-2 border-accent/30 text-small text-fg-muted leading-relaxed">
            {footerText}
          </p>
        )}
      </div>

      <Col className="step-card-actions gap-4 mt-9">
        {/* This is the one action the screen wants you to take, but it was rendering with `Button`'s
            default `gray-outline` — a hairline pill with `text-fg-muted` copy, quieter than the
            underlined "Skip onboarding" sitting right below it. `cta` is the conversion style the
            sign-up button already uses, so the flow's forward action looks the same throughout.
            The arrow nudges right on hover to signal "next" rather than "submit". */}
        <Button
          onClick={onNext}
          size="xl"
          color="primary"
          className="group w-full gap-2 py-3.5 text-lead"
        >
          {continueText ?? t('common.continue', 'Continue')}
          <ArrowRightIcon
            className="size-icon transition-transform group-hover:translate-x-1"
            strokeWidth={2.5}
          />
        </Button>
        <div className="flex items-center justify-between gap-4">
          {/* Back moved down here beside Skip. It used to sit alone above the title, where it read as
              page chrome rather than as one of this screen's two secondary actions. */}
          {onBack ? (
            <button
              onClick={onBack}
              className="text-small font-medium text-fg-muted hover:text-fg transition-colors"
            >
              ← {t('common.back', 'Back')}
            </button>
          ) : (
            <span />
          )}
          <button
            onClick={onSkip}
            className="text-small font-medium text-fg-muted hover:text-fg underline underline-offset-4 transition-colors"
          >
            {t('onboarding.skip', 'Skip onboarding')}
          </button>
        </div>
      </Col>
    </div>
  )
}

/**
 * Who is here, before what the product does.
 *
 * The other three screens explain mechanics and rules. This one describes how members talk to each
 * other, in words taken from their own threads (paragraphs, precise questions, kind candour), so the
 * right person recognises themselves and the wrong one leaves before signing up. It describes
 * behaviour and names no group: the house rules comment explains why.
 *
 * It ends on moving to a call. An earlier draft was titled "Conversations here take days", which
 * read as if long written exchanges were the goal. They are the way in: a call is where two people
 * find out more, and sooner.
 */
function Step1HowMembersTalk({onNext, onSkip}: OnboardingStepProps) {
  const t = useT()
  const content = (
    <p>
      {/* Starts at "Expect": its first sentence, "We write in paragraphs", is now the title. */}
      {t(
        'onboarding.pace.body.v2',
        'Expect questions like "what would our relationship look like to you?" and blunt answers given kindly. As soon as a few messages show there\'s something to explore, our members move to calls.',
      )}
    </p>
  )

  return (
    <OnboardingScreen
      step={1}
      // The first words of its own text, in place of "It's all about depth", a word any app uses.
      title={t('onboarding.pace.title.v2', 'We write in paragraphs')}
      content={content}
      onNext={onNext}
      onSkip={onSkip}
      welcomeTitle={t('onboarding.welcome', 'Welcome to Compass!')}
    />
  )
}

function Step2NoHiddenAlgorithms({
  onNext,
  onSkip,
  onBack,
}: OnboardingStepProps & {onBack: () => void}) {
  const t = useT()
  // One idea per step, said once. The first draft of these screens restated each point three times
  // (body, bold closer, footer) and previewed the next two steps' topics — a reader on Reddit called
  // it out as padding. Step 2 is only: nobody ranks or picks for you, so you search. It used to be
  // two screens (the directory, then the filters), which was one idea told twice. How a score is
  // built is step 3.
  const content = (
    <>
      <p>
        {t(
          'onboarding.step1.body1',
          'Compass is a directory. All members are listed without boost. Filter by values, interests and location, or search the words in profiles.',
        )}
      </p>
      <p>
        {t(
          'onboarding.step2.body2',
          "Few people for you yet? Save a search and we'll tell you when someone new matches it.",
        )}
      </p>
    </>
  )

  return (
    <OnboardingScreen
      step={2}
      title={t('onboarding.step1.title', 'You decide who shows up')}
      content={content}
      onNext={onNext}
      onSkip={onSkip}
      onBack={onBack}
    />
  )
}

function Step3CompatibilityInspect({
  onNext,
  onSkip,
  onBack,
}: OnboardingStepProps & {onBack: () => void}) {
  const t = useT()
  // No link to /compatibility-score here: on the native apps, following it and coming back can lose
  // the visitor's place in this flow.
  const content = (
    <>
      <p>
        {t(
          'onboarding.step3.body1.v2',
          'Your score with someone comes from the compatibility questions and from your profiles. On each question you set:',
        )}
      </p>
      <Bullets
        items={[
          t('onboarding.step3.item1', 'Your own answer'),
          t('onboarding.step3.item2', 'Which answers you would accept from them'),
          t('onboarding.step3.item3', 'How much the question matters to you'),
        ]}
      />
      <p>
        {t(
          'onboarding.step3.body2.v3',
          'You can open the breakdown on profiles and see where you agree. We help you screen out dealbreakers and give you something to talk about, but we can\'t pick "the one".',
        )}
      </p>
    </>
  )

  return (
    <OnboardingScreen
      step={3}
      title={t('onboarding.step3.title', 'See why someone is at the top')}
      content={content}
      onNext={onNext}
      onSkip={onSkip}
      onBack={onBack}
    />
  )
}

/**
 * The house rules, last and bluntly.
 *
 * The three screens before it explain what Compass does; this one says what Compass expects, and
 * that it is enforced. It is the one screen that may make someone close the tab, and that is the
 * point: the people it puts off are the ones the reports are about, and everyone else reads it as
 * a promise about who they will meet.
 */
function Step4HowWeWrite({onNext, onSkip, onBack}: OnboardingStepProps & {onBack: () => void}) {
  const t = useT()
  // The opening lines ask for directness, intent and honesty as things to do. The rules follow as
  // titles only: their full texts name the same consequence twice, so the footer states it once.
  const content = (
    <>
      <p>
        {t(
          'onboarding.step4.rules.body1.v2',
          "Say early what you're looking for: what has to match, and where you're happy to differ. When you're not interested, say so instead of ghosting. Be authentic and describe yourself as you are!",
        )}
      </p>
      {/*<p>{t('onboarding.step4.rules.lead', 'Rules for a first message:')}</p>*/}
      <HouseRulesList dense titlesOnly />
    </>
  )

  return (
    <OnboardingScreen
      step={4}
      title={t('onboarding.step4.rules.title', 'What we ask of you')}
      content={content}
      footerText={t(
        'onboarding.step4.rules.footer',
        'Breaking those rules puts your account on hold for review.',
      )}
      onNext={onNext}
      onSkip={onSkip}
      onBack={onBack}
      continueText={t('onboarding.step3.continue', 'Get started')}
    />
  )
}

/**
 * The one screen here that is about other people rather than about the product.
 *
 * It is last on purpose: the first three explain what Compass does differently, and this one is the
 * thing that is true of every platform where strangers talk. Three lines, no lecture — the depth lives
 * on `/safety`, and the job of this screen is only to make sure nobody meets their first person here
 * without having seen the three patterns once.
 */
// function Step4StayingSafe({onNext, onSkip, onBack}: OnboardingStepProps & {onBack: () => void}) {
//   const t = useT()
//   const content = (
//     <>
//       <p>
//         {t(
//           'onboarding.step4.body1',
//           'Almost everyone here is exactly who they say they are. A few are not, and they all behave the same way.',
//         )}
//       </p>
//       <Bullets
//         items={[
//           t(
//             'onboarding.step4.item1',
//             'They push to move to WhatsApp or Telegram within a few messages',
//           ),
//           t('onboarding.step4.item2', 'They always have a reason not to get on a video call'),
//           t('onboarding.step4.item3', 'Sooner or later, there is money involved'),
//         ]}
//       />
//       <p>
//         {t(
//           'onboarding.step4.body2',
//           'Meet in public, get yourself there and back, and tell a friend where you are going.',
//         )}{' '}
//         <Link
//           href="/safety"
//           target="_blank"
//           className="text-primary-700 hover:text-primary-800 underline underline-offset-4"
//         >
//           {t('safety.link', 'Read the safety guide')}
//         </Link>
//       </p>
//     </>
//   )
//
//   return (
//     <OnboardingScreen
//       step={4}
//       title={t('onboarding.step4.title', 'Meeting people you have not met yet')}
//       content={content}
//       footerText={t(
//         'onboarding.step4.footer',
//         'Reporting an account is private — they never find out — and it is how we catch the ones doing this to twenty people at once.',
//       )}
//       onNext={onNext}
//       onSkip={onSkip}
//       onBack={onBack}
//       continueText={t('onboarding.step3.continue', 'Get started')}
//     />
//   )
// }

/** The step in `?step=`, which counts from 1, as an index. No `step` is the first screen. */
function stepFromQuery(value: string | string[] | undefined) {
  const n = Number(Array.isArray(value) ? value[0] : value)
  return Number.isInteger(n) ? Math.min(Math.max(n, 1), TOTAL_STEPS) - 1 : 0
}

/**
 * Each screen is a history entry of its own (`/onboarding`, then `?step=2` to `?step=4`), so the
 * phone's back button and a swipe back lead to the previous screen. The steps used to live in a
 * `useState` alone, and going back left the flow from whichever screen it was pressed on.
 *
 * The address is what decides the step, and the screen follows it through `runStepTransition`: the
 * step on screen is its own state, so the old one is still there for the browser to take a picture
 * of when the address has already changed. The entries are shallow routes of Next, not `pushState`
 * as on `/signup`: the address holds the step, so it survives a reload and coming back from
 * `/signup`, and the app's back button follows it like any other route.
 */
export default function OnboardingPage() {
  const router = useRouter()
  const urlStep = stepFromQuery(router.query.step)
  const [currentStep, setCurrentStep] = useState(urlStep)
  // The step on screen, for the effect below.
  const shownStep = useRef(urlStep)
  // False until the address has been read once: a page loaded on `?step=3` shows that step at
  // once, it does not slide there from the first.
  const addressRead = useRef(false)
  // Set when the browser has animated the change of entry itself (a swipe back on iOS): sliding
  // the screens as well would show the move twice. Read once by the effect below.
  const shownByBrowser = useRef(false)
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      shownByBrowser.current = !!(e as PopStateEvent & {hasUAVisualTransition?: boolean})
        .hasUAVisualTransition
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (!router.isReady) return
    const first = !addressRead.current
    addressRead.current = true
    const skip = first || shownByBrowser.current
    shownByBrowser.current = false
    const from = shownStep.current
    if (urlStep === from) return
    shownStep.current = urlStep
    const forward = urlStep > from
    runStepTransition(
      forward ? 'forward' : 'back',
      () => {
        setCurrentStep(urlStep)
        // Going back, Next puts the scroll back where that screen was left.
        if (forward) window.scrollTo(0, 0)
      },
      {skip},
    )
  }, [router.isReady, urlStep])

  // `scroll: false`: the scroll moves with the screens, inside the transition.
  const goToStep = (step: number, method: 'push' | 'replace' = 'push') =>
    router[method]({pathname: '/onboarding', query: step > 0 ? {step: step + 1} : {}}, undefined, {
      shallow: true,
      scroll: false,
    })

  const handleNext = () => {
    if (currentStep + 1 < TOTAL_STEPS) goToStep(currentStep + 1)
    else Router.push('/signup')
  }

  // Through history, like the phone's back button, so the two never disagree on what is behind.
  // A page opened on a later step with nothing behind it has no entry to go back to.
  const handleBack = () => {
    if (window.history.length > 1) router.back()
    else goToStep(currentStep - 1, 'replace')
  }

  const handleSkip = () => {
    Router.push('/signup')
  }

  const handleComplete = () => {
    Router.push('/signup')
    return <CompassLoadingIndicator />
  }

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return <Step1HowMembersTalk onNext={handleNext} onSkip={handleSkip} />
      case 1:
        return (
          <Step2NoHiddenAlgorithms onNext={handleNext} onSkip={handleSkip} onBack={handleBack} />
        )
      case 2:
        return (
          <Step3CompatibilityInspect onNext={handleNext} onSkip={handleSkip} onBack={handleBack} />
        )
      case 3:
        return <Step4HowWeWrite onNext={handleNext} onSkip={handleSkip} onBack={handleBack} />
      // case 4:
      //   return <Step4StayingSafe onNext={handleComplete} onSkip={handleSkip} onBack={handleBack} />
      default:
        return handleComplete()
    }
  }

  return (
    // <PageBase>
    //   <SEO
    //     title="Welcome to Compass - Onboarding"
    //     description="Get started with Compass - transparent dating without algorithms"
    //   />
    <Col className="min-h-screen items-center justify-center px-5 py-10">
      {/* Keyed on the step so each screen enters rather than swapping in place — the three screens are
          near-identical in shape, and without the transition a click reads as "nothing happened". */}
      {/* That is now the fallback, for a browser without view transitions. With them the wrapper is
          not built again: it enters once, with the page, and `runStepTransition` moves the screens.
          A screen entering on its own would be at its first, transparent frame when the browser
          takes the picture of the new step. */}
      <div
        key={supportsStepTransition() ? 'steps' : currentStep}
        className="animate-fade-up w-full flex justify-center"
      >
        {renderStep()}
      </div>
    </Col>
    // </PageBase>
  )
}
