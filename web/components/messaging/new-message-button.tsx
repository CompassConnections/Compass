import {PlusIcon} from '@heroicons/react/24/solid'
import {DisplayUser} from 'common/api/user-types'
import {APIError} from 'common/api/utils'
import {HoldCause} from 'common/moderation/ban'
import {ProfileGateIssues} from 'common/moderation/first-message'
import {Profile} from 'common/profiles/profile'
import {buildArray} from 'common/util/array'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import {Row} from 'web/components/layout/row'
import {EmailVerificationPrompt} from 'web/components/messaging/email-verification-prompt'
import {
  SendMessageButton,
  useDirectChannelIdWith,
} from 'web/components/messaging/send-message-button'
import {
  AccountOnHoldNotice,
  holdCauseOfError,
  isAutoBanUnderReviewError,
} from 'web/components/moderation/account-on-hold'
import {
  profileIncompleteIssues,
  ProfileIncompleteNotice,
} from 'web/components/moderation/profile-incomplete'
import {
  isVerifiedPhotoSendersOnlyError,
  VerifiedPhotoSendersNotice,
} from 'web/components/profile/verified-photo-senders-notice'
import {SelectUsers} from 'web/components/select-users'
import {
  isVerifiedSendersOnlyError,
  VerifiedSendersNotice,
} from 'web/components/spaces/verified-senders-notice'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useFirebaseUser} from 'web/hooks/use-firebase-user'
import {usePrivateUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {skipEmailVerification} from 'web/lib/dev-flags'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {Button} from '../buttons/button'
import {Col} from '../layout/col'
import {Modal} from '../layout/modal'

export default function NewMessageButton() {
  const [open, setOpen] = useState(false)
  // The one member picked for a first message, with their profile as the caller may see it: the
  // window a profile's Message button opens is shown for them, so the rules of a first message, the
  // length meter and the "AI" mark are the same from here as from a profile
  // (docs/first-messages.md). A group, or a member already written to, goes straight to the
  // conversation as before.
  const [writingTo, setWritingTo] = useState<{user: DisplayUser; profile: Profile}>()
  const [composing, setComposing] = useState(false)
  // Opened once the window is on the page, as a profile's button does: mounted already open, the
  // window keeps what is being written in view as its editor grows into place, and so opened
  // scrolled past its own title.
  useEffect(() => {
    if (writingTo) setComposing(true)
  }, [writingTo])
  const t = useT()
  return (
    <>
      <Button
        // The page's one primary action, beside its title (docs/ui-guidelines.md §3). It was the
        // tinted `accent` pill on a white fill, with a gold label next to a navy title.
        className="gap-1"
        color={'primary'}
        onClick={() => setOpen(true)}
      >
        <PlusIcon className="size-icon" aria-hidden="true" />
        {t('messages.new_message', 'New message')}
      </Button>
      <MessageModal
        open={open}
        setOpen={setOpen}
        onFirstMessage={(user, profile) => {
          setWritingTo({user, profile})
          setOpen(false)
        }}
      />
      {writingTo && (
        <SendMessageButton
          // A window per member: the editor and what a refusal said belong to the one picked.
          key={writingTo.user.id}
          toUser={writingTo.user}
          profile={writingTo.profile}
          windowOnly={{open: composing, setOpen: setComposing}}
        />
      )}
    </>
  )
}

function MessageModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  onFirstMessage: (user: DisplayUser, profile: Profile) => void
}) {
  const {open, setOpen, onFirstMessage} = props
  const directChannelIdWith = useDirectChannelIdWith()
  const privateUser = usePrivateUser()
  const firebaseUser = useFirebaseUser()
  const router = useRouter()
  const t = useT()
  // The API refuses an unverified sender on create; say so the moment the modal opens rather than
  // after someone has been picked. `firebaseUser` is undefined while auth loads, which is not "not
  // verified". skipEmailVerification is dev-only (web/lib/dev-flags.ts).
  const emailUnverified = !!firebaseUser && !firebaseUser.emailVerified && !skipEmailVerification
  const [errorText, setErrorText] = useState<string>('')
  // The new-conversation limit auto-ban gets the full explanation panel instead of a red line.
  const [onHold, setOnHold] = useState(false)
  // What tripped it, when this refusal is the one that placed the hold; the notice says that one thing.
  const [holdCause, setHoldCause] = useState<HoldCause>()
  // The sender's own profile is not written yet: links to where that gets fixed, not a red line.
  // Asked the moment the modal opens (and again on every open, since they may just have fixed it),
  // so they hear it before picking anyone — not after. The API still refuses on create; that path
  // only fills this in if the preview and the real check disagree.
  const [profileIssues, setProfileIssues] = useState<ProfileGateIssues | null>(null)
  const {data: gate} = useAPIGetter('get-profile-gate', open && privateUser ? {} : undefined)
  useEffect(() => {
    if (gate) setProfileIssues(gate.issues)
  }, [gate])
  const [submitting, setSubmitting] = useState(false)
  // One of the people picked takes first messages only from verified members of the Impact space,
  // and the sender is not one (docs/spaces.md §5.3). The API says so on create; it does not say who.
  const [refusedUnverified, setRefusedUnverified] = useState(false)
  // The same for a member who takes them only from members whose main photo is verified
  // (docs/photo-verification.md §5.2).
  const [refusedUnverifiedPhoto, setRefusedUnverifiedPhoto] = useState(false)

  const [users, setUsersState] = useState<DisplayUser[]>([])
  // The refusal was about the people picked: a new pick starts again.
  const setUsers = (next: DisplayUser[]) => {
    setRefusedUnverified(false)
    setRefusedUnverifiedPhoto(false)
    setUsersState(next)
  }
  // One member, never written to: the next step is the first-message window, not an empty
  // conversation.
  const firstMessageTo =
    users.length === 1 && directChannelIdWith(users[0].id) === undefined ? users[0] : undefined
  const createChannel = async () => {
    setErrorText('')
    setRefusedUnverified(false)
    setRefusedUnverifiedPhoto(false)
    setSubmitting(true)
    if (firstMessageTo) {
      // The whole profile, as the window needs it for the topics and the "mentions their profile"
      // check. No channel is created yet: the window does that on send, and says there what this
      // member accepts. Without a profile to show (none, or the read failed), the old path below.
      const found = await api('get-profile', {
        username: firstMessageTo.username,
        withReplyStats: true,
      }).catch(() => undefined)
      if (found?.profile) {
        setSubmitting(false)
        onFirstMessage(firstMessageTo, found.profile as Profile)
        return
      }
    }
    const res = await api('create-private-user-message-channel', {
      userIds: users.map((user) => user.id),
    }).catch((e: APIError) => {
      console.error(e)
      const issues = profileIncompleteIssues(e)
      if (issues) setProfileIssues(issues)
      else if (isAutoBanUnderReviewError(e)) {
        setOnHold(true)
        setHoldCause(holdCauseOfError(e))
      } else if (isVerifiedSendersOnlyError(e)) setRefusedUnverified(true)
      else if (isVerifiedPhotoSendersOnlyError(e)) setRefusedUnverifiedPhoto(true)
      else setErrorText(String(e))
      return
    })
    if (!res) {
      setSubmitting(false)
      return
    }
    router.push(`/messages/${res.channelId}`)
  }
  return (
    <Modal open={open} setOpen={setOpen}>
      {/* One flex column at a fixed height: the search field and footer stay put while only the
          result list scrolls, so the Create button can never be pushed out of the modal. */}
      <Col
        className={cn(
          // canvas-100 is the page ground the conversation list sits on; the rows inside are the
          // same canvas-50 cards, so the picker reads as the inbox it is about to add to.
          'bg-page text-fg overflow-hidden rounded-t-card shadow-overlay sm:rounded-card',
          'h-[78dvh] max-h-176 min-h-104',
        )}
      >
        <Col className={'border-line gap-0.5 border-b px-5 pb-4 pt-5'}>
          <h2 className={'text-fg text-lead font-semibold'}>
            {t('messages.new_message', 'New message')}
          </h2>
          <p className={'text-fg-subtle text-small'}>
            {t('messages.new_message_subtitle', 'Find someone to start a conversation with.')}
          </p>
        </Col>
        <SelectUsers
          className={'min-h-0 w-full flex-1 px-5 pb-2 pt-4'}
          searchLimit={10}
          setSelectedUsers={setUsers}
          selectedUsers={users}
          ignoreUserIds={users
            .map((user) => user.id)
            .concat(privateUser?.blockedUserIds ?? [])
            .concat(buildArray(privateUser?.id))}
        />
        {emailUnverified && (
          <div className={'px-5 pb-2'}>
            <EmailVerificationPrompt t={t} />
          </div>
        )}
        {onHold && (
          <div className={'px-5 pb-2'}>
            {/* compact: the modal is a fixed height, so keep this panel to its essentials. */}
            <AccountOnHoldNotice reason={'auto_rate_limit'} cause={holdCause} compact />
          </div>
        )}
        {profileIssues && (
          <div className={'px-5 pb-2'}>
            <ProfileIncompleteNotice issues={profileIssues} compact />
          </div>
        )}
        {refusedUnverifiedPhoto && (
          <div className={'px-5 pb-2'}>
            <VerifiedPhotoSendersNotice name={users.length === 1 ? users[0].name : undefined} />
          </div>
        )}
        {refusedUnverified && (
          <div className={'px-5 pb-2'}>
            {users.length === 1 ? (
              <VerifiedSendersNotice name={users[0].name} />
            ) : (
              <p className={'text-fg text-small'}>
                {t(
                  'messages.verified_only_group',
                  'One of these members only takes first messages from verified members of the Impact space.',
                )}
              </p>
            )}
          </div>
        )}
        {errorText && <p className={'text-danger-fg px-5 pb-2 text-small'}>{errorText}</p>}
        <Row className={'border-line items-center justify-between gap-3 border-t px-5 py-3'}>
          <span className={'text-fg-subtle text-small'}>
            {users.length > 0
              ? t('messages.selected_count', '{count} selected', {count: users.length})
              : ''}
          </span>
          <Button
            color={'primary'}
            loading={submitting}
            disabled={users.length === 0 || onHold || !!profileIssues || emailUnverified}
            onClick={createChannel}
            data-testid="new-message-create"
          >
            {firstMessageTo ? t('common.continue', 'Continue') : t('messages.create', 'Create')}
          </Button>
        </Row>
      </Col>
    </Modal>
  )
}
