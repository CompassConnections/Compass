import {type ProfileWithoutUser} from 'common/profiles/profile'
import {type ImpactPath, MIN_SPACE_COUNT_SHOWN, type SpaceSlug} from 'common/spaces'
import {type ReactNode, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {HealthAccessibilityFields} from 'web/components/profile/health-fields'
import {ImpactStatement} from 'web/components/spaces/impact-statement'
import {ImpactFields, VeganFields} from 'web/components/spaces/space-fields'
import {AudienceChoice} from 'web/components/spaces/who-can-find-me'
import {fieldHelp} from 'web/components/widgets/form-field'
import {screenTitle} from 'web/components/widgets/headings'
import {surface} from 'web/components/widgets/surface'
import {useSpaces} from 'web/hooks/use-spaces'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {runStepTransition} from 'web/lib/util/step-transition'

/** What the space steps of sign-up hand to the rest of it: the membership to create with the profile. */
export type SpaceSignup = {slug: SpaceSlug; paths: ImpactPath[]; openToAll: boolean}

type SetProfile = <K extends keyof ProfileWithoutUser>(key: K, value: ProfileWithoutUser[K]) => void

/**
 * The steps a visitor from a space's landing page goes through before the general profile questions
 * (docs/spaces.md §7). The space is called by its name from the first screen, so they can rest
 * assured that Compass has a place for them and is not a general app with a themed front page.
 *
 *   1. the confirming step: "Are you vegan?", "Are you covid-conscious?", or the Impact statement
 *      and its paths;
 *   2. the space's own fields, on a screen of their own, all optional. For the Covid-conscious
 *      space it is the whole "Health and accessibility" section of the profile form, its three
 *      questions first (docs/covid-conscious-space.md §6);
 *   3. "You're in": who is there, how it stays that way, and that they decide who can find them;
 *   4. the one question, asked plainly: are you also open to meeting people outside this space?
 *
 * An honest "no" at step 1 gets an honest answer: this part of Compass is not theirs, and they are
 * welcome on the rest. Nothing is registered here: the answers ride along with the profile and the
 * membership is created with it, in one transaction.
 */
export function SpaceOnboarding(props: {
  space: SpaceSlug
  profile: ProfileWithoutUser
  setProfile: SetProfile
  onDone: (signup: SpaceSignup) => void
  /** The visitor said the space is not theirs: sign-up continues as a general one. */
  onNotMember: () => void
}) {
  const {space, profile, setProfile, onDone, onNotMember} = props
  const t = useT()
  const {statusOf} = useSpaces()
  const [step, setStep] = useState<'confirm' | 'no' | 'fields' | 'in' | 'find'>('confirm')
  const [paths, setPaths] = useState<ImpactPath[]>([])
  const [openToAll, setOpenToAll] = useState(true)
  const count = statusOf(space)?.memberCount
  const isVegan = space === 'vegan'
  const isCovid = space === 'covid-conscious'
  // One card slides to the next, as between the steps of the sign-up around it.
  const go = (next: typeof step) =>
    runStepTransition('forward', () => {
      setStep(next)
      scrollTo(0, 0)
    })

  if (step === 'confirm') {
    return isVegan ? (
      <Screen
        title={t('spaces.onboarding.vegan.question', 'Are you vegan?')}
        testId="space-onboarding-confirm"
      >
        <p>{t('spaces.onboarding.vegan.reserved', 'The Vegan space is reserved for vegans.')}</p>
        <Row className="flex-wrap gap-3 pt-2">
          <Button
            color="primary"
            size="lg"
            onClick={() => {
              // "Yes" is the diet answer: asked once, here, and not again in the profile form.
              setProfile('diet', ['vegan'])
              go('fields')
            }}
          >
            {t('common.yes', 'Yes')}
          </Button>
          <Button color="secondary" size="lg" onClick={() => go('no')}>
            {t('common.no', 'No')}
          </Button>
        </Row>
      </Screen>
    ) : isCovid ? (
      <Screen
        title={t('spaces.onboarding.covid-conscious.question', 'Are you covid-conscious?')}
        testId="space-onboarding-confirm"
      >
        <p>
          {t(
            'spaces.onboarding.covid-conscious.reserved',
            'The Covid-conscious space is for people who take precautions against COVID and other airborne illness.',
          )}
        </p>
        <Row className="flex-wrap gap-3 pt-2">
          <Button
            color="primary"
            size="lg"
            onClick={() => {
              // "Yes" is the tick of the profile form: set once, here, and not asked again in it.
              setProfile('covid_conscious', true)
              go('fields')
            }}
          >
            {t('common.yes', 'Yes')}
          </Button>
          <Button color="secondary" size="lg" onClick={() => go('no')}>
            {t('common.no', 'No')}
          </Button>
        </Row>
      </Screen>
    ) : (
      <div className={cn(surface, 'step-card mx-auto w-full max-w-2xl p-6 sm:p-10')}>
        <div className="step-card-content">
          <ImpactStatement
            onConfirm={(picked) => {
              setPaths(picked)
              go('fields')
            }}
            onDecline={() => go('no')}
          />
        </div>
      </div>
    )
  }

  if (step === 'no') {
    return (
      <Screen
        title={
          isVegan
            ? t('spaces.onboarding.vegan.no.title', 'This space is for vegans.')
            : isCovid
              ? t(
                  'spaces.onboarding.covid-conscious.no.title',
                  'This space is for covid-conscious people.',
                )
              : t('spaces.onboarding.impact.no.title', 'This space may not be yours.')
        }
        testId="space-onboarding-no"
      >
        <p>
          {isVegan
            ? t(
                'spaces.onboarding.vegan.no.text',
                'You are welcome on the rest of Compass, where people of every diet meet.',
              )
            : isCovid
              ? t(
                  'spaces.onboarding.covid-conscious.no.text',
                  'You are welcome on the rest of Compass. If that changes, you can tick "Covid-conscious" on your profile and join this space then.',
                )
              : t(
                  'spaces.onboarding.impact.no.text',
                  'It is for people who have built their life around helping others. You are welcome on the rest of Compass, and you can join this space later from your settings.',
                )}
        </p>
        <div className="pt-2">
          <Button color="primary" size="lg" onClick={onNotMember}>
            {t('spaces.onboarding.continue_to_compass', 'Continue to Compass')}
          </Button>
        </div>
      </Screen>
    )
  }

  if (step === 'fields') {
    return (
      <Screen
        title={
          isVegan
            ? t('spaces.onboarding.vegan.fields.title', 'Your veganism')
            : isCovid
              ? t('spaces.onboarding.covid-conscious.fields.title', 'Your precautions')
              : t('spaces.onboarding.impact.fields.title', 'Your path')
        }
        testId="space-onboarding-fields"
      >
        <p className={fieldHelp}>
          {isVegan
            ? t(
                'spaces.onboarding.vegan.fields.help',
                'Other vegans will see this on your card. Answer what you like.',
              )
            : isCovid
              ? t(
                  'spaces.onboarding.covid-conscious.fields.help',
                  'Other members will see this on your profile. Answer what you like.',
                )
              : t(
                  'spaces.onboarding.impact.fields.help',
                  'Other members will see this on your card. Answer what you like.',
                )}
        </p>
        <div className="pt-2">
          {isVegan ? (
            <VeganFields profile={profile} setProfile={setProfile} />
          ) : isCovid ? (
            // The whole section, asked first and once: the profile form leaves it out for the rest
            // of this sign-up (`signupSpace` in `optional-profile-form.tsx`).
            <Col className="gap-6">
              <HealthAccessibilityFields profile={profile} setProfile={setProfile} covidFirst />
            </Col>
          ) : (
            <ImpactFields profile={profile} setProfile={setProfile} />
          )}
        </div>
        <Row className="flex-wrap gap-3 pt-4">
          <Button color="primary" size="lg" onClick={() => go('in')}>
            {t('common.continue', 'Continue')}
          </Button>
          <Button color="ghost" size="lg" onClick={() => go('in')}>
            {t('spaces.onboarding.skip', 'Skip for now')}
          </Button>
        </Row>
      </Screen>
    )
  }

  if (step === 'in') {
    const showCount = count !== undefined && count >= MIN_SPACE_COUNT_SHOWN
    return (
      <Screen
        title={
          isVegan
            ? t('spaces.onboarding.vegan.in.title', "You're in the Vegan space.")
            : isCovid
              ? t(
                  'spaces.onboarding.covid-conscious.in.title',
                  "You're in the Covid-conscious space.",
                )
              : t('spaces.onboarding.impact.in.title', "You're in the Impact space.")
        }
        testId="space-onboarding-in"
      >
        <p>{showCount && t('spaces.directory.count', '{count} members so far.', {count})}</p>
        <p>
          {isVegan
            ? t(
                'spaces.onboarding.vegan.in.rule',
                'If someone here is not vegan, any member can report it.',
              )
            : isCovid
              ? t(
                  'spaces.onboarding.covid-conscious.in.rule',
                  'We cannot check what anyone does day to day. If someone here takes no precautions, any member can report it.',
                )
              : t(
                  'spaces.onboarding.impact.in.rule',
                  'Some carry a Verified badge: they showed proof to a person. You can ask for yours whenever you like.',
                )}
        </p>
        {/*<p>{t('spaces.onboarding.in.next', 'One question is left: who can find you.')}</p>*/}
        <div className="pt-2">
          <Button color="primary" size="lg" onClick={() => go('find')}>
            {t('common.continue', 'Continue')}
          </Button>
        </div>
      </Screen>
    )
  }

  return (
    <Screen
      title={
        isVegan
          ? t(
              'spaces.onboarding.vegan.find.question',
              'Are you also open to meeting people who are not vegan?',
            )
          : isCovid
            ? t(
                'spaces.onboarding.covid-conscious.find.question',
                'Are you also open to meeting people who are not covid-conscious?',
              )
            : t(
                'spaces.onboarding.impact.find.question',
                'Are you also open to meeting people outside this space?',
              )
      }
      testId="space-onboarding-find"
    >
      <Col className="gap-3 pt-1">
        <AudienceChoice
          selected={openToAll}
          onSelect={() => setOpenToAll(true)}
          title={t('spaces.onboarding.find.open', 'Yes, show me to everyone on Compass')}
          text={
            isVegan
              ? t(
                  'spaces.onboarding.vegan.find.open_text',
                  'Vegans and non-vegans can find you and write to you.',
                )
              : isCovid
                ? t(
                    'spaces.onboarding.covid-conscious.find.open_text',
                    'Covid-conscious people and everyone else can find you and write to you.',
                  )
                : t(
                    'spaces.onboarding.impact.find.open_text',
                    'Members inside and outside the space can find you and write to you.',
                  )
          }
        />
        <AudienceChoice
          selected={!openToAll}
          onSelect={() => setOpenToAll(false)}
          title={
            isVegan
              ? t('spaces.onboarding.vegan.find.only', 'No, only vegans')
              : isCovid
                ? t(
                    'spaces.onboarding.covid-conscious.find.only',
                    'No, only covid-conscious people',
                  )
                : t('spaces.onboarding.impact.find.only', 'No, only people in this space')
          }
          text={
            isVegan
              ? t(
                  'spaces.onboarding.vegan.find.only_text',
                  'Only members of the Vegan space can find you or write to you.',
                )
              : isCovid
                ? t(
                    'spaces.onboarding.covid-conscious.find.only_text',
                    'Only members of the Covid-conscious space can find you or write to you.',
                  )
                : t(
                    'spaces.onboarding.impact.find.only_text',
                    'Only members of the Impact space can find you or write to you.',
                  )
          }
        />
      </Col>
      <p className={fieldHelp}>
        {t('spaces.onboarding.find.change', 'You can change this in your settings.')}
      </p>
      <div className="pt-2">
        <Button color="primary" size="lg" onClick={() => onDone({slug: space, paths, openToAll})}>
          {t('common.continue', 'Continue')}
        </Button>
      </div>
    </Screen>
  )
}

/** One screen of the flow: the same card as the general onboarding screens that precede it. */
function Screen(props: {title: string; testId: string; children: ReactNode}) {
  const {title, testId, children} = props
  return (
    // `step-card` and `step-card-content`: the card and what it holds, which move apart between two
    // steps (globals.css).
    <div
      className={cn(surface, 'step-card mx-auto w-full max-w-2xl p-6 sm:p-10')}
      data-testid={testId}
    >
      <div className="step-card-content">
        <h1 className={cn(screenTitle, 'mb-5')}>{title}</h1>
        <div className="text-fg-muted space-y-4 text-body sm:text-lead/7">{children}</div>
      </div>
    </div>
  )
}
