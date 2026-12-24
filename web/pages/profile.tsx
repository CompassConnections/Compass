import * as Sentry from '@sentry/nextjs'
import {APIError} from 'common/api/utils'
import {defaultLocale} from 'common/constants'
import {debug} from 'common/logger'
import {Profile, ProfileWithoutUser} from 'common/profiles/profile'
import {meetsSpaceRule, RULE_SPACE_SLUGS, SPACE_EXIT_CHOICE_CODE} from 'common/spaces'
import {BaseUser, User} from 'common/user'
import {filterDefined} from 'common/util/array'
import {removeUndefinedProps} from 'common/util/object'
import Router from 'next/router'
import {useEffect, useMemo, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {GuidePage} from 'web/components/doc/guide-page'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {OptionalProfileUserForm} from 'web/components/optional-profile-form'
import {PageBase} from 'web/components/page-base'
import {DraftOfferModal} from 'web/components/profile/draft-offer-modal'
import {ProfileFormNav, ProfileFormSectionBar} from 'web/components/profile-form-nav'
import {RequiredProfileUserForm} from 'web/components/required-profile-form'
import {SEO} from 'web/components/SEO'
import {type FormSpaceJoins} from 'web/components/spaces/profile-form-notes'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {useAfterFirstPaint} from 'web/hooks/use-after-first-paint'
import {useBioGuideInPlace} from 'web/hooks/use-bio-guide-in-place'
import {useLeaveGuard} from 'web/hooks/use-leave-guard'
import {useProfileByUser} from 'web/hooks/use-profile'
import {useProfileDraft} from 'web/hooks/use-profile-draft'
import {useRedirectIfSignedOut} from 'web/hooks/use-redirect-if-signed-out'
import {getSpacesSnapshot, refreshSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {updateProfile, updateUser} from 'web/lib/api'
import {loadBioGuide} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {MarkdownDoc} from 'web/lib/markdown-doc'
import {
  applyDraft,
  draftSections,
  DraftState,
  profileDraftKey,
  readPendingDraft,
  removeDraft,
} from 'web/lib/profile-draft'
import {ruleSpaceCopy, theSpaceName} from 'web/lib/spaces/labels'
import {cn} from 'web/lib/util/cn'

type Props = {
  /** Every locale's parsed bio guide (`/tips-bio`), keyed by locale code. */
  bioGuideDocs: Record<string, MarkdownDoc>
}

// The bio guide ships with the page because the native app shows it here, over the form, instead of
// at `/tips-bio` (see `useBioGuideInPlace`).
export const getStaticProps = async () => ({props: {bioGuideDocs: loadBioGuide()}})

export default function ProfilePage({bioGuideDocs}: Props) {
  const user = useUser()
  const {profile} = useProfileByUser(user ?? undefined)
  const [showLoading, setShowLoading] = useState(false)

  // Signed out goes to sign-in (and comes back here afterwards), same as `/settings`. A signed-in
  // user with no profile row has nothing to edit, so that case still falls back to the home page.
  useRedirectIfSignedOut()

  useEffect(() => {
    if (!user || !profile) {
      const timer = setTimeout(() => {
        setShowLoading(true)
      }, 1000)
      return () => clearTimeout(timer)
    } else {
      setShowLoading(false)
    }
  }, [user, profile])

  return user && profile ? (
    <ProfilePageInner user={user} profile={profile} bioGuideDocs={bioGuideDocs} />
  ) : (
    <PageBase trackPageView={'profile'}>
      <Col className="items-center">{showLoading ? <CompassLoadingIndicator /> : null}</Col>
    </PageBase>
  )
}

function ProfilePageInner(props: {
  user: User
  profile: Profile
  bioGuideDocs: Record<string, MarkdownDoc>
}) {
  const {user, bioGuideDocs} = props
  const t = useT()
  const {locale} = useLocale()

  const [profile, setProfile] = useState<Profile>({
    ...props.profile,
    user,
  })

  const setProfileState = <K extends keyof ProfileWithoutUser>(
    key: K,
    value: ProfileWithoutUser[K] | undefined,
  ) => {
    setProfile((prevState) => ({...prevState, [key]: value}))
  }

  const [baseUser, setBaseUser] = useState<BaseUser>(user)

  const setBaseUserState = <K extends keyof BaseUser>(key: K, value: BaseUser[K] | undefined) => {
    setBaseUser((prevState) => ({...prevState, [key]: value}))
  }

  // Unticking vegan as a member who is only findable inside the Vegan space, their last: the server
  // refuses the save until it says what happens next (docs/spaces.md §4). The question is asked
  // here and the same save sent again with the answer.
  const [exitQuestion, setExitQuestion] = useState<ProfileWithoutUser | undefined>(undefined)
  // Ticking vegan offers the Vegan space under the diet field. The tick is not saved at that moment
  // and the space reads the saved profile, so the answer is kept here and sent with the save.
  const [spaceJoins, setSpaceJoins] = useState<FormSpaceJoins>({})

  // The changes not saved yet are kept in the browser while the form is edited, and offered the
  // next time it is opened (docs/profile-drafts.md). `saved` is what the form was opened from: a
  // draft is the difference to it.
  const draftKey = profileDraftKey(user.id)
  const [saved] = useState<DraftState>(() => ({
    profile: props.profile,
    name: user.name,
    extra: {spaceJoins: {}},
  }))
  // A draft from an earlier visit. The form shows the saved profile until this is answered.
  const [offer, setOffer] = useState(() => readPendingDraft(draftKey, saved))
  // Counted up by a restore, to build the form again: the editor, the keywords box and the height
  // inputs take what they show from the profile once, when they are first drawn.
  const [formVersion, setFormVersion] = useState(0)
  const draftExtra = useMemo(() => ({spaceJoins}), [spaceJoins])
  const draft = useProfileDraft({
    storageKey: draftKey,
    base: saved,
    current: {profile, name: baseUser.name, extra: draftExtra},
    paused: !!offer,
  })
  const leaveGuard = useLeaveGuard(draft.hasChanges)
  // The bio guide over the form, in the native app.
  const bioGuide = useBioGuideInPlace({allowLeave: leaveGuard.allowPop})
  // The form is drawn in two goes: its first sections with the page, the fifteen after them once
  // the page is on screen. Drawn in one go, the page change waited for all of it.
  const wholeForm = useAfterFirstPaint()

  // Where the draft's changes are, in the form's own words. The section titles are read from the
  // form on the page, as its index does (`ProfileFormNav`); a section the saved profile does not
  // show (Family, without a relationship sought) goes under "and more".
  const [offerWhere, setOfferWhere] = useState<{names: string[]; more: boolean}>({
    names: [],
    more: false,
  })
  useEffect(() => {
    if (!offer) return
    const {sections, name, other} = draftSections(offer)
    const titles = sections.map(
      (section) =>
        document.querySelector<HTMLElement>(`[data-profile-section="${section}"]`)?.dataset
          .formSection,
    )
    setOfferWhere({
      names: filterDefined([
        name ? t('profile.basics.display_name', 'Display name') : undefined,
        ...titles,
      ]),
      more: other || titles.some((title) => !title),
    })
    // `wholeForm`: the titles are read from the page, and most sections are drawn in the second go.
  }, [offer, wholeForm])
  // The date stays on the dialog while it fades out.
  const offeredAt = useRef(offer?.savedAt)
  if (offer) offeredAt.current = offer.savedAt

  const restoreDraft = () => {
    if (!offer) return
    const restored = applyDraft({profile, name: baseUser.name, extra: draftExtra}, offer)
    setProfile(restored.profile)
    setBaseUserState('name', restored.name)
    setSpaceJoins(restored.extra.spaceJoins)
    setFormVersion((version) => version + 1)
    setOffer(undefined)
  }

  const discardDraft = () => {
    removeDraft(draftKey)
    setOffer(undefined)
  }

  async function submitForm(finalProfile?: ProfileWithoutUser, spaceExit?: 'open' | 'pause') {
    const {interests, causes, work, ...otherProfileProps} = finalProfile ?? profile
    const parsedProfile = removeUndefinedProps(otherProfileProps) as any
    debug('parsedProfile', parsedProfile)
    // The spaces whose offer under an answer of the form is ticked, the answer still standing: the
    // Vegan space under the diet, the Covid-conscious space under its tick.
    const joinedSpaces = RULE_SPACE_SLUGS.filter(
      (space) => !!spaceJoins[space] && meetsSpaceRule(space, parsedProfile),
    )
    // Interests, causes and work go in the same request as the rest of the profile. They used to be
    // three `update-options` calls alongside this one, and each of the four rebuilt the member's
    // compatibility scores after responding — four full recomputes per save.
    const promises: Promise<any>[] = filterDefined([
      updateProfile({
        ...parsedProfile,
        interests,
        causes,
        work,
        space_exit: spaceExit,
        // One slug while there is one, as before the second such space: an API a release behind
        // takes nothing else.
        space_join:
          joinedSpaces.length > 1
            ? joinedSpaces
            : joinedSpaces.length
              ? joinedSpaces[0]
              : undefined,
      }),
      baseUser && updateUser({name: baseUser.name, username: baseUser.username}),
    ])
    try {
      await Promise.all(promises)
    } catch (error) {
      let message =
        'We ran into an issue saving your profile. Please try again or contact us if the issue persists.'
      const firstDetail =
        error instanceof APIError
          ? Array.isArray(error.details)
            ? error.details[0]
            : error.details
          : undefined
      if (firstDetail?.context === SPACE_EXIT_CHOICE_CODE) {
        setExitQuestion(finalProfile ?? profile)
        return
      }
      if (error instanceof APIError && error.message) {
        // The server writes these to be read by the person who typed the field ("This name is
        // reserved for Compass staff"), so show the message itself. `details` is metadata for the
        // form — which field, what to do about it — and stringifying it put `{"field":"name"}` on
        // screen in place of the sentence. Only `resolution` is written for a reader, so it is the
        // one part worth appending.
        const details = Array.isArray(error.details) ? error.details[0] : error.details
        message = filterDefined([error.message, details?.resolution]).join(' ')
      }
      Sentry.captureException(error, {
        contexts: {'Error Info': {message}}, // only strings as values (not nested objects)
        extra: {parsedProfile, interests, causes, work}, // for the rest (nested, etc.)
      })
      toast.error(message)
      return
    }
    // Saved: there is nothing unsaved to keep, or to ask about on the way out.
    draft.finish()
    // Awaited when a space was asked for, so the page they land on already knows they are in it
    // and says so only if the server agreed.
    if (joinedSpaces.length) {
      await refreshSpaces()
      for (const space of joinedSpaces) {
        if (getSpacesSnapshot()?.spaces.find((s) => s.space === space)?.membership) {
          toast.success(ruleSpaceCopy(space, t).joined)
        }
      }
    } else void refreshSpaces()
    Router.push(`/${user.username}`)
  }

  return (
    <PageBase trackPageView={'profile'}>
      <SEO
        title={t('profile.seo.title', 'Profile')}
        description={t('profile.seo.description', 'Your Profile')}
        url={`/profile`}
      />
      {bioGuide.shown && (
        <GuidePage doc={bioGuideDocs[locale] ?? bioGuideDocs[defaultLocale]} sampleLast showBack />
      )}
      {/* Hidden, not unmounted, under the bio guide: the form holds the changes not saved yet. */}
      <Col className={cn('w-full', bioGuide.shown && 'hidden')}>
        {/* The index sits in the left gutter from `xl` up, where there is room for it beside a form
            capped at 3xl. Below that it is hidden rather than stacked: a list of eighteen links above
            the first field would be a second thing to read before starting.

            No top padding: the section bar is the first thing on the page and pins to the very top,
            so any gap above it is a strip of bare page that scrolling text passes through. */}
        <div className="mx-auto flex w-full max-w-6xl gap-10 px-6 pb-4">
          <ProfileFormNav className="sticky top-8 hidden h-fit w-52 shrink-0 xl:flex" />
          <Col className={'w-full min-w-0 max-w-3xl'}>
            {/* Same index, one row instead of a column, wherever the rail does not fit. */}
            <ProfileFormSectionBar className="mb-4 xl:hidden" />
            <RequiredProfileUserForm
              key={`name-${formVersion}`}
              data={baseUser}
              setData={setBaseUserState}
              profileCreatedAlready
            />
            <div className={'h-4'} />
            <OptionalProfileUserForm
              key={`profile-${formVersion}`}
              profile={profile}
              setProfile={setProfileState}
              user={baseUser}
              buttonLabel={t('profile.save', 'Save')}
              onSubmit={submitForm}
              spaceJoins={spaceJoins}
              setSpaceJoins={setSpaceJoins}
              onOpenBioGuide={bioGuide.open}
              onBioEditor={draft.setBioEditor}
              restDeferred={!wholeForm}
            />
            <DraftOfferModal
              open={!!offer}
              savedAt={offeredAt.current}
              where={offerWhere.names}
              more={offerWhere.more}
              onRestore={restoreDraft}
              onDiscard={discardDraft}
            />
            <ConfirmModal
              open={leaveGuard.open}
              setOpen={(open) => !open && leaveGuard.stay()}
              title={t('profile.leave.title', 'Leave without saving?')}
              confirmLabel={t('profile.leave.confirm', 'Leave')}
              cancelLabel={t('profile.leave.cancel', 'Keep editing')}
              onConfirm={leaveGuard.leave}
            >
              {t(
                'profile.leave.text',
                'Your changes are not on your profile yet. They are kept on this device, and you can restore them the next time you edit your profile.',
              )}
            </ConfirmModal>
            <Modal
              open={!!exitQuestion}
              setOpen={() => setExitQuestion(undefined)}
              size="sm"
              compact
            >
              <Col
                className="bg-surface text-fg gap-5 rounded-card p-6"
                data-testid="space-exit-modal"
              >
                <Col className="gap-1.5">
                  <h2 className="font-heading text-title text-fg">
                    {/* The space this save leaves: the one whose answer the form no longer holds. */}
                    {t('spaces.exit.title_of', 'You will leave {space}', {
                      space: theSpaceName(
                        RULE_SPACE_SLUGS.find(
                          (space) =>
                            getSpacesSnapshot()?.spaces.find((s) => s.space === space)
                              ?.membership && !meetsSpaceRule(space, exitQuestion),
                        ) ?? 'vegan',
                        t,
                      ),
                    })}
                  </h2>
                  <p className="text-small text-fg-muted">
                    {t(
                      'spaces.exit.text',
                      'You chose to be found only by members of your space. Choose what happens next.',
                    )}
                  </p>
                </Col>
                <Col className="gap-2">
                  {(['open', 'pause'] as const).map((exit) => (
                    <Button
                      key={exit}
                      color={exit === 'open' ? 'primary' : 'secondary'}
                      onClick={() => {
                        const pending = exitQuestion
                        setExitQuestion(undefined)
                        void submitForm(pending, exit)
                      }}
                    >
                      {exit === 'open'
                        ? t('spaces.exit.open', 'Show me to everyone on Compass')
                        : t('spaces.exit.pause', 'Pause my profile')}
                    </Button>
                  ))}
                  <Button color="ghost" onClick={() => setExitQuestion(undefined)}>
                    {t('common.cancel', 'Cancel')}
                  </Button>
                </Col>
              </Col>
            </Modal>
          </Col>
        </div>
      </Col>
    </PageBase>
  )
}
