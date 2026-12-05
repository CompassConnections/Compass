import {APIError} from 'common/api/utils'
import {debug} from 'common/logger'
import {MAX_PLACE_LENGTH} from 'common/place-suggestions'
import {cleanDisplayName, impersonatesStaff} from 'common/util/clean-username'
import {useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {fieldLabel} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {LoadingIndicator} from 'web/components/widgets/loading-indicator'
import {Title} from 'web/components/widgets/title'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

const LAST_STEP = 0

export const initialRequiredState = {
  // `age` is derived from `birth_date` by the database, so the form only ever sets the date.
  birth_date: undefined,
  gender: '',
  pref_gender: [],
  pref_age_min: undefined,
  pref_age_max: undefined,
  pref_relation_styles: [],
  wants_kids_strength: -1,
  looking_for_matches: true,
  visibility: 'public',
  city: '',
  pinned_url: '',
  photo_urls: [],
  languages: [],
  bio: null,
}
export type RequiredFormData = {
  name: string
  username: string
}

export const RequiredProfileUserForm = (props: {
  data: RequiredFormData
  setData: <K extends keyof RequiredFormData>(
    key: K,
    value: RequiredFormData[K] | undefined,
  ) => void
  onSubmit?: () => void
  profileCreatedAlready?: boolean
  /**
   * Sign-up only: "Where did you hear about Compass?" under the username, optional, stored for the
   * admins and never on the profile (common/src/place-suggestions.ts). `viaLink`: a referrer is
   * cached, so the link already says who sent them, and the question asks where they saw it.
   */
  heardAbout?: {value: string; onChange: (value: string) => void; viaLink: boolean}
}) => {
  const {onSubmit, profileCreatedAlready, data, setData, heardAbout} = props

  const [step, setStep] = useState<number>(0)
  const [loadingUsername, setLoadingUsername] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [errorMessageUsername, setErrorUsername] = useState<string | null>(null)
  const [errorMessageDisplayName, setErrorDisplayName] = useState<string | null>(null)
  const t = useT()
  const isDisabled = !!errorMessageDisplayName || !!errorMessageUsername || isSubmitting

  const updateUsername = async () => {
    let success = true
    setLoadingUsername(true)
    try {
      if (data.username.length < 3) {
        setErrorUsername('Minimum 3 characters required for usernames')
        success = false
        setLoadingUsername(false)
        return success
      }
      const {
        valid,
        message = undefined,
        suggestedUsername,
      } = await api('validate-username', {username: data.username})
      if (valid) {
        setData('username', suggestedUsername)
      } else {
        setErrorUsername(message || 'Unknown error')
        success = false
      }
    } catch (reason) {
      setErrorUsername((reason as APIError).message)
      success = false
    }
    setLoadingUsername(false)
    debug('Username:', data.username)
    return success
  }

  return (
    <>
      {!profileCreatedAlready && <Title>{t('profile.basics.title', 'The Basics')}</Title>}
      {/*{step === 1 && !profileCreatedAlready && (*/}
      {/*  <div className="text-ink-500 mb-6 text-lg">*/}
      {/*    {t('profile.basics.subtitle', 'Write your own bio, your own way.')}*/}
      {/*  </div>*/}
      {/*)}*/}
      <Col className={'gap-8 pb-[env(safe-area-inset-bottom)] w-full'}>
        {(step === 0 || profileCreatedAlready) && (
          <Col className={'gap-2'}>
            <label className={cn(fieldLabel)}>
              {t('profile.basics.display_name', 'Display name')}
            </label>
            <Row className={'items-center gap-2 w-full'}>
              <Input
                disabled={false}
                type="text"
                minLength={3}
                placeholder="Display name"
                value={data.name || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  const value = e.target.value || ''
                  // The same three rules `me/update` enforces, checked here so the answer arrives
                  // under the field as you type rather than as a toast after a save that failed.
                  if (value.length < 3) {
                    setErrorDisplayName('Minimum 3 characters for display names')
                  } else if (!cleanDisplayName(value)) {
                    setErrorDisplayName(
                      t('profile.required.name_letters', 'Please use letters in your name'),
                    )
                  } else if (impersonatesStaff(value)) {
                    setErrorDisplayName(
                      t(
                        'profile.required.name_reserved',
                        'This name is reserved for Compass staff',
                      ),
                    )
                  } else {
                    setErrorDisplayName(null)
                  }
                  setData('name', value)
                }}
              />
            </Row>
            {errorMessageDisplayName && (
              <p className="text-danger-fg text-small mt-1" data-testid="signup-display-name">
                {errorMessageDisplayName}
              </p>
            )}
          </Col>
        )}

        {!profileCreatedAlready && (
          <>
            {step === 0 && (
              <Col>
                <label className={cn(fieldLabel)}>{t('profile.basics.username', 'Username')}</label>
                <Row className={'items-center gap-2 w-full'}>
                  <Input
                    disabled={loadingUsername}
                    type="text"
                    placeholder="Username"
                    value={data.username || ''}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                      const value = e.target.value || ''
                      if (value.length < 3) {
                        setErrorUsername('Minimum 3 characters required for usernames')
                      } else {
                        setErrorUsername(null)
                      }
                      setData('username', value)
                    }}
                  />
                  {loadingUsername && <LoadingIndicator className={'ml-2'} />}
                </Row>
                {
                  <span className="guidance text-small py-4">
                    {t(
                      'profile.required.username_letters_only',
                      'Only letters and numbers are allowed for the username.',
                    )}
                  </span>
                }
                {errorMessageUsername && (
                  <span className="text-danger-fg text-small" data-testid="signup-username">
                    {errorMessageUsername}
                  </span>
                )}
              </Col>
            )}

            {step === 0 && heardAbout && (
              <Col className="gap-2">
                <label htmlFor="signup-heard-about" className={cn(fieldLabel)}>
                  {heardAbout.viaLink
                    ? t('signup.heard_about.label_link', 'Where did you see the link to Compass?')
                    : t('signup.heard_about.label', 'Where did you hear about Compass?')}
                  {/* The marker the contact form uses: the field says it is optional, rather than
                      the required ones carrying an asterisk. */}{' '}
                  <span className="font-normal text-fg-muted">
                    {t('signup.heard_about.optional', '(optional)')}
                  </span>
                </label>
                <Input
                  id="signup-heard-about"
                  type="text"
                  maxLength={MAX_PLACE_LENGTH}
                  placeholder={t(
                    'signup.heard_about.placeholder',
                    'A friend, r/vegan, a newsletter…',
                  )}
                  value={heardAbout.value}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    heardAbout.onChange(e.target.value)
                  }
                  data-testid="signup-heard-about"
                />
              </Col>
            )}

            {/*{step === 1 && (*/}
            {/*  <Col>*/}
            {/*    <label className={cn(fieldLabel)}>{t('profile.basics.bio', 'Bio')}</label>*/}
            {/*    <SignupBio*/}
            {/*      profile={profile}*/}
            {/*      onChange={(e: Editor) => {*/}
            {/*        console.debug('bio changed', e, profile.bio)*/}
            {/*        setProfile('bio', e.getJSON())*/}
            {/*        setProfile('bio_length', e.getText().length)*/}
            {/*      }}*/}
            {/*    />*/}
            {/*  </Col>*/}
            {/*)}*/}
          </>
        )}

        {onSubmit && (
          <Row>
            <Button
              // `cta` (bg-cta), not the default `gray-outline`: this is the one committed action on
              // the screen, and it should read as such — same token StepProgress uses for "done".
              color="primary"
              size="xl"
              className="w-full"
              disabled={isDisabled}
              loading={isSubmitting}
              onClick={async () => {
                setIsSubmitting(true)
                let success = true
                if (step === 0) {
                  success = await updateUsername()
                }
                if (success) {
                  if (step === LAST_STEP) {
                    onSubmit()
                  } else {
                    setStep(step + 1)
                  }
                }
                setIsSubmitting(false)
              }}
            >
              {t('common.next', 'Next')}
            </Button>
          </Row>
        )}
      </Col>
    </>
  )
}
