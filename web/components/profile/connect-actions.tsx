import {INVERTED_RELATIONSHIP_CHOICES, RELATIONSHIP_CHOICES} from 'common/choices'
import {Profile} from 'common/profiles/profile'
import {CheckIcon, SparklesIcon} from 'lucide-react'
import {useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import ReactMarkdown from 'react-markdown'
import {Row} from 'web/components/layout/row'
import {SendMessageButton} from 'web/components/messaging/send-message-button'
import {ReplyStatsLine} from 'web/components/profile/reply-stats'
import {Section} from 'web/components/profile/section'
import {InfoTooltip} from 'web/components/widgets/info-tooltip'
import {pillBase, pillDisabled, pillSelected, pillUnselected} from 'web/components/widgets/pill'
import {Tooltip} from 'web/components/widgets/tooltip'
import {shortenName} from 'web/components/widgets/user-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useProfile} from 'web/hooks/use-profile'
import {useUser, useViewAs} from 'web/hooks/use-user'
import {api, apiRecent} from 'web/lib/api'
import {User} from 'web/lib/firebase/users'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function ConnectActions(props: {
  profile: Profile
  user: User
  // Drops the whole Connect section: inside an open conversation there is no one to reach out to.
  hideMessageButton?: boolean
}) {
  const {profile, user} = props
  const currentUser = useUser()
  const currentProfile = useProfile()
  const isAdmin = useAdmin()
  const t = useT()
  const isCurrentUser = currentUser?.id === user.id
  const previewing = !!useViewAs()

  const soughtConnections = currentProfile?.pref_relation_styles
  const targetSoughtConnections = profile.pref_relation_styles

  const [interests, setInterests] = useState<string[]>([])
  const [targetInterests, setTargetInterests] = useState<string[]>([])

  const matches = interests.filter((interest) => targetInterests.includes(interest))

  const tips = t(
    'profile.connect.tips',
    `
  - You choose the type of connection you're open to. 
  - They won’t see it until you both choose the same type.
  - You’re both notified.
  `,
  )
  // The toggle that sets this is commented out above; kept so re-enabling it is one edit.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [showHelp, setShowHelp] = useState<boolean>(false)

  const loadPreferences = async () => {
    try {
      const result = await apiRecent('get-connection-interests', {
        targetUserId: user.id,
      })
      // debug('Preferences:', result)
      setInterests(result.interests)
      setTargetInterests(result.targetInterests)
    } catch (e) {
      console.error('Error loading preferences:', e)
      toast.error(t('profile.connect.load_preferences_failed', 'Failed to load preferences'))
    }
  }

  // Load user preferences
  useEffect(() => {
    // Not in a "view as" preview: the reader there is a stand-in, the request would still go out
    // under the owner's own session, and asking about your interest in yourself is an error. The
    // section is drawn as a member with no interest declared would see it.
    if (!currentUser || isCurrentUser || previewing) return
    loadPreferences()
  }, [currentUser, user.id, isCurrentUser, previewing])

  const handleInterestChange = async (connectionType: string, checked: boolean) => {
    if (!currentUser || isCurrentUser) return

    try {
      await api('update-connection-interest', {
        targetUserId: user.id,
        connectionType,
        seeking: checked,
      })

      // Reload preferences to get updated data
      setInterests((prev) =>
        checked ? [...prev, connectionType] : prev.filter((e) => e !== connectionType),
      )
      if (checked) await loadPreferences()
    } catch (error) {
      console.error('Error updating preference:', error)
      toast.error(t('profile.connect.update_preference_failed', 'Failed to update preference'))
    }
  }

  if (isCurrentUser || !currentUser) return null

  const isTypeDisabled = (type: string) =>
    !(targetSoughtConnections?.includes(type) || (targetSoughtConnections ?? []).length === 0) ||
    !soughtConnections?.includes(type)

  const connectionTypes = Object.entries(RELATIONSHIP_CHOICES)
  const noSharedTypes = connectionTypes.every(([, type]) => isTypeDisabled(type))
  // The same line covers the other ways to reach someone: no interest pills across it either.
  const hasSignalControls =
    !!profile.allow_interest_indicating && !noSharedTypes && profile.can_reach !== false

  const signalIntro = t(
    'profile.wont_be_notified_unless_mutual',
    "Pick what you'd be open to with {name}. They're never notified unless they pick the same thing. Then you both hear about it at once. Until then nothing changes on their side, including where you appear in their results.",
    {name: shortenName(user.name)},
  )
  const lastWordStart = signalIntro.lastIndexOf(' ') + 1

  return (
    <>
      {!props.hideMessageButton && (
        <Section id="connect" title={t('profile.connect.title', 'Connect')}>
          {/* Readable by its link, not reachable: spaces decide who can write (docs/spaces.md §6).
              The line that said so stood here in the button's place until 2026-12-09 (Martin): the
              button is now always shown, and the composer it opens says it in the editor's place,
              as it does for a member who takes first messages from verified members only (§5.3). */}
          {profile.allow_direct_messaging || matches.length > 0 || isAdmin ? (
            // How they answer first messages sits beside the button, the one place on the page it
            // is shown (not in the top bar, not on cards): it is read at the moment of deciding to
            // write. Beside it on a wide screen, under it once the row runs out of room.
            <Row className="flex-wrap items-center gap-x-5 gap-y-3">
              <SendMessageButton
                toUser={user}
                profile={profile}
                text={t('profile.connect.message_name', 'Message {name}', {
                  name: shortenName(user.name),
                })}
              />
              <ReplyStatsLine stats={profile.reply_stats} />
            </Row>
          ) : (
            <p className="text-fg-subtle text-small">
              {t(
                'profile.connect.direct_messaging_disabled',
                '{user} turned off direct messaging',
                {
                  user: user.name,
                },
              )}
            </p>
          )}
        </Section>
      )}

      {/* Its own section rather than a subheading under Connect: it is a distinct thing to do, not a
          detail of messaging, and a smaller heading nested inside another read as one.
          No surface at all. The chips are pills, and a pill is already this page's signal for "you can
          click this" — the card was restating it in a heavier way, and it made this block outweigh the
          two actions above it, which are boxless despite being just as actionable. Nothing on this page
          is a card now; affordance is carried by the controls themselves. */}
      <Section
        title={t('profile.connect.private_connection_signal', 'Signal your interest, privately')}
      >
        {/* Explaining the mechanism is only worth the row when the mechanism is available. */}
        {/*{hasSignalControls && (*/}
        {/*  <button*/}
        {/*    className="text-ink-500 hover:text-primary-700 flex flex-none items-center gap-1 text-xs transition-colors"*/}
        {/*    onClick={() => setShowHelp(!showHelp)}*/}
        {/*    aria-expanded={showHelp}*/}
        {/*  >*/}
        {/*    <InfoIcon className="h-3.5 w-3.5" />*/}
        {/*    {t('profile.connect.how_this_works', 'How this works')}*/}
        {/*  </button>*/}
        {/*)}*/}

        {profile.allow_interest_indicating ? (
          <>
            {hasSignalControls && (
              // Two things members asked that the first three sentences left open: whether a signal
              // moves them up the other person's results (it does not: nothing reads it but the
              // mutual check), and what it is for when the Message button is right above.
              // Capped: the section runs the width of the page's main column, where these lines
              // came to about 105 characters. At this width they are about 70.
              // One paragraph since 2026-12-24 (Martin): how it works stays on the page, and who it
              // is for, which stood under it as a second paragraph, is behind the info icon.
              // A div, not a p: the open tooltip is a div rendered beside its icon, and a p cannot
              // hold one.
              <div className="text-fg-subtle max-w-md text-small">
                {signalIntro.slice(0, lastWordStart)}
                {/* The last word and the icon do not wrap apart: on a phone the icon came alone on
                    a line of its own. */}
                <span className="whitespace-nowrap">
                  {signalIntro.slice(lastWordStart)}{' '}
                  <InfoTooltip
                    size="sm"
                    text={t(
                      'profile.connect.signal_for_whom',
                      'Made for someone you already know where disclosing feelings is uncomfortable. With a stranger, a message works better.',
                    )}
                  />
                </span>
              </div>
            )}

            {showHelp && (
              <div className="border-line text-fg-subtle mt-4 rounded-card border border-dashed px-4 py-3 text-small [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-4">
                <ReactMarkdown>{tips}</ReactMarkdown>
              </div>
            )}

            {/* Every option locked means the chips can only say "no" three times over, in a shape that
                still looks pressable. Say it once instead, and give back the height. */}
            {noSharedTypes ? (
              <p className="text-fg-subtle text-small">
                {t(
                  'profile.connect.no_shared_types',
                  "You and {name} aren't open to the same kind of connection.",
                  {name: shortenName(user.name)},
                )}
              </p>
            ) : (
              <Row className="mt-4 flex-wrap gap-2.5">
                {connectionTypes.map(([label, type]) => {
                  const isSelected = interests.includes(type)
                  const isMutual = isSelected && targetInterests.includes(type)
                  const isDisabled = isTypeDisabled(type)

                  return (
                    <Tooltip
                      key={'connection-type-key-' + type}
                      className={isDisabled ? 'cursor-not-allowed' : undefined}
                      text={
                        isDisabled &&
                        t('profile.not_both_open_to_type', 'You are not both open to a {type}', {
                          type: t(`profile.relationship.${type}`, label).toLowerCase(),
                        })
                      }
                    >
                      <button
                        disabled={isDisabled}
                        onClick={() => handleInterestChange(type, !isSelected)}
                        aria-pressed={isSelected}
                        className={cn(
                          // The shared choice pill (36px, ink when selected, an edge that darkens on
                          // hover). These were written out by hand: 38px with the border, and gold
                          // both on hover and when selected, so the two states looked alike.
                          pillBase,
                          // A muted, unmistakably inert style rather than a faded copy of the live one:
                          // 30% opacity reads as a rendering fault, not as "not available to you".
                          isDisabled
                            ? [pillDisabled, 'pointer-events-none']
                            : isSelected
                              ? pillSelected
                              : pillUnselected,
                        )}
                      >
                        {/* No lock glyph: the muted style already says inert, and the tooltip says why.
                          Repeating a padlock on every unavailable option was heavier than the labels. */}
                        {isSelected && <CheckIcon className="size-icon-xs flex-none" />}
                        {t(`profile.relationship.${type}`, label)}
                        {isMutual && (
                          // Gold with the navy label that goes on it (the pair a hovered primary
                          // button uses), in sentence case: it was white on gold in tracked capitals.
                          <span className="bg-primary-hover text-fg-on-primary-hover ml-0.5 rounded-full px-1.5 py-0.5 text-caption">
                            {t('profile.mutual', 'Mutual')}
                          </span>
                        )}
                      </button>
                    </Tooltip>
                  )
                })}
              </Row>
            )}

            {matches.length > 0 && (
              <Row className="border-accent bg-accent-soft text-accent-fg mt-4 items-start gap-2 rounded-card border px-4 py-3 text-small">
                <SparklesIcon className="mt-0.5 size-icon-sm flex-none" />
                <span>
                  {t(
                    'profile.mutual_interests',
                    'You both have mutual interests: {matches}. Contact them above to connect!',
                    {
                      matches: matches
                        .map((m) =>
                          t(
                            `profile.relationship.${m}`,
                            INVERTED_RELATIONSHIP_CHOICES[m],
                          ).toLowerCase(),
                        )
                        .join(', '),
                    },
                  )}
                </span>
              </Row>
            )}
          </>
        ) : (
          <p className="text-fg-subtle text-small">
            {t('profile.turned_off_interest_indicators', '{user} turned off interest indicators', {
              user: user.name,
            })}
          </p>
        )}
      </Section>
    </>
  )
}
