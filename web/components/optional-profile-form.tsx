import {CameraIcon, InformationCircleIcon} from '@heroicons/react/24/outline'
import * as Sentry from '@sentry/nextjs'
import {JSONContent} from '@tiptap/core'
import {Editor} from '@tiptap/react'
import {APIError} from 'common/api/utils'
import {
  CANNABIS_CHOICES,
  DEFAULT_NEUROTYPES,
  DEFAULT_ORIENTATIONS,
  DIET_CHOICES,
  EDUCATION_CHOICES,
  EXERCISE_CHOICES,
  EXTRA_NEUROTYPES,
  GENDERS,
  GENDERS_PLURAL,
  LANGUAGE_CHOICES,
  MBTI_CHOICES,
  NEUROTYPE_CHOICES,
  ORIENTATION_CHOICES,
  POLITICAL_CHOICES,
  PSYCHEDELICS_CHOICES,
  RACE_CHOICES,
  RELATIONSHIP_CHOICES,
  RELATIONSHIP_STATUS_CHOICES,
  RELIGION_CHOICES,
  ROMANTIC_CHOICES,
  SUBSTANCE_INTENTION_CHOICES,
  SUBSTANCE_PREFERENCE_CHOICES,
} from 'common/choices'
import {DRINKS_FREQUENCIES, drinksFrequency} from 'common/drinks'
import {
  canBeTrans,
  DEFAULT_GENDERS,
  joinGender,
  MAX_PRONOUNS_LENGTH,
  splitGender,
} from 'common/gender'
import {MAX_KIDS_CHOICE} from 'common/has-kids'
import {debug} from 'common/logger'
import {NO_MAX_DISTANCE, PREF_MAX_DISTANCE_CHOICES} from 'common/max-distance'
import {formatDistance} from 'common/measurement-utils'
import {isUrl} from 'common/parsing'
import {BIG5_ASPECT_KEYS, BIG5_ASPECT_LABELS, BIG5_ASPECTS} from 'common/profiles/big5-aspects'
import {ageFromBirthDate, MAX_PROFILE_AGE, MIN_PROFILE_AGE} from 'common/profiles/birth-date'
import {Profile, ProfileWithoutUser} from 'common/profiles/profile'
import {type ProfileSection} from 'common/profiles/visibility'
import {quotaRefusal} from 'common/rate-limit'
import {isVeganDiet, type SpaceSlug} from 'common/spaces'
import {BaseUser} from 'common/user'
import {removeNullOrUndefinedProps} from 'common/util/object'
import {concatJSONContent, parseJsonContentToText} from 'common/util/parse'
import {urlize} from 'common/util/string'
import {MINUTE_MS, sleep} from 'common/util/time'
import {WANTS_KIDS_STRENGTH_NAMES} from 'common/wants-kids'
import {invert, range} from 'lodash'
import {ReactNode, useEffect, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {AddOptionEntry} from 'web/components/add-option-entry'
import {SignupBio} from 'web/components/bio/editable-bio'
import {Button} from 'web/components/buttons/button'
import {mediaOnlyNodes} from 'web/components/chat/picture-only'
import {GendersPicker} from 'web/components/genders-picker'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {CustomLink} from 'web/components/links'
import {LLMExtractSection} from 'web/components/llm-extract-section'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {AgeRangeField} from 'web/components/profile/age-range-field'
import {BirthDateInput} from 'web/components/profile/birth-date-input'
import {HealthAccessibilityFields} from 'web/components/profile/health-fields'
import {VerifyPhotosLine} from 'web/components/profile/verify-photos-line'
import {
  City,
  CityRow,
  citySearchLimitMessage,
  profileToCity,
  useCitySearch,
} from 'web/components/search-location'
import {SocialLinksSection} from 'web/components/social-links-section'
import {
  CovidSpaceNotes,
  DietSpaceNotes,
  type FormSpaceJoins,
  ImpactSpaceNote,
} from 'web/components/spaces/profile-form-notes'
import {ImpactFields, VeganFields} from 'web/components/spaces/space-fields'
import {ThirdPartyAiField} from 'web/components/third-party-ai-setting'
import {VoiceAutofillSection} from 'web/components/voice-autofill-section'
import {Carousel} from 'web/components/widgets/carousel'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {
  fieldCol,
  fieldHelp,
  fieldLabel,
  fieldSubLabel,
  fieldTextareaAuto,
  fieldWidth,
} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {ModifierPill} from 'web/components/widgets/modifier-pill'
import {PlaceholderSizedTextarea} from 'web/components/widgets/placeholder-sized-textarea'
import {ShowMoreOptions} from 'web/components/widgets/show-more-options'
import {Slider} from 'web/components/widgets/slider'
import {overlay} from 'web/components/widgets/surface'
import {TypedInput, TypedTextarea} from 'web/components/widgets/typed-text'
import {ChoiceMap, useChoicesContext} from 'web/hooks/use-choices'
import {useFloatingAction} from 'web/hooks/use-floating-action'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useSpaces} from 'web/hooks/use-spaces'
import {api} from 'web/lib/api'
import {useLocale, useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {blobToBase64} from 'web/lib/util/blob'
import {cn} from 'web/lib/util/cn'
import {scrollIntoViewCentered} from 'web/lib/util/scroll'

import {AudienceOptions} from './profile/audience-chip'
import {
  FieldLabel,
  FieldVisibilityProvider,
  SectionAudienceChip,
  useSectionNarrowed,
} from './profile/field-visibility'
import {ProfileAccessManager} from './profile/profile-access'
import {AddPhotosWidget} from './widgets/add-photos'

const BIG5_KEYS = [
  'big5_openness',
  'big5_conscientiousness',
  'big5_extraversion',
  'big5_agreeableness',
  'big5_neuroticism',
] as const

/**
 * The absolute distance ceiling, in the "Who I'm looking for" section.
 *
 * Deliberately opt-in and deliberately nudged: the default is no limit, and the guidance says so,
 * because a ceiling here does nothing but delete people from both sides of the search. Somebody two
 * cities over who would have moved, or who travels, is exactly the match a casually-set 100 miles
 * removes — so the field is worth setting only when distance really is a dealbreaker.
 *
 * Off entirely until a city is on file: the distance is measured from that city, so without one the
 * control would collect an answer nothing could ever evaluate.
 */
function PrefMaxDistanceField(props: {
  profile: ProfileWithoutUser
  setProfile: <K extends keyof ProfileWithoutUser>(key: K, value: ProfileWithoutUser[K]) => void
  t: (key: string, fallback: string) => string
  /** Signup shows this section on a screen of its own, where the city field is not "above". */
  cityIsOnAnotherStep?: boolean
}) {
  const {profile, setProfile, t, cityIsOnAnotherStep} = props
  const {measurementSystem} = useMeasurementSystem()
  const hasCity = profile.city_latitude != null && profile.city_longitude != null

  const choicesMap: Record<string, number> = {
    ...Object.fromEntries(
      // Rounded to the nearest 10: these are five options off a list, not measurements, and the
      // kilometre conversion of a round mileage is not itself round.
      PREF_MAX_DISTANCE_CHOICES.map((miles) => [
        formatDistance(miles, measurementSystem, 10),
        miles,
      ]),
    ),
    [t('profile.optional.max_distance.any', 'Any distance')]: NO_MAX_DISTANCE,
  }

  return (
    <Col className={cn(fieldCol)}>
      <FieldLabel field="pref_max_distance">
        {t('profile.optional.max_distance', 'Who live at most this far from me')}
      </FieldLabel>
      <label className={cn('guidance')}>
        {hasCity
          ? t(
              'profile.optional.max_distance_description',
              'Leave this at "any distance" unless you only want to meet people who are currently close by. A limit here hides you from everyone beyond it, including the ones willing to relocate.',
            )
          : cityIsOnAnotherStep
            ? t(
                'profile.optional.max_distance_no_city_step',
                'Add your city in the Basics step to set a maximum distance.',
              )
            : t(
                'profile.optional.max_distance_no_city',
                'Add the city you live in above to set a maximum distance.',
              )}
      </label>
      <Carousel className="max-w-full">
        <ChoicesToggleGroup
          currentChoice={profile.pref_max_distance ?? NO_MAX_DISTANCE}
          choicesMap={choicesMap}
          disabled={!hasCity}
          // "Any distance" is the empty state and is already an option of its own, so there is
          // nothing for a second click to clear it to.
          allowDeselect={false}
          setChoice={(choice) =>
            setProfile('pref_max_distance', !choice || choice === NO_MAX_DISTANCE ? null : choice)
          }
        />
      </Carousel>
    </Col>
  )
}

/**
 * The sections signup walks through one screen at a time, in order, before the rest of the form.
 *
 * They are the fields a profile card is made of, plus the two that change how the others are filled
 * in (auto-fill, which can answer them all, and the default audience, which every field starts from).
 * All of them can be skipped.
 */
export const PROFILE_FORM_STEPS = [
  // Before auto-fill since 2026-12-29: this step also asks whether Compass may use third-party AI
  // (docs/third-party-ai.md), and auto-fill, which sends what it is given to a model, is skipped
  // when the answer is no. It was the second step.
  'visibility',
  'autofill',
  'basics',
  'photos',
  'profile_card',
  'seeking',
] as const
export type ProfileFormStep = (typeof PROFILE_FORM_STEPS)[number] | 'rest'

/**
 * One slice of the form. With no `step` (the `/profile` editor) every slice shows, exactly as before.
 * During signup only the current step's slice does, and `rest` is everything that is not a step.
 *
 * Hidden rather than unmounted, and `display: contents` when shown so the wrapper is invisible to the
 * form's own column layout. Unmounting would drop what a step holds outside the profile row: a
 * recording in progress, text pasted but not extracted yet, a photo still uploading.
 */
function FormSlice(props: {
  name: ProfileFormStep
  step: ProfileFormStep | undefined
  /**
   * Not drawn yet: the slice comes just after the page is on screen (`OptionalProfileUserForm`'s
   * `restDeferred`). Nothing is lost by it, since a slice not drawn yet holds nothing.
   */
  deferred?: boolean
  /** Left out altogether: auto-fill, for a member who turned third-party AI off. */
  off?: boolean
  children: ReactNode
}) {
  const {name, step, deferred, off, children} = props
  if (off) return null
  const shown = !step || step === name
  return (
    // `data-form-step-hidden` is what ProfileFormNav reads to leave these sections out of its index.
    <div className={shown ? 'contents' : 'hidden'} data-form-step-hidden={shown ? undefined : ''}>
      {!deferred && children}
    </div>
  )
}

/** The fields `/profile#<id>` jumps to and focuses, from a link elsewhere in the app. */
const HASH_FIELD_IDS = ['profile-headline', 'diet-details', 'impact-details', 'covid-details']

export const OptionalProfileUserForm = (props: {
  profile: ProfileWithoutUser
  setProfile: <K extends keyof ProfileWithoutUser>(key: K, value: ProfileWithoutUser[K]) => void
  user: BaseUser
  buttonLabel?: string
  bottomNavBarVisible?: boolean
  onSubmit: (profile?: ProfileWithoutUser) => Promise<void>
  /** Signup only: show this one slice of the form. Leave out to show the whole form. */
  step?: ProfileFormStep
  /** Called when the current step's button is pressed and the step has nothing left to fix. */
  onStepDone?: () => void
  /** Called when saving fails on a field that lives in another step, so the caller can show it. */
  onStepInvalid?: (step: ProfileFormStep) => void
  /**
   * In the native app: show the bio guide in place, instead of following the editor's link to
   * `/tips-bio` and losing the form (see `useBioGuideInPlace`).
   */
  onOpenBioGuide?: () => void
  /**
   * The bio's editor, each time there is one. The form only learns of the bio when the editor loses
   * focus; whoever keeps the unsaved changes reads it from here (`useProfileDraft`).
   */
  onBioEditor?: (editor: Editor | null) => void
  /**
   * Signup from a space's landing page: what that space's own steps already asked is not asked again
   * here (docs/spaces.md §7, "Diet is asked once").
   */
  signupSpace?: SpaceSlug
  /**
   * Signup only: the spaces offered under the diet and causes fields, and what the visitor answered
   * (docs/spaces.md §7.2). Without the setter nothing is offered, as on the profile page.
   */
  spaceJoins?: FormSpaceJoins
  setSpaceJoins?: (joins: FormSpaceJoins) => void
  /**
   * The profile page only: leave the long remainder of the form (Work to Socials, fifteen sections)
   * out of the drawing. The page passes `true` for its first drawing and `false` right after it is
   * on screen (`useAfterFirstPaint`), so opening the form waits for its first sections only.
   */
  restDeferred?: boolean
}) => {
  const {
    profile,
    user,
    buttonLabel,
    setProfile,
    onSubmit,
    bottomNavBarVisible = true,
    step,
    onStepDone,
    onStepInvalid,
    onOpenBioGuide,
    onBioEditor,
    signupSpace,
    spaceJoins,
    setSpaceJoins,
    restDeferred,
  } = props
  const isInImpactSpace = !!useSpaces().statusOf('impact')?.membership
  // One step on screen, as opposed to the whole form or the long remainder of it.
  const isSingleStep = !!step && step !== 'rest'
  // The floating submit button is on the page for everything but a single step, whose own button is
  // in the card: the consent banner moves above it for as long as it is.
  useFloatingAction(!isSingleStep, bottomNavBarVisible)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [uploadingImages, setUploadingImages] = useState(false)
  const [ageError, setAgeError] = useState<string | null>(null)
  // The free-text line under the three gender options. Open from the start for whoever has something in
  // it or picked non-binary (where it is the only place to say which word is theirs), one click away
  // for everyone else.
  const [showGenderDetails, setShowGenderDetails] = useState(
    () => !!(profile as any).gender_details?.trim(),
  )
  const genderDetailsVisible = showGenderDetails || profile.gender === GENDERS['Non-binary']
  // Pronouns are folded behind an "Add pronouns" link next to it. Read from the profile on every
  // render, not once at mount: an import or a restored draft can fill them after the form opened.
  const [showPronouns, setShowPronouns] = useState(false)
  const pronounsVisible = showPronouns || !!profile.pronouns?.trim()
  // Stored as one of five values, edited as one of three options plus a "trans" checkbox.
  const {base: genderBase, trans: genderIsTrans} = splitGender(profile.gender)
  // "Show more" reveals the rest of the options and the free-text line under them. Open from the start
  // for whoever already wrote something there, so their own text is never hidden from them.
  const [showAllOrientations, setShowAllOrientations] = useState(
    () => !!(profile as any).orientation_details?.trim(),
  )
  const [showAllNeurotypes, setShowAllNeurotypes] = useState(
    () =>
      !!(profile as any).neurotype &&
      ((profile as any).neurotype as string[]).some((v) => EXTRA_NEUROTYPES.includes(v as any)),
  )
  const t = useT()
  const {locale} = useLocale()

  const choices = useChoicesContext()

  const [keywordsString, setKeywordsString] = useState<string>(profile.keywords?.join(', ') || '')

  // `/profile#profile-headline`: go straight to the headline and put the cursor in it. The browser
  // cannot do this on its own — the form is not in the page yet when the hash is first looked up.
  // The same for the two "own words" fields the profile page invites its owner to fill
  // (`ProfileSpaceSections`): `#diet-details` and `#impact-details`. The Impact fields only appear
  // once the member's spaces have loaded, so this looks again when they do, and jumps once.
  // The same when the remainder of the form is drawn (`restDeferred`), where three of the four are.
  const jumpedToHashField = useRef(false)
  useEffect(() => {
    if (jumpedToHashField.current) return
    const id = window.location.hash.slice(1)
    if (!HASH_FIELD_IDS.includes(id)) return
    const field = document.getElementById(id)
    if (!field) return
    jumpedToHashField.current = true
    field.scrollIntoView({block: 'center'})
    field.focus({preventScroll: true})
  }, [isInImpactSpace, restDeferred])

  // None, 1, 2, 3, 4+
  const kidsChoices: [string, number][] = range(0, MAX_KIDS_CHOICE + 1).map((n) => [
    n === 0
      ? t('profile.optional.num_kids.none', 'None')
      : n === MAX_KIDS_CHOICE
        ? `${n}+`
        : String(n),
    n,
  ])

  const lookingRelationship = (profile.pref_relation_styles || []).includes('relationship')

  const heightFeet =
    typeof profile.height_in_inches === 'number'
      ? Math.floor(profile.height_in_inches / 12)
      : undefined

  const heightInches =
    typeof profile.height_in_inches === 'number' ? profile.height_in_inches % 12 : undefined

  const big5Labels: Record<(typeof BIG5_KEYS)[number], string> = {
    big5_openness: t('profile.big5_openness', 'Openness'),
    big5_conscientiousness: t('profile.big5_conscientiousness', 'Conscientiousness'),
    big5_extraversion: t('profile.big5_extraversion', 'Extraversion'),
    big5_agreeableness: t('profile.big5_agreeableness', 'Agreeableness'),
    big5_neuroticism: t('profile.big5_neuroticism', 'Neuroticism'),
  }
  const anyBig5AspectSet = BIG5_ASPECT_KEYS.some((k) => typeof profile[k] === 'number')
  // An aspect counts too: a row written past the form may hold one under a trait left blank.
  const anyBig5Set = BIG5_KEYS.some((k) => typeof profile[k] === 'number') || anyBig5AspectSet
  // Reset clears the aspects with the traits: they are one answer, under one label.
  const resetBig5 = () => [...BIG5_KEYS, ...BIG5_ASPECT_KEYS].forEach((k) => setProfile(k, null))
  // The five traits come first. A trait's two aspects are offered once it has a score. Each is a
  // score of its own, as a test reports it: moving one leaves the other and the trait where they
  // are (`common/src/profiles/big5-aspects.ts`).
  const anyBig5TraitSet = BIG5_KEYS.some((k) => typeof profile[k] === 'number')
  // `null`, not `undefined`: see the note above the Reset button.
  const clearBig5Aspects = (key: (typeof BIG5_KEYS)[number]) =>
    BIG5_ASPECTS[key].forEach((aspect) => setProfile(aspect, null))

  // The member's switch over third-party AI (docs/third-party-ai.md). On unless turned off.
  const thirdPartyAi = profile.third_party_ai !== false

  const [isExtracting, setIsExtracting] = useState(false)
  // Text first: pasting a link or some text works everywhere and asks for no microphone. Voice stays
  // one tab away, and is the tab shown when a recording from before a reload is waiting there.
  const [autofillMode, setAutofillMode] = useState<'voice' | 'link'>('link')
  const [parsingEditor, setParsingEditor] = useState<any>(null)
  const [extractionError, setExtractionError] = useState<string | null>(null)
  // Auto-fill can populate every field on the page, which makes the profile *look* finished — and a
  // source page without images leaves it without a photo (one with images donates its first as the
  // pinned photo). Set on a successful extraction; the banner itself also checks that there is
  // still no photo, so it disappears the moment one arrives.
  const [remindAboutPhotos, setRemindAboutPhotos] = useState(false)
  const [isAdvancing, setIsAdvancing] = useState(false)
  const photosRef = useRef<HTMLDivElement>(null)
  const hasPhotos = !!profile.photo_urls?.length || !!profile.pinned_url
  const showPhotoReminder = remindAboutPhotos && !hasPhotos

  /**
   * What to say when the API refused an auto-fill for its quota (docs/rate-limiting.md), or null for
   * any other error. A member's own quota for the day says when to come back; the ceiling of the
   * whole site, and a count that cannot be read, say that auto-fill is paused.
   */
  const quotaSentence = (error: unknown, kind: 'voice' | 'import') => {
    const refusal = quotaRefusal(error)
    if (!refusal) return null
    if (refusal.kind !== 'own') {
      return t(
        'profile.autofill.quota.paused',
        'Auto-fill is paused for today. You can fill in the form by hand.',
      )
    }
    return kind === 'voice'
      ? t(
          'profile.autofill.quota.voice',
          "You have used today's voice recordings. Type or paste your text instead, or try again in about {hours} h.",
          {hours: refusal.hours},
        )
      : t(
          'profile.autofill.quota.import',
          "You have used today's imports. Fill in the form by hand, or try again in about {hours} h.",
          {hours: refusal.hours},
        )
  }

  const runExtraction = async (input: {
    content?: string
    url?: string
    source: 'text' | 'url' | 'voice'
  }): Promise<Partial<ProfileWithoutUser>> => {
    setIsExtracting(true)
    setExtractionError(null)
    const startTime = Date.now()
    // The progress bar times itself (see `ExtractionProgressBar`): it is mounted while
    // `isExtracting` is true, so there is no timer to start or clear here.
    const payload = {locale, username: user.username, ...input}
    try {
      let extractedProfile: Partial<ProfileWithoutUser> = {}
      let status: string | undefined = 'pending'
      // The extraction runs after the first call has already answered `pending`, so a failure it
      // hits — an unreadable page, a blocked host — comes back in the body rather than as a thrown
      // APIError. Kept here so the catch below can show it the same way it shows a synchronous one.
      let serverMessage: string | undefined
      while (status === 'pending') {
        const elapsedMs = Date.now() - startTime
        if (elapsedMs > 10 * MINUTE_MS) {
          throw new Error('Extraction timed out after 10 minutes')
        }
        const response = await api('llm-extract-profile', payload)
        status = response.status
        serverMessage = response.error
        debug(response)
        if (status === 'pending') {
          await sleep(1000)
        }
        extractedProfile = response.profile
      }
      if (status !== 'success') {
        throw serverMessage
          ? new APIError(400, serverMessage)
          : new Error('Failed to extract profile')
      }
      extractedProfile = removeNullOrUndefinedProps(extractedProfile)
      for (const data of Object.entries(extractedProfile)) {
        const key = data[0] as keyof ProfileWithoutUser
        let value = data[1]
        // The extractor answers taxonomy fields with names. Names that match something the picker
        // already has loaded are swapped for their id so the chip shows the canonical spelling
        // straight away; the rest are left as names and resolved on save by `setProfileOptions`,
        // which matches case-insensitively and through the alias table — so an extracted "video
        // games" lands on the existing "Video games" rather than creating a second one. There is
        // no longer a local copy of the table to graft unknown names onto: `OptionPicker` renders
        // a not-yet-created name as its own chip.
        const optionChoices: ChoiceMap | undefined =
          key === 'interests' || key === 'causes' || key === 'work' ? choices[key] : undefined
        if (optionChoices) {
          const converter = invert(optionChoices)
          value = (value as string[]).map((name: string) => converter[name] ?? name)
          debug({value, converter})
        } else if (key === 'keywords') setKeywordsString((value as string[]).join(', '))
        ;(extractedProfile as Record<string, unknown>)[key] = value
      }
      // Pasted text *is* the bio, so it is stored verbatim. A URL's bio comes back from the fetched
      // page, and a voice bio is written by the LLM — a raw speech transcript reads terribly.
      if (input.source === 'text') extractedProfile.bio = parsingEditor?.getJSON?.()

      // A follow-up is an addition, not a correction: someone who remembered one more
      // thing to say should not lose everything they already had. Only the bio behaves this way —
      // the structured fields still take the newest answer, since those are single-valued.
      if (extractedProfile.bio) {
        const existingBio = profile.bio as JSONContent | null | undefined
        if (parseJsonContentToText(existingBio).trim()) {
          extractedProfile.bio = concatJSONContent(existingBio, extractedProfile.bio as JSONContent)
        }
      }
      debug({
        text: parsingEditor?.getText?.(),
        json: parsingEditor?.getJSON?.(),
        extracted: extractedProfile,
      })

      for (const key of Object.keys(extractedProfile) as (keyof ProfileWithoutUser)[]) {
        setProfile(key, extractedProfile[key] as ProfileWithoutUser[typeof key])
      }

      parsingEditor?.commands?.clearContent?.()

      toast.success(
        // "Below" is the rest of the page on /profile. During signup the fields are on the screens
        // that follow, not under this one.
        isSingleStep
          ? t(
              'profile.llm.extract.success_steps',
              'Profile data extracted! Please review it in the next steps.',
            )
          : t('profile.llm.extract.success', 'Profile data extracted! Please review below.'),
      )

      setRemindAboutPhotos(true)

      return extractedProfile
    } catch (error) {
      console.error(error)
      // A 400 is the backend telling the user something specific and actionable — that LinkedIn
      // cannot be scraped, say — which is far more use than the catch-all below.
      const apiMessage = error instanceof APIError && error.code === 400 ? error.message : null
      // The day's imports are used up, or auto-fill is paused for everyone: said as that, and not
      // reported, since nothing failed.
      const quotaMessage = quotaSentence(error, 'import')
      setExtractionError(
        quotaMessage ??
          apiMessage ??
          t(
            'profile.llm.extract.error',
            'Profile extraction failed. No worries, you can fill in your profile manually, or save it now and come back to extract later.',
          ),
      )
      // The error alone. The payload is what the member pasted or linked to describe themselves, and
      // it does not go to Sentry (the privacy policy, under Sentry). The member is already on the
      // report, by id and username (`auth-context.tsx`).
      if (!quotaMessage) {
        Sentry.captureException(error, {
          // contexts: {'Error Info': {}}, // only strings as values (not nested objects)
          extra: {locale: payload.locale},
        })
      }
    } finally {
      setIsExtracting(false)
    }
    return {}
  }

  // What the last extraction that gave nothing was given. It stays in the box, and saving the form
  // does not try it a second time: see `handleSubmit`.
  const failedExtractionText = useRef<string | null>(null)

  const handleLLMExtract = async (): Promise<Partial<ProfileWithoutUser>> => {
    // Trimmed before the check: a box holding only a picture gives blank lines, which are no text to
    // read, and the API refuses them (COMPASS-5X).
    const llmContent = (parsingEditor?.getText?.() ?? '').trim()
    if (!llmContent) {
      toast.error(
        mediaOnlyNodes(parsingEditor?.getJSON?.())
          ? t(
              'profile.llm.extract.error_picture_only',
              'We cannot read pictures. Paste a link or your text instead.',
            )
          : t('profile.llm.extract.error_empty', 'Please enter content to extract from'),
      )
      return {}
    }
    const extracted = await (isUrl(llmContent)
      ? runExtraction({url: urlize(llmContent), source: 'url'})
      : runExtraction({content: llmContent, source: 'text'}))
    failedExtractionText.current = Object.keys(extracted).length ? null : llmContent
    return extracted
  }

  // During signup the extracted fields sit on the screens that follow (the toast says so), so a
  // successful extraction moves on to them rather than leaving the member to press Next over an
  // emptied box or a recorder back at its start. The same for a link, pasted text and a recording.
  // A failed extraction comes back empty and stays on this screen, with its message.
  const advanceAfterExtraction = (extracted: Partial<ProfileWithoutUser>) => {
    if (step === 'autofill' && Object.keys(extracted).length > 0) {
      track('signup step done', {step, filled: true})
      onStepDone?.()
    }
  }

  const handleTranscribe = async (blob: Blob): Promise<string | null> => {
    setExtractionError(null)
    try {
      const audio = await blobToBase64(blob)
      const {transcript} = await api('transcribe-audio', {
        audio,
        mimeType: blob.type || 'audio/webm',
        locale,
      })
      return transcript
    } catch (error) {
      console.error(error)
      // The day's recordings are used up, or auto-fill is paused for everyone: said as that, and not
      // reported, since nothing failed.
      const quotaMessage = quotaSentence(error, 'voice')
      setExtractionError(
        quotaMessage ??
          t(
            'profile.voice.error.transcription',
            'We could not transcribe your recording. Your recording is still here. Try again, or fill in your profile manually.',
          ),
      )
      if (quotaMessage) return null
      // No `user` here: the report already carries the member's id and username, and nothing else of
      // the account goes to Sentry.
      Sentry.captureException(error, {
        extra: {mimeType: blob.type, size: blob.size},
      })
      return null
    }
  }

  const errorToast = () => {
    toast.error(t('profile.optional.error.invalid_fields', 'Some fields are incorrect...'))
  }

  // Off the birth date rather than `age`, which the database derives — an auto-fill that only worked
  // out an approximate year still has to clear 18.
  const validateAge = (p: ProfileWithoutUser) => {
    const finalAge = ageFromBirthDate(p['birth_date']) ?? p['age']
    if (typeof finalAge !== 'number') return true
    if (finalAge < MIN_PROFILE_AGE) {
      setAgeError(t('profile.optional.age.error_min', 'You must be at least 18 years old'))
      errorToast()
      return false
    }
    if (finalAge > MAX_PROFILE_AGE) {
      setAgeError(t('profile.optional.age.error_max', 'Please enter a valid age'))
      errorToast()
      return false
    }
    return true
  }

  // Whether the step on screen has anything in it, which is what its button says: "Skip" over an
  // empty step, "Next" over a filled one. Every step is optional, and a button that reads "Next"
  // over empty fields does not say so.
  const stepHasContent = (() => {
    switch (step) {
      case 'autofill':
        // Set by a successful extraction. The pasted-text box is not counted: its text lives in the
        // editor, and reading it here would re-render the whole form on every keystroke.
        return remindAboutPhotos
      case 'basics':
        return !!(profile.birth_date || profile.gender || profile.city)
      case 'photos':
        return hasPhotos
      case 'profile_card':
        return !!(profile.headline?.trim() || profile.keywords?.length)
      case 'seeking':
        return !!(
          profile.pref_gender?.length ||
          profile.pref_relation_styles?.length ||
          profile.pref_age_min != null ||
          profile.pref_age_max != null ||
          profile.pref_max_distance != null
        )
      default:
        // "Who can see this" always has an answer: one of the two audiences is selected from the start.
        return true
    }
  })()

  const handleStepNext = async () => {
    setIsAdvancing(true)
    try {
      if (step === 'autofill' && parsingEditor?.getText?.()?.trim() && !extractionError) {
        // Text pasted but never extracted. Extract now, so the steps that follow arrive filled in
        // rather than at the very end, when the form is saved. A failure stays on this screen with
        // its message; the next press moves on regardless, so nobody is held here by a bad link.
        const extracted = await handleLLMExtract()
        if (Object.keys(extracted).length === 0) return
      }
      if (step === 'basics' && !validateAge(profile)) return
      track('signup step done', {step, filled: stepHasContent})
      onStepDone?.()
    } finally {
      setIsAdvancing(false)
    }
  }

  const handleSubmit = async () => {
    // From the first press, not after the extraction below: it can take a quarter of a minute, and
    // a button that stayed live through it was pressed again, which created the account twice (the
    // second answer was an error).
    setIsSubmitting(true)
    let finalProfile = profile

    // Not gated on the visible tab: the editor stays mounted either way, so text typed here is real
    // content the user would not expect us to drop just because they switched tabs before saving.
    // Except a link or a text that has already failed, which sits in the box of an earlier sign-up
    // step: reading it again only makes the member wait for the same failure.
    const pendingText = (parsingEditor?.getText?.() ?? '').trim()
    if (pendingText && pendingText !== failedExtractionText.current) {
      const extractedProfile = await handleLLMExtract()
      finalProfile = {...profile, ...extractedProfile}
    }

    if (!validateAge(finalProfile)) {
      setIsSubmitting(false)
      // The birth date is on an earlier screen during signup, so its error would be out of sight.
      if (step && step !== 'basics') onStepInvalid?.('basics')
      return
    }

    track('submit optional profile')

    await onSubmit(finalProfile)

    choices.refreshInterests()
    choices.refreshCauses()
    choices.refreshWork()

    setIsSubmitting(false)
  }

  function setProfileCity(inputCity: City | undefined) {
    if (!inputCity) {
      setProfile('geodb_city_id', null)
      setProfile('city', '')
      setProfile('region_code', null)
      setProfile('country', null)
      setProfile('city_latitude', null)
      setProfile('city_longitude', null)
    } else {
      const {
        geodb_city_id,
        city,
        region_code,
        country,
        latitude: city_latitude,
        longitude: city_longitude,
      } = inputCity
      setProfile('geodb_city_id', geodb_city_id)
      setProfile('city', city)
      setProfile('region_code', region_code)
      setProfile('country', country)
      setProfile('city_latitude', city_latitude)
      setProfile('city_longitude', city_longitude)
    }
  }

  function profileToRaisedInCity(profile: Profile): City | undefined {
    if (profile.raised_in_geodb_city_id && profile.raised_in_lat && profile.raised_in_lon) {
      return {
        geodb_city_id: profile.raised_in_geodb_city_id,
        city: profile.raised_in_city ?? null,
        region_code: profile.raised_in_region_code ?? '',
        country: profile.raised_in_country ?? '',
        country_code: '',
        latitude: profile.raised_in_lat,
        longitude: profile.raised_in_lon,
      }
    }
    return undefined
  }

  function setProfileRaisedInCity(inputCity: City | undefined) {
    if (!inputCity) {
      setProfile('raised_in_geodb_city_id', null)
      setProfile('raised_in_city', null)
      setProfile('raised_in_region_code', null)
      setProfile('raised_in_country', null)
      setProfile('raised_in_lat', null)
      setProfile('raised_in_lon', null)
    } else {
      const {geodb_city_id, city, region_code, country, latitude, longitude} = inputCity
      setProfile('raised_in_geodb_city_id', geodb_city_id)
      setProfile('raised_in_city', city)
      setProfile('raised_in_region_code', region_code)
      setProfile('raised_in_country', country)
      setProfile('raised_in_lat', latitude)
      setProfile('raised_in_lon', longitude)
    }
  }

  return (
    <FieldVisibilityProvider
      profile={profile}
      setFieldVisibility={(next) => setProfile('field_visibility', next)}
    >
      {/* `pb-32`: the bio editor is the last element on the page, so when it is focused there is
          nothing below it to scroll into — the document simply ends, and no amount of
          `scrollIntoView` can lift its toolbar off the bottom edge. This reserves scrollable room
          below the form so the toolbar can clear the viewport edge (and the floating submit button). */}
      <Col
        className={cn(
          'gap-8 max-w-3xl',
          // A single step is a short card with its own button at the bottom: no bio editor to make
          // room under, and its heading is the first thing in the card, so it needs no leading space.
          isSingleStep ? '[&_[data-form-section]]:mt-0' : 'pb-32',
        )}
        data-profile-form
      >
        <FormSlice name="rest" step={step}>
          {/* This sentence is the single most abandonment-reducing thing on the page — it tells you the
            eighteen sections below are all skippable. It was rendered in `.guidance`: 14px at 70%
            opacity, i.e. styled like fine print, which is exactly backwards. */}
          <div className="border-accent flex items-start gap-3 border-l-2 pl-4">
            <InformationCircleIcon
              className="size-icon text-accent-fg shrink-0 mt-0.5"
              strokeWidth={1.8}
            />
            <p className={fieldHelp}>
              {t(
                'profile.optional.subtitle',
                'Although all the fields below are optional, they are critical to allow people to understand you and connect with you.',
              )}
            </p>
          </div>
        </FormSlice>
        <FormSlice name="visibility" step={step}>
          {/* First section on purpose (docs/profile-visibility.md): it sets the default that every
            field's own chip below starts from, so a new member can change it before typing anything.
            It used to be the last section — "and who gets to see all that" — and before that the only
            way to change this was a dropdown item on your own profile page, which meant a new member
            who did not want to be listed publicly had to notice it and untick it after signup —
            after the profile was already public. */}
          <Category
            title={t('profile.optional.category.visibility', 'Who can see your profile')}
            className={'mt-0'}
          />

          <Col className={cn(fieldCol)}>
            {/* The same rows as in a field's own menu — icon, name, what it means — so the default and
              its exceptions are chosen from one vocabulary. Each option explains itself, which is
              why the sentence that used to define "public" and "members-only" above is gone. It was
              a pair of pills ("Anyone on the web" / "Compass members only") before that. */}
            <AudienceOptions
              layout="cards"
              audiences={['public', 'member']}
              value={profile.visibility === 'member' ? 'member' : 'public'}
              onPick={(audience) =>
                setProfile('visibility', audience as ProfileWithoutUser['visibility'])
              }
            />
            {/* `mt-2`: the column's own 6px gap is sized for a label sitting on its control. This is a
                note under two bordered cards, and at 6px it read as stuck to their bottom edge. */}
            <label className={cn('guidance mt-2')}>
              {t(
                'profile.optional.field_visibility_hint',
                'This is the default but each field has its own control, so you can show specific information to more or fewer people. You can change this at any time.',
              )}
            </label>
            {/* The two things a visitor reads on a profile that are not written in this form — the
              compatibility answers and the endorsements others leave — so their controls live here,
              with the setting they are exceptions to. */}
            {/* Not on the signup step, which is the one choice and nothing else: a new member has no
              answers and no endorsements yet, and both controls are on /profile once they do. */}
            {!step && (
              <>
                <FieldLabel field="answers">
                  {t('profile.field.answers', 'Compatibility answers')}
                </FieldLabel>
                <FieldLabel field="endorsements">
                  {t('profile.field.endorsements', 'Endorsements')}
                </FieldLabel>
              </>
            )}
            {/* The signup step asks one more thing here (Martin, 2026-12-29, after proposal 81):
              whether Compass may use third-party AI for this member. On unless they turn it off,
              and asked before the auto-fill step, which is skipped when it is off, and before
              anyone can write to them. On /profile the switch is in the settings, under Privacy
              (docs/third-party-ai.md). */}
            {step && (
              <ThirdPartyAiField
                checked={thirdPartyAi}
                onChange={(checked) => setProfile('third_party_ai', checked)}
              />
            )}
            {/* Only once the profile exists: during signup there is nobody to have approved yet, and
              no account for the request to be made as. */}
            {profile.id != null && (
              <ProfileAccessManager className="text-accent-fg text-small" profile={profile} />
            )}
          </Col>
        </FormSlice>
        {/* Not drawn at all for a member who turned third-party AI off (docs/third-party-ai.md):
          everything in it sends what it is given to a model. Signup skips the step too. */}
        <FormSlice name="autofill" step={step} off={!thirdPartyAi}>
          <Category title={t('profile.llm.extract.title', 'Auto-fill')} className={'mt-0'} />
          {/* Two ways in, one at a time: showing both a recorder and a text editor at once reads as
            two things to do rather than a choice between them. */}
          {/* Underlined tabs rather than a segmented pill. The selected segment was `bg-canvas-0` —
            pure black in the dark ramp — so the active tab read as a hole punched in the page rather
            than the raised one. An underline needs no fill to say which is selected. */}
          <Row className="border-line w-full gap-6 border-b">
            {(
              [
                ['link', t('profile.autofill.by_link', 'By link or text')],
                ['voice', t('profile.autofill.by_voice', 'By voice')],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAutofillMode(mode)}
                aria-pressed={autofillMode === mode}
                disabled={isExtracting}
                className={cn(
                  '-mb-px border-b-2 px-1 pb-3 text-small transition-colors disabled:cursor-not-allowed',
                  autofillMode === mode
                    ? 'border-accent text-fg'
                    : 'border-transparent text-fg-muted hover:text-fg',
                )}
              >
                {label}
              </button>
            ))}
          </Row>
          {/* Both panels stay mounted and the inactive one is hidden, rather than swapped out.
            Unmounting the recorder would tear down an in-progress recording and drop any transcript
            corrections the moment someone peeked at the other tab. `display: none` also keeps the
            hidden panel out of the flex layout and away from assistive tech. */}
          <div className={cn(autofillMode !== 'voice' && 'hidden')}>
            <VoiceAutofillSection
              onTranscribe={handleTranscribe}
              onExtract={async (transcript) => {
                const extracted = await runExtraction({content: transcript, source: 'voice'})
                advanceAfterExtraction(extracted)
                return Object.keys(extracted).length > 0
              }}
              isExtracting={isExtracting}
              isSubmitting={isSubmitting}
              onRestored={() => setAutofillMode('voice')}
            />
          </div>
          <div className={cn(autofillMode !== 'link' && 'hidden')}>
            <LLMExtractSection
              parsingEditor={parsingEditor}
              setParsingEditor={setParsingEditor}
              isExtracting={isExtracting}
              isSubmitting={isSubmitting}
              onExtract={async () => {
                const extracted = await handleLLMExtract()
                advanceAfterExtraction(extracted)
              }}
            />
          </div>
          {extractionError && (
            // Now that the backend's own wording reaches this box, it holds full sentences rather than
            // a bare "extraction failed" — so it gets the same roomy treatment as the notice below.
            <p
              role="alert"
              className="rounded-card bg-danger/10 ring-1 ring-danger/30 p-4 text-small text-fg"
            >
              {extractionError}
            </p>
          )}
          {/* Not during signup: the photos step is two screens on and cannot be missed. */}
          {showPhotoReminder && !step && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-card bg-accent-soft ring-1 ring-accent/30 p-4"
            >
              <CameraIcon className="size-icon text-accent-fg shrink-0 mt-0.5" strokeWidth={1.8} />
              <Col className="gap-2">
                <p className={fieldHelp}>
                  {t(
                    'profile.optional.photo_reminder',
                    'One thing we cannot fill in for you: your photos. They are still an important thing people look at (at least just to visually identify you), so do not leave without adding one or two.',
                  )}
                </p>
                <button
                  type="button"
                  className="text-accent-fg self-start text-small font-medium hover:underline"
                  onClick={() => {
                    if (photosRef.current) scrollIntoViewCentered(photosRef.current)
                  }}
                >
                  {t('profile.optional.photo_reminder.cta', 'Take me to photos')}
                </button>
              </Col>
            </div>
          )}
        </FormSlice>
        <FormSlice name="basics" step={step}>
          {/* The rule that used to sit here (`border border-b`, which draws two) is now owned by
            `Category` itself, so every section boundary is drawn the same way. */}
          <Category
            section="basics"
            title={t('profile.optional.category.basics', 'Basics')}
            className={'mt-0'}
          />

          <Col className={cn(fieldCol)}>
            <BirthDateInput
              birthDate={profile['birth_date']}
              error={ageError}
              setError={setAgeError}
              onChange={(birthDate) => {
                setProfile('birth_date', birthDate)
                // The database derives `age` from the date on write; keeping the local row in step
                // means the preview card and the compatibility hints don't lag a save behind.
                setProfile('age', ageFromBirthDate(birthDate))
              }}
            />
          </Col>

          {/* Full width so the audience chip on the label lines up with the others at the column's edge. */}
          <Row className={'w-full items-center gap-2'}>
            <Col className={'w-full gap-1'}>
              <FieldLabel field="gender">{t('profile.optional.gender', 'Gender')}</FieldLabel>
              <ChoicesToggleGroup
                currentChoice={genderBase}
                choicesMap={
                  Object.fromEntries(
                    Object.entries(GENDERS)
                      .filter(([, v]) => DEFAULT_GENDERS.includes(v))
                      .map(([k, v]) => [t(`profile.gender.${v}`, k), v]),
                  ) as any
                }
                // Keeps the box ticked when switching between Woman and Man; it drops for non-binary.
                setChoice={(c) => setProfile('gender', joinGender(c, genderIsTrans))}
              >
                {/* "Trans" qualifies the answer rather than being a fourth one, so it sits in the same row
                  as a pill of its own kind: past a hairline, dashed until it is on, and in the tinted
                  selected state rather than the filled one the three options use. A checkbox on a line
                  of its own underneath read as a separate, heavier question. */}
                {canBeTrans(genderBase) && (
                  <ModifierPill
                    divider
                    checked={genderIsTrans}
                    onChange={(on) => setProfile('gender', joinGender(genderBase ?? null, on))}
                    label={t('profile.gender.trans', 'Trans')}
                  />
                )}
                {!genderDetailsVisible && (
                  <ShowMoreOptions
                    label={t('profile.gender.add_details', 'Add details')}
                    onClick={() => setShowGenderDetails(true)}
                  />
                )}
                {!pronounsVisible && (
                  <ShowMoreOptions
                    label={t('profile.optional.pronouns_add', 'Add pronouns')}
                    onClick={() => setShowPronouns(true)}
                  />
                )}
              </ChoicesToggleGroup>
              {genderDetailsVisible && (
                <>
                  <p className={cn(fieldSubLabel, 'mt-1')}>
                    {t('profile.optional.details', 'Details')}
                  </p>
                  <TypedInput
                    type="text"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setProfile('gender_details', e.target.value)
                    }
                    className={'w-full'}
                    value={(profile as any)['gender_details'] ?? undefined}
                    placeholder={t(
                      'profile.gender.details_placeholder',
                      'Any details about your gender identity…',
                    )}
                  />
                </>
              )}
            </Col>
          </Row>

          {/* Free text and short: shown after the gender in the line under the name. Behind the
            "Add pronouns" link of the gender row until it is opened or holds something. */}
          {pronounsVisible && (
            <Col className={cn(fieldCol)}>
              <FieldLabel field="pronouns">{t('profile.optional.pronouns', 'Pronouns')}</FieldLabel>
              <TypedInput
                type="text"
                data-testid="pronouns"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  // Kept open once typed in, so emptying the box does not fold it away mid-edit.
                  setShowPronouns(true)
                  setProfile('pronouns', e.target.value)
                }}
                // A few words, not a line: the box is as wide as the longest answer it takes.
                className={'w-full max-w-xs'}
                value={profile['pronouns'] ?? undefined}
                maxLength={MAX_PRONOUNS_LENGTH}
                placeholder={t('profile.optional.pronouns_placeholder', 'e.g. she/her, they/them')}
              />
            </Col>
          )}

          <Col className={cn(fieldCol)}>
            <FieldLabel field="location">{t('profile.optional.location', 'Location')}</FieldLabel>
            {profile.city ? (
              <Row className="border-line w-full justify-between rounded-control border px-4 py-2">
                <CityRow
                  city={profileToCity(profile)}
                  onSelect={() => {}}
                  className="pointer-events-none"
                />
                <button
                  className="text-fg-muted hover:text-accent-fg text-small underline"
                  onClick={() => {
                    setProfileCity(undefined)
                  }}
                >
                  {t('common.change', 'Change')}
                </button>
              </Row>
            ) : (
              <CitySearchBox
                onCitySelected={(city: City | undefined) => {
                  setProfileCity(city)
                }}
              />
            )}
          </Col>
        </FormSlice>
        <FormSlice name="photos" step={step}>
          {/* Its own section rather than the tail of Basics. Photos are a hero field —
            the first thing anyone looks at on the finished profile — and as the last row of a
            section about height and gender they were something you scrolled past on the way
            somewhere else, with no entry in the index to come back to. */}
          <Category section="photos" title={t('profile.optional.category.photos', 'Photos')} />

          <Col className={cn(fieldCol)} ref={photosRef}>
            {/*<div className="mb-1">*/}
            {/*  A real or stylized photo of you is required.*/}
            {/*</div>*/}

            <AddPhotosWidget
              photo_urls={profile.photo_urls}
              pinned_url={profile.pinned_url}
              setPhotoUrls={(urls) => setProfile('photo_urls', urls)}
              setPinnedUrl={(url) => setProfile('pinned_url', url)}
              setDescription={(url, description) =>
                setProfile('image_descriptions', {
                  ...((profile?.image_descriptions as Record<string, string>) ?? {}),
                  [url]: description,
                })
              }
              image_descriptions={profile.image_descriptions as Record<string, string>}
              onUpload={(uploading) => setUploadingImages(uploading)}
            />
            <VerifyPhotosLine />
          </Col>
        </FormSlice>
        <FormSlice name="profile_card" step={step}>
          <Category
            section="profile_card"
            title={t('profile.optional.og_card', 'Profile card')}
            className={'mt-0'}
          />

          {/*<label className={cn('guidance')}>*/}
          {/*  {t(*/}
          {/*    'profile.optional.headline_description',*/}
          {/*    'What will appear on your profile card when others view it.',*/}
          {/*  )}*/}
          {/*</label>*/}

          <Col className={cn(fieldCol)}>
            <FieldLabel field="headline">{t('profile.optional.headline', 'Headline')}</FieldLabel>
            <label className={cn('guidance')}>
              {t(
                'profile.optional.headline_hint',
                "2-3 sentences that describe you and what you are looking for (max 250 characters). You'll be able to create a long document later in the profile bio.",
              )}
            </label>
            <PlaceholderSizedTextarea
              // The anchor the "Add a headline" link on the profile page lands on (see the effect
              // near the top of this component). A fixed id, because section ids are built from
              // translated titles.
              id="profile-headline"
              data-testid="headline"
              // At least as tall as its placeholder at the current width (two lines on a desktop, five
              // on a phone), so it does not shrink on the first keystroke. `min-h-12` lets the
              // measured height go below the shared three-line floor.
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setProfile('headline', e.target.value)
              }
              className={cn(fieldTextareaAuto, 'min-h-12')}
              value={profile['headline'] ?? undefined}
              maxLength={250}
              // An example in the voice of the people Compass is for (curious, evidence-minded, here
              // for depth), so an empty field shows what a good answer looks like, not just its length.
              placeholder={t(
                'profile.optional.headline_placeholder',
                'e.g. Climate researcher, avid non-fiction reader and volunteer for an animal-welfare non-profit. Looking for a life partner on the West Coast to raise kids with.',
              )}
            />
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="keywords">{t('profile.optional.keywords', 'Keywords')}</FieldLabel>
            <label className={cn('guidance')}>
              {t(
                'profile.optional.keywords_hint',
                'Add 3-5 main keywords separated by commas that will be very visible on your profile (identity, work, interests, moral causes, etc.). You can add more keywords later in the interests, causes and work sections.',
              )}
            </label>
            {/* A growing textarea, not a single-line input: on a phone five keywords do not fit on one
              line, and an input scrolls them sideways out of sight. Two rows there from the start,
              one on wider screens, and it grows if the list runs longer. Enter is swallowed, since
              the keywords are separated by commas and a line break would end up inside one. */}
            <PlaceholderSizedTextarea
              data-testid="keywords"
              rows={1}
              onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
                if (e.key === 'Enter') e.preventDefault()
              }}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                const value = e.target.value.replace(/\n/g, ' ')
                setKeywordsString(value)
                const keywords = value
                  .split(',')
                  .map((k) => k.trim())
                  .filter(Boolean)
                setProfile('keywords', keywords)
              }}
              // As tall as its placeholder at the current width (one line on a desktop, three on a
              // phone): the box sizes itself to the placeholder while empty, so a fixed floor made it
              // shrink on the first keystroke wherever the placeholder wrapped further.
              className={cn(fieldTextareaAuto, 'min-h-12')}
              value={keywordsString}
              placeholder={t(
                'profile.optional.keywords_placeholder',
                'e.g., Vegan, Effective Altruism, AI Safety, Psychology, Health Research',
              )}
            />
          </Col>
        </FormSlice>
        <FormSlice name="rest" step={step}>
          {/* Third, not last. Bio is the longest thing anyone writes and the third thing anyone reads on
            the finished profile — burying it under fifty attribute fields meant most people met it
            with the form already exhausted. It follows the hero fields it belongs with: photos,
            headline, keywords. */}
          <Category section="bio" title={t('profile.basics.bio', 'Bio')} />
          <label className={cn('guidance')}>
            {t(
              'profile.optional.bio_description',
              'Here you can write a long document about who you are and what you are looking for. It includes nice formatting like headers, bold, italic, lists, links, embedded images, and more.',
            )}
          </label>
          <SignupBio
            profile={profile}
            onOpenGuide={onOpenBioGuide}
            onEditor={onBioEditor}
            onChange={(e: Editor) => {
              debug('bio changed', e, profile.bio)
              setProfile('bio', e.getJSON())
              setProfile('bio_length', e.getText().length)
            }}
          />
        </FormSlice>
        <FormSlice name="seeking" step={step}>
          <Category
            section="seeking"
            title={t('profile.optional.category.interested_in', "Who I'm looking for")}
          />

          <Col className={cn(fieldCol)}>
            <FieldLabel field="pref_gender">
              {t('profile.optional.interested_in', 'Interested in connecting with')}
            </FieldLabel>
            <GendersPicker
              selected={profile['pref_gender'] || []}
              choices={GENDERS_PLURAL}
              // The form stores "none chosen" as an empty list, never null.
              onChange={(selected) => setProfile('pref_gender', selected ?? [])}
            />
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="pref_age">
              {t('profile.optional.age_range', 'Who are aged between')}
            </FieldLabel>
            <AgeRangeField
              min={profile['pref_age_min']}
              max={profile['pref_age_max']}
              onChange={(min, max) => {
                setProfile('pref_age_min', min)
                setProfile('pref_age_max', max)
              }}
            />
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="pref_relation_styles">
              {t('profile.optional.connection_type', 'Connection type')}
            </FieldLabel>
            <MultiCheckbox
              choices={RELATIONSHIP_CHOICES}
              selected={profile['pref_relation_styles'] || []}
              translationPrefix={'profile.relationship'}
              onChange={(selected) => {
                setProfile('pref_relation_styles', selected)
              }}
            />
          </Col>

          <PrefMaxDistanceField
            profile={profile}
            setProfile={setProfile}
            t={t}
            cityIsOnAnotherStep={isSingleStep}
          />
        </FormSlice>
        <FormSlice name="rest" step={step} deferred={restDeferred}>
          <Category section="work" title={t('profile.optional.category.work', 'Work')} />

          <Col className={cn(fieldCol)}>
            <FieldLabel field="occupation">
              {profile['company']
                ? t('profile.optional.job_title_at_company', 'Job title at {company}', {
                    company: profile['company'],
                  })
                : t('profile.optional.job_title', 'Job title')}
            </FieldLabel>
            <TypedInput
              data-testid="job-title"
              type="text"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setProfile('occupation_title', e.target.value)
              }
              value={profile['occupation_title'] ?? undefined}
            />
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="company">{t('profile.optional.company', 'Company')}</FieldLabel>
            <TypedInput
              data-testid="company"
              type="text"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setProfile('company', e.target.value)
              }
              value={profile['company'] ?? undefined}
            />
          </Col>

          <AddOptionEntry
            title={t('profile.optional.work', 'Work Area')}
            profile={profile}
            setProfile={setProfile}
            label={'work'}
          />

          <Category
            section="education"
            title={t('profile.optional.category.education', 'Education')}
          />

          <Col className={cn(fieldCol)}>
            <FieldLabel field="education_level">
              {t('profile.optional.education_level', 'Highest completed education level')}
            </FieldLabel>
            <Carousel className="max-w-full">
              <ChoicesToggleGroup
                currentChoice={profile['education_level']}
                choicesMap={Object.fromEntries(
                  Object.entries(EDUCATION_CHOICES).map(([k, v]) => [
                    t(`profile.education.${v}`, k),
                    v,
                  ]) as any,
                )}
                setChoice={(c) => setProfile('education_level', c)}
              />
            </Carousel>
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="university">
              {t('profile.optional.university', 'University')}
            </FieldLabel>
            <TypedInput
              data-testid="university"
              type="text"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setProfile('university', e.target.value)
              }
              value={profile['university'] ?? undefined}
            />
          </Col>

          <Category
            section="relationships"
            title={t('profile.optional.category.relationships', 'Relationships')}
          />

          <Col className={cn(fieldCol)}>
            <FieldLabel field="relationship_status">
              {t('profile.optional.relationship_status', 'Relationship status')}
            </FieldLabel>
            <MultiCheckbox
              choices={RELATIONSHIP_STATUS_CHOICES}
              translationPrefix={'profile.relationship_status'}
              selected={profile['relationship_status'] ?? []}
              onChange={(selected) => setProfile('relationship_status', selected)}
            />
          </Col>

          {/* Orientation and the Family answers below are open to everyone, whatever they are looking for:
              they say who someone is, and the profile page shows them either way. Only the relationship
              style depends on seeking a relationship, since it describes that relationship. */}
          {/* Full width, as for gender, so the audience chip on the label sits at the column's right edge
                whatever the width of the chips underneath. */}
          <Row className={'w-full items-center gap-2'}>
            <Col className={'w-full gap-1'}>
              <FieldLabel field="orientation">
                {t('profile.optional.orientation', 'Orientation')}
              </FieldLabel>
              <MultiCheckbox
                choices={
                  Object.fromEntries(
                    Object.entries(ORIENTATION_CHOICES).filter(
                      ([, v]) =>
                        showAllOrientations ||
                        DEFAULT_ORIENTATIONS.includes(v as any) ||
                        (profile['orientation'] ?? []).includes(v),
                    ),
                  ) as any
                }
                selected={profile['orientation'] ?? []}
                translationPrefix={'profile.orientation'}
                onChange={(selected) => setProfile('orientation', selected)}
                trailing={
                  !showAllOrientations && (
                    <ShowMoreOptions
                      label={t('profile.orientation.show_more', 'Show more options')}
                      onClick={() => setShowAllOrientations(true)}
                    />
                  )
                }
              />
              {showAllOrientations && (
                <>
                  <p className={cn(fieldSubLabel, 'mt-1')}>
                    {t('profile.optional.details', 'Details')}
                  </p>
                  <TypedInput
                    type="text"
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setProfile('orientation_details', e.target.value)
                    }
                    className={'w-full'}
                    value={(profile as any)['orientation_details'] ?? undefined}
                    placeholder={t(
                      'profile.orientation.details_placeholder',
                      'Any details about your sexual orientation…',
                    )}
                  />
                </>
              )}
            </Col>
          </Row>

          {lookingRelationship && (
            <Col className={cn(fieldCol)}>
              <FieldLabel field="pref_romantic_styles">
                {t('profile.optional.relationship_style', 'Relationship style')}
              </FieldLabel>
              <MultiCheckbox
                choices={ROMANTIC_CHOICES}
                translationPrefix={'profile.romantic'}
                selected={profile['pref_romantic_styles'] || []}
                onChange={(selected) => {
                  setProfile('pref_romantic_styles', selected)
                }}
              />
            </Col>
          )}

          <Category section="family" title={t('profile.optional.category.family', 'Family')} />

          <Col className={cn(fieldCol)}>
            <FieldLabel field="has_kids">{t('profile.optional.num_kids', 'Kids')}</FieldLabel>
            {/* Pills, not a number box. An empty box did not say whether to type 0 or leave it,
                    so "no kids" and "did not answer" ended up as the same blank; "None" is an answer
                    of its own here. It was also a full-width keyboard field for one digit. A number
                    above the top option, typed back when this was a box, lights "4+" and is only
                    replaced if another pill is picked. */}
            <div data-testid="current-number-of-kids">
              <ChoicesToggleGroup
                currentChoice={
                  typeof profile['has_kids'] === 'number'
                    ? Math.min(profile['has_kids'], MAX_KIDS_CHOICE)
                    : null
                }
                choicesMap={Object.fromEntries(kidsChoices)}
                // Spelled out because "1", "2" and "3" are integer-like keys, which an object
                // lists ahead of "None" whatever order they were written in.
                choiceOrder={kidsChoices.map(([label]) => label)}
                setChoice={(c) => setProfile('has_kids', c)}
              />
            </div>
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="wants_kids">
              {/* A heading, not the first-person statement it used to be: the options answer it in
                    the third person now, because the profile page and the search filter print the
                    same five strings and neither of those is the member speaking. */}
              {t('profile.optional.want_kids', 'Desire for children')}
            </FieldLabel>
            {/* The same pills every other single-choice field on this form uses, rather than the
                  five-dot agreement scale this used to be. That scale labelled only its two ends, so
                  the three answers in between were unreadable dots; it tinted every dot on a
                  red-to-teal ramp at low opacity, which made the two left-hand ones look chosen when
                  nothing was; and "Strongly disagree" is not how the answer is written anywhere else
                  — the profile page and the search filter both name the answers themselves. */}
            <ChoicesToggleGroup
              currentChoice={profile.wants_kids_strength ?? undefined}
              choicesMap={Object.fromEntries(
                Object.entries(WANTS_KIDS_STRENGTH_NAMES).map(([strength, name]) => [
                  t(`profile.wants_kids_${strength}`, name),
                  Number(strength),
                ]),
              )}
              // -1 rather than null: that is what an unanswered kid-desire question has always been
              // stored as, and what the filters read as "no preference".
              setChoice={(choice) => {
                setProfile('wants_kids_strength', choice ?? -1)
              }}
            />
          </Col>

          <Category
            section="politics"
            title={t('profile.optional.political_beliefs', 'Political beliefs')}
          />

          <Col className={cn(fieldCol)}>
            {/*<label className={cn(fieldLabel)}>*/}
            {/*  {t('profile.optional.political_beliefs', 'Political beliefs')}*/}
            {/*</label>*/}
            <MultiCheckbox
              choices={POLITICAL_CHOICES}
              selected={profile['political_beliefs'] ?? []}
              translationPrefix={'profile.political'}
              onChange={(selected) => setProfile('political_beliefs', selected)}
            />
            <p className={cn(fieldSubLabel, 'mt-3')}>{t('profile.optional.details', 'Details')}</p>
            <TypedInput
              data-testid="political-belief-details"
              type="text"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setProfile('political_details', e.target.value)
              }
              className={'w-full'}
              value={profile['political_details'] ?? undefined}
            />
          </Col>

          <Category
            section="religion"
            title={t('profile.optional.religious_beliefs', 'Religious beliefs')}
          />

          <Col className={cn(fieldCol)}>
            {/*<label className={cn(fieldLabel)}>*/}
            {/*  {t('profile.optional.religious_beliefs', 'Religious beliefs')}*/}
            {/*</label>*/}
            <MultiCheckbox
              choices={RELIGION_CHOICES}
              selected={profile['religion'] ?? []}
              translationPrefix={'profile.religion'}
              onChange={(selected) => setProfile('religion', selected)}
            />
            <p className={cn(fieldSubLabel, 'mt-3')}>{t('profile.optional.details', 'Details')}</p>
            <TypedInput
              data-testid="religious-belief-details"
              type="text"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setProfile('religious_beliefs', e.target.value)
              }
              className={'w-full'}
              value={profile['religious_beliefs'] ?? undefined}
            />
          </Col>

          <Category
            section="morality"
            title={t('profile.optional.category.morality', 'Morality')}
          />
          <AddOptionEntry
            title={t('profile.optional.causes', 'Causes')}
            profile={profile}
            setProfile={setProfile}
            label={'causes'}
          />
          <ImpactSpaceNote
            hasCauses={!!profile['causes']?.length}
            isSignup={!!step}
            spaceJoins={spaceJoins}
            // Not offered to a visitor who is already signing up into this space.
            setSpaceJoins={signupSpace === 'impact' ? undefined : setSpaceJoins}
          />
          {/* The Impact space's fields, asked only to its members: since when, why, how much. Not
              during the sign-up from its landing page, where they had a screen of their own. */}
          {isInImpactSpace && signupSpace !== 'impact' && (
            <Col className={cn(fieldCol, 'mt-4')}>
              <FieldLabel field="impact">
                {t('profile.optional.impact', 'How I help others')}
              </FieldLabel>
              <ImpactFields profile={profile} setProfile={setProfile} nested />
            </Col>
          )}

          <Category section="interests" title={t('profile.optional.interests', 'Interests')} />
          <AddOptionEntry
            // title={t('profile.optional.interests', 'Interests')}
            profile={profile}
            setProfile={setProfile}
            label={'interests'}
          />

          <Category
            section="lifestyle"
            title={t('profile.optional.category.lifestyle', 'Lifestyle')}
          />

          {/* Not during a sign-up from the Vegan space: diet is already set to vegan there, and the
              vegan fields were answered on their own screen. On the profile page afterwards this is
              the ordinary field again, with vegan ticked and the vegan fields under it. */}
          {signupSpace !== 'vegan' && (
            <Col className={cn(fieldCol)}>
              <FieldLabel field="diet">{t('profile.optional.diet', 'Diet')}</FieldLabel>
              <MultiCheckbox
                choices={DIET_CHOICES}
                selected={profile['diet'] ?? []}
                translationPrefix={'profile.diet'}
                onChange={(selected) => setProfile('diet', selected)}
              />
              <DietSpaceNotes
                diet={profile['diet']}
                isSignup={!!step}
                spaceJoins={spaceJoins}
                setSpaceJoins={setSpaceJoins}
              />
              {/* The vegan fields explain the diet and share its audience (docs/spaces.md §8.1):
                  shown to anyone whose diet passes the rule of the Vegan space. */}
              {isVeganDiet(profile['diet']) && (
                <div className="border-line mt-3 w-full border-l-2 pl-4">
                  <VeganFields profile={profile} setProfile={setProfile} nested />
                </div>
              )}
            </Col>
          )}

          <Col className={cn(fieldCol)}>
            <FieldLabel field="exercise">{t('profile.optional.exercise', 'Exercise')}</FieldLabel>
            {/* Pills, like every other single-choice field here. It was the form's last dropdown:
                three options hidden behind a click, with a blank first row as the way to clear it. */}
            <ChoicesToggleGroup
              currentChoice={profile['exercise']}
              choicesMap={
                Object.fromEntries(
                  Object.entries(EXERCISE_CHOICES).map(([label, value]) => [
                    t(`profile.exercise.${value}`, label),
                    value,
                  ]),
                ) as Record<string, string>
              }
              setChoice={(c) => setProfile('exercise', c)}
            />
          </Col>

          {/* "Health and accessibility", right below Lifestyle (docs/covid-conscious-space.md §3). It was
            "Accessibility", one free-text field at the very end of the form, after Socials so that the
            last thing before Submit was a short optional textarea. It now holds the Disabled,
            Chronically ill and Covid-conscious ticks as well, and the last of them opens a space, so
            it sits where a member still reads the form. */}
          {signupSpace !== 'covid-conscious' && (
            <Category
              section="accessibility"
              title={t(
                'profile.optional.category.health_accessibility',
                'Health and accessibility',
              )}
            />
          )}

          {/* No checkbox list of conditions: a taxonomy exists mainly to be filtered on. Two words a
            member may tick about themselves, which can be searched on, and free text that cannot,
            which leaves the framing and the depth of disclosure with the member. */}
          {/* Not during a sign-up from the Covid-conscious space, as for the diet above: the whole
            section was that space's own screen, asked first (docs/covid-conscious-space.md §6). Its
            heading stays out with it. */}
          {signupSpace !== 'covid-conscious' && (
            <HealthAccessibilityFields
              profile={profile}
              setProfile={setProfile}
              covidNote={
                <CovidSpaceNotes
                  covidConscious={profile.covid_conscious}
                  isSignup={!!step}
                  spaceJoins={spaceJoins}
                  setSpaceJoins={setSpaceJoins}
                />
              }
            />
          )}

          <Category
            section="substances"
            title={t('profile.optional.category.substances', 'Substances')}
          />

          <Col className={cn(fieldCol)}>
            <FieldLabel field="smoking">{t('profile.optional.smoke', 'Do you smoke?')}</FieldLabel>
            <ChoicesToggleGroup
              currentChoice={profile['is_smoker'] ?? undefined}
              choicesMap={Object.fromEntries(
                Object.entries({
                  Yes: true,
                  No: false,
                }).map(([k, v]) => [t(`common.${k.toLowerCase()}`, k), v]),
              )}
              setChoice={(c) => setProfile('is_smoker', c)}
            />
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="drinking">{t('profile.alcohol', 'Alcohol')}</FieldLabel>
            {/* Five words, not "alcoholic beverages consumed per month" and a number box: nobody knows
                their monthly count, so the box collected guesses and blanks. Each word stores the
                number it stands for (`common/drinks`), so the range filter and the compatibility
                score read the column as before. A number that is not one of the five lights the
                nearest word and is only replaced if a pill is picked. */}
            <div data-testid="alcohol-consumed-per-month">
              <ChoicesToggleGroup
                currentChoice={drinksFrequency(profile['drinks_per_month'])?.perMonth ?? null}
                choicesMap={Object.fromEntries(
                  DRINKS_FREQUENCIES.map((f) => [
                    t(`profile.drinks_frequency.${f.key}`, f.label),
                    f.perMonth,
                  ]),
                )}
                setChoice={(c) => setProfile('drinks_per_month', c)}
              />
            </div>
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="psychedelics">
              {t('profile.optional.psychedelics', 'Psychedelics / plant medicine')}
            </FieldLabel>
            <ChoicesToggleGroup
              currentChoice={profile['psychedelics']}
              choicesMap={
                Object.fromEntries(
                  Object.entries(PSYCHEDELICS_CHOICES).map(([label, value]) => [
                    t(`profile.psychedelics.${value}`, label),
                    value,
                  ]),
                ) as Record<string, string>
              }
              setChoice={(c) => setProfile('psychedelics', c)}
            />
          </Col>

          {profile['psychedelics'] && profile['psychedelics'] !== 'never_not_interested' && (
            <Col className={cn(fieldCol)}>
              <label className={cn(fieldLabel)}>
                {t('profile.optional.psychedelics_intention', 'Intention (psychedelics)')}
              </label>
              <MultiCheckbox
                choices={SUBSTANCE_INTENTION_CHOICES}
                selected={profile['psychedelics_intention'] ?? []}
                translationPrefix={'profile.substance_intention'}
                onChange={(selected) => setProfile('psychedelics_intention', selected)}
              />
            </Col>
          )}

          <Col className={cn(fieldCol)}>
            <label className={cn(fieldLabel)}>
              {t('profile.optional.psychedelics_pref', 'Preference for partner (psychedelics)')}
            </label>
            <MultiCheckbox
              choices={SUBSTANCE_PREFERENCE_CHOICES}
              selected={profile['psychedelics_pref'] ?? []}
              translationPrefix={'profile.substance_pref'}
              onChange={(selected) => setProfile('psychedelics_pref', selected)}
            />
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="cannabis">{t('profile.optional.cannabis', 'Cannabis')}</FieldLabel>
            <ChoicesToggleGroup
              currentChoice={profile['cannabis']}
              choicesMap={
                Object.fromEntries(
                  Object.entries(CANNABIS_CHOICES).map(([label, value]) => [
                    t(`profile.cannabis.${value}`, label),
                    value,
                  ]),
                ) as Record<string, string>
              }
              setChoice={(c) => setProfile('cannabis', c)}
            />
          </Col>

          {profile['cannabis'] && profile['cannabis'] !== 'never_not_interested' && (
            <Col className={cn(fieldCol)}>
              <label className={cn(fieldLabel)}>
                {t('profile.optional.cannabis_intention', 'Intention (cannabis)')}
              </label>
              <MultiCheckbox
                choices={SUBSTANCE_INTENTION_CHOICES}
                selected={profile['cannabis_intention'] ?? []}
                translationPrefix={'profile.substance_intention'}
                onChange={(selected) => setProfile('cannabis_intention', selected)}
              />
            </Col>
          )}

          <Col className={cn(fieldCol)}>
            <label className={cn(fieldLabel)}>
              {t('profile.optional.cannabis_pref', 'Preference for partner (cannabis)')}
            </label>
            <MultiCheckbox
              choices={SUBSTANCE_PREFERENCE_CHOICES}
              selected={profile['cannabis_pref'] ?? []}
              translationPrefix={'profile.substance_pref'}
              onChange={(selected) => setProfile('cannabis_pref', selected)}
            />
          </Col>

          <Category
            section="psychology"
            title={t('profile.optional.category.psychology', 'Psychology')}
          />

          {/* Sits with MBTI/Big Five rather than under Relationships: it describes how someone's mind
            works, and it is just as relevant to friendship and collaboration as to dating. */}
          <Col className={cn(fieldCol)}>
            <FieldLabel field="neurotype">
              {t('profile.optional.neurotype', 'Neurotype')}
            </FieldLabel>
            <MultiCheckbox
              choices={
                Object.fromEntries(
                  Object.entries(NEUROTYPE_CHOICES).filter(
                    ([, v]) =>
                      showAllNeurotypes ||
                      DEFAULT_NEUROTYPES.includes(v as any) ||
                      ((profile as any)['neurotype'] ?? []).includes(v),
                  ),
                ) as any
              }
              selected={(profile as any)['neurotype'] ?? []}
              translationPrefix={'profile.neurotype'}
              onChange={(selected) => setProfile('neurotype' as any, selected)}
              trailing={
                !showAllNeurotypes && (
                  <ShowMoreOptions
                    label={t('profile.neurotype.show_more', 'Show more options')}
                    onClick={() => setShowAllNeurotypes(true)}
                  />
                )
              }
            />
            {showAllNeurotypes && (
              <>
                <p className={cn(fieldSubLabel, 'mt-1')}>
                  {t('profile.optional.details', 'Details')}
                </p>
                <TypedInput
                  type="text"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setProfile('neurotype_details' as any, e.target.value)
                  }
                  className={'w-full'}
                  value={(profile as any)['neurotype_details'] ?? undefined}
                  placeholder={t(
                    'profile.neurotype.details_placeholder',
                    'Anything helpful to know about how you think or communicate…',
                  )}
                />
              </>
            )}
          </Col>

          {/* Big Five personality traits (0–100) */}
          <Col className={cn(fieldCol)}>
            <Row className="w-full items-center justify-between gap-3">
              <FieldLabel field="big5">
                {t('profile.big5', 'Big Five Personality Traits')}
              </FieldLabel>
              {/* A slider cannot express "unset": drag one and there is no gesture that puts it back,
                so before this the first accidental touch permanently committed a score. Clearing
                writes `null` rather than `undefined` on purpose — the edit path
                (`pages/profile.tsx`) strips undefined but persists null, so undefined would silently
                leave the old value in the database. Signup strips both, which is also correct there:
                an unset trait should not be sent at all. */}
              {anyBig5Set && (
                <button
                  type="button"
                  onClick={resetBig5}
                  className="text-small rounded-detail font-medium text-accent-fg hover:underline shrink-0"
                >
                  {t('profile.big5_reset', 'Reset')}
                </button>
              )}
            </Row>
            <p className="guidance custom-link">
              {t(
                'profile.big5_guidance',
                'The Big Five personality trait model is a scientific model that groups variation in personality into five separate factors (',
              )}
              {/* CustomLink ships no colour of its own, so this inherited a 2.70:1 amber. */}
              <CustomLink
                href={'https://en.wikipedia.org/wiki/Big_Five_personality_traits'}
                className="text-accent-fg font-medium hover:underline"
              >
                {t('profile.big5_wikipedia_link', 'Wikipedia article')}
              </CustomLink>
              {t(
                'profile.big5_guidance_suffix',
                '). You can take a free well-cited public-domain approximate test ',
              )}
              <CustomLink href={'https://emilywilloughby.com/research/bfas'}>
                {t('profile.big5_test_link', 'here')}
              </CustomLink>
              {t('profile.big5_guidance_end', '.')}
            </p>
            <div className={cn('space-y-4', 'w-full max-w-137.5')}>
              {BIG5_KEYS.map((key) => (
                <div key={key} className="space-y-4">
                  <Big5Slider
                    label={big5Labels[key]}
                    value={profile[key] ?? 50}
                    isSet={typeof profile[key] === 'number'}
                    onChange={(v) => setProfile(key, v)}
                  />
                  {/* Each trait's two aspects sit right under it, set in from the left: that is how
                      a test result lists them, so a member copies it top to bottom. They appear
                      once the trait has a score, and start unset with the thumb on that score,
                      the likeliest place for an aspect of it to be. */}
                  {typeof profile[key] === 'number' && (
                    <div className="space-y-4 pl-6">
                      {BIG5_ASPECTS[key].map((aspect) => (
                        <Big5Slider
                          key={aspect}
                          label={t(`profile.${aspect}`, BIG5_ASPECT_LABELS[aspect])}
                          value={profile[aspect] ?? profile[key] ?? 50}
                          isSet={typeof profile[aspect] === 'number'}
                          onChange={(v) => setProfile(aspect, v)}
                        />
                      ))}
                      {/* The same reason as Reset above: no gesture on a slider takes a score back. */}
                      {BIG5_ASPECTS[key].some((aspect) => typeof profile[aspect] === 'number') && (
                        <button
                          type="button"
                          onClick={() => clearBig5Aspects(key)}
                          className="text-small rounded-detail font-medium text-accent-fg hover:underline"
                          data-testid={`${key}-clear-aspects`}
                        >
                          {t('profile.big5_aspects_clear', 'Clear aspects')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <p className={fieldHelp}>
              {t(
                'profile.big5_hint',
                'Drag each slider to set where you see yourself on these traits (0 = low, 100 = high).',
              )}
            </p>
            {anyBig5TraitSet && (
              <p className={fieldHelp}>
                {t(
                  'profile.big5_aspects_hint.v3',
                  'Once a trait has a score, you can add its two aspects, from the Big Five Aspect Scales. The test linked above gives a score for each. They are optional: fill in the ones you know.',
                )}
              </p>
            )}
          </Col>

          {/* After the Big Five, not before it: the better-supported model comes first. */}
          <Col className={cn(fieldCol)}>
            <FieldLabel field="mbti">
              {t('profile.optional.mbti', 'MBTI Personality Type')}
            </FieldLabel>
            {/* Said plainly, next to the Big Five's own note above: people read a type as a finding,
                and members here care whether it is one. */}
            <p className="guidance custom-link">
              {t('profile.mbti_guidance', 'A popular place to take the test is ')}
              <CustomLink
                href={'https://www.16personalities.com/'}
                className="text-accent-fg font-medium hover:underline"
              >
                {t('profile.mbti_test_link', '16Personalities')}
              </CustomLink>
              {t(
                'profile.mbti_guidance_suffix',
                '. It has less scientific evidence than the Big Five, and many of its claims are not scientifically proven.',
              )}
            </p>
            {/* The width cap that keeps the sixteen types in two rows of eight is on the grid alone, so
              the label row above runs the full column and its audience chip lines up with the rest. */}
            <div className="w-full max-w-137.5">
              <ChoicesToggleGroup
                currentChoice={profile['mbti'] as any}
                choicesMap={MBTI_CHOICES}
                setChoice={(c) => setProfile('mbti', c)}
                className="grid grid-cols-4 xs:grid-cols-8"
              />
            </div>
          </Col>

          {/* Height used to sit in Basics, right under age. It is a filterable attribute, not something
            anyone describes themselves by first, and up there it was one more number to get past
            before the fields people actually come to fill. Demographics is where the rest of the
            checkbox-shaped facts about you live, so it sits with them. */}
          <Category
            section="demographics"
            title={t('profile.optional.category.demographics', 'Demographics')}
          />

          <Col className={cn(fieldCol)}>
            <FieldLabel field="height">{t('profile.optional.height', 'Height')}</FieldLabel>
            <Row className={'gap-2'}>
              <Col>
                <span className={fieldSubLabel}>{t('profile.optional.feet', 'Feet')}</span>
                <Input
                  type="number"
                  data-testid="height-feet"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    const heightInInches = Number(e.target.value || 0) * 12 + (heightInches ?? 0)
                    setProfile('height_in_inches', heightInInches)
                  }}
                  className={fieldWidth.short}
                  value={typeof heightFeet === 'number' && heightFeet ? Math.floor(heightFeet) : ''}
                  min={0}
                  step={1}
                />
              </Col>
              <Col>
                <span className={fieldSubLabel}>{t('profile.optional.inches', 'Inches')}</span>
                <Input
                  type="number"
                  data-testid="height-inches"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    const heightInInches = Number(e.target.value || 0) + 12 * (heightFeet ?? 0)
                    setProfile('height_in_inches', heightInInches)
                  }}
                  className={fieldWidth.short}
                  value={
                    typeof heightInches === 'number' && heightInches ? Math.floor(heightInches) : ''
                  }
                  min={0}
                  step={1}
                />
              </Col>
              <div className="self-end mb-3 text-caption text-fg-muted mx-2">
                {t('common.or', 'OR').toUpperCase()}
              </div>
              <Col>
                <span className={fieldSubLabel}>
                  {t('profile.optional.centimeters', 'Centimeters')}
                </span>
                <Input
                  type="number"
                  data-testid="height-centimeters"
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    if (e.target.value === '') {
                      setProfile('height_in_inches', null)
                    } else {
                      // Convert cm to inches
                      const totalInches = Number(e.target.value) / 2.54
                      setProfile('height_in_inches', totalInches)
                    }
                  }}
                  className={fieldWidth.short}
                  value={
                    heightFeet !== undefined && profile['height_in_inches']
                      ? Math.round(profile['height_in_inches'] * 2.54)
                      : ''
                  }
                  min={0}
                  step={1}
                />
              </Col>
            </Row>
          </Col>

          {/* Ethnicity and where you grew up used to sit at the tail of Personal Information, between
            height and photos. They are secondary — nobody fills the top of the form to answer them —
            and there they pushed the fields people do come for further down. Grouped here with
            languages instead, which is the same kind of cultural-background information. */}
          <Category
            section="background"
            title={t('profile.optional.category.background', 'Background')}
          />

          <Col className={cn(fieldCol)}>
            <FieldLabel field="ethnicity">
              {t('profile.optional.ethnicity', 'Ethnicity/origin')}
            </FieldLabel>
            <MultiCheckbox
              choices={RACE_CHOICES}
              translationPrefix={'profile.race'}
              selected={profile['ethnicity'] ?? []}
              onChange={(selected) => setProfile('ethnicity', selected)}
            />
          </Col>

          <Col className={cn(fieldCol)}>
            <FieldLabel field="raised_in">
              {t('profile.optional.raised_in', 'Place you grew up')}
            </FieldLabel>
            <label className={cn('guidance')}>
              {t(
                'profile.optional.raised_in_hint',
                'Especially useful if you grew up in a different country than where you live now, and if it reflects your cultural references, values, and life experiences.',
              )}
            </label>
            {profile.raised_in_geodb_city_id ? (
              <Row className="border-line w-full justify-between rounded-control border px-4 py-2">
                <CityRow
                  city={profileToRaisedInCity(profile as Profile)!}
                  onSelect={() => {}}
                  className="pointer-events-none"
                />
                <button
                  className="text-fg-muted hover:text-accent-fg text-small underline"
                  onClick={() => {
                    setProfileRaisedInCity(undefined)
                  }}
                >
                  {t('common.change', 'Change')}
                </button>
              </Row>
            ) : (
              <CitySearchBox
                onCitySelected={(city: City | undefined) => {
                  setProfileRaisedInCity(city)
                }}
              />
            )}
          </Col>

          <Category section="languages" title={t('profile.optional.languages', 'Languages')} />

          <Col className={cn(fieldCol)}>
            {/*<label className={cn(fieldLabel)}>*/}
            {/*  {t('profile.optional.languages', 'Languages')}*/}
            {/*</label>*/}
            <div className="grid grid-cols-1 gap-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* `p-px`: a scroll container clips whatever leaves its box, and the search field's
                  focus ring sits 1px outside its border, so the ring was cut off along the top and
                  left edges. */}
                <div className="scrollbar-visible col-span-full max-h-72 w-full overflow-y-auto p-px pr-2">
                  {/* Searchable, like Interests, Causes and Work area: this is the longest list in the
                    form (well over a hundred languages) and was the only long one you had to scroll
                    through by eye. */}
                  <MultiCheckbox
                    searchable
                    choices={LANGUAGE_CHOICES}
                    selected={profile.languages || []}
                    translationPrefix={'profile.language'}
                    onChange={(selected) => setProfile('languages', selected)}
                  />
                </div>
              </div>
            </div>
          </Col>

          {/* <Col className={cn(fieldCol)}>
          <label className={cn(fieldLabel)}>Birthplace</label>
          <Input
            type="text"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setProfileState('born_in_location', e.target.value)}
            className={'w-52'}
            value={profile['born_in_location'] ?? undefined}
          />
        </Col> */}

          {/*<Col className={cn(fieldCol)}>*/}
          {/*  <label className={cn(fieldLabel)}>Looking for a relationship?</label>*/}
          {/*  <ChoicesToggleGroup*/}
          {/*    currentChoice={lookingRelationship}*/}
          {/*    choicesMap={{Yes: true, No: false}}*/}
          {/*    setChoice={(c) => setLookingRelationship(c)}*/}
          {/*  />*/}
          {/*</Col>*/}

          <Category section="socials" title={t('profile.optional.socials', 'Socials')} />

          <FieldLabel field="links">{t('profile.optional.links', 'Links')}</FieldLabel>
          <SocialLinksSection profile={profile} setProfile={setProfile} />

          {/* Same section as the handles because it is the same question from the other side: handles
            say where you broadcast, this says where you gather. Free text on purpose — the answer is a
            Telegram group, a Slack, a subreddit, a newsletter — nothing a platform picker could
            enumerate, and nothing visible from the handles above. */}
          <Col className={cn(fieldCol)}>
            <FieldLabel field="online_communities">
              {t('profile.optional.online_communities', 'Online communities')}
            </FieldLabel>
            <label className={cn('guidance')}>
              {t(
                'profile.optional.online_communities_hint',
                'Where do you hang out and engage with others online? Forums, group chats, servers, newsletters, etc.',
              )}
            </label>
            <TypedTextarea
              data-testid="online_communities"
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setProfile('online_communities' as any, e.target.value)
              }
              className={fieldTextareaAuto}
              value={(profile as any)['online_communities'] ?? undefined}
              maxLength={500}
              placeholder={t(
                'profile.optional.online_communities_placeholder',
                'e.g. r/vegan, an EA WhatsApp group, a non-profit Discord server.',
              )}
            />
          </Col>
        </FormSlice>

        {isSingleStep && (
          // In the card, under the fields, like the name step before it. The floating button below
          // belongs to a page long enough to scroll away from its own end.
          <Button
            // Outline while the step is empty, filled once it is not. A filled "Skip" was the
            // strongest thing on the screen and told people to leave it blank; this way the fill
            // arrives with the first answer, so the change is visible and not just a different word.
            color={stepHasContent ? 'primary' : 'secondary'}
            size="xl"
            className="w-full"
            data-testid="signup-step-next"
            disabled={isExtracting || uploadingImages || isAdvancing}
            loading={isAdvancing}
            onClick={handleStepNext}
          >
            {stepHasContent ? t('common.next', 'Next') : t('common.skip', 'Skip')}
          </Button>
        )}

        <Row className={cn('justify-end', isSingleStep && 'hidden')}>
          <Button
            className={cn(
              // Its position comes from the `--fa-*` variables in globals.css (30px from the
              // bottom, 60px more above the mobile nav, 24px and further in on desktop), which the
              // consent banner reads too to sit above it: see useFloatingAction().
              'fixed right-(--fa-right) z-50 text-lead',
              bottomNavBarVisible
                ? 'bottom-[calc(var(--fa-bottom)+var(--fa-nav))] follows-bottom-nav'
                : 'bottom-(--fa-bottom)',
            )}
            disabled={isSubmitting || uploadingImages}
            loading={isSubmitting}
            onClick={handleSubmit}
            size={'xl'}
            // Was `primary` — the *tinted secondary* variant. This is the button that actually
            // creates the account at the end of a 7,500px form; it should not be the quietest
            // control on screen.
            color={'primary'}
          >
            {buttonLabel ?? t('common.next', 'Next')}
          </Button>
        </Row>
      </Col>
    </FieldVisibilityProvider>
  )
}

const CitySearchBox = (props: {onCitySelected: (city: City | undefined) => void}) => {
  // search results
  const {cities, query, setQuery, limited, retryAfterSeconds} = useCitySearch()
  const [focused, setFocused] = useState(false)
  const t = useT()

  const dropdownRef = useRef<HTMLDivElement>(null)

  return (
    <>
      <Input
        value={query}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
        placeholder={t('profile.optional.search_city', 'Search city...')}
        className={fieldWidth.medium}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          // Do not hide the dropdown if clicking inside the dropdown
          if (dropdownRef.current && !dropdownRef.current.contains(e.relatedTarget)) {
            setFocused(false)
          }
          // Set to the best guess (first city) if no option selected
          if (cities.length > 0) props.onCitySelected(cities[0])
        }}
        searchIcon
      />
      {limited && (
        <p role="alert" className="text-small text-fg-muted">
          {citySearchLimitMessage(retryAfterSeconds, t)}
        </p>
      )}
      <div
        className="relative w-full"
        ref={dropdownRef}
        // Keep the input focused while a result is being clicked. Without this, mousedown blurs the
        // input and the blur handler's "best guess" fallback selects `cities[0]` — which unmounts this
        // box (the parent swaps in the selected-city row) before the click ever lands, so every option
        // resolved to the first one.
        onMouseDown={(e) => e.preventDefault()}
      >
        {/* Only while there are results to show: the panel has its own border, so an empty one
            drew a stray rule across the form under the search field. */}
        {focused && cities.length > 0 && (
          <Col className={cn(overlay, 'absolute left-0 right-0 top-1 z-10 w-full overflow-hidden')}>
            {cities.map((c) => (
              <CityRow
                key={c.geodb_city_id}
                city={c}
                onSelect={() => {
                  props.onCitySelected(c)
                  setQuery('')
                }}
                className="hover:bg-surface-sunken justify-between gap-1 px-4 py-2 transition-colors"
              />
            ))}
          </Col>
        )}
      </div>
    </>
  )
}

/**
 * Section header for the long optional-profile form.
 *
 * This form is ~7,500px of a single flat column holding eighteen of these. Previously each was a bare
 * `text-xl` heading pulled *closer* to its fields by a `mb-[-8px]` hack, so there was no visual
 * boundary between one section and the next — "Work" ended and "Political beliefs" began with nothing
 * between them but a slightly bolder line of text, and a filler had no way to see how the form was
 * organised or where they were in it.
 *
 * A rule plus real leading space does the grouping without restructuring 1,300 lines of field markup:
 * the header now closes the previous section as much as it opens its own. The negative margin is gone
 * — the parent `Col` already supplies `gap-8`, which is the spacing this was fighting.
 */
function slugifySectionTitle(title: string) {
  return (
    'form-section-' +
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  )
}

function Category({
  title,
  className,
  section,
}: {
  title: string
  className?: string
  /** The profile section this heading opens, when its fields can be hidden. Adds the section chip. */
  section?: ProfileSection
}) {
  const narrowed = useSectionNarrowed(section)
  return (
    // Label above the rule, not below it — the same object as a section heading on the rendered
    // profile, so the form is built in the visual language of the thing it produces. `mt-6` on top of
    // the parent's `gap-8` keeps the heading closer to the section it opens than to the one it closes.
    //
    // `data-form-section` is what ProfileFormNav reads to build its index: the markup stays the source
    // of truth for which sections exist and in what order. `scroll-mt-24` keeps a jumped-to heading
    // clear of the sticky header rather than tucked under it.
    <div
      id={slugifySectionTitle(title)}
      data-form-section={title}
      data-profile-section={section}
      // Read by ProfileFormNav to mark, in the index, the sections where something is shown to fewer
      // people than the rest of the profile.
      data-form-section-narrowed={narrowed ? 'true' : undefined}
      className={cn('w-full mt-6 scroll-mt-24', className)}
    >
      {/* `mt-0!` / `mb-0!`: the global h1–h6 rule sets Newsreader at weight 700 with a 24px margin, so
          a heading element has to opt out of all three explicitly or it opts out of none. */}
      {/* The heading and, on the same line, the control that sets who sees every field under it.
          `items-end` keeps the heading on the rule whether or not the chip is there. */}
      <Row className="items-end justify-between gap-3">
        {/* A real heading in the heading face, sentence case. It was a 10px tracked-out uppercase
            label in the accent colour: the smallest text on the page naming its largest divisions. */}
        <h3 className="font-heading text-lead text-fg mt-0! mb-2! font-semibold leading-tight!">
          {title}
        </h3>
        {section && (
          <div className="mb-1 sm:mb-1.5">
            <SectionAudienceChip section={section} subject={title} />
          </div>
        )}
      </Row>
      <div className="border-line border-t" />
    </div>
  )
}

/**
 * `isSet` distinguishes "I am a 50" from "I have not answered this".
 *
 * The slider has no null position — an untouched trait has to render *somewhere*, and it renders at
 * the midpoint. Without a readout that says otherwise, an untouched form looks like five deliberate
 * 50s, and submitting it would claim five personality scores the user never gave.
 */
const Big5Slider = (props: {
  label: string
  value: number
  isSet: boolean
  onChange: (v: number) => void
}) => {
  const {label, value, isSet, onChange} = props
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-small text-fg">
        <span>{label}</span>
        <span
          className={cn('font-medium', isSet ? 'text-fg' : 'text-fg-muted')}
          data-testid={`${label.toLowerCase()}-value`}
        >
          {isSet ? Math.round(value) : '–'}
        </span>
      </div>
      <Slider
        amount={value}
        min={0}
        max={100}
        onChange={(v) => onChange(Math.round(v))}
        marks={[
          {value: 0, label: '0'},
          {value: 25, label: '25'},
          {value: 50, label: '50'},
          {value: 75, label: '75'},
          {value: 100, label: '100'},
        ]}
      />
    </div>
  )
}
