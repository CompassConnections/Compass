import {type ProfileWithoutUser} from 'common/profiles/profile'
import {
  COVID_ALSO_CHOICES,
  COVID_MASK_INDOORS_CHOICES,
  type CovidMaskIndoors,
  covidMaskIndoors,
  type CovidPrecaution,
  IMPACT_GIVING_CHOICES,
  isSinceYear,
  shownCovidPrecautions,
  VEGAN_ACTIVISM_CHOICES,
  VEGAN_REASON_CHOICES,
  VEGAN_SCOPE_CHOICES,
  withCovidMaskIndoors,
} from 'common/spaces'
import {useEffect, useState} from 'react'
import {Col} from 'web/components/layout/col'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {Checkbox} from 'web/components/widgets/checkbox'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {
  fieldCol,
  fieldHelp,
  fieldInput,
  fieldLabel as fieldLabelTop,
  fieldSubLabel,
} from 'web/components/widgets/form-field'
import {LongTextarea} from 'web/components/widgets/long-textarea'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The profile fields of the two first spaces (docs/spaces.md §8.1). All optional. They are asked in
 * two places with the same controls: on their own screen in a space's onboarding, early and
 * prominent, and under the diet (or, for Impact, among the causes) in the profile form afterwards.
 */

type SetProfile = <K extends keyof ProfileWithoutUser>(key: K, value: ProfileWithoutUser[K]) => void
type FieldsProps = {
  profile: ProfileWithoutUser
  setProfile: SetProfile
  /**
   * In the profile form these sit under a field's own label ("Diet", "How I help others"), so their
   * labels step down to the sub-label. On their own onboarding screen they are the fields.
   */
  nested?: boolean
}

/** Choices with their labels translated: `MultiCheckbox` and the toggle group take label → value. */
const useChoices = (choices: Record<string, string>, prefix: string) => {
  const t = useT()
  return Object.fromEntries(
    Object.entries(choices).map(([label, value]) => [t(`${prefix}.${value}`, label), value]),
  )
}

/**
 * A year, typed. Kept as text while it is being typed and written to the profile once it is a year
 * that can be true (not in the future, not before anyone alive was born); cleared when emptied.
 */
function YearInput(props: {
  value: number | null | undefined
  onChange: (year: number | null) => void
  id: string
}) {
  const {value, onChange, id} = props
  const [text, setText] = useState(value ? String(value) : '')
  useEffect(() => {
    // Follows a value set from outside (the profile loading), without fighting the typist.
    if (value && String(value) !== text) setText(String(value))
  }, [value])
  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      maxLength={4}
      placeholder={String(new Date().getFullYear() - 5)}
      className={cn(fieldInput, 'max-w-32')}
      value={text}
      onChange={(e) => {
        const next = e.target.value.replace(/\D/g, '')
        setText(next)
        if (!next) onChange(null)
        else if (next.length === 4 && isSinceYear(Number(next))) onChange(Number(next))
      }}
    />
  )
}

export function VeganFields({profile, setProfile, nested}: FieldsProps) {
  const t = useT()
  const fieldLabel = nested ? fieldSubLabel : fieldLabelTop
  const reasons = useChoices(VEGAN_REASON_CHOICES, 'spaces.vegan.reason')
  const activism = useChoices(VEGAN_ACTIVISM_CHOICES, 'spaces.vegan.activism')
  const scope = useChoices(VEGAN_SCOPE_CHOICES, 'spaces.vegan.scope')
  return (
    <Col className="w-full gap-6" data-testid="vegan-fields">
      <Col className={fieldCol}>
        <label htmlFor="vegan-since" className={fieldLabel}>
          {t('spaces.vegan.since', 'Vegan since')}
        </label>
        <YearInput
          id="vegan-since"
          value={profile.vegan_since}
          onChange={(year) => setProfile('vegan_since', year)}
        />
      </Col>
      <Col className={fieldCol}>
        <span className={fieldLabel}>{t('spaces.vegan.why', "Why I'm vegan")}</span>
        <MultiCheckbox
          choices={reasons}
          selected={profile.vegan_reasons ?? []}
          onChange={(selected) => setProfile('vegan_reasons', selected ?? [])}
        />
        <label htmlFor="diet-details" className={cn(fieldHelp, 'mt-2')}>
          {t('spaces.vegan.own_words', 'In your own words')}
        </label>
        <LongTextarea
          id="diet-details"
          className="min-h-20"
          value={profile.diet_details ?? ''}
          onChange={(e) => setProfile('diet_details', e.target.value)}
        />
      </Col>
      <Col className={fieldCol}>
        <span className={fieldLabel}>{t('spaces.vegan.activism', 'Activism')}</span>
        <ChoicesToggleGroup
          currentChoice={profile.vegan_activism}
          choicesMap={activism}
          setChoice={(value) => setProfile('vegan_activism', (value as string) ?? null)}
        />
      </Col>
      <Col className={fieldCol}>
        <span className={fieldLabel}>{t('spaces.vegan.scope', 'How far it goes')}</span>
        <MultiCheckbox
          choices={scope}
          selected={profile.vegan_scope ?? []}
          onChange={(selected) => setProfile('vegan_scope', selected ?? [])}
        />
      </Col>
    </Col>
  )
}

/** The Impact fields of the profile. The paths are part of the membership and are edited beside it. */
export function ImpactFields({profile, setProfile, nested}: FieldsProps) {
  const t = useT()
  const fieldLabel = nested ? fieldSubLabel : fieldLabelTop
  const giving = useChoices(IMPACT_GIVING_CHOICES, 'spaces.impact.giving')
  return (
    // `w-full`: in the profile form this sits in a column that aligns its children to the start
    // (`fieldCol`), where it shrank to its widest row, the Giving pills, and the text box with it.
    // The vegan fields and the bio fill the form's column; so does this.
    <Col className="w-full gap-6" data-testid="impact-fields">
      <Col className={fieldCol}>
        <label htmlFor="impact-since" className={fieldLabel}>
          {t('spaces.impact.since', 'Since')}
        </label>
        <YearInput
          id="impact-since"
          value={profile.impact_since}
          onChange={(year) => setProfile('impact_since', year)}
        />
      </Col>
      <Col className={fieldCol}>
        <label htmlFor="impact-details" className={fieldLabel}>
          {/* The question the answer is shown under on the profile (2026-12-05): it was "Why I live
              this way". */}
          {t('spaces.impact.why', 'Why I take doing good seriously')}
        </label>
        <LongTextarea
          id="impact-details"
          className="min-h-32"
          value={profile.impact_details ?? ''}
          onChange={(e) => setProfile('impact_details', e.target.value)}
        />
        <p className={fieldHelp}>
          {t(
            'spaces.impact.why_help',
            'What started it? What changed your mind? What did you give up for it?',
          )}
        </p>
      </Col>
      <Col className={fieldCol}>
        <span className={fieldLabel}>{t('spaces.impact.giving', 'Giving')}</span>
        <ChoicesToggleGroup
          currentChoice={profile.impact_giving}
          choicesMap={giving}
          setChoice={(value) => setProfile('impact_giving', (value as string) ?? null)}
        />
      </Col>
    </Col>
  )
}

/**
 * What a covid-conscious member is asked under the tick (docs/covid-conscious-space.md §4): their
 * precautions (one answer about masks indoors, what else they do, and the rest in their words),
 * why, and what they need in a partner. Shown to anyone who ticked, in the space or not.
 */
export function CovidFields({profile, setProfile, nested}: FieldsProps) {
  const t = useT()
  const fieldLabel = nested ? fieldSubLabel : fieldLabelTop
  // `useChoices` hands the values back as plain strings; they are the values of the list it was given.
  const maskIndoors = useChoices(
    COVID_MASK_INDOORS_CHOICES,
    'spaces.covid-conscious.precaution',
  ) as Record<string, CovidMaskIndoors>
  const also = useChoices(COVID_ALSO_CHOICES, 'spaces.covid-conscious.precaution') as Record<
    string,
    CovidPrecaution
  >
  const selected = shownCovidPrecautions(profile.covid_precautions)
  return (
    <Col className="w-full gap-6" data-testid="covid-fields">
      {/* Two groups under two lead-ins the options finish (Martin, 2026-12-12). "Indoors, I mask"
          has one answer, so it is the pills of the form's other single choices; "I also" takes
          several, so it is tick boxes. The shape says which is which: they were one list of tick
          boxes where ticking one mask line silently unticked the other. */}
      <Col className={fieldCol}>
        <span className={fieldLabel}>
          {t('spaces.covid-conscious.mask_indoors', 'Indoors, I mask')}
        </span>
        <ChoicesToggleGroup
          currentChoice={covidMaskIndoors(profile.covid_precautions)}
          choicesMap={maskIndoors}
          setChoice={(value) =>
            setProfile('covid_precautions', withCovidMaskIndoors(selected, value))
          }
        />
        <p className={fieldHelp}>
          {t(
            'spaces.covid-conscious.mask_indoors_help',
            'Some places or situations: for example public transport, healthcare, shops.',
          )}
        </p>
        <span className={cn(fieldLabel, 'mt-4')}>{t('spaces.covid-conscious.also', 'I also')}</span>
        {/* Rows and not pills: the longest of these does not fit a phone's width as a pill, which
            does not wrap. */}
        <Col className="gap-1">
          {Object.entries(also).map(([label, value]) => (
            <Checkbox
              key={value}
              wrap
              className="px-0"
              label={label}
              checked={selected.includes(value)}
              toggle={(checked) =>
                setProfile(
                  'covid_precautions',
                  checked ? [...selected, value] : selected.filter((v) => v !== value),
                )
              }
            />
          ))}
        </Col>
      </Col>
      {/* What the ticks leave out, in the member's words, right under them. The examples are what
          members of another covid-conscious app wrote about (a member's review, 2026-12-11), and
          stand in for the ticks they would otherwise be. */}
      <Col className={fieldCol}>
        <label htmlFor="covid-precautions-other" className={fieldLabel}>
          {t('spaces.covid-conscious.precautions_other', 'Other precautions')}
        </label>
        <LongTextarea
          id="covid-precautions-other"
          className="min-h-20"
          value={profile.covid_precautions_other ?? ''}
          onChange={(e) => setProfile('covid_precautions_other', e.target.value)}
        />
        <p className={fieldHelp}>
          {t(
            'spaces.covid-conscious.precautions_other_help',
            'Anything the list leaves out: the masks you wear, testing, the places you avoid, what the people you live or work with do.',
          )}
        </p>
      </Col>
      <Col className={fieldCol}>
        <label htmlFor="covid-details" className={fieldLabel}>
          {t('spaces.covid-conscious.why', "Why I'm covid-conscious")}
        </label>
        <LongTextarea
          id="covid-details"
          className="min-h-24"
          value={profile.covid_details ?? ''}
          onChange={(e) => setProfile('covid_details', e.target.value)}
        />
      </Col>
      <Col className={fieldCol}>
        <label htmlFor="covid-partner-needs" className={fieldLabel}>
          {t('spaces.covid-conscious.partner_needs', 'What I need in a partner or friends')}
        </label>
        <LongTextarea
          id="covid-partner-needs"
          className="min-h-24"
          value={profile.covid_partner_needs ?? ''}
          onChange={(e) => setProfile('covid_partner_needs', e.target.value)}
        />
        <p className={fieldHelp}>
          {t(
            'spaces.covid-conscious.partner_needs_help',
            'Someone who already takes the same precautions, someone willing to take them up, something else?',
          )}
        </p>
      </Col>
    </Col>
  )
}
