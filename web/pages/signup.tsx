import {LOCALE_TO_LANGUAGE} from 'common/choices'
import {defaultLocale} from 'common/constants'
import {
  guessHeardAbout,
  type HeardAboutAnswer,
  heardAboutProps,
  restoreHeardAbout,
} from 'common/heard-about'
import {ProfileWithoutUser} from 'common/profiles/profile'
import {meetsSpaceRule, RULE_SPACE_SLUGS, type SpaceSlug} from 'common/spaces'
import {BaseUser} from 'common/user'
import {cleanDisplayName, cleanUsername} from 'common/util/clean-username'
import {removeNullOrUndefinedProps} from 'common/util/object'
import {randomString} from 'common/util/random'
import {sleep} from 'common/util/time'
import {isEmpty} from 'lodash'
import {useRouter} from 'next/router'
import {useEffect, useMemo, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {ensureDeviceToken} from 'web/components/auth-context'
import {BackButton} from 'web/components/back-button'
import {GuidePage} from 'web/components/doc/guide-page'
import {Col} from 'web/components/layout/col'
import {
  OptionalProfileUserForm,
  PROFILE_FORM_STEPS,
  ProfileFormStep,
} from 'web/components/optional-profile-form'
import {
  CREATING_PROFILE_MIN_MS,
  CREATING_PROFILE_READY_MS,
  CreatingProfileScreen,
} from 'web/components/profile/creating-profile-screen'
import {ProfileFormNav, ProfileFormSectionBar} from 'web/components/profile-form-nav'
import {initialRequiredState, RequiredProfileUserForm} from 'web/components/required-profile-form'
import {type FormSpaceJoins} from 'web/components/spaces/profile-form-notes'
import {SpaceOnboarding, type SpaceSignup} from 'web/components/spaces/space-onboarding'
import {AppToaster} from 'web/components/widgets/app-toaster'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {StepProgress} from 'web/components/widgets/step-progress'
import {surface} from 'web/components/widgets/surface'
import {useBioGuideInPlace} from 'web/hooks/use-bio-guide-in-place'
import {useProfileDraft} from 'web/hooks/use-profile-draft'
import {useTracking} from 'web/hooks/use-tracking'
import {api} from 'web/lib/api'
import {auth, CACHED_REFERRAL_USERNAME_KEY} from 'web/lib/firebase/users'
import {hapticSuccess} from 'web/lib/haptics'
import {loadBioGuide} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {getLocale} from 'web/lib/locale-cookie'
import {MarkdownDoc} from 'web/lib/markdown-doc'
import {forgetDraftTokens, getClaimedDraftToken} from 'web/lib/prebuilt-profile'
import {applyDraft, DraftState, readPendingDraft, signupDraftKey} from 'web/lib/profile-draft'
import {track} from 'web/lib/service/analytics'
import {forgetSignupSource, getSignupSource} from 'web/lib/signup-source'
import {cn} from 'web/lib/util/cn'
import {safeLocalStorage} from 'web/lib/util/local'
import {clearOnboardingFlag, getSignupSpace, setSignupSpace} from 'web/lib/util/signup'
import {runStepTransition} from 'web/lib/util/step-transition'

type Props = {
  /** Every locale's parsed bio guide (`/tips-bio`), keyed by locale code. */
  bioGuideDocs: Record<string, MarkdownDoc>
}

// The bio guide ships with the page because the native app shows it here, over the form, instead of
// at `/tips-bio` (see `useBioGuideInPlace`).
export const getStaticProps = async () => ({props: {bioGuideDocs: loadBioGuide()}})

export default function SignupPage({bioGuideDocs}: Props) {
  const [step, setStep] = useState(0)
  // The step on screen, for the `popstate` handler, which is set up once.
  const stepRef = useRef(0)
  // The bio guide over the form, in the native app. It is a history entry of its own, like a step.
  const bioGuide = useBioGuideInPlace()
  const [isSubmitting, setIsSubmitting] = useState(false)
  // The profile exists: the creation screen says so before the profile opens.
  const [isCreated, setIsCreated] = useState(false)
  // The main photo of the profile as it was sent, for that screen.
  const [submittedPhoto, setSubmittedPhoto] = useState<string | null>()
  const router = useRouter()
  useTracking('view signup page')

  const {locale} = useLocale()
  const language = LOCALE_TO_LANGUAGE[locale]
  const t = useT()

  // Sign-up from a space's landing page (docs/spaces.md §7): the space's own steps come first, before
  // the name. `pendingSpace` is the space still to be confirmed; `spaceSignup` is the membership those
  // steps produced, created with the profile. Read in an effect, since it lives in localStorage.
  const [pendingSpace, setPendingSpace] = useState<SpaceSlug | undefined>(undefined)
  const [spaceSignup, setSpaceSignup] = useState<SpaceSignup | undefined>(undefined)
  useEffect(() => setPendingSpace(getSignupSpace()), [])
  // An ordinary sign-up is offered a space too, under the field that makes it relevant (ticking
  // vegan, picking causes): what the visitor answered there, sent with the profile.
  const [spaceJoins, setSpaceJoins] = useState<FormSpaceJoins>({})

  // "Where did you hear about Compass?" on the name step, sent with the profile and stored apart from
  // it (common/src/place-suggestions.ts). Asked as "where did you see the link" when a referrer is
  // cached: the link says who, not where. Read in an effect, since it lives in localStorage.
  //
  // Asked in steps (common/src/heard-about.ts), and preselected from what the link already says:
  // the referring site or its `utm_source` gives the channel, `utm_content` the group when it names
  // a listed one. The guess is marked as one, and is not sent unless the visitor changes it. A
  // draft brought back below replaces it: what they entered themselves wins.
  const [heardAbout, setHeardAbout] = useState<HeardAboutAnswer>({})
  const [viaLink, setViaLink] = useState(false)
  useEffect(() => {
    setViaLink(!!safeLocalStorage?.getItem(CACHED_REFERRAL_USERNAME_KEY))
    const guess = guessHeardAbout(getSignupSource())
    if (guess) setHeardAbout((prev) => (isEmpty(prev) ? guess : prev))
  }, [])

  const [baseUser, setBaseUser] = useState<BaseUser>(getInitialBaseUser())

  const setBaseUserState = <K extends keyof BaseUser>(key: K, value: BaseUser[K] | undefined) => {
    setBaseUser((prevState) => ({...prevState, [key]: value}))
  }

  const username = baseUser.username
  const name = baseUser.name

  const [profileForm, setProfileForm] = useState<ProfileWithoutUser>({
    ...initialRequiredState,
    languages: language ? [language] : [],
  } as any)
  const setProfileState = (key: keyof ProfileWithoutUser, value: any) => {
    setProfileForm((prevState) => ({...prevState, [key]: value}))
  }

  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const historyStep = e.state?.signupStep ?? 0
      // The same step: the bio guide opening or closing over it, which sets the scroll itself.
      if (historyStep === stepRef.current) return
      const direction = historyStep > stepRef.current ? 'forward' : 'back'
      stepRef.current = historyStep
      // One card slides to the next (lib/util/step-transition.ts), unless the browser has already
      // animated this entry itself: a swipe back on iOS, which would then be shown twice.
      runStepTransition(
        direction,
        () => {
          setStep(historyStep)
          scrollTo(0, 0)
        },
        {skip: (e as PopStateEvent & {hasUAVisualTransition?: boolean}).hasUAVisualTransition},
      )
    }

    window.addEventListener('popstate', handlePopState)
    // Spread the existing state so we don't clobber Next.js's own routing
    // bookkeeping (__N/key/idx). Overwriting it desyncs the history index and
    // breaks back navigation for the rest of the session (notably the native
    // Android back button, which has no fallback).
    window.history.replaceState({...window.history.state, signupStep: 0}, '')

    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  useEffect(() => {
    if (auth.currentUser?.uid) setBaseUser(getInitialBaseUser())
  }, [auth.currentUser?.uid])

  // What has been entered is kept in the browser while the steps are gone through, and put back
  // when the page is opened again before the profile exists: a reload, or a click away, used to
  // start the sign-up over (docs/profile-drafts.md). Put back without asking, unlike on `/profile`:
  // there is no saved profile here that it could replace. The step is not kept, so the member
  // starts at the name again and finds each step as they left it.
  const [draftBase] = useState<DraftState>(() => ({
    profile: profileForm,
    name: '',
    username: '',
    extra: {heardAbout: {}, spaceJoins: {}},
  }))
  const draftKey = baseUser.id ? signupDraftKey(baseUser.id) : undefined
  // Nothing is written before the stored draft has been looked at, or it would be replaced by the
  // empty form.
  const [draftChecked, setDraftChecked] = useState(false)
  const [draftRestored, setDraftRestored] = useState(false)
  const [claiming, setClaiming] = useState(false)
  // The form holds a draft built from their public page: there is nothing left to fill in from a
  // text or a link, so the auto-fill step is not shown.
  const [fromPrebuilt, setFromPrebuilt] = useState(false)
  // A guess they have not touched is not something they entered: it is not kept in the draft.
  const draftExtra = useMemo(
    () => ({heardAbout: heardAbout.guessed ? {} : heardAbout, spaceJoins}),
    [heardAbout, spaceJoins],
  )
  const draft = useProfileDraft({
    storageKey: draftKey,
    base: draftBase,
    current: {profile: profileForm, name, username, extra: draftExtra},
    paused: !draftChecked,
  })
  useEffect(() => {
    if (!draftKey || draftChecked) return
    const found = readPendingDraft(draftKey, draftBase)
    if (found) {
      setProfileForm((prev) => applyDraft({profile: prev}, found).profile as ProfileWithoutUser)
      setBaseUser((prev) => ({
        ...prev,
        name: found.name ?? prev.name,
        username: found.username ?? prev.username,
      }))
      // Only an answer of their own: a draft that holds none (or the guess, as it was) leaves the
      // guess above in place.
      const restored = restoreHeardAbout(found.extra?.heardAbout)
      if (restored.channel && !restored.guessed) setHeardAbout(restored)
      if (found.extra?.spaceJoins) setSpaceJoins(found.extra.spaceJoins as FormSpaceJoins)
      setDraftRestored(true)
      toast(t('signup.draft_restored', 'We brought back what you had entered.'))
    }
    // A draft built from their public page, which they chose to claim (docs/prebuilt-profiles.md).
    // What they entered here themselves wins: it holds the claimed draft already, edits included.
    const claimedToken = getClaimedDraftToken()
    // Claimed on an earlier visit: what was brought back above is that draft, as they left it.
    if (found && claimedToken) setFromPrebuilt(true)
    if (found || !claimedToken) return setDraftChecked(true)
    setClaiming(true)
    api('claim-prebuilt-profile', {token: claimedToken})
      .then((view) => {
        if (view.status === 'gone') {
          forgetDraftTokens()
          toast.error(t('signup.claim_gone', 'Your draft profile is no longer available.'))
          return
        }
        setProfileForm((prev) => ({...prev, ...view.profile}))
        const draftName = cleanDisplayName(view.firstName)
        setBaseUser((prev) => ({...prev, name: draftName, username: cleanUsername(draftName)}))
        setDraftRestored(true)
        setFromPrebuilt(true)
        toast.success(
          t('signup.claimed', 'Your draft is filled in. Please review it in the next steps.'),
        )
      })
      .catch((e) => {
        // The token is kept: opening the page again tries again.
        console.error(e)
        toast.error(
          t('signup.claim_error', 'We could not load your draft profile. Reload to try again.'),
        )
      })
      .finally(() => {
        setClaiming(false)
        setDraftChecked(true)
      })
  }, [draftKey])

  // `inPageEntry`: the entry is this page's own (see `useBioGuideInPlace`).
  const advanceToStep = (nextStep: number) => {
    window.history.pushState({...window.history.state, signupStep: nextStep, inPageEntry: true}, '')
    stepRef.current = nextStep
    runStepTransition('forward', () => {
      setStep(nextStep)
      scrollTo(0, 0)
    })
  }

  const handleFinalSubmit = async (finalProfile?: ProfileWithoutUser) => {
    setSubmittedPhoto((finalProfile ?? profileForm).pinned_url)
    setIsSubmitting(true)
    const startedAt = Date.now()
    const referredByUsername = safeLocalStorage
      ? (safeLocalStorage.getItem(CACHED_REFERRAL_USERNAME_KEY) ?? undefined)
      : undefined

    const locale = getLocale()
    const deviceToken = ensureDeviceToken()
    try {
      const profile = removeNullOrUndefinedProps({
        ...(finalProfile ?? profileForm),
        referred_by_username: referredByUsername,
      }) as any
      const {interests, causes, work, ...otherProfileProps} = profile
      const result = await api('create-user-and-profile', {
        username,
        name,
        locale,
        deviceToken,
        profile: otherProfileProps,
        space: spaceSignup,
        // The server checks each rule again; the diet is checked here as well so a tick left
        // behind after unticking vegan is not sent. The same for the Covid-conscious space.
        alsoJoin: [
          ...RULE_SPACE_SLUGS.filter(
            (slug) => spaceJoins[slug] && meetsSpaceRule(slug, profile),
          ).map((slug) => ({slug})),
          ...(spaceJoins.impact?.length
            ? [{slug: 'impact' as const, paths: spaceJoins.impact}]
            : []),
        ],
        interests,
        causes,
        work,
        // Left out when empty, so an API that predates the question is not sent a prop it refuses.
        // The channel, the place and the post, each only when it was given.
        ...heardAboutProps(heardAbout),
        // The `utm_*` tags and the referring site of the visit that brought them
        // (web/lib/signup-source.ts). Undefined, so left out, when there is none.
        signupSource: getSignupSource(),
      })
      if (!result.user) throw new Error('Failed to create user and profile')

      track('complete registration')

      // The profile exists: nothing is left to bring back.
      draft.finish()
      clearOnboardingFlag()
      setSignupSpace(undefined)
      forgetSignupSource()
      forgetDraftTokens()

      // Stash the fresh profile data so the next page can use it immediately
      safeLocalStorage?.setItem('freshSignup', JSON.stringify(result))

      // Force onIdTokenChanged to re-fire — your AuthProvider listener
      // will then re-run getUserSafe, find the record, and call onAuthLoad
      await auth.currentUser?.getIdToken(true) // true = force refresh

      // The creation screen is given the time to draw itself, then to say the profile is ready
      // (`CreatingProfileScreen`). The page's code is fetched meanwhile. Timing of an animation,
      // not a wait for the data: the profile is in hand already.
      const profileUrl = `/${result.user.username}`
      router.prefetch(profileUrl)
      await sleep(CREATING_PROFILE_MIN_MS - (Date.now() - startedAt))
      // Felt as the needle settles: one event, not two.
      hapticSuccess()
      setIsCreated(true)
      await sleep(CREATING_PROFILE_READY_MS)

      router.push(`/${result.user.username}?fromSignup=true`)
    } catch (e) {
      console.error(e)
      toast.error('An error occurred during signup, try again later...')
      setIsSubmitting(false)
    }
  }

  // The name, then the profile's essentials one screen each, then the rest of the form on one page.
  // Step 0 is the name; every step after it is a slice of the same mounted form.
  const formSteps: ProfileFormStep[] = [
    // No auto-fill step either for a member who turned third-party AI off in the step before it
    // (docs/third-party-ai.md).
    ...PROFILE_FORM_STEPS.filter(
      (formStep) =>
        !((fromPrebuilt || profileForm.third_party_ai === false) && formStep === 'autofill'),
    ),
    'rest',
  ]
  const TOTAL_STEPS = 1 + formSteps.length
  const formStep = step >= 1 ? formSteps[Math.min(step, formSteps.length) - 1] : undefined
  const isRest = formStep === 'rest'

  return (
    <Col className="items-center">
      {bioGuide.shown && (
        <div className="w-full">
          <GuidePage
            doc={bioGuideDocs[locale] ?? bioGuideDocs[defaultLocale]}
            sampleLast
            showBack
          />
        </div>
      )}
      <AppToaster position={'top-center'} containerClassName="bottom-17.5!" />
      {isSubmitting ? (
        <CreatingProfileScreen ready={isCreated} name={name} photoUrl={submittedPhoto} />
      ) : (
        // Width is set per step rather than on the shared column. Step 1 is the eighteen-section form
        // plus its index, and inside a 4xl column the index left it about 550px wide — narrower than
        // the same form gets on /profile, with the page's whole right half empty.
        // Hidden, not unmounted, under the bio guide: the form holds everything entered so far.
        <Col className={cn('w-full px-6 py-4', bioGuide.shown && 'hidden')}>
          {/* `step-card-progress`: its own part of the move between two steps (globals.css). Left to
              the page's own fade, a step left with the page scrolled showed this header twice for
              a moment, where it was and where it is at the top. Named, it slides back into place. */}
          <div className="step-card-progress mx-auto w-full max-w-4xl">
            {/* No negative margin: the chevron lines up with the column's left edge, like every
                other thing on the page. Pulled out by 2 it hung into the page gutter. */}
            <BackButton className="mb-2 self-start" />
            {/* The flow had no progress indicator at all: two substantial form steps that looked alike,
              so the only way to learn there were two was to finish the first. The bar is deliberately
              the same component as /onboarding — those three screens lead directly here, and a reader
              who has just watched a 3-segment bar fill should recognise this as the next one. */}
            {!(pendingSpace && !spaceSignup) && (
              <StepProgress
                current={step + 1}
                total={TOTAL_STEPS}
                label={t('common.step_progress', 'Step {current} of {total}', {
                  current: step + 1,
                  total: TOTAL_STEPS,
                })}
                // Step 2 puts the section bar directly under this. `mb-7` plus the form row's own top
                // padding left 44px of empty page between the two, which read as the bar belonging to
                // the form below rather than to the header above it.
                className={isRest ? 'mb-4' : 'mb-7'}
              />
            )}
          </div>
          {claiming ? (
            <CompassLoadingIndicator />
          ) : pendingSpace && !spaceSignup ? (
            <SpaceOnboarding
              space={pendingSpace}
              profile={profileForm}
              setProfile={setProfileState}
              onDone={(signup) =>
                runStepTransition('forward', () => {
                  setSpaceSignup(signup)
                  scrollTo(0, 0)
                })
              }
              onNotMember={() => {
                // An ordinary sign-up from here on: nothing of the space is asked or registered.
                setSignupSpace(undefined)
                runStepTransition('forward', () => {
                  setPendingSpace(undefined)
                  scrollTo(0, 0)
                })
              }}
            />
          ) : step === 0 ? (
            // Card + centered, matching the /onboarding screens that lead directly here — two short
            // fields floating left in a wide column read as unfinished, not deliberate.
            // `step-card` and `step-card-content`: the card and what it holds, which move apart
            // between two steps (globals.css).
            <div className={cn(surface, 'step-card mx-auto w-full max-w-md p-6 sm:p-10')}>
              <div className="step-card-content">
                <RequiredProfileUserForm
                  data={baseUser}
                  setData={setBaseUserState}
                  onSubmit={async () => advanceToStep(1)}
                  heardAbout={{
                    value: heardAbout,
                    onChange: setHeardAbout,
                    viaLink,
                    // Signing up from a space: its groups come first in the suggestions.
                    space: spaceSignup?.slug ?? pendingSpace,
                  }}
                />
              </div>
            </div>
          ) : formStep ? (
            // One form instance for every step after the name, with only the classes around it
            // changing. A step can hold things that are not in the profile row yet (a recording, text
            // pasted for auto-fill, a photo mid-upload), and remounting between steps would drop them.
            //
            // The last step is the same index and width as /profile: it is the same long form, minus
            // the sections already seen. The index is hidden below `xl`, where there is no gutter to
            // put it in without pushing a list of links above the first field. The steps before it
            // are a card, like the name step, wide enough for the photo grid.
            <div
              className={cn(
                'mx-auto mb-2 flex w-full gap-10 pb-4',
                isRest ? 'max-w-6xl' : 'max-w-2xl',
              )}
            >
              {isRest && (
                <ProfileFormNav className="sticky top-8 hidden h-fit w-52 shrink-0 xl:flex" />
              )}
              <Col
                className={cn(
                  'w-full min-w-0',
                  isRest ? 'max-w-3xl' : cn(surface, 'step-card p-6 sm:p-10'),
                )}
              >
                {isRest && <ProfileFormSectionBar className="mb-4 xl:hidden" />}
                {/* The wrapper is there on every step, so the form under it is never built again.
                    Only a card step names it for the transition: the last step is a page, not a
                    card, and fades in with the rest of the page. */}
                <div className={cn(!isRest && 'step-card-content')}>
                  <OptionalProfileUserForm
                    // Built again if a draft arrives with the form already on the page: the keywords
                    // box and the height inputs take what they show from the profile once.
                    key={draftRestored ? 'restored' : 'new'}
                    profile={profileForm}
                    setProfile={setProfileState}
                    user={baseUser}
                    bottomNavBarVisible={false}
                    onSubmit={handleFinalSubmit}
                    // "Next" was true of a button with a step after it. This one ends the flow.
                    buttonLabel={t('signup.create_profile', 'Create profile')}
                    step={formStep}
                    signupSpace={spaceSignup?.slug}
                    spaceJoins={spaceJoins}
                    setSpaceJoins={setSpaceJoins}
                    onStepDone={() => advanceToStep(step + 1)}
                    onOpenBioGuide={bioGuide.open}
                    onBioEditor={draft.setBioEditor}
                    // Back through history rather than a jump, so the browser's Forward still leads
                    // to the last step afterwards.
                    onStepInvalid={(invalid) =>
                      window.history.go(formSteps.indexOf(invalid) + 1 - step)
                    }
                  />
                </div>
              </Col>
            </div>
          ) : (
            <CompassLoadingIndicator />
          )}
        </Col>
      )}
    </Col>
  )
}

function getInitialBaseUser() {
  // `john.doe_1` in an email reads as a name once the separators become spaces.
  const emailName = auth.currentUser?.email?.replace(/@.*$/, '').replace(/[^A-Za-z0-9]+/g, ' ')
  const name = cleanDisplayName(
    auth.currentUser?.displayName || emailName || 'User' + randomString(4),
  )
  const initialState = {
    id: auth.currentUser?.uid ?? '',
    // cleanUsername strips the spaces again, so the suggested username is unchanged.
    username: cleanUsername(name),
    name: name,
  }
  return initialState
}
