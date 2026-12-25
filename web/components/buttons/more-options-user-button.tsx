import {EllipsisHorizontalIcon} from '@heroicons/react/24/outline'
import {type APIResponse} from 'common/api/schema'
import {isAdminId} from 'common/envs/constants'
import {
  IP_FAR_FROM_STATED_KM,
  IP_RISK_HIGH,
  IP_RISK_MODERATE,
  IP_SERVICE_LABELS,
  type IpLookup,
  type StatedLocation,
} from 'common/ip-lookup'
import {type Profile} from 'common/profiles/profile'
import {type MemberSignupOrigin} from 'common/signup-source'
import {PrivateUser, User} from 'common/user'
import {buildArray} from 'common/util/array'
import Link from 'next/link'
import Router from 'next/router'
import {type ReactNode, useState} from 'react'
import {toast} from 'react-hot-toast'
import {Button, buttonClass} from 'web/components/buttons/button'
import {SimpleCopyTextButton} from 'web/components/buttons/copy-link-button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {UncontrolledTabs} from 'web/components/layout/tabs'
import {AUDIENCE_ICONS, useAudienceText} from 'web/components/profile/audience-chip'
import {BlockUser} from 'web/components/profile/block-user'
import {ReportUser} from 'web/components/profile/report-user'
import {Avatar} from 'web/components/widgets/avatar'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {Subtitle} from 'web/components/widgets/subtitle'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useAdmin, useTrusted} from 'web/hooks/use-admin'
import {usePrivateUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {refreshOpenProfilePage} from 'web/lib/profile-page-refresh'
import {cn} from 'web/lib/util/cn'

import {Row} from '../layout/row'

export function MoreOptionsUserButton(props: {
  user: User
  /**
   * The member's profile as the reader receives it, for the report form (see `ReportUser`). Its
   * `visibility` is what the admin section shows: every reader receives it, whoever they are.
   */
  profile?: Pick<Profile, 'diet' | 'spaces' | 'visibility'>
  /**
   * Opened from somewhere else (the menu of the profile panel beside a chat): the modal only, with
   * no button of its own.
   */
  open?: boolean
  setOpen?: (open: boolean) => void
}) {
  const {user, profile} = props
  const {id: userId, name} = user
  const currentPrivateUser = usePrivateUser()
  const [ownModalOpen, setOwnModalOpen] = useState(false)
  const controlled = props.open !== undefined
  const isModalOpen = controlled ? !!props.open : ownModalOpen
  const setIsModalOpen = (open: boolean) =>
    controlled ? props.setOpen?.(open) : setOwnModalOpen(open)
  const [privateInfo, setPrivateInfo] = useState<APIResponse<'get-private-user-admin'> | undefined>(
    undefined,
  )
  // The red admin buttons ask first: one tap closes an account for good, another takes a photo off
  // a profile, the third deletes the account, and none can be taken back from this panel.
  const [confirming, setConfirming] = useState<'ban' | 'photo' | 'verify' | 'delete' | undefined>(
    undefined,
  )
  const isAdmin = useAdmin()
  const isTrusted = useTrusted()
  const t = useT()
  const {labels: audienceLabels} = useAudienceText()
  // Anything but an explicit `public` is members-only, as in `profileAudience`.
  const profileAudience = profile?.visibility === 'public' ? 'public' : 'member'
  const AudienceIcon = AUDIENCE_ICONS[profileAudience]

  const banUser = async () => {
    await toast.promise(api('ban-user', {userId, unban: false, reason: 'confirmed_abuse'}), {
      loading: t('more_options_user.banning', 'Banning...'),
      success: () => t('more_options_user.user_banned', 'User banned!'),
      error: () => t('more_options_user.error_banning', 'Error banning user'),
    })
    // The page reads the member again, so the moderator's bar and the "Banned" state show at once,
    // and this panel gets out of the way of the bar, which is where the ban is reviewed from here on.
    await refreshOpenProfilePage()
    setIsModalOpen(false)
  }

  // Throws when the request fails, so that the question stays up for another try.
  const requirePhotoVerification = async () => {
    try {
      await api('require-photo-verification', {userId, require: true})
      toast.success(
        t('more_options_user.photo_verification_required', 'They were asked to verify their photo'),
      )
    } catch (e) {
      toast.error(
        (e as Error)?.message ||
          t('more_options_user.error_requiring_verification', 'Error asking for the verification'),
      )
      throw e
    }
  }

  // Throws when the request fails, so that the question stays up for another try.
  const deletePinnedPhoto = async () => {
    try {
      await api('remove-pinned-photo', {userId})
    } catch (e) {
      toast.error(t('more_options_user.error_deleting_photo', 'Error deleting the photo'))
      throw e
    }
    Router.back()
  }

  // An administrator deletes the account for good (docs/account-deletion.md): a test account whose
  // login is lost, or a member who asked and cannot sign in. Throws when the request fails, so that
  // the question stays up; the server's reason is shown, since it says what to undo first.
  const deleteAccount = async () => {
    try {
      await api('delete-account-admin', {userId})
    } catch (e) {
      toast.error(
        (e as Error)?.message ||
          t('more_options_user.error_deleting_account', 'Error deleting the account'),
      )
      throw e
    }
    toast.success(t('more_options_user.account_deleted', 'Account deleted'))
    setIsModalOpen(false)
    // The profile this panel was opened from is gone.
    await Router.push('/')
  }

  const loadPrivateInfo = async () => {
    setPrivateInfo(await api('get-private-user-admin', {userId}))
  }

  if (!currentPrivateUser) return <div />

  const createdTime = new Date(user.createdTime).toLocaleDateString('en-us', {
    year: 'numeric',
    month: 'short',
  })

  return (
    <>
      {!controlled && (
        <Tooltip text={t('more_options_user.more_options', 'More Options')} noTap>
          <Button
            data-testid="more-options-user"
            color="quiet"
            size="sm"
            className="px-2"
            onClick={() => setIsModalOpen(true)}
          >
            {/* `size-icon-sm`, as the "…" on your own profile and the other icons in the bar. */}
            <EllipsisHorizontalIcon className={cn('size-icon-sm shrink-0')} aria-hidden="true" />
          </Button>
        </Tooltip>
      )}

      <Modal open={isModalOpen} setOpen={setIsModalOpen} size="md" compact>
        <Col className="items-center gap-5 rounded-card bg-surface px-4 pb-6 pt-6 text-fg sm:px-8">
          {/* Header */}
          <Row className="w-full items-center gap-4">
            <Avatar username={user.username} avatarUrl={user.avatarUrl} size="md" noLink />
            <Col className="min-w-0 flex-1">
              <Subtitle className="mb-0! mt-0! truncate">{name}</Subtitle>
              <Row className="flex-wrap items-center gap-x-3 gap-y-1 text-fg-subtle">
                <span className="text-small">
                  {t('more_options_user.joined', 'Joined')} {createdTime}
                </span>
                {isAdmin && (
                  <SimpleCopyTextButton
                    text={user.id}
                    tooltip={t('more_options_user.copy_user_id', 'Copy user id')}
                    className="px-1! py-px!"
                    eventTrackingName={'admin copy user id'}
                  />
                )}
              </Row>
            </Col>
          </Row>

          {/* Tabs */}
          <div className="w-full">
            <UncontrolledTabs
              className="mb-4"
              tabs={buildArray([
                [
                  {
                    title: t('more_options_user.block', 'Block'),
                    content: (
                      <BlockUser
                        user={user}
                        currentUser={currentPrivateUser}
                        closeModal={() => setIsModalOpen(false)}
                      />
                    ),
                  },
                  {
                    title: t('more_options_user.report', 'Report'),
                    content: (
                      <ReportUser
                        user={user}
                        profile={profile}
                        closeModal={() => setIsModalOpen(false)}
                      />
                    ),
                  },
                ],
              ])}
            />
          </div>

          {/* Admin actions */}
          {(isAdmin || isTrusted) && (
            <>
              <div className="w-full border-t border-line" />
              <Col className="w-full gap-3">
                <span className="text-caption font-medium uppercase tracking-wide text-fg-subtle">
                  {t('more_options_user.admin', 'Admin')}
                </span>
                {/* Whether the profile is open to the web or to members only, without a click: it
                  is the profile-wide setting, which every reader of the profile receives. */}
                {isAdmin && profile && (
                  <Row className="items-center gap-1.5 text-small text-fg-muted">
                    <AudienceIcon className="size-icon-sm shrink-0" aria-hidden="true" />
                    <span>
                      {t('more_options_user.profile_visible_to', 'Profile visible to: {audience}', {
                        audience: audienceLabels[profileAudience],
                      })}
                    </span>
                  </Row>
                )}
                <Row className="flex-wrap gap-2">
                  {/* Banning from here is a moderator's deliberate call on a profile they've just
                    looked at, so it's always the permanent kind — the provisional hold exists for
                    the automatic rate limit, not for someone who decided. Unbanning lives on the
                    banned-profile banner, where the case is actually reviewed. */}
                  <Button color={'danger'} size="xs" onClick={() => setConfirming('ban')}>
                    {user.isBannedFromPosting
                      ? t('more_options_user.banned', 'Banned')
                      : t('more_options_user.ban_user', 'Ban User')}
                  </Button>
                  <Button size="sm" color="danger" onClick={() => setConfirming('photo')}>
                    {t('more_options_user.delete_pinned_photo', 'Delete pinned photo')}
                  </Button>
                  {/* The third red one, beside the two others. For administrators only, as the
                    endpoint is. Not offered on an administrator's account, which the server
                    refuses. */}
                  {isAdmin && !isAdminId(userId) && (
                    <Button
                      size="xs"
                      color="danger"
                      onClick={() => setConfirming('delete')}
                      data-testid="delete-account-admin"
                    >
                      {t('more_options_user.delete_account', 'Delete account')}
                    </Button>
                  )}
                  {/* A hold the member lifts alone, by passing the selfie check
                    (docs/photo-verification.md §5.1). Not for an account that is already held or
                    banned: that one is decided on its banner. */}
                  {!user.isBannedFromPosting && (
                    <Button size="xs" color="secondary" onClick={() => setConfirming('verify')}>
                      {t(
                        'more_options_user.require_photo_verification',
                        'Require photo verification',
                      )}
                    </Button>
                  )}
                  {isAdmin && (
                    <Button size="xs" color="secondary" onClick={loadPrivateInfo}>
                      {t('more_options_user.private_info', 'Private info')}
                    </Button>
                  )}
                  {/* Add to a space, verify or remove (docs/spaces.md §5.2 and §10): the admin page
                    opens with this member already picked. */}
                  {isAdmin && (
                    <Link
                      href={`/admin/spaces?user=${encodeURIComponent(user.username)}`}
                      className={buttonClass('xs', 'secondary')}
                    >
                      {t('admin.spaces.profile_link', 'Spaces')}
                    </Link>
                  )}
                </Row>
                {isAdmin && privateInfo !== undefined && <PrivateInfo {...privateInfo} />}
              </Col>
            </>
          )}
        </Col>
        {/* Inside the modal they are asked from, so that the two dialogs stack. */}
        <ConfirmModal
          open={confirming === 'ban'}
          setOpen={(open) => setConfirming(open ? 'ban' : undefined)}
          tone="danger"
          title={t('more_options_user.confirm_ban.title', 'Ban {name}?', {name})}
          confirmLabel={t('more_options_user.confirm_ban.confirm', 'Ban')}
          onConfirm={banUser}
          testId="confirm-ban-user"
        >
          {t(
            'more_options_user.confirm_ban.body',
            'The account is closed for good, and they are told so, with no review promised. The IP address and the device they signed up from are blocked for new accounts. The ban can be lifted from the banner on their profile.',
          )}
        </ConfirmModal>
        <ConfirmModal
          open={confirming === 'delete'}
          setOpen={(open) => setConfirming(open ? 'delete' : undefined)}
          tone="danger"
          title={t('more_options_user.confirm_delete_account.title', "Delete {name}'s account?", {
            name,
          })}
          confirmLabel={t('more_options_user.confirm_delete_account.confirm', 'Delete')}
          onConfirm={deleteAccount}
          testId="confirm-delete-account-admin"
        >
          {t(
            'more_options_user.confirm_delete_account.body',
            'The profile, the photos and the login are deleted for good, and they are not told. Messages they sent stay in the conversations, with no sender. It cannot be undone.',
          )}
        </ConfirmModal>
        <ConfirmModal
          open={confirming === 'verify'}
          setOpen={(open) => setConfirming(open ? 'verify' : undefined)}
          title={t(
            'more_options_user.confirm_require_verification.title',
            'Ask {name} to verify their photo?',
            {name},
          )}
          confirmLabel={t('more_options_user.confirm_require_verification.confirm', 'Ask')}
          onConfirm={requirePhotoVerification}
          testId="confirm-require-photo-verification"
        >
          {t(
            'more_options_user.confirm_require_verification.body',
            'Their account is put on hold: they can browse and edit their profile, but not write or post. They are told on the site and by email, with the link to the selfie check. The hold is lifted by itself once their main photo is verified, or by "Genuine: unban" on the banner of their profile.',
          )}
        </ConfirmModal>
        <ConfirmModal
          open={confirming === 'photo'}
          setOpen={(open) => setConfirming(open ? 'photo' : undefined)}
          tone="danger"
          title={t(
            'more_options_user.confirm_delete_photo.title',
            "Delete {name}'s pinned photo?",
            {
              name,
            },
          )}
          confirmLabel={t('more_options_user.confirm_delete_photo.confirm', 'Delete')}
          onConfirm={deletePinnedPhoto}
          testId="confirm-delete-pinned-photo"
        >
          {t(
            'more_options_user.confirm_delete_photo.body',
            'Their profile is left without a main photo until they pick another. The photo cannot be put back from here.',
          )}
        </ConfirmModal>
      </Modal>
    </>
  )
}

type InfoRow = [label: string, value: ReactNode]

function PrivateInfo(props: {
  privateUser: PrivateUser | null
  signupOrigin: MemberSignupOrigin | null
  // Both missing from an API older than this panel, hence the `?`.
  ipLookup?: IpLookup | null
  statedLocation?: StatedLocation | null
}) {
  const {privateUser, signupOrigin, ipLookup, statedLocation} = props
  if (!privateUser && !signupOrigin)
    return <span className="text-small text-fg-subtle">No private user found</span>
  const rows: InfoRow[] = privateUser
    ? [
        ['ip', privateUser.initialIpAddress],
        ...ipLookupRows(privateUser.initialIpAddress, ipLookup, statedLocation),
        ['email', privateUser.email],
        ['device', privateUser.initialDeviceToken],
        ['locale', privateUser.locale],
        ['blocked', privateUser.blockedUserIds?.length],
        ['blocked by', privateUser.blockedByUserIds?.length],
      ]
    : []
  // How they arrived (common/src/signup-source.ts), from most to least telling: who invited them,
  // what they said themselves, then what the link carried.
  const originRows: InfoRow[] = signupOrigin
    ? [
        ['referred by', <ReferredBy key="referrer" origin={signupOrigin} />],
        // The channel they tapped, then the group they named, then which post
        // (common/src/heard-about.ts). An answer from before the steps has the place alone.
        ['heard via', signupOrigin.heardAboutChannel],
        ['heard about', signupOrigin.heardAbout],
        ['which post', signupOrigin.heardAboutPost],
        ['referring host', signupOrigin.referringHost],
        ['utm source', signupOrigin.utmSource],
        ['utm medium', signupOrigin.utmMedium],
        ['utm campaign', signupOrigin.utmCampaign],
        ['utm content', signupOrigin.utmContent],
      ]
    : []
  return (
    <Col className="gap-3 rounded-field bg-page p-3 font-mono text-caption">
      {rows.length > 0 && <InfoRows rows={rows} />}
      {originRows.length > 0 && (
        <Col className="gap-1">
          <span className="font-sans font-medium uppercase tracking-wide text-fg-subtle">
            Sign-up source
          </span>
          <InfoRows rows={originRows} />
        </Col>
      )}
    </Col>
  )
}

/**
 * What the lookup of the signup address says (common/src/ip-lookup.ts), under the address itself:
 * its place, its network, VPN or proxy, the provider's risk number, then the place on the profile
 * and how far apart the two are. Only what deserves a second look is tinted.
 */
function ipLookupRows(
  ip: string | undefined,
  ipLookup: IpLookup | null | undefined,
  statedLocation: StatedLocation | null | undefined,
): InfoRow[] {
  const stated = statedLocation
    ? [statedLocation.city, statedLocation.regionCode, statedLocation.country]
        .filter(Boolean)
        .join(', ')
    : undefined
  const statedRow: InfoRow = ['stated', stated || undefined]
  if (!ip) return [statedRow]
  // No answer (quota, timeout, provider down): the check can still be made by hand.
  if (!ipLookup)
    return [
      [
        'ip place',
        <>
          lookup unavailable,{' '}
          <a
            href={`https://whatismyipaddress.com/ip/${encodeURIComponent(ip)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="whitespace-nowrap text-accent-fg underline decoration-accent/35 underline-offset-2 hover:decoration-accent"
          >
            look it up
          </a>
        </>,
      ],
      statedRow,
    ]

  const {risk, services, provider} = ipLookup
  const place = [ipLookup.city, ipLookup.region, ipLookup.country].filter(Boolean).join(', ')
  // "Comcast Cable Communications, LLC (AS7922, Residential)"
  const networkDetails = [ipLookup.asn, ipLookup.networkType].filter(Boolean).join(', ')
  const network = provider
    ? networkDetails
      ? `${provider} (${networkDetails})`
      : provider
    : networkDetails
  const serviceLabels = services.map((service) => IP_SERVICE_LABELS[service])
  // The company behind the address, unless it is a service already named: Tor is run by "TOR".
  const operator = serviceLabels.some(
    (label) => label.toLowerCase() === ipLookup.operator?.toLowerCase(),
  )
    ? null
    : ipLookup.operator
  const distanceKm = statedLocation?.distanceKm
  return [
    ['ip place', place || undefined],
    ['network', network || undefined],
    [
      'services',
      services.length ? (
        <span className="text-warning-fg">
          {serviceLabels.join(', ')}
          {operator && ` (${operator})`}
        </span>
      ) : (
        'none detected'
      ),
    ],
    [
      'risk',
      risk != null ? (
        <span
          className={cn(
            risk >= IP_RISK_HIGH ? 'text-danger-fg' : risk >= IP_RISK_MODERATE && 'text-warning-fg',
          )}
        >
          {risk} / 100
        </span>
      ) : undefined,
    ],
    statedRow,
    // From the place of the address to the place on the profile.
    [
      'distance',
      distanceKm != null ? (
        <span className={cn(distanceKm > IP_FAR_FROM_STATED_KM && 'text-warning-fg')}>
          {distanceKm.toLocaleString('en-US')} km
        </span>
      ) : undefined,
    ],
  ]
}

function InfoRows(props: {rows: InfoRow[]}) {
  return (
    <Col className="gap-1">
      {props.rows.map(([label, value]) => (
        <Row key={label} className="gap-2">
          {/* Wide enough for "referring host:", the longest label. */}
          <span className="w-28 shrink-0 text-fg-subtle">{label}:</span>
          {/* Breaks inside a word only when the word is longer than the line (an address, a
            token), so that a place or a network name wraps between its words. */}
          <span className="select-all wrap-anywhere">{value ?? '—'}</span>
        </Row>
      ))}
    </Col>
  )
}

/**
 * Who invited them: the member the `?referrer=` name was resolved to at sign-up, linked under the
 * username they have today, or the bare name from the link when it matched no member.
 */
function ReferredBy(props: {origin: MemberSignupOrigin}) {
  const {referrer, referredByUsername} = props.origin
  if (referrer)
    return (
      <Link
        href={`/${referrer.username}`}
        className="text-accent-fg underline decoration-accent/35 underline-offset-2 hover:decoration-accent"
      >
        @{referrer.username}
      </Link>
    )
  if (referredByUsername) return <>{referredByUsername} (no such member)</>
  return <>—</>
}
