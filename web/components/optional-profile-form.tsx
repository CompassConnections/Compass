import {CameraIcon, CheckIcon, InformationCircleIcon} from '@heroicons/react/24/outline'
import * as Sentry from '@sentry/node'
import {JSONContent} from '@tiptap/core'
import {Editor} from '@tiptap/react'
import clsx from 'clsx'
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
import {canBeTrans, DEFAULT_GENDERS, joinGender, splitGender, TRANS_GENDERS} from 'common/gender'
import {debug} from 'common/logger'
import {NO_MAX_DISTANCE, PREF_MAX_DISTANCE_CHOICES} from 'common/max-distance'
import {formatDistance} from 'common/measurement-utils'
import {isUrl} from 'common/parsing'
import {ageFromBirthDate, MAX_PROFILE_AGE, MIN_PROFILE_AGE} from 'common/profiles/birth-date'
import {Profile, ProfileWithoutUser} from 'common/profiles/profile'
import {type ProfileSection} from 'common/profiles/visibility'
import {BaseUser} from 'common/user'
import {removeNullOrUndefinedProps} from 'common/util/object'
import {concatJSONContent, parseJsonContentToText} from 'common/util/parse'
import {urlize} from 'common/util/string'
import {MINUTE_MS, sleep} from 'common/util/time'
import {WANTS_KIDS_STRENGTH_NAMES} from 'common/wants-kids'
import {invert, range} from 'lodash'
import {useEffect, useRef, useState} from 'react'
import Textarea from 'react-expanding-textarea'
import toast from 'react-hot-toast'
import {AddOptionEntry} from 'web/components/add-option-entry'
import {SignupBio} from 'web/components/bio/editable-bio'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {CustomLink} from 'web/components/links'
import {LLMExtractSection} from 'web/components/llm-extract-section'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {BirthDateInput} from 'web/components/profile/birth-date-input'
import {City, CityRow, profileToCity, useCitySearch} from 'web/components/search-location'
import {SocialLinksSection} from 'web/components/social-links-section'
import {VoiceAutofillSection} from 'web/components/voice-autofill-section'
import {Carousel} from 'web/components/widgets/carousel'
import {ChoicesToggleGroup, pillBase, pillColors} from 'web/components/widgets/choices-toggle-group'
import {Input} from 'web/components/widgets/input'
import {Select} from 'web/components/widgets/select'
import {ShowMoreOptions} from 'web/components/widgets/show-more-options'
import {Slider} from 'web/components/widgets/slider'
import {ChoiceMap, useChoicesContext} from 'web/hooks/use-choices'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {api} from 'web/lib/api'
import {useLocale, useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {blobToBase64} from 'web/lib/util/blob'
import {scrollIntoViewCentered} from 'web/lib/util/scroll'
import {colClassName, labelClassName} from 'web/pages/signup'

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

function PrefGenderCheckbox(props: {
  profile: ProfileWithoutUser
  setProfile: <K extends keyof ProfileWithoutUser>(key: K, value: ProfileWithoutUser[K]) => void
  t: (key: string, fallback: string) => string
}) {
  const {profile, setProfile, t} = props
  const selected = profile['pref_gender'] || []
  // Trans women and trans men stay behind a link unless one is already selected — see `GenderFilter`.
  const hasTransSelected = selected.some((v) => TRANS_GENDERS.includes(v))
  const [showAll, setShowAll] = useState(hasTransSelected)

  const visibleChoices = Object.fromEntries(
    Object.entries(GENDERS_PLURAL as Record<string, string>).filter(
      ([, v]) => showAll || DEFAULT_GENDERS.includes(v) || selected.includes(v),
    ),
  )

  return (
    <MultiCheckbox
      choices={visibleChoices}
      translationPrefix={'profile.gender'}
      selected={selected}
      onChange={(selected) => setProfile('pref_gender', selected)}
      trailing={
        !showAll && (
          <ShowMoreOptions
            label={t('profile.gender.show_trans', 'Show trans genders')}
            onClick={() => setShowAll(true)}
          />
        )
      }
    />
  )
}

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
}) {
  const {profile, setProfile, t} = props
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
    <Col className={clsx(colClassName)}>
      <FieldLabel field="pref_max_distance">
        {t('profile.optional.max_distance', 'Who live at most this far from me')}
      </FieldLabel>
      <label className={clsx('guidance')}>
        {hasCity
          ? t(
              'profile.optional.max_distance_description',
              'Leave this at "any distance" unless being far away is a real dealbreaker for you. A limit here hides you from everyone beyond it, and hides them from you, however well you match otherwise.',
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

export const OptionalProfileUserForm = (props: {
  profile: ProfileWithoutUser
  setProfile: <K extends keyof ProfileWithoutUser>(key: K, value: ProfileWithoutUser[K]) => void
  user: BaseUser
  buttonLabel?: string
  bottomNavBarVisible?: boolean
  onSubmit: (profile?: ProfileWithoutUser) => Promise<void>
}) => {
  const {profile, user, buttonLabel, setProfile, onSubmit, bottomNavBarVisible = true} = props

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
  useEffect(() => {
    if (window.location.hash !== '#profile-headline') return
    const field = document.getElementById('profile-headline')
    if (!field) return
    field.scrollIntoView({block: 'center'})
    field.focus({preventScroll: true})
  }, [])

  const lookingRelationship = (profile.pref_relation_styles || []).includes('relationship')

  const heightFeet =
    typeof profile.height_in_inches === 'number'
      ? Math.floor(profile.height_in_inches / 12)
      : undefined

  const heightInches =
    typeof profile.height_in_inches === 'number' ? profile.height_in_inches % 12 : undefined

  const anyBig5Set = BIG5_KEYS.some((k) => typeof profile[k] === 'number')
  const resetBig5 = () => BIG5_KEYS.forEach((k) => setProfile(k, null))

  const [isExtracting, setIsExtracting] = useState(false)
  const [autofillMode, setAutofillMode] = useState<'voice' | 'link'>('voice')
  const [parsingEditor, setParsingEditor] = useState<any>(null)
  const [extractionProgress, setExtractionProgress] = useState(0)
  const [extractionError, setExtractionError] = useState<string | null>(null)
  // Auto-fill can populate every field on the page, which makes the profile *look* finished — and a
  // source page without images leaves it without a photo (one with images donates its first as the
  // pinned photo). Set on a successful extraction; the banner itself also checks that there is
  // still no photo, so it disappears the moment one arrives.
  const [remindAboutPhotos, setRemindAboutPhotos] = useState(false)
  const photosRef = useRef<HTMLDivElement>(null)
  const hasPhotos = !!profile.photo_urls?.length || !!profile.pinned_url
  const showPhotoReminder = remindAboutPhotos && !hasPhotos

  const runExtraction = async (input: {
    content?: string
    url?: string
    source: 'text' | 'url' | 'voice'
  }): Promise<Partial<ProfileWithoutUser>> => {
    setIsExtracting(true)
    setExtractionProgress(0)
    setExtractionError(null)
    const startTime = Date.now()
    // Was leaking: the interval was never cleared, so every extraction left another timer behind
    // driving the progress bar. Now that a user can extract several times in a row (record, review,
    // fill, record again) that compounds, so it is cleared in `finally`.
    const progressInterval = setInterval(() => {
      const elapsed = (Date.now() - startTime) / 1000
      if (elapsed < 20) {
        setExtractionProgress((elapsed / 30) * 100)
      } else if (elapsed < 60) {
        setExtractionProgress((2 / 3) * 100 + ((elapsed - 20) / 150) * 100)
      }
    }, 100)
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
        t('profile.llm.extract.success', 'Profile data extracted! Please review below.'),
      )

      setRemindAboutPhotos(true)
      setExtractionProgress(100)

      return extractedProfile
    } catch (error) {
      console.error(error)
      // A 400 is the backend telling the user something specific and actionable — that LinkedIn
      // cannot be scraped, say — which is far more use than the catch-all below.
      const apiMessage = error instanceof APIError && error.code === 400 ? error.message : null
      setExtractionError(
        apiMessage ??
          t(
            'profile.llm.extract.error',
            'Profile extraction failed. No worries — you can fill in your profile manually, or save it now and come back to extract later.',
          ),
      )
      Sentry.captureException(error, {
        user, // shows in the User section
        // contexts: {'Error Info': {}}, // only strings as values (not nested objects)
        extra: {payload}, // for the rest (nested, etc.)
      })
    } finally {
      clearInterval(progressInterval)
      setIsExtracting(false)
    }
    return {}
  }

  const handleLLMExtract = async (): Promise<Partial<ProfileWithoutUser>> => {
    const llmContent = parsingEditor?.getText?.() ?? ''
    if (!llmContent) {
      toast.error(t('profile.llm.extract.error_empty', 'Please enter content to extract from'))
      return {}
    }
    return isUrl(llmContent)
      ? runExtraction({url: urlize(llmContent).trim(), source: 'url'})
      : runExtraction({content: llmContent.trim(), source: 'text'})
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
      setExtractionError(
        t(
          'profile.voice.error.transcription',
          'We could not transcribe your recording. Your recording is still here — try again, or fill in your profile manually.',
        ),
      )
      Sentry.captureException(error, {
        user,
        extra: {mimeType: blob.type, size: blob.size},
      })
      return null
    }
  }

  const errorToast = () => {
    toast.error(t('profile.optional.error.invalid_fields', 'Some fields are incorrect...'))
  }

  const handleSubmit = async () => {
    let finalProfile = profile

    // Not gated on the visible tab: the editor stays mounted either way, so text typed here is real
    // content the user would not expect us to drop just because they switched tabs before saving.
    if (parsingEditor?.getText?.()?.trim()) {
      const extractedProfile = await handleLLMExtract()
      finalProfile = {...profile, ...extractedProfile}
    }

    // Validate age before submitting. Off the birth date rather than `age`, which the database
    // derives — an auto-fill that only worked out an approximate year still has to clear 18.
    const finalAge = ageFromBirthDate(finalProfile['birth_date']) ?? finalProfile['age']
    if (typeof finalAge === 'number') {
      if (finalAge < MIN_PROFILE_AGE) {
        setAgeError(t('profile.optional.age.error_min', 'You must be at least 18 years old'))
        setIsSubmitting(false)
        errorToast()
        return
      }
      if (finalAge > MAX_PROFILE_AGE) {
        setAgeError(t('profile.optional.age.error_max', 'Please enter a valid age'))
        setIsSubmitting(false)
        errorToast()
        return
      }
    }

    setIsSubmitting(true)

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
      <Col className={'gap-8 max-w-3xl pb-32'} data-profile-form>
        {/* This sentence is the single most abandonment-reducing thing on the page — it tells you the
            eighteen sections below are all skippable. It was rendered in `.guidance`: 14px at 70%
            opacity, i.e. styled like fine print, which is exactly backwards. */}
        <div className="border-primary-400 flex items-start gap-3 border-l-2 pl-4">
          <InformationCircleIcon
            className="w-5 h-5 text-primary-700 shrink-0 mt-0.5"
            strokeWidth={1.8}
          />
          <p className="text-sm text-ink-600 leading-relaxed">
            {t(
              'profile.optional.subtitle',
              'Although all the fields below are optional, they will help people better understand you and connect with you.',
            )}
          </p>
        </div>
        {/* First section on purpose (docs/profile-visibility.md): it sets the default that every
            field's own chip below starts from, so a new member can change it before typing anything.
            It used to be the last section — "and who gets to see all that" — and before that the only
            way to change this was a dropdown item on your own profile page, which meant a new member
            who did not want to be listed publicly had to notice it and untick it after signup —
            after the profile was already public. */}
        <Category
          title={t('profile.optional.category.visibility', 'Who can see this')}
          className={'mt-0'}
        />

        <Col className={clsx(colClassName)}>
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
          <label className={clsx('guidance')}>
            {t(
              'profile.optional.field_visibility_hint',
              'This is the default for everything below. Each field has its own control, so you can show specific ones to more or fewer people. You can change this at any time.',
            )}
          </label>
          {/* The two things a visitor reads on a profile that are not written in this form — the
              compatibility answers and the endorsements others leave — so their controls live here,
              with the setting they are exceptions to. */}
          <FieldLabel field="answers">
            {t('profile.field.answers', 'Compatibility answers')}
          </FieldLabel>
          <FieldLabel field="endorsements">
            {t('profile.field.endorsements', 'Endorsements')}
          </FieldLabel>
          {/* Only once the profile exists: during signup there is nobody to have approved yet, and
              no account for the request to be made as. */}
          {profile.id != null && (
            <ProfileAccessManager className="text-primary-700 text-sm" profile={profile} />
          )}
        </Col>

        <Category title={t('profile.llm.extract.title', 'Auto-fill')} className={'mt-0'} />
        {/* Two ways in, one at a time: showing both a recorder and a text editor at once reads as
            two things to do rather than a choice between them. */}
        {/* Underlined tabs rather than a segmented pill. The selected segment was `bg-canvas-0` —
            pure black in the dark ramp — so the active tab read as a hole punched in the page rather
            than the raised one. An underline needs no fill to say which is selected. */}
        <Row className="border-canvas-300 w-full gap-6 border-b">
          {(
            [
              ['voice', t('profile.autofill.by_voice', 'By voice')],
              ['link', t('profile.autofill.by_link', 'By link or text')],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setAutofillMode(mode)}
              aria-pressed={autofillMode === mode}
              disabled={isExtracting}
              className={clsx(
                '-mb-px border-b-2 px-1 pb-3 text-sm transition-colors disabled:cursor-not-allowed',
                autofillMode === mode
                  ? 'border-primary-500 text-ink-1000'
                  : 'border-transparent text-ink-500 hover:text-ink-800',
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
        <div className={clsx(autofillMode !== 'voice' && 'hidden')}>
          <VoiceAutofillSection
            onTranscribe={handleTranscribe}
            onExtract={async (transcript) => {
              await runExtraction({content: transcript, source: 'voice'})
            }}
            isExtracting={isExtracting}
            isSubmitting={isSubmitting}
            progress={extractionProgress}
          />
        </div>
        <div className={clsx(autofillMode !== 'link' && 'hidden')}>
          <LLMExtractSection
            parsingEditor={parsingEditor}
            setParsingEditor={setParsingEditor}
            isExtracting={isExtracting}
            isSubmitting={isSubmitting}
            onExtract={handleLLMExtract}
            progress={extractionProgress}
          />
        </div>
        {extractionError && (
          // Now that the backend's own wording reaches this box, it holds full sentences rather than
          // a bare "extraction failed" — so it gets the same roomy treatment as the notice below.
          <p
            role="alert"
            className="rounded-xl bg-scarlet-100/60 ring-1 ring-scarlet-200 p-4 text-sm text-scarlet-700 leading-relaxed"
          >
            {extractionError}
          </p>
        )}
        {showPhotoReminder && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl bg-primary-100/60 ring-1 ring-primary-200 p-4"
          >
            <CameraIcon className="w-5 h-5 text-primary-700 shrink-0 mt-0.5" strokeWidth={1.8} />
            <Col className="gap-2">
              <p className="text-sm text-ink-700 leading-relaxed">
                {t(
                  'profile.optional.photo_reminder',
                  'One thing we cannot fill in for you: your photos. They are still an important thing people look at (at least just to visually identify you), so do not leave without adding one or two.',
                )}
              </p>
              <button
                type="button"
                className="text-primary-700 self-start text-sm font-medium hover:underline"
                onClick={() => {
                  if (photosRef.current) scrollIntoViewCentered(photosRef.current)
                }}
              >
                {t('profile.optional.photo_reminder.cta', 'Take me to photos')}
              </button>
            </Col>
          </div>
        )}
        {/* The rule that used to sit here (`border border-b`, which draws two) is now owned by
            `Category` itself, so every section boundary is drawn the same way. */}
        <Category
          section="basics"
          title={t('profile.optional.category.basics', 'Basics')}
          className={'mt-0'}
        />

        <Col className={clsx(colClassName)}>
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
                <>
                  <span aria-hidden className="bg-canvas-300 mx-0.5 h-5 w-px self-center" />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={genderIsTrans}
                    onClick={() =>
                      setProfile('gender', joinGender(genderBase ?? null, !genderIsTrans))
                    }
                    className={clsx(
                      pillBase,
                      pillColors.indigo,
                      'gap-1 aria-[checked=false]:border-dashed',
                    )}
                  >
                    {genderIsTrans && <CheckIcon aria-hidden className="h-3.5 w-3.5" />}
                    {t('profile.gender.trans', 'Trans')}
                  </button>
                </>
              )}
              {!genderDetailsVisible && (
                <ShowMoreOptions
                  label={t('profile.gender.add_details', 'Add details')}
                  onClick={() => setShowGenderDetails(true)}
                />
              )}
            </ChoicesToggleGroup>
            {genderDetailsVisible && (
              <>
                <p className={clsx(labelClassName, 'mt-1')}>
                  {t('profile.optional.details', 'Details')}
                </p>
                <Input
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

        <Col className={clsx(colClassName)}>
          <FieldLabel field="location">{t('profile.optional.location', 'Location')}</FieldLabel>
          {profile.city ? (
            <Row className="border-primary-500 w-full justify-between rounded-sm border px-4 py-2">
              <CityRow
                city={profileToCity(profile)}
                onSelect={() => {}}
                className="pointer-events-none"
              />
              <button
                className="text-ink-700 hover:text-primary-700 text-sm underline"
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

        {/* Its own section rather than the tail of Basics. Photos are a hero field —
            the first thing anyone looks at on the finished profile — and as the last row of a
            section about height and gender they were something you scrolled past on the way
            somewhere else, with no entry in the index to come back to. */}
        <Category section="photos" title={t('profile.optional.category.photos', 'Photos')} />

        <Col className={clsx(colClassName)} ref={photosRef}>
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
        </Col>

        <Category
          section="profile_card"
          title={t('profile.optional.og_card', 'Profile Card')}
          className={'mt-0'}
        />

        <label className={clsx('guidance')}>
          {t(
            'profile.optional.headline_description',
            'What will appear on your profile card when others view it.',
          )}
        </label>

        <Col className={clsx(colClassName)}>
          <FieldLabel field="headline">{t('profile.optional.headline', 'Headline')}</FieldLabel>
          <label className={clsx('guidance')}>
            {t(
              'profile.optional.headline_hint',
              "2-3 sentences that describe you and what you are looking for (max 250 characters). You'll be able to create a long document later in the profile bio.",
            )}
          </label>
          <Textarea
            // The anchor the "Add a headline" link on the profile page lands on (see the effect
            // near the top of this component). A fixed id, because section ids are built from
            // translated titles.
            id="profile-headline"
            data-testid="headline"
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
              setProfile('headline', e.target.value)
            }
            className={
              'text-ink-700 w-full bg-canvas-50 border border-canvas-300 rounded-xl p-3 transition-all duration-150 hover:border-primary-300 focus:border-primary-400 focus:outline-hidden focus:ring-2 focus:ring-primary-500/25'
            }
            value={profile['headline'] ?? undefined}
            maxLength={250}
          />
        </Col>

        <Col className={clsx(colClassName)}>
          <FieldLabel field="keywords">{t('profile.optional.keywords', 'Keywords')}</FieldLabel>
          <label className={clsx('guidance')}>
            {t(
              'profile.optional.keywords_hint',
              'Add 3-5 main keywords separated by commas that will be very visible on your profile (identity, interests, causes, politics, etc.). You can add more keywords later in the interests, causes and work sections.',
            )}
          </label>
          <Input
            data-testid="keywords"
            type="text"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              setKeywordsString(e.target.value)
              const keywords = e.target.value
                .split(',')
                .map((k) => k.trim())
                .filter(Boolean)
              setProfile('keywords', keywords)
            }}
            className={'w-full'}
            value={keywordsString}
            placeholder={t(
              'profile.optional.keywords_placeholder',
              'e.g., hiking, climate, progressive',
            )}
          />
        </Col>

        {/* Third, not last. Bio is the longest thing anyone writes and the third thing anyone reads on
            the finished profile — burying it under fifty attribute fields meant most people met it
            with the form already exhausted. It follows the hero fields it belongs with: photos,
            headline, keywords. */}
        <Category section="bio" title={t('profile.basics.bio', 'Bio')} />
        <label className={clsx('guidance')}>
          {t(
            'profile.optional.bio_description',
            'Here you can write a long document about who you are and what you are looking for. It includes nice formatting like headers, bold, italic, lists, links, embedded images, and more.',
          )}
        </label>
        <SignupBio
          profile={profile}
          onChange={(e: Editor) => {
            debug('bio changed', e, profile.bio)
            setProfile('bio', e.getJSON())
            setProfile('bio_length', e.getText().length)
          }}
        />

        <Category
          section="seeking"
          title={t('profile.optional.category.interested_in', "Who I'm looking for")}
        />

        <Col className={clsx(colClassName)}>
          <FieldLabel field="pref_gender">
            {t('profile.optional.interested_in', 'Interested in connecting with')}
          </FieldLabel>
          <PrefGenderCheckbox profile={profile} setProfile={setProfile} t={t} />
        </Col>

        <Col className={clsx(colClassName)}>
          <FieldLabel field="pref_age">
            {t('profile.optional.age_range', 'Who are aged between')}
          </FieldLabel>
          <Row className={'gap-2'}>
            <Col>
              <span className={clsx(labelClassName, 'mb-1')}>{t('common.min', 'Min')}</span>
              <Select
                data-testid="pref-age-min"
                value={profile['pref_age_min'] ?? ''}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  const newMin = e.target.value ? Number(e.target.value) : 18
                  const currentMax = profile['pref_age_max'] ?? 100
                  setProfile('pref_age_min', Math.min(newMin, currentMax))
                }}
                className={'w-18 border-ink-300 rounded-md'}
              >
                <option key={''} value={''}></option>
                {range(18, (profile['pref_age_max'] ?? 100) + 1).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Col>
            <Col>
              <span className={clsx(labelClassName, 'mb-1')}>{t('common.max', 'Max')}</span>
              <Select
                data-testid="pref-age-max"
                value={profile['pref_age_max'] ?? ''}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                  const newMax = e.target.value ? Number(e.target.value) : 100
                  const currentMin = profile['pref_age_min'] ?? 18
                  setProfile('pref_age_max', Math.max(newMax, currentMin))
                }}
                className={'w-18 border-ink-300 rounded-md'}
              >
                <option key={''} value={''}></option>
                {range(profile['pref_age_min'] ?? 18, 100).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Col>
          </Row>
        </Col>

        <Col className={clsx(colClassName)}>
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

        <PrefMaxDistanceField profile={profile} setProfile={setProfile} t={t} />

        <Category section="work" title={t('profile.optional.category.work', 'Work')} />

        <Col className={clsx(colClassName)}>
          <FieldLabel field="occupation">
            {profile['company']
              ? t('profile.optional.job_title_at_company', 'Job title at {company}', {
                  company: profile['company'],
                })
              : t('profile.optional.job_title', 'Job title')}
          </FieldLabel>
          <Input
            data-testid="job-title"
            type="text"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setProfile('occupation_title', e.target.value)
            }
            className={'w-52'}
            value={profile['occupation_title'] ?? undefined}
          />
        </Col>

        <Col className={clsx(colClassName)}>
          <FieldLabel field="company">{t('profile.optional.company', 'Company')}</FieldLabel>
          <Input
            data-testid="company"
            type="text"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setProfile('company', e.target.value)
            }
            className={'w-52'}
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

        <Col className={clsx(colClassName)}>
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

        <Col className={clsx(colClassName)}>
          <FieldLabel field="university">
            {t('profile.optional.university', 'University')}
          </FieldLabel>
          <Input
            data-testid="university"
            type="text"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setProfile('university', e.target.value)
            }
            className={'w-52'}
            value={profile['university'] ?? undefined}
          />
        </Col>

        <Category
          section="relationships"
          title={t('profile.optional.category.relationships', 'Relationships')}
        />

        <Col className={clsx(colClassName)}>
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

        {lookingRelationship && (
          <>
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
                    <p className={clsx(labelClassName, 'mt-1')}>
                      {t('profile.optional.details', 'Details')}
                    </p>
                    <Input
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

            <Col className={clsx(colClassName)}>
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

            <Category section="family" title={t('profile.optional.category.family', 'Family')} />

            <Col className={clsx(colClassName)}>
              <FieldLabel field="has_kids">
                {t('profile.optional.num_kids', 'Current number of kids')}
              </FieldLabel>
              <Input
                data-testid="current-number-of-kids"
                type="number"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const value = e.target.value === '' ? null : Number(e.target.value)
                  setProfile('has_kids', value)
                }}
                className={'w-20'}
                min={0}
                value={profile['has_kids'] ?? undefined}
              />
            </Col>

            <Col className={clsx(colClassName)}>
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
          </>
        )}

        <Category
          section="politics"
          title={t('profile.optional.political_beliefs', 'Political beliefs')}
        />

        <Col className={clsx(colClassName)}>
          {/*<label className={clsx(labelClassName)}>*/}
          {/*  {t('profile.optional.political_beliefs', 'Political beliefs')}*/}
          {/*</label>*/}
          <MultiCheckbox
            choices={POLITICAL_CHOICES}
            selected={profile['political_beliefs'] ?? []}
            translationPrefix={'profile.political'}
            onChange={(selected) => setProfile('political_beliefs', selected)}
          />
          <p className={clsx(labelClassName)}>{t('profile.optional.details', 'Details')}</p>
          <Input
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

        <Col className={clsx(colClassName)}>
          {/*<label className={clsx(labelClassName)}>*/}
          {/*  {t('profile.optional.religious_beliefs', 'Religious beliefs')}*/}
          {/*</label>*/}
          <MultiCheckbox
            choices={RELIGION_CHOICES}
            selected={profile['religion'] ?? []}
            translationPrefix={'profile.religion'}
            onChange={(selected) => setProfile('religion', selected)}
          />
          <p className={clsx(labelClassName)}>{t('profile.optional.details', 'Details')}</p>
          <Input
            data-testid="religious-belief-details"
            type="text"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setProfile('religious_beliefs', e.target.value)
            }
            className={'w-full'}
            value={profile['religious_beliefs'] ?? undefined}
          />
        </Col>

        <Category section="morality" title={t('profile.optional.category.morality', 'Morality')} />
        <AddOptionEntry
          title={t('profile.optional.causes', 'Causes')}
          profile={profile}
          setProfile={setProfile}
          label={'causes'}
        />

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

        <Col className={clsx(colClassName)}>
          <FieldLabel field="diet">{t('profile.optional.diet', 'Diet')}</FieldLabel>
          <MultiCheckbox
            choices={DIET_CHOICES}
            selected={profile['diet'] ?? []}
            translationPrefix={'profile.diet'}
            onChange={(selected) => setProfile('diet', selected)}
          />
        </Col>

        <Col className={clsx(colClassName)}>
          <FieldLabel field="exercise">{t('profile.optional.exercise', 'Exercise')}</FieldLabel>
          <Select
            value={profile['exercise'] ?? ''}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setProfile('exercise', e.target.value || null)
            }
            className={'w-full sm:w-80'}
          >
            <option value=""></option>
            {Object.entries(EXERCISE_CHOICES).map(([label, value]) => (
              <option key={value} value={value}>
                {t(`profile.exercise.${value}`, label)}
              </option>
            ))}
          </Select>
        </Col>

        <Category
          section="substances"
          title={t('profile.optional.category.substances', 'Substances')}
        />

        <Col className={clsx(colClassName)}>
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

        <Col className={clsx(colClassName)}>
          <FieldLabel field="drinking">
            {t('profile.optional.drinks_per_month', 'Alcoholic beverages consumed per month')}
          </FieldLabel>
          <Input
            data-testid="alcohol-consumed-per-month"
            type="number"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              const value = e.target.value === '' ? null : Number(e.target.value)
              setProfile('drinks_per_month', value)
            }}
            className={'w-20!'}
            min={0}
            value={profile['drinks_per_month'] ?? undefined}
          />
        </Col>

        <Col className={clsx(colClassName)}>
          <FieldLabel field="psychedelics">
            {t('profile.optional.psychedelics', 'Psychedelics / plant medicine')}
          </FieldLabel>
          <Select
            value={profile['psychedelics'] ?? ''}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setProfile('psychedelics', e.target.value || null)
            }
            className={'w-full sm:w-80'}
          >
            <option value=""></option>
            {Object.entries(PSYCHEDELICS_CHOICES).map(([label, value]) => (
              <option key={value} value={value}>
                {t(`profile.psychedelics.${value}`, label)}
              </option>
            ))}
          </Select>
        </Col>

        {profile['psychedelics'] && profile['psychedelics'] !== 'never_not_interested' && (
          <Col className={clsx(colClassName)}>
            <label className={clsx(labelClassName)}>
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

        <Col className={clsx(colClassName)}>
          <label className={clsx(labelClassName)}>
            {t('profile.optional.psychedelics_pref', 'Preference for partner (psychedelics)')}
          </label>
          <MultiCheckbox
            choices={SUBSTANCE_PREFERENCE_CHOICES}
            selected={profile['psychedelics_pref'] ?? []}
            translationPrefix={'profile.substance_pref'}
            onChange={(selected) => setProfile('psychedelics_pref', selected)}
          />
        </Col>

        <Col className={clsx(colClassName)}>
          <FieldLabel field="cannabis">{t('profile.optional.cannabis', 'Cannabis')}</FieldLabel>
          <Select
            value={profile['cannabis'] ?? ''}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setProfile('cannabis', e.target.value || null)
            }
            className={'w-full sm:w-80'}
          >
            <option value=""></option>
            {Object.entries(CANNABIS_CHOICES).map(([label, value]) => (
              <option key={value} value={value}>
                {t(`profile.cannabis.${value}`, label)}
              </option>
            ))}
          </Select>
        </Col>

        {profile['cannabis'] && profile['cannabis'] !== 'never_not_interested' && (
          <Col className={clsx(colClassName)}>
            <label className={clsx(labelClassName)}>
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

        <Col className={clsx(colClassName)}>
          <label className={clsx(labelClassName)}>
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
        <Col className={clsx(colClassName)}>
          <FieldLabel field="neurotype">{t('profile.optional.neurotype', 'Neurotype')}</FieldLabel>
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
              <p className={clsx(labelClassName, 'mt-1')}>
                {t('profile.optional.details', 'Details')}
              </p>
              <Input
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

        <Col className={clsx(colClassName)}>
          <FieldLabel field="mbti">
            {t('profile.optional.mbti', 'MBTI Personality Type')}
          </FieldLabel>
          {/* The width cap that keeps the sixteen types in two rows of eight is on the grid alone, so
              the label row above runs the full column and its audience chip lines up with the rest. */}
          <div className="w-full max-w-[550px]">
            <ChoicesToggleGroup
              currentChoice={profile['mbti'] as any}
              choicesMap={MBTI_CHOICES}
              setChoice={(c) => setProfile('mbti', c)}
              className="grid grid-cols-4 xs:grid-cols-8"
            />
          </div>
        </Col>

        {/* Big Five personality traits (0–100) */}
        <Col className={clsx(colClassName)}>
          <Row className="w-full items-center justify-between gap-3">
            <FieldLabel field="big5">{t('profile.big5', 'Big Five Personality Traits')}</FieldLabel>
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
                className="text-sm font-medium text-primary-700 hover:underline shrink-0"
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
              className="text-primary-700 font-medium hover:underline"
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
          <div className={clsx('space-y-4', 'w-full max-w-[550px]')}>
            <Big5Slider
              label={t('profile.big5_openness', 'Openness')}
              value={profile.big5_openness ?? 50}
              isSet={typeof profile.big5_openness === 'number'}
              onChange={(v) => setProfile('big5_openness', v)}
            />
            <Big5Slider
              label={t('profile.big5_conscientiousness', 'Conscientiousness')}
              value={profile.big5_conscientiousness ?? 50}
              isSet={typeof profile.big5_conscientiousness === 'number'}
              onChange={(v) => setProfile('big5_conscientiousness', v)}
            />
            <Big5Slider
              label={t('profile.big5_extraversion', 'Extraversion')}
              value={profile.big5_extraversion ?? 50}
              isSet={typeof profile.big5_extraversion === 'number'}
              onChange={(v) => setProfile('big5_extraversion', v)}
            />
            <Big5Slider
              label={t('profile.big5_agreeableness', 'Agreeableness')}
              value={profile.big5_agreeableness ?? 50}
              isSet={typeof profile.big5_agreeableness === 'number'}
              onChange={(v) => setProfile('big5_agreeableness', v)}
            />
            <Big5Slider
              label={t('profile.big5_neuroticism', 'Neuroticism')}
              value={profile.big5_neuroticism ?? 50}
              isSet={typeof profile.big5_neuroticism === 'number'}
              onChange={(v) => setProfile('big5_neuroticism', v)}
            />
          </div>
          <p className="text-sm text-ink-700">
            {t(
              'profile.big5_hint',
              'Drag each slider to set where you see yourself on these traits (0 = low, 100 = high).',
            )}
          </p>
        </Col>

        {/* Height used to sit in Basics, right under age. It is a filterable attribute, not something
            anyone describes themselves by first, and up there it was one more number to get past
            before the fields people actually come to fill. Demographics is where the rest of the
            checkbox-shaped facts about you live, so it sits with them. */}
        <Category
          section="demographics"
          title={t('profile.optional.category.demographics', 'Demographics')}
        />

        <Col className={clsx(colClassName)}>
          <FieldLabel field="height">{t('profile.optional.height', 'Height')}</FieldLabel>
          <Row className={'gap-2'}>
            <Col>
              <span className={clsx(labelClassName, 'mb-1')}>
                {t('profile.optional.feet', 'Feet')}
              </span>
              <Input
                type="number"
                data-testid="height-feet"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const heightInInches = Number(e.target.value || 0) * 12 + (heightInches ?? 0)
                  setProfile('height_in_inches', heightInInches)
                }}
                className={'w-20!'}
                value={typeof heightFeet === 'number' && heightFeet ? Math.floor(heightFeet) : ''}
                min={0}
                step={1}
              />
            </Col>
            <Col>
              <span className={clsx(labelClassName, 'mb-1')}>
                {t('profile.optional.inches', 'Inches')}
              </span>
              <Input
                type="number"
                data-testid="height-inches"
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const heightInInches = Number(e.target.value || 0) + 12 * (heightFeet ?? 0)
                  setProfile('height_in_inches', heightInInches)
                }}
                className={'w-20!'}
                value={
                  typeof heightInches === 'number' && heightInches ? Math.floor(heightInches) : ''
                }
                min={0}
                step={1}
              />
            </Col>
            <div className="self-end mb-2 text-ink-700 mx-2">
              {t('common.or', 'OR').toUpperCase()}
            </div>
            <Col>
              <span className={clsx(labelClassName, 'mb-1')}>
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
                className={'w-24!'}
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

        <Col className={clsx(colClassName)}>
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

        <Col className={clsx(colClassName)}>
          <FieldLabel field="raised_in">
            {t('profile.optional.raised_in', 'Place you grew up')}
          </FieldLabel>
          <label className={clsx('guidance')}>
            {t(
              'profile.optional.raised_in_hint',
              'Especially useful if you grew up in a different country than where you live now—and if it reflects your cultural references, values, and life experiences.',
            )}
          </label>
          {profile.raised_in_geodb_city_id ? (
            <Row className="border-primary-500 w-full justify-between rounded-sm border px-4 py-2">
              <CityRow
                city={profileToRaisedInCity(profile as Profile)!}
                onSelect={() => {}}
                className="pointer-events-none"
              />
              <button
                className="text-ink-700 hover:text-primary-700 text-sm underline"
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

        <Col className={clsx(colClassName)}>
          {/*<label className={clsx(labelClassName)}>*/}
          {/*  {t('profile.optional.languages', 'Languages')}*/}
          {/*</label>*/}
          <div className="grid grid-cols-1 gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="scrollbar-visible col-span-full max-h-60 overflow-y-auto w-full pr-2">
                <MultiCheckbox
                  choices={LANGUAGE_CHOICES}
                  selected={profile.languages || []}
                  translationPrefix={'profile.language'}
                  onChange={(selected) => setProfile('languages', selected)}
                />
              </div>
            </div>
          </div>
        </Col>

        {/* <Col className={clsx(colClassName)}>
          <label className={clsx(labelClassName)}>Birthplace</label>
          <Input
            type="text"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setProfileState('born_in_location', e.target.value)}
            className={'w-52'}
            value={profile['born_in_location'] ?? undefined}
          />
        </Col> */}

        {/*<Col className={clsx(colClassName)}>*/}
        {/*  <label className={clsx(labelClassName)}>Looking for a relationship?</label>*/}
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
        <Col className={clsx(colClassName)}>
          <FieldLabel field="online_communities">
            {t('profile.optional.online_communities', 'Online communities')}
          </FieldLabel>
          <label className={clsx('guidance')}>
            {t(
              'profile.optional.online_communities_hint',
              'Where do you hang out online? Forums, group chats, servers, newsletters, etc. It shows people where you engage with others.',
            )}
          </label>
          <Textarea
            data-testid="online_communities"
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
              setProfile('online_communities' as any, e.target.value)
            }
            className={
              'text-ink-700 w-full bg-canvas-50 border border-canvas-300 rounded-xl p-3 transition-all duration-150 hover:border-primary-300 focus:border-primary-400 focus:outline-hidden focus:ring-2 focus:ring-primary-500/25'
            }
            value={(profile as any)['online_communities'] ?? undefined}
            maxLength={500}
            placeholder={t(
              'profile.optional.online_communities_placeholder',
              'e.g. r/vegan, an EA WhatsApp group, a non-profit Discord server.',
            )}
          />
        </Col>

        {/* Socials before Accessibility to match the profile's own rail order (Links, then
            Accessibility), and so the last thing before Submit is a short optional textarea rather
            than an empty platform picker. */}
        <Category
          section="accessibility"
          title={t('profile.optional.accessibility_notes', 'Accessibility')}
        />

        {/* Free text on purpose, not a checkbox list of conditions: a taxonomy exists mainly to be
            filtered on, and filtering people out by disability is what this field must not enable.
            Free text leaves the framing and the depth of disclosure with the member. */}
        <Col className={clsx(colClassName)}>
          <label className={clsx('guidance')}>
            {t(
              'profile.optional.accessibility_notes_hint',
              'Optional, and public like the rest of your profile. Anything practical that helps someone meet you well — access needs, energy levels, sensory preferences, quieter venues.',
            )}
          </label>
          <Textarea
            data-testid="accessibility_notes"
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
              setProfile('accessibility_notes' as any, e.target.value)
            }
            className={
              'text-ink-700 w-full bg-canvas-50 border border-canvas-300 rounded-xl p-3 transition-all duration-150 hover:border-primary-300 focus:border-primary-400 focus:outline-hidden focus:ring-2 focus:ring-primary-500/25'
            }
            value={(profile as any)['accessibility_notes'] ?? undefined}
            maxLength={500}
            placeholder={t(
              'profile.optional.accessibility_notes_placeholder',
              'e.g. I use a wheelchair, so step-free venues work best.',
            )}
          />
        </Col>

        <Row className={'justify-end'}>
          <Button
            className={clsx(
              'fixed lg:bottom-6 right-4 lg:right-32 z-50 text-xl',
              bottomNavBarVisible
                ? 'bottom-[calc(90px+var(--bnh))] follows-bottom-nav'
                : 'bottom-[calc(30px+var(--bnh))]',
            )}
            disabled={isSubmitting || uploadingImages}
            loading={isSubmitting}
            onClick={handleSubmit}
            size={'xl'}
            // Was `primary` — the *tinted secondary* variant. This is the button that actually
            // creates the account at the end of a 7,500px form; it should not be the quietest
            // control on screen.
            color={'cta'}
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
  const {cities, query, setQuery} = useCitySearch()
  const [focused, setFocused] = useState(false)
  const t = useT()

  const dropdownRef = useRef<HTMLDivElement>(null)

  return (
    <>
      <Input
        value={query}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
        placeholder={t('profile.optional.search_city', 'Search city...')}
        className={'w-full sm:w-[420px]'}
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
      <div
        className="relative w-full"
        ref={dropdownRef}
        // Keep the input focused while a result is being clicked. Without this, mousedown blurs the
        // input and the blur handler's "best guess" fallback selects `cities[0]` — which unmounts this
        // box (the parent swaps in the selected-city row) before the click ever lands, so every option
        // resolved to the first one.
        onMouseDown={(e) => e.preventDefault()}
      >
        <Col className="bg-canvas-50 absolute left-0 right-0 top-1 z-10 w-full overflow-hidden rounded-md">
          {focused &&
            cities.map((c) => (
              <CityRow
                key={c.geodb_city_id}
                city={c}
                onSelect={() => {
                  props.onCitySelected(c)
                  setQuery('')
                }}
                className="hover:bg-primary-200 justify-between gap-1 px-4 py-2 transition-colors"
              />
            ))}
        </Col>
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
      className={clsx('w-full mt-6 scroll-mt-24', className)}
    >
      {/* `mt-0!` / `mb-0!`: the global h1–h6 rule sets Newsreader at weight 700 with a 24px margin, so
          a heading element has to opt out of all three explicitly or it opts out of none. */}
      {/* The heading and, on the same line, the control that sets who sees every field under it.
          `items-end` keeps the heading on the rule whether or not the chip is there. */}
      <Row className="items-end justify-between gap-3">
        <h3
          className="font-dm-sans text-primary-700 mt-0! mb-3! font-normal uppercase leading-none!"
          style={{fontSize: '10px', letterSpacing: '0.18em'}}
        >
          {title}
        </h3>
        {section && (
          <div className="mb-1 sm:mb-1.5">
            <SectionAudienceChip section={section} subject={title} />
          </div>
        )}
      </Row>
      <div className="border-canvas-300 border-t" />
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
      <div className="mb-1 flex items-center justify-between text-sm text-ink-700">
        <span>{label}</span>
        <span
          className={clsx('font-semibold', isSet ? 'text-ink-700' : 'text-ink-600')}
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
