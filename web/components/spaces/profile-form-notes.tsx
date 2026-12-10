import {type ImpactPath, isVeganDiet, type RuleSpaceSlug} from 'common/spaces'
import Link from 'next/link'
import {useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {ImpactStatement} from 'web/components/spaces/impact-statement'
import {Checkbox} from 'web/components/widgets/checkbox'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {useSpaces} from 'web/hooks/use-spaces'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {ruleSpaceCopy} from 'web/lib/spaces/labels'

const note = 'bg-surface-sunken text-fg mt-3 w-full rounded-field px-4 py-3 text-small'

/**
 * What a visitor answered, in the ordinary sign-up form, to the spaces offered there: the Vegan
 * space as a tick, the Impact space as the paths picked when confirming its statement. Sent with the
 * profile, so the memberships are created with the account (`alsoJoin` of `create-user-and-profile`).
 *
 * The profile page uses the Vegan tick as well, for a member who has ticked vegan and not saved yet:
 * it is sent with the save (`space_join` of `update-profile`).
 */
export type FormSpaceJoins = {vegan?: boolean; 'covid-conscious'?: boolean; impact?: ImpactPath[]}
type SpaceJoinsProps = {
  spaceJoins?: FormSpaceJoins
  setSpaceJoins?: (joins: FormSpaceJoins) => void
}

/**
 * What the diet field says about the Vegan space, at the moment it is relevant (docs/spaces.md §4,
 * §7.2):
 *  - a member of the space who unticks vegan is told, before saving, that saving leaves the space;
 *  - a member who becomes eligible by ticking vegan is offered the space, right there. One tap, and
 *    who can find them does not change. "Not now" is remembered.
 * Nothing is shown during sign-up, when there is no account yet to join with.
 *
 * Since 2026-11-29 sign-up offers it too, as a tick: there is no account to join with yet, so the
 * answer travels with the profile and the membership is created with it. Before that a vegan who
 * signed up from the general home page was told nothing at the one moment the spec names (§7.2,
 * "when they become eligible"). It was unticked by default at first; it is ticked since the same
 * day, see the effect below.
 *
 * On the profile page the same tick is shown while the vegan diet is not saved yet (2026-11-29).
 * There was a "Join" button at that moment, which the server could only refuse, since it reads the
 * saved profile: the member pressed it, got "save your profile first", saved, and was then asked to
 * join again in the directory. The button is kept for a member whose saved profile already says
 * vegan, where it works at once.
 */
export function DietSpaceNotes(
  props: {diet: string[] | null | undefined; isSignup: boolean} & SpaceJoinsProps,
) {
  const {diet, ...rest} = props
  return <RuleSpaceNotes space="vegan" meetsRule={isVeganDiet(diet)} {...rest} />
}

/**
 * The same notes under the Covid-conscious tick, about the Covid-conscious space
 * (docs/covid-conscious-space.md §4): the offer to join as the member ticks, and the warning before
 * a save that unticks it.
 */
export function CovidSpaceNotes(
  props: {covidConscious: boolean | null | undefined; isSignup: boolean} & SpaceJoinsProps,
) {
  const {covidConscious, ...rest} = props
  return <RuleSpaceNotes space="covid-conscious" meetsRule={!!covidConscious} {...rest} />
}

/**
 * The notes themselves, for either space a member enters by an answer of the form. `meetsRule` is
 * the answer as the form holds it now, saved or not. (The names below say "vegan": it was written
 * for the Vegan space, and reads the same for the other.)
 */
function RuleSpaceNotes(
  props: {space: RuleSpaceSlug; meetsRule: boolean; isSignup: boolean} & SpaceJoinsProps,
) {
  const {space, meetsRule: vegan, isSignup, spaceJoins, setSpaceJoins} = props
  const t = useT()
  const copy = ruleSpaceCopy(space, t)
  const {statusOf, refresh} = useSpaces()
  const [declined, setDeclined] = usePersistentLocalState<boolean>(
    false,
    `space-prompt-declined-${space}-v1`,
  )
  const [busy, setBusy] = useState(false)
  const status = statusOf(space)
  // The saved profile does not say vegan yet, so there is nothing to join with until it is saved.
  const unsavedTick =
    !isSignup && vegan && !status?.membership && !status?.removedUntil && !status?.canJoin
  const offersTick = (isSignup || unsavedTick) && !!setSpaceJoins && vegan
  // Ticked from the moment it is offered (Martin, 2026-11-29): someone who has just ticked vegan
  // almost always wants the space, and the box is in front of them to untick. Set here, when the
  // offer is on screen, and not assumed when the form is sent: a diet that became vegan some other
  // way (text pasted for auto-fill at the last step) never showed the box, and joins nothing. An
  // answer already given, either way, is left alone.
  const unanswered = offersTick && spaceJoins?.[space] === undefined
  useEffect(() => {
    if (unanswered) setSpaceJoins?.({...spaceJoins, [space]: true})
  }, [unanswered])
  if (isSignup || unsavedTick) {
    if (!setSpaceJoins || !vegan) return null
    return (
      <div
        className={note}
        data-testid={isSignup ? `${space}-space-signup-prompt` : `${space}-space-save-prompt`}
      >
        <p>{copy.signupPrompt}</p>
        <p className="text-fg-muted">{copy.keepsOpen}</p>
        <Checkbox
          className="mt-2 px-0"
          label={isSignup ? copy.signupJoin : copy.saveJoin}
          checked={!!spaceJoins?.[space]}
          toggle={(checked) => setSpaceJoins({...spaceJoins, [space]: checked})}
        />
      </div>
    )
  }

  if (status?.membership && !vegan) {
    return (
      <p className={note} role="status" data-testid={`${space}-space-leave-warning`}>
        {copy.leaveWarning}
      </p>
    )
  }

  // Offered once the diet *as saved* qualifies would be simpler, but the moment is the tick: the
  // server checks the saved profile, so the member joins after saving, from the same prompt.
  if (vegan && !status?.membership && !status?.removedUntil && !declined) {
    const join = async () => {
      setBusy(true)
      try {
        await api('join-space', {space, source: 'invited'})
        await refresh()
        toast.success(copy.joined)
      } catch {
        // The saved profile does not say vegan yet: the tick has to be saved first.
        toast.error(copy.saveFirst)
      } finally {
        setBusy(false)
      }
    }
    return (
      <div className={note} data-testid={`${space}-space-prompt`}>
        <p>{copy.prompt}</p>
        <p className="text-fg-muted">{copy.keepsOpen}</p>
        <Row className="mt-2 gap-2">
          <Button size="sm" color="primary" onClick={join} loading={busy} disabled={busy}>
            {t('spaces.join', 'Join')}
          </Button>
          <Button size="sm" color="ghost" onClick={() => setDeclined(true)} disabled={busy}>
            {t('spaces.not_now', 'Not now')}
          </Button>
        </Row>
      </div>
    )
  }
  return null
}

/**
 * The softer prompt for the Impact space: shown to a member who has picked causes and is not in the
 * space. Caring about causes marks who to invite, not who qualifies, so it leads to the statement
 * rather than to a join button.
 *
 * During sign-up the statement opens in a dialog, since a link to the space's page would leave the
 * form: confirming it keeps the paths, and the membership is created with the account.
 */
export function ImpactSpaceNote(props: {hasCauses: boolean; isSignup: boolean} & SpaceJoinsProps) {
  const {hasCauses, isSignup, spaceJoins, setSpaceJoins} = props
  const t = useT()
  const {statusOf} = useSpaces()
  const [open, setOpen] = useState(false)
  const status = statusOf('impact')
  if (isSignup) {
    if (!setSpaceJoins || !hasCauses) return null
    const joining = !!spaceJoins?.impact?.length
    return (
      <div className={note} data-testid="impact-space-signup-prompt">
        {joining ? (
          <Row className="flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p role="status">
              {t(
                'spaces.impact.signup_joining',
                'You will join the Impact space when your profile is created.',
              )}
            </p>
            <Button
              size="sm"
              color="ghost"
              onClick={() => setSpaceJoins({...spaceJoins, impact: undefined})}
            >
              {t('spaces.impact.signup_undo', 'Undo')}
            </Button>
          </Row>
        ) : (
          <Row className="flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p>
              {t(
                'spaces.impact.prompt',
                'Compass has a space for people who give their work or money to others.',
              )}
            </p>
            <Button size="sm" color="quiet" onClick={() => setOpen(true)}>
              {t('spaces.impact.see_if_fits', 'See if it fits you')}
            </Button>
          </Row>
        )}
        <Modal open={open} setOpen={setOpen} size="lg">
          <Col className="bg-surface max-h-[85dvh] overflow-auto rounded-card p-6 sm:p-8">
            <ImpactStatement
              onConfirm={(paths) => {
                setSpaceJoins({...spaceJoins, impact: paths})
                setOpen(false)
              }}
              onDecline={() => setOpen(false)}
            />
          </Col>
        </Modal>
      </div>
    )
  }
  if (!hasCauses || !status?.canJoin) return null
  return (
    <div className={note} data-testid="impact-space-prompt">
      <p>
        {t(
          'spaces.impact.prompt',
          'Compass has a space for people who give their work or money to others.',
        )}
      </p>
      <Link href="/impact" className="text-accent-fg mt-1 inline-block font-medium hover:underline">
        {t('spaces.impact.see_if_fits', 'See if it fits you')}
      </Link>
    </div>
  )
}
