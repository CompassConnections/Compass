import {CheckIcon} from '@heroicons/react/24/outline'
import {APIError} from 'common/api/utils'
import {
  type ImpactPath,
  isSpaceSlug,
  SPACE_EXIT_CHOICE_CODE,
  type SpaceMembership,
  SPACES,
  type SpaceSlug,
} from 'common/spaces'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import {Button, buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {SettingsCard, SettingsRow} from 'web/components/settings/settings-card'
import {GetVerifiedModal} from 'web/components/spaces/get-verified'
import {ImpactPathPicker} from 'web/components/spaces/impact-statement'
import {pathLabel, spaceName, theSpaceName, VerifiedBadge} from 'web/components/spaces/space-labels'
import {SwitchSetting} from 'web/components/switch-setting'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {linkClass} from 'web/components/widgets/site-link'
import {useProfile} from 'web/hooks/use-profile'
import {useSpaces} from 'web/hooks/use-spaces'
import {api, updateProfile} from 'web/lib/api'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The "Spaces" block of the settings (docs/spaces.md §9.1): everything about a member's own
 * membership, so that someone who came from a landing page never has to open the list of all spaces
 * to change it. Who can find me, the spaces they are in with a way to leave each, the verification
 * request, and the spaces they can join.
 *
 * Shown only to a member who is in a space or could join one by rule; most members are in none, and
 * for them the block would be an empty heading.
 *
 * Since 2026-11-29 (Martin) it is shown to everyone. A member of no space gets no setting, only a
 * row that says to join a space first and leads to `/spaces`. A member of a space gets their own
 * spaces and no row for the others: those are found from "All spaces". So joining happens in one
 * place, the list of spaces, and this block only manages.
 */
export function SpacesSettings() {
  const t = useT()
  const {locale} = useLocale()
  const router = useRouter()
  const profile = useProfile()
  const {loaded, spaces, memberships, discoverableOutsideSpaces, refresh} = useSpaces()
  const [savingAudience, setSavingAudience] = useState(false)
  // Asked before a member is hidden from the rest of Compass; showing them again asks nothing.
  const [confirmingOnly, setConfirmingOnly] = useState(false)
  const [audienceSaved, setAudienceSaved] = useState(false)
  const [leaving, setLeaving] = useState<SpaceSlug | undefined>(undefined)
  const [exitQuestion, setExitQuestion] = useState<SpaceSlug | undefined>(undefined)
  const [verifying, setVerifying] = useState(false)
  // const [busy, setBusy] = useState(false)

  // The email and the notice about being added link here with `?leaveSpace=vegan`: the page opens on
  // the question, and leaving is one tap from there. Never a link that leaves by being opened.
  const leaveParam = router.query.leaveSpace
  useEffect(() => {
    if (isSpaceSlug(leaveParam) && memberships.some((m) => m.space === leaveParam)) {
      setLeaving(leaveParam)
    }
  }, [leaveParam, loaded])
  // `/settings#spaces`, from /spaces: the block is drawn after the page, so the browser's own jump
  // to the anchor finds nothing.
  useEffect(() => {
    if (loaded && window.location.hash === '#spaces') {
      document.getElementById('spaces')?.scrollIntoView()
    }
  }, [loaded])

  // No longer offered here (2026-11-29): the spaces a member is not in are on `/spaces`.
  // const joinable = spaces.filter((s) => s.canJoin && !s.membership)
  // A space with a rule a profile can meet is offered here; the Impact space is offered to those
  // already in a space, who know what spaces are, and otherwise found from the home page.
  // const offered = joinable.filter((s) => s.space === 'vegan' || memberships.length > 0)
  // if (!loaded || (memberships.length === 0 && offered.length === 0)) return null
  if (!loaded) return null

  // In no space: nothing to set. One row that says so and leads to the spaces.
  if (memberships.length === 0) {
    return (
      <SettingsCard id="spaces" title={t('settings.spaces.title', 'Spaces')}>
        <SettingsRow
          label={t('settings.spaces.none.label', 'Join a space first')}
          description={t(
            'settings.spaces.none.text',
            'You are not in a space. Once you join one, you choose here who can find you.',
          )}
        >
          <Link
            href="/spaces"
            className={buttonClass('md', 'quiet')}
            data-testid="settings-spaces-see-all"
          >
            {t('settings.spaces.none.link', 'See the spaces')}
          </Link>
        </SettingsRow>
      </SettingsCard>
    )
  }

  const setAudience = async (open: boolean) => {
    if (open === discoverableOutsideSpaces) return
    setSavingAudience(true)
    try {
      await updateProfile({discoverable_outside_spaces: open})
      await refresh()
      setAudienceSaved(true)
      setTimeout(() => setAudienceSaved(false), 2000)
    } catch (error) {
      toast.error(t('settings.spaces.save_failed', 'Could not save that. Try again?'))
      // Thrown again so the confirmation stays open for another try.
      throw error
    } finally {
      setSavingAudience(false)
    }
  }

  const leave = async (space: SpaceSlug, exit?: 'open' | 'pause') => {
    try {
      await api('leave-space', {space, exit})
      await refresh()
      setExitQuestion(undefined)
      toast.success(t('settings.spaces.left', 'You left {space}.', {space: theSpaceName(space, t)}))
    } catch (error) {
      const details =
        error instanceof APIError
          ? Array.isArray(error.details)
            ? error.details[0]
            : error.details
          : undefined
      // Space-only, and this is the last space: what happens next is theirs to say.
      if (details?.context === SPACE_EXIT_CHOICE_CODE) return setExitQuestion(space)
      toast.error(t('settings.spaces.leave_failed', 'Could not leave the space. Try again?'))
      throw error
    }
  }

  // Joining from this block went with the rows of the spaces a member is not in (see `offered`).
  // const join = async (space: SpaceSlug) => {
  //   setBusy(true)
  //   try {
  //     await api('join-space', {space, source: 'self'})
  //     await refresh()
  //   } catch {
  //     toast.error(t('spaces.join_failed', 'Could not join the space. Try again?'))
  //   } finally {
  //     setBusy(false)
  //   }
  // }

  const impact = memberships.find((m) => m.space === 'impact')
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, {dateStyle: 'medium'})

  return (
    <SettingsCard id="spaces" title={t('settings.spaces.title', 'Spaces')}>
      {/* A switch (Martin, 2026-11-28). It was two radio cards, "Everyone on Compass" and "Only my
          spaces", whose only sign of the chosen one was a brighter edge, and which saved on a click
          with nothing said. The onboarding keeps the cards (`AudienceChoice`): there the question is
          asked for the first time and both answers need their sentence. Turning it on asks first,
          since it hides the member from most of Compass and takes the general search from them. */}
      {memberships.length > 0 && (
        <div>
          <SettingsRow
            label={t('settings.spaces.find.only_switch', 'Only my spaces can find me')}
            description={t(
              'settings.spaces.find.only_switch_text',
              'When on, only members of your spaces can find you and write to you, and you find only them.',
            )}
          >
            <Row className="items-center gap-3">
              {audienceSaved && (
                <span className="text-accent-fg flex items-center gap-1 text-caption" role="status">
                  <CheckIcon className="size-icon-sm" aria-hidden />
                  {t('settings.saved', 'Saved')}
                </span>
              )}
              <SwitchSetting
                testId="settings-spaces-only-toggle"
                checked={!discoverableOutsideSpaces}
                disabled={savingAudience}
                onChange={(only) =>
                  only ? setConfirmingOnly(true) : setAudience(true).catch(() => undefined)
                }
              />
            </Row>
          </SettingsRow>
          {/* What `public` means, said where the two settings meet: it is their choice. */}
          {!discoverableOutsideSpaces && profile?.visibility === 'public' && (
            <p className="text-fg-muted -mt-1 pb-4 text-small" role="status">
              {t(
                'settings.spaces.find.public_note',
                'Your profile is public, so search engines can still list it. Make it members-only if you do not want that.',
              )}{' '}
              <Link href="/profile" className={cn('text-accent-fg', linkClass)}>
                {t('settings.spaces.find.public_link', 'Change who can see your profile')}
              </Link>
            </p>
          )}
        </div>
      )}

      {/* One block per space, so what belongs to a space sits under it with no line between: "How I
          act on it" was a row of its own after every space, and for a member of both it came under
          the Vegan space. */}
      {memberships.map((membership) => (
        <div key={membership.space}>
          <SettingsRow
            label={
              <Link href={SPACES[membership.space].href} className={linkClass}>
                {spaceName(membership.space, t)}
              </Link>
            }
            description={
              <MembershipLine
                joined={t('settings.spaces.joined', 'Joined {date}', {
                  date: date(membership.joinedAt),
                })}
                verifiedOn={
                  membership.verifiedAt
                    ? t('settings.spaces.verified_on', 'Verified on {date}', {
                        date: date(membership.verifiedAt),
                      })
                    : undefined
                }
              />
            }
          >
            <Row className="flex-wrap gap-2">
              {SPACES[membership.space].verifiable &&
                !membership.verifiedPaths.length &&
                (spaces.find((s) => s.space === membership.space)?.verificationPending ? (
                  <span className="text-fg-muted self-center text-small">
                    {t('settings.spaces.verification_pending', 'Verification requested')}
                  </span>
                ) : (
                  // The stronger outline: beside "Leave" it is the opposite action, and the two
                  // were the same weight. Not `primary`, which a settings row never carries.
                  <Button color="secondary" onClick={() => setVerifying(true)}>
                    {t('spaces.verify.title', 'Get verified')}
                  </Button>
                ))}
              <Button
                color="quiet"
                onClick={() => setLeaving(membership.space)}
                data-testid={`leave-space-${membership.space}`}
              >
                {t('settings.spaces.leave', 'Leave')}
              </Button>
            </Row>
          </SettingsRow>
          {membership.space === 'impact' && (
            <ImpactPathsRow membership={membership} onSaved={refresh} />
          )}
          {SPACES[membership.space].verifiable && (
            <VerifiedSendersRow membership={membership} onSaved={refresh} />
          )}
        </div>
      ))}

      {/* The spaces the member is not in had a row each here, with a way to join. They are on
          "All spaces" below (Martin, 2026-11-29). */}
      {/*{offered.map(({space}) => (*/}
      {/*  <SettingsRow*/}
      {/*    key={space}*/}
      {/*    label={spaceName(space, t)}*/}
      {/*    description={t('settings.spaces.can_join', 'A space you can join.')}*/}
      {/*  >*/}
      {/*    {space === 'vegan' ? (*/}
      {/*      <Button color="quiet" onClick={() => join(space)} loading={busy} disabled={busy}>*/}
      {/*        {t('spaces.join', 'Join')}*/}
      {/*      </Button>*/}
      {/*    ) : (*/}
      {/*      <Link href={SPACES[space].href} className={cn('text-accent-fg text-small', linkClass)}>*/}
      {/*        {t('spaces.impact.see_if_fits', 'See if it fits you')}*/}
      {/*      </Link>*/}
      {/*    )}*/}
      {/*  </SettingsRow>*/}
      {/*))}*/}

      <div className="py-4">
        <Link href="/spaces" className={cn('text-accent-fg text-small', linkClass)}>
          {t('home.spaces.all', 'All spaces')}
        </Link>
      </div>

      <ConfirmModal
        open={confirmingOnly}
        setOpen={setConfirmingOnly}
        title={t('settings.spaces.find.confirm.title', 'Hide from the rest of Compass?')}
        confirmLabel={t('settings.spaces.find.confirm.button', 'Hide')}
        onConfirm={() => setAudience(false)}
      >
        {t(
          'settings.spaces.find.confirm.text',
          'Members outside your spaces will no longer find you or be able to write to you, and you will no longer find them. The conversations you already have stay. You can turn this off at any time.',
        )}
      </ConfirmModal>

      <ConfirmModal
        open={!!leaving}
        setOpen={(open) => !open && setLeaving(undefined)}
        title={
          leaving === 'impact'
            ? t('settings.spaces.leave_impact.title', 'Leave the Impact space?')
            : leaving === 'covid-conscious'
              ? t('settings.spaces.leave_covid-conscious.title', 'Leave the Covid-conscious space?')
              : t('settings.spaces.leave_vegan.title', 'Leave the Vegan space?')
        }
        confirmLabel={t('settings.spaces.leave', 'Leave')}
        cancelLabel={t('settings.spaces.stay', 'Stay')}
        onConfirm={() => (leaving ? leave(leaving) : undefined)}
      >
        {leaving === 'impact'
          ? t(
              'settings.spaces.leave_impact.text',
              'Members who only meet people in this space will no longer find you.',
            )
          : leaving === 'covid-conscious'
            ? t(
                'settings.spaces.leave_covid-conscious.text',
                'Members who only meet covid-conscious people will no longer find you.',
              )
            : t(
                'settings.spaces.leave_vegan.text',
                'Members who only meet vegans will no longer find you.',
              )}
      </ConfirmModal>

      <Modal open={!!exitQuestion} setOpen={() => setExitQuestion(undefined)} size="sm" compact>
        <Col className="bg-surface text-fg gap-5 rounded-card p-6" data-testid="space-exit-modal">
          <Col className="gap-1.5">
            <h2 className="font-heading text-title text-fg">
              {t('settings.spaces.exit.title', 'This is your last space')}
            </h2>
            <p className="text-small text-fg-muted">
              {t(
                'spaces.exit.text',
                'You chose to be found only by members of your space. Choose what happens next.',
              )}
            </p>
          </Col>
          <Col className="gap-2">
            <Button color="primary" onClick={() => exitQuestion && leave(exitQuestion, 'open')}>
              {t('spaces.exit.open', 'Show me to everyone on Compass')}
            </Button>
            <Button color="secondary" onClick={() => exitQuestion && leave(exitQuestion, 'pause')}>
              {t('spaces.exit.pause', 'Pause my profile')}
            </Button>
            <Button color="ghost" onClick={() => setExitQuestion(undefined)}>
              {t('settings.spaces.stay', 'Stay')}
            </Button>
          </Col>
        </Col>
      </Modal>

      {impact && (
        <GetVerifiedModal
          open={verifying}
          setOpen={setVerifying}
          paths={impact.paths}
          onSent={refresh}
        />
      )}
    </SettingsCard>
  )
}

function MembershipLine(props: {joined: string; verifiedOn?: string}) {
  const {joined, verifiedOn} = props
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>{joined}</span>
      {verifiedOn && (
        <span className="inline-flex items-center gap-1.5">
          <VerifiedBadge compact />
          {verifiedOn}
        </span>
      )}
    </span>
  )
}

/**
 * "Only verified members can write to me first" (docs/spaces.md §5.3), in a space that verifies.
 * A switch that saves at once, like "Only my spaces can find me" above, and with no question first:
 * it hides the member from nobody, and what it stops is said in the row.
 */
function VerifiedSendersRow(props: {membership: SpaceMembership; onSaved: () => Promise<void>}) {
  const {membership, onSaved} = props
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  const set = async (verifiedSendersOnly: boolean) => {
    setBusy(true)
    try {
      await api('update-space-settings', {space: membership.space, verifiedSendersOnly})
      await onSaved()
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      toast.error(t('settings.spaces.save_failed', 'Could not save that. Try again?'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingsRow
      // Part of the space's block, like the row above it: no space above, and no line.
      className="pt-0"
      label={t(
        'settings.spaces.verified_senders.label',
        'Only verified members can write to me first',
      )}
      description={t(
        'settings.spaces.verified_senders.text',
        'When on, only members with the Verified badge of the Impact space can start a conversation with you. The conversations you have stay, and you can still write first to whoever you like.',
      )}
    >
      <Row className="items-center gap-3">
        {saved && (
          <span className="text-accent-fg flex items-center gap-1 text-caption" role="status">
            <CheckIcon className="size-icon-sm" aria-hidden />
            {t('settings.saved', 'Saved')}
          </span>
        )}
        <SwitchSetting
          testId="settings-spaces-verified-senders-toggle"
          checked={!!membership.verifiedSendersOnly}
          disabled={busy}
          onChange={(on) => void set(on)}
        />
      </Row>
    </SettingsRow>
  )
}

/** How a member of the Impact space says they act on it: shown on their card, theirs to change. */
function ImpactPathsRow(props: {membership: SpaceMembership; onSaved: () => Promise<void>}) {
  const {membership, onSaved} = props
  const t = useT()
  const [paths, setPaths] = useState<ImpactPath[]>(membership.paths)
  const [busy, setBusy] = useState(false)
  const changed = paths.join() !== membership.paths.join()

  const save = async () => {
    setBusy(true)
    try {
      await api('update-space-paths', {space: 'impact', paths})
      await onSaved()
    } catch {
      toast.error(t('settings.spaces.save_failed', 'Could not save that. Try again?'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingsRow
      stacked
      // Under the Impact space's own row, as part of it: no space above, and no line (the caller
      // puts the two in one block).
      className="pt-0"
      label={t('spaces.impact.paths', 'How I act on it')}
      description={
        membership.verifiedPaths.length
          ? t('settings.spaces.paths_verified', 'Verified: {paths}.', {
              paths: membership.verifiedPaths.map((p) => pathLabel(p, t)).join(', '),
            })
          : t('settings.spaces.paths_help', 'Shown on your card in the Impact space.')
      }
    >
      <Col className="items-start gap-3">
        <ImpactPathPicker value={paths} onChange={setPaths} disabled={busy} />
        {changed && (
          <Button color="primary" onClick={save} loading={busy} disabled={busy || !paths.length}>
            {t('profile.save', 'Save')}
          </Button>
        )}
      </Col>
    </SettingsRow>
  )
}
