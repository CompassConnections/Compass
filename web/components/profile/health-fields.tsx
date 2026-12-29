import {type ProfileWithoutUser} from 'common/profiles/profile'
import {type ProfileFieldKey} from 'common/profiles/visibility'
import {type ReactNode} from 'react'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {FieldAudienceChip, FieldLabel} from 'web/components/profile/field-visibility'
import {CovidFields} from 'web/components/spaces/space-fields'
import {Checkbox} from 'web/components/widgets/checkbox'
import {fieldCol, fieldHelp, fieldTextareaAuto} from 'web/components/widgets/form-field'
import {TypedTextarea} from 'web/components/widgets/typed-text'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

type SetProfile = <K extends keyof ProfileWithoutUser>(key: K, value: ProfileWithoutUser[K]) => void
type TickColumn = 'has_disability' | 'has_chronic_illness' | 'covid_conscious' | 'covid_open'

/**
 * One tick with its own audience chip at the end of the row, and under it one line on what the word
 * means here. Unticking writes null and not false: the form has no "no" to give, so a member who
 * unticks is back to not having said.
 *
 * The line is there for all three (Martin, 2026-12-10). "Covid-conscious" had one from the start;
 * "Disabled" and "Chronically ill" stood alone, and the two overlap enough (docs/covid-conscious-
 * space.md §2) that a member could not tell which one, or whether both, was theirs to tick.
 */
function Tick(props: {
  field: ProfileFieldKey
  column: TickColumn
  label: string
  help: string
  profile: ProfileWithoutUser
  setProfile: SetProfile
  children?: ReactNode
}) {
  const {field, column, label, help, profile, setProfile, children} = props
  return (
    <Col className={fieldCol}>
      <Row className="w-full items-center justify-between gap-3">
        <Checkbox
          className="px-0"
          label={label}
          checked={!!profile[column]}
          toggle={(checked) => setProfile(column, checked ? true : null)}
        />
        <FieldAudienceChip field={field} subject={label} />
      </Row>
      <p className={fieldHelp}>{help}</p>
      {children}
    </Col>
  )
}

/**
 * The fields of the form's "Health and accessibility" section (docs/covid-conscious-space.md §3):
 * four ticks a member sets about themselves, the questions under the third, and the free-text notes.
 *
 * The fourth, "Open to COVID precautions", is for the member who takes none today and would for a
 * partner or a friend, and for the covid-conscious member who would take more (a member's review,
 * 2026-12-11), who reads it as "Open to more precautions". It does not open the Covid-conscious space, which is for people who take precautions
 * now; the members of that space can add these people to their search (§4.1), and the line under
 * the tick says so.
 *
 * The same fields are the first screen of a sign-up from the Covid-conscious space (`covidFirst`),
 * where the member has just said they are covid-conscious: the tick is set and not shown, and its
 * questions lead.
 */
export function HealthAccessibilityFields(props: {
  profile: ProfileWithoutUser
  setProfile: SetProfile
  covidFirst?: boolean
  /** What the form says about the Covid-conscious space under the tick: the offer to join, or the warning on leaving. */
  covidNote?: ReactNode
}) {
  const {profile, setProfile, covidFirst, covidNote} = props
  const t = useT()

  // What each word means here, in a line: disability is about what someone can do, chronic illness
  // about their health, and neither contains the other, so a member may tick one or both. No list of
  // conditions and nothing about how severe: "day to day" is the only bar.
  const ticks = (
    <>
      <Tick
        field="disability"
        column="has_disability"
        label={t('profile.field.disability', 'Disabled')}
        help={t(
          'profile.optional.disability_hint',
          'You have a condition or impairment that limits what you can do day to day, visible or not.',
        )}
        profile={profile}
        setProfile={setProfile}
      />
      <Tick
        field="chronic_illness"
        column="has_chronic_illness"
        label={t('profile.field.chronic_illness', 'Chronically ill')}
        help={t(
          'profile.optional.chronic_illness_hint',
          'You live with a lasting health condition that shapes your daily life.',
        )}
        profile={profile}
        setProfile={setProfile}
      />
    </>
  )

  // One tick, worded by the tick above it (Martin, 2026-12-12). For a member who is not
  // covid-conscious it says they would take precautions. For one who is, "open to precautions" read
  // as a contradiction beside "Covid-conscious", since they take some already: it says they would
  // take more, for someone more careful than they are. The line about the space's search is for
  // the first only; the second already meets the space's rule.
  const openTick = profile.covid_conscious ? (
    <Tick
      field="covid_open"
      column="covid_open"
      label={t('profile.field.covid_open_more', 'Open to more precautions')}
      help={t(
        'profile.optional.covid_open_more_hint',
        'You would take more precautions for a partner or a close friend who is more careful than you.',
      )}
      profile={profile}
      setProfile={setProfile}
    />
  ) : (
    <Tick
      field="covid_open"
      column="covid_open"
      label={t('profile.field.covid_open', 'Open to COVID precautions')}
      help={t(
        // `.v2`: it was "You would take precautions, or more of them, ...", one line for both cases.
        'profile.optional.covid_open_hint.v2',
        'You would take precautions for a partner or a close friend. Members of the Covid-conscious space can add you to their search.',
      )}
      profile={profile}
      setProfile={setProfile}
    />
  )

  const covid = covidFirst ? (
    <CovidFields profile={profile} setProfile={setProfile} />
  ) : (
    <Tick
      field="covid_conscious"
      column="covid_conscious"
      label={t('profile.field.covid_conscious', 'Covid-conscious')}
      help={t(
        'profile.optional.covid_conscious_hint',
        'You take precautions against COVID and other airborne illness.',
      )}
      profile={profile}
      setProfile={setProfile}
    >
      {covidNote}
      {/* The answers explain the tick and share its audience, as the vegan fields do the
          diet's: shown to anyone who ticked, in the space or not. */}
      {profile.covid_conscious && (
        <div className="border-line mt-3 w-full border-l-2 pl-4">
          <CovidFields profile={profile} setProfile={setProfile} nested />
        </div>
      )}
    </Tick>
  )

  const notes = (
    // Free text on purpose, and nothing filters on it: the framing and the depth of disclosure stay
    // with the member. The ticks beside it are the member's own choice to say one word, and those
    // can be searched on (docs/covid-conscious-space.md §5); these notes cannot.
    <Col className={cn(fieldCol)}>
      <FieldLabel field="accessibility_notes">
        {t('profile.optional.accessibility_notes', 'Accessibility')}
      </FieldLabel>
      <label className={cn('guidance')}>
        {t(
          'profile.optional.accessibility_notes_hint',
          'Anything practical that helps someone meet you well: access needs, energy levels, sensory preferences.',
        )}
      </label>
      <TypedTextarea
        data-testid="accessibility_notes"
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
          setProfile('accessibility_notes', e.target.value)
        }
        className={fieldTextareaAuto}
        value={profile.accessibility_notes ?? undefined}
        maxLength={500}
        placeholder={t(
          'profile.optional.accessibility_notes_placeholder',
          'e.g. I am quite sensitive to noise, so meeting in quiet venues is important to me.',
        )}
      />
    </Col>
  )

  return covidFirst ? (
    <>
      {covid}
      <Col className="w-full gap-5">
        {ticks}
        {openTick}
      </Col>
      {notes}
    </>
  ) : (
    <>
      {/* One column for the four, so they stand the same distance apart: as siblings of the form's
          own column, the third sat twice as far below the second as the second below the first. */}
      <Col className="w-full gap-5">
        {ticks}
        {covid}
        {openTick}
      </Col>
      {notes}
    </>
  )
}
