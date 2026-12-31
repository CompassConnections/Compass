import {type JSONContent} from '@tiptap/core'
import {useEditorState} from '@tiptap/react'
import {isDeclineOfferedFor} from 'common/closed-conversations'
import {MAX_COMMENT_LENGTH} from 'common/comment'
import {HoldCause} from 'common/moderation/ban'
import {
  countedLength,
  firstMessageIssue,
  MIN_FIRST_MESSAGE_CHARS,
  ProfileGateIssues,
  profileVocabulary,
  referencesProfile,
} from 'common/moderation/first-message'
import {Profile} from 'common/profiles/profile'
import {User} from 'common/user'
import {isOwnImageUrl} from 'common/util/image-url'
import {richTextToString} from 'common/util/parse'
import {findKey, mergeWith} from 'lodash'
import {useRouter} from 'next/router'
import React, {useEffect, useMemo, useRef, useState} from 'react'
import {BiEnvelope} from 'react-icons/bi'
import {Button, buttonClass} from 'web/components/buttons/button'
import {CommentInputTextArea} from 'web/components/comments/comment-input'
import {linkifyUrls} from 'web/components/editor/autolink'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {EmailVerificationPrompt} from 'web/components/messaging/email-verification-prompt'
import {MessageLengthMeter} from 'web/components/messaging/message-length-meter'
import {usePrivateMessageMembershipsContext} from 'web/components/messaging/private-message-memberships-context'
import {ShortNoWelcomeSwitch} from 'web/components/messaging/short-no-welcome-switch'
import {
  ComposerMismatchNotice,
  useStatedMismatches,
} from 'web/components/messaging/stated-mismatches'
import {TopicChip} from 'web/components/messaging/topic-chip'
import {
  AccountOnHoldNotice,
  holdCauseOfError,
  isAutoBanUnderReviewError,
} from 'web/components/moderation/account-on-hold'
import {
  firstMessageIssueOfError,
  openerAbuseOfError,
  RuleCheckNote,
  useFirstMessageIssueText,
} from 'web/components/moderation/first-message-issue'
import {
  isOpenerReviewRejection,
  profileIncompleteIssues,
  ProfileIncompleteNotice,
} from 'web/components/moderation/profile-incomplete'
import {ReplyStatsLine} from 'web/components/profile/reply-stats'
import {
  isVerifiedPhotoSendersOnlyError,
  VerifiedPhotoSendersNotice,
} from 'web/components/profile/verified-photo-senders-notice'
import {
  isSpaceOnlyError,
  isVerifiedSendersOnlyError,
  VerifiedSendersNotice,
} from 'web/components/spaces/verified-senders-notice'
import {AiMark} from 'web/components/widgets/ai-mark'
import {useTextEditor} from 'web/components/widgets/editor'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useFirebaseUser} from 'web/hooks/use-firebase-user'
import {useShortNoWelcome} from 'web/hooks/use-short-no-welcome'
import {isBlocked, usePrivateUser, useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {skipEmailVerification} from 'web/lib/dev-flags'
import {hapticError, hapticSuccess, hapticWarning} from 'web/lib/haptics'
import {useT} from 'web/lib/locale'
import {setPendingOpener} from 'web/lib/pending-openers'
import {cn} from 'web/lib/util/cn'
import {promptSignIn} from 'web/lib/util/signup'

/**
 * The conversation the member already has with `userId` alone, open or closed, by whoever: the id
 * of its channel, or undefined when the two have never written. Asked by the Message button of a
 * profile and by the inbox's "New message", which both open that conversation instead of the
 * first-message window.
 */
export function useDirectChannelIdWith() {
  const {memberIdsByChannelId, leftMemberIdsByChannelId} = usePrivateMessageMembershipsContext()
  return (userId: string) => {
    // The conversation with them, if there is one, whoever of the two closed it: a closed one opens on
    // its closed notice (and, for the member who closed it, Reopen) rather than on a composer whose
    // message the API would refuse (docs/closed-conversations.md).
    const otherIdsByChannelId = mergeWith(
      {},
      memberIdsByChannelId,
      leftMemberIdsByChannelId,
      (a: string[] | undefined, b: string[] | undefined) => (a ?? []).concat(b ?? []),
    )
    return findKey(otherIdsByChannelId, (dm) => dm.includes(userId) && dm.length === 1)
  }
}

export const SendMessageButton = (props: {
  // The fields the window reads: a `DisplayUser` has them too, which is what the inbox's
  // "New message" holds for the member it picked.
  toUser: Pick<User, 'id' | 'name' | 'username'>
  profile: Profile
  // The first-message window alone, opened and closed by the caller, with no button: the inbox's
  // "New message" shows it once one member is picked (`new-message-button.tsx`).
  windowOnly?: {open: boolean; setOpen: (open: boolean) => void}
  includeLabel?: boolean
  circleButton?: boolean
  text?: string
  tooltipText?: string
  className?: string
  disabled?: boolean
  accentIfMessaged?: boolean
  onPointerDown?: () => void
  size?: string
}) => {
  const {
    toUser,
    profile,
    windowOnly,
    includeLabel,
    circleButton,
    text,
    tooltipText,
    disabled,
    onPointerDown,
    className,
    size = 'size-icon-lg',
    accentIfMessaged,
  } = props
  const firebaseUser = useFirebaseUser()
  const router = useRouter()
  const privateUser = usePrivateUser()
  const currentUser = useUser()
  const directChannelIdWith = useDirectChannelIdWith()
  const t = useT()

  const [ownOpen, setOwnOpen] = useState(false)
  const openComposeModal = windowOnly ? windowOnly.open : ownOpen
  const setOpenComposeModal = windowOnly ? windowOnly.setOpen : setOwnOpen
  const [error, setError] = useState('')
  // Set instead of `error` when the new-conversation limit auto-banned them: that case gets the
  // full explanation panel rather than a one-line red error, since the outcome deserves context.
  const [onHold, setOnHold] = useState(false)
  // What tripped it, when this refusal is the one that placed the hold; the notice says that one thing.
  const [holdCause, setHoldCause] = useState<HoldCause>()
  // The sender's own profile is not written yet (no bio, too few compatibility answers). Also a
  // panel, with links to where that gets fixed. Asked the moment the composer opens (and again on
  // every open, since they may just have fixed it), so the panel replaces the editor before a word
  // is written rather than after. The API still refuses on send; that path only fills this in if
  // the preview and the real check disagree.
  const [profileIssues, setProfileIssues] = useState<ProfileGateIssues | null>(null)
  const {data: gate} = useAPIGetter(
    'get-profile-gate',
    openComposeModal && currentUser ? {recipientId: toUser.id} : undefined,
  )
  useEffect(() => {
    if (gate) setProfileIssues(gate.issues)
  }, [gate])
  // Whether this first message will be read by the AI model after the fixed rules: only where the
  // person written to has that check on (docs/first-messages.md, "The receiver's switch"). The "AI"
  // mark beside the title says so before a word is written, and the pending bubble while it is sent.
  const aiCheck = gate?.aiCheck === true
  // The recipient takes first messages only from verified members of the Impact space, and the
  // sender is not one (docs/spaces.md §5.3). Normally known from the profile before a word is
  // written (see `needsVerification` below); set here only when the API is the first to say so.
  const [refusedUnverified, setRefusedUnverified] = useState(false)
  // The recipient is only open to people in their space, and the sender is outside it
  // (docs/spaces.md §6). Known from the profile the same way, and set here when the API says it first.
  const [refusedSpaceOnly, setRefusedSpaceOnly] = useState(false)
  // The recipient takes first messages only from members whose main photo is verified, and the
  // sender's is not (docs/photo-verification.md §5.2). Known the same two ways.
  const [refusedUnverifiedPhoto, setRefusedUnverifiedPhoto] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  // "Tell {name} a short "no" is a fine answer", on by default, remembered from the last first
  // message.
  const [rememberedShortNoWelcome, setShortNoWelcome] = useShortNoWelcome()
  // Not when an admin writes: the kind decline is not offered under their first message
  // (`isDeclineOfferedFor`), so there is no line for the switch to show and nothing to send.
  const offersShortNoSwitch = !!currentUser && isDeclineOfferedFor(currentUser.id)
  const shortNoWelcome = offersShortNoSwitch ? rememberedShortNoWelcome : undefined

  // The conversation with them, if there is one, whoever of the two closed it: a closed one opens on
  // its closed notice (and, for the member who closed it, Reopen) rather than on a composer whose
  // message the API would refuse (docs/closed-conversations.md). (`useDirectChannelIdWith`.)
  const previousDirectMessageChannel = directChannelIdWith(toUser.id)

  const previousChannelId =
    previousDirectMessageChannel !== undefined ? previousDirectMessageChannel : undefined

  const putAccent = previousChannelId !== undefined && accentIfMessaged

  const messageButtonClicked = async () => {
    if (disabled) return
    if (!currentUser) return promptSignIn()
    if (previousChannelId) router.push(`/messages/${previousChannelId}`)
    else setOpenComposeModal(true)
  }
  const editor = useTextEditor({
    key: `compose-new-message-${toUser.id}`,
    size: 'sm',
    uploadFolder: 'messages',
    max: MAX_COMMENT_LENGTH,
    placeholder: t(
      'send_message.placeholder',
      `What genuinely resonated with you in {name}'s profile? What would you like to explore together?`,
      {name: toUser.name},
    ),
    // The editor sets an inline `min-height` from nRowsMin (editor.tsx), and inline style beats the
    // class below — so nRowsMin, not `min-h-[150px]`, is what actually decides the height. Five rows
    // gives a message with a 200-character minimum somewhere to live.
    // `text-[1rem]!`: 16px to match the sent bubble and avoid iOS Safari's focus zoom (see the
    // conversation composer in pages/messages/[channelId].tsx).
    className: 'min-h-37.5 text-body!',
    nRowsMin: 5,
  })

  // Deliberately NOT focusing the editor when the modal opens for now: on mobile, focusing it pops the
  // keyboard up immediately and hides most of the modal — the header, the topic chips and the
  // guidance — before the user has had a chance to read any of it. They tap into the editor
  // themselves when they're ready to write.
  // useEffect(() => {
  //   if (openComposeModal && editor) {
  //     // Focus the editor after a short delay to ensure the modal is fully rendered
  //     setTimeout(() => {
  //       editor.commands.focus()
  //     }, 100)
  //   }
  // }, [openComposeModal, editor])

  const scrollRef = useRef<HTMLDivElement>(null)
  const editorWrapRef = useRef<HTMLDivElement>(null)

  // The panel scrolls, and the editor grows with the message — so once the content outgrows the
  // panel, every new line would push the send button (and the line being typed) below the fold.
  // Pin the scroll to the bottom whenever the editor gets taller, so what's being written stays in
  // view and the header scrolls off the top instead. Only growth triggers it: on shrink, or when
  // the user scrolls up deliberately, we leave the position alone.
  useEffect(() => {
    const wrap = editorWrapRef.current
    const scroller = scrollRef.current
    if (!wrap || !scroller) return

    let lastHeight = wrap.getBoundingClientRect().height
    const observer = new ResizeObserver(([entry]) => {
      const height = entry.contentRect.height
      if (height > lastHeight) scroller.scrollTop = scroller.scrollHeight
      lastHeight = height
    })
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [openComposeModal, firebaseUser?.emailVerified])

  const sendMessage = async () => {
    if (!editor) return
    setSubmitting(true)
    const res = await api('create-private-user-message-channel', {
      userIds: [toUser.id],
    }).catch((e) => {
      const issues = profileIncompleteIssues(e)
      // Refused before anything is sent: felt in the native apps (lib/haptics.ts). A hold or a
      // failure as an error; the rest as "not yet", each naming something the sender can change.
      const notYet =
        !!issues ||
        isVerifiedSendersOnlyError(e) ||
        isVerifiedPhotoSendersOnlyError(e) ||
        isSpaceOnlyError(e)
      if (notYet) hapticWarning()
      else hapticError()
      if (issues) setProfileIssues(issues)
      else if (isAutoBanUnderReviewError(e)) {
        setOnHold(true)
        setHoldCause(holdCauseOfError(e))
      } else if (isVerifiedSendersOnlyError(e)) setRefusedUnverified(true)
      else if (isVerifiedPhotoSendersOnlyError(e)) setRefusedUnverifiedPhoto(true)
      else if (isSpaceOnlyError(e)) setRefusedSpaceOnly(true)
      else setError(e.message)
      setSubmitting(false)
      return
    })
    if (!res) return

    linkifyUrls(editor)
    const content = editor.getJSON()
    const channelId = res.channelId
    // Optimistic: the message appears in the conversation at once, in the sender's bubble, while
    // the API runs the first-message checks behind it — the model review alone takes a few
    // seconds, and a send button that hangs for that long reads as broken. The conversation page
    // swaps the pending bubble for the stored message once the API accepts it, or shows why it was
    // refused; the recipient hears nothing until then. See `web/lib/pending-openers.ts`.
    setPendingOpener(channelId, {content, status: 'checking', shortNoWelcome, aiCheck})
    router.push(`/messages/${channelId}`)
    api('create-private-user-message', {channelId, content, shortNoWelcome})
      .then(() => {
        // Accepted, a few seconds after "Send" was pressed: felt in the native apps.
        hapticSuccess()
        setPendingOpener(channelId, {content, status: 'sent', shortNoWelcome})
      })
      .catch((e: any) => {
        // Sent back to be rewritten, or the account put on hold: the two tones of `PendingOpener`.
        if (isAutoBanUnderReviewError(e)) hapticError()
        else hapticWarning()
        setPendingOpener(channelId, {
          content,
          status: 'rejected',
          reason: e?.message ?? String(e),
          // A copy-pasted or scam-flagged opener holds the account; there is nothing to resend.
          hold: isAutoBanUnderReviewError(e),
          reviewed: isOpenerReviewRejection(e),
          issue: firstMessageIssueOfError(e) ?? undefined,
          abuse: openerAbuseOfError(e),
          shortNoWelcome,
        })
      })
  }

  const [insertedChips, setInsertedChips] = useState<string[]>([])

  const toggleChip = (label: string) => {
    if (!editor) return

    const alreadyInserted = insertedChips.includes(label)

    if (alreadyInserted) {
      // remove the token from the editor text
      const current = editor.getText()
      const cleaned = current.replace(new RegExp(`\\s?${label}`, 'gi'), '').trim()
      editor.commands.setContent(cleaned)
      setInsertedChips((prev) => prev.filter((c) => c !== label))
    } else {
      // append at cursor (or end)
      editor.chain().focus().insertContent(` ${label}`).run()
      setInsertedChips((prev) => [...prev, label])
    }
  }

  const MIN_CHARS = MIN_FIRST_MESSAGE_CHARS
  const issueText = useFirstMessageIssueText()

  // A card hands us the `card` projection — a truncated `bio_snippet`, no `bio` — and the live
  // "mention something from their profile" check below needs the whole bio, or it would refuse a
  // message about something further down than the snippet reaches. Fetched once the modal opens,
  // and only when the bio or the reply figures are missing: the profile page passes both already.
  const {data: fullProfile} = useAPIGetter(
    'get-profile',
    openComposeModal && (profile.bio === undefined || profile.reply_stats === undefined)
      ? {username: toUser.username, withReplyStats: true}
      : undefined,
  )
  // How they answer first messages, under their name in the header (docs/first-messages.md,
  // "Reply statistics"). `null` from the server means too few to show; `undefined`, not asked yet.
  const replyStats =
    profile.reply_stats !== undefined ? profile.reply_stats : fullProfile?.profile?.reply_stats
  // A profile page hands us the flag; a card does not, and gets it from the fetch above, so the
  // notice takes the editor's place a moment after the composer opens.
  const needsVerification =
    refusedUnverified ||
    !!profile.needs_verification_to_write ||
    !!fullProfile?.profile?.needs_verification_to_write
  const needsVerifiedPhoto =
    refusedUnverifiedPhoto ||
    !!profile.needs_verified_photo_to_write ||
    !!fullProfile?.profile?.needs_verified_photo_to_write
  // The same for a member who is only open to people in their space: the button is shown to every
  // reader, and this is where an outsider learns they cannot write.
  const spaceOnly =
    refusedSpaceOnly || profile.can_reach === false || fullProfile?.profile?.can_reach === false
  const bioDoc = (profile.bio ?? fullProfile?.profile?.bio) as JSONContent | null | undefined
  // The same function the API runs (`common/moderation/first-message.ts`), on the same inputs, so
  // what unlocks here is what the server accepts.
  const vocabulary = useMemo(
    () =>
      profileVocabulary({
        name: toUser.name,
        username: toUser.username,
        headline: profile.headline,
        keywords: profile.keywords,
        bioText: bioDoc ? richTextToString(bioDoc) : profile.bio_snippet,
      }),
    [toUser.name, toUser.username, profile.headline, profile.keywords, bioDoc, profile.bio_snippet],
  )

  // Subscribe to the trimmed text; the editor no longer re-renders us per keystroke (see
  // editor.tsx), and this drives the live progress bar / unlock threshold below.
  const draft =
    useEditorState({
      editor,
      selector: ({editor}) => editor?.getText().trim() ?? '',
    }) ?? ''
  // The length the rule counts: repeated characters, words and sentences once
  // (`withoutRepetition`), so the bar does not fill with filler the API would then refuse.
  const charCount = countedLength(draft)
  const longEnough = charCount >= MIN_CHARS
  // The fixed rules the API applies to the text (`firstMessageIssue`), run on every keystroke: a
  // link locks the button, with the exact reason under the bar.
  const issue = firstMessageIssue(draft)
  const blockingIssue = longEnough && issue ? issue : null
  // Advisory, not a gate: the word-matching check is too blunt to refuse a message on (a paraphrase
  // of the bio shares none of its words). The fixed rules alone unlock the button; a message that picks
  // up nothing from the profile gets a warning beside it, and the API refuses nothing for it.
  // Only shown once the button has unlocked, so it does not nag while the message is still short.
  const anchored = referencesProfile(draft, vocabulary)
  const isReady = longEnough && !issue
  const showReferenceWarning = isReady && !anchored
  const firstName = toUser.name.split(' ')[0]
  // Where the two profiles differ on what each member stated (docs/first-messages.md). From the
  // whole profile, which a card is not: the fetch above brings it when the composer was opened from
  // a card, and a profile page passes it (the only caller whose `profile` has a `bio`).
  const wholeProfile = fullProfile?.profile ?? (profile.bio !== undefined ? profile : undefined)
  const mismatches = useStatedMismatches({
    reader: 'writer',
    other: openComposeModal ? wholeProfile : undefined,
  })
  // (The amber-to-green bar that shows this now lives in `MessageLengthMeter`.)

  // Symmetric: previously this only checked `blockedByUserIds`, so after *you* blocked someone their
  // profile still offered a Message button that then 403'd from the server.
  if (isBlocked(privateUser, toUser.id)) return null

  return (
    <>
      {/* `w-fit`: Tooltip's reference element is a plain span, so in a flex column it stretched to the
          full width and armed the tooltip across all the empty space beside the button. */}
      {!windowOnly && (
        <Tooltip
          // `flex`: as a block the wrapper is a line box around the button, 1px taller than it, which
          // put this button half a pixel above the ones beside it.
          className="flex w-fit"
          text={
            tooltipText ||
            (putAccent
              ? t('send_message.follow_up', 'Follow up')
              : t('send_message.button_label', 'Message'))
          }
          noTap
        >
          {text ? (
            <Button
              // Solid fill, an envelope leading the label: the one control in Connect that should read
              // as a button at a glance. It had a tighter radius of its own (`rounded-field!`); buttons
              // are fully rounded (docs/ui-guidelines.md §3), so it takes the shared one. The `cta` glow is dropped — at this size it
              // haloed the button against the page instead of sitting on it.
              // `lg` for the height (48px) and the body-size label; it used to set its own padding
              // and came out at 50px.
              size="lg"
              className={cn('gap-2 shadow-none!', disabled && 'opacity-50 cursor-not-allowed')}
              // `cta`, not `primary`: `primary` is the *tinted secondary* pill (see button.tsx), which
              // in the dark ramp is brown-on-brown and read as disabled on the one control that is the
              // whole point of the Connect section.
              // (Since then `primary` has become the solid main-action fill, and `cta` is gone.)
              color={'primary'}
              onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                e.preventDefault()
                onPointerDown?.()
                messageButtonClicked()
              }}
              onPointerDown={onPointerDown}
              disabled={disabled}
            >
              <BiEnvelope className="size-icon-sm flex-none" />
              {text}
            </Button>
          ) : circleButton ? (
            <button
              className={cn(
                'size-icon-lg rounded-full transition-colors',
                disabled
                  ? 'bg-surface-sunken cursor-not-allowed'
                  : 'bg-surface-inverse hover:bg-accent',
              )}
              onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                e.preventDefault()
                onPointerDown?.()
                messageButtonClicked()
              }}
              onPointerDown={onPointerDown}
              disabled={disabled}
            >
              <BiEnvelope
                className={cn(
                  'm-auto size-icon text-fg-inverse drop-shadow-sm',
                  includeLabel && 'mr-2',
                )}
              />
            </button>
          ) : (
            <button
              onPointerDown={onPointerDown}
              disabled={disabled}
              onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                e.preventDefault()
                onPointerDown?.()
                messageButtonClicked()
              }}
              className={cn(
                // The `quiet` button itself, as the save and hide buttons beside it: one hairline ring,
                // `text-fg`, the same gold hover and transition (docs/ui-guidelines.md, "Controls in
                // one row share one label colour"). It was written out by hand with a border and
                // `fg-subtle`, which made it 38px and grey beside 36px ink ones.
                'relative',
                buttonClass('xs', 'quiet'),
                disabled && 'opacity-50 cursor-not-allowed',
                className,
                // Already messaged stays green on hover too.
                putAccent &&
                  'bg-success-soft ring-success text-success-fg! hover:bg-success-soft hover:ring-success',
              )}
            >
              {putAccent && (
                <span className="absolute top-1 right-1 size-2 rounded-full bg-success border-[1.5px] border-surface" />
              )}
              <BiEnvelope className={cn(size, includeLabel && 'mr-2')} />{' '}
              {includeLabel && <>{t('send_message.button_label', 'Message')}</>}
            </button>
          )}
        </Tooltip>
      )}

      {/* `min-h-0!` / `h-auto!` override the shared modal's fixed 60vh floor: this composer's content is
          short, and the forced height left roughly a third of the panel as empty canvas below the
          progress bar, which is what made it read as unfinished. */}
      {/* size="lg" (max-w-2xl) rather than the default md: this is the one modal in the app people
          actually compose long-form text in, and 200 characters minimum in a 448px column is a
          cramped place to do it. Mobile is unaffected — the panel is full-width there regardless. */}
      <Modal open={openComposeModal} setOpen={setOpenComposeModal} size="lg" className="min-h-0!">
        {/* `*:shrink-0` is load-bearing. This is a flex column, so by default a long message let
            flex compress the editor instead of overflowing the panel — and TextEditor's shell is
            `overflow-hidden`, so the compressed part was clipped with no way to scroll to it. That is
            why the top of a long message and the image/emoji toolbar became unreachable. Keeping
            children at their natural height makes the panel itself overflow, which `overflow-y-auto`
            then scrolls. */}
        <Col
          className={cn(MODAL_CLASS, '@container h-auto! max-h-[85vh] overflow-hidden pb-5 gap-0!')}
        >
          {/* Split into a scrolling region and a pinned footer.
              Everything used to live in one scrolling column, so the progress bar and the send button
              — the two things telling you whether you may send yet — drifted off the bottom as soon as
              the message got long. They are now outside the scroller entirely and cannot move.
              `min-h-0` on the scroller is load-bearing: a flex child's default `min-height: auto`
              refuses to shrink below its content, so without it the region would grow past the panel
              and push the footer out again — the same class of bug as the `*:shrink-0` note. */}
          {/* `scrollbar-subtle`: the browser's own bar was a bright stripe down the panel, drawn over
              the right edge of the topic and editor boxes.
              With a mouse (`pointer:fine`) the bar takes about 10px of width, so the scroller reaches
              12px into the panel's padding and always keeps the bar's gutter
              (`scrollbar-gutter: stable`), with 2px of its own padding: gutter plus padding is the
              12px it borrowed, and the boxes end where the progress bar and the send button do,
              whether or not there is anything to scroll. On touch the bar is drawn over the content
              and takes no width, so there the scroller is left as it was. */}
          {/* That per-pointer arithmetic is gone: a phone draws its bar over the content, where it
              ran down the right edge of the message box. Now the scroller always reaches 14px into
              the panel's padding and the content is a column of exactly the panel's inner width
              (`100cqw` of the panel, which is the `@container` above), so the bar has a strip of its
              own beside the boxes whether the device draws it over the content or gives it a gutter,
              and the boxes still end where the progress bar and the send button do. */}
          <div
            ref={scrollRef}
            className="scrollbar-subtle -mr-3.5 min-h-0 flex-1 self-stretch overflow-y-auto overflow-x-hidden"
          >
            <Col className="w-[100cqw] gap-4 *:shrink-0">
              {/* Header. Follows the Compose Modal design: portrait, an uppercase "writing to" eyebrow,
              then the serif title and a hairline. The earlier full-bleed gradient band competed with
              the content it was introducing. */}
              <Col className={'w-full'}>
                <Row className={'items-center gap-3.5 mb-6'}>
                  {/* A plain <img> loads straight from the viewer's browser, so only a photo we host. */}
                  {isOwnImageUrl(profile.pinned_url) && (
                    <img
                      src={profile.pinned_url!}
                      alt=""
                      className={'size-13 rounded-full object-cover border border-line'}
                      style={{width: 52, height: 52}}
                    />
                  )}
                  <Col className={'gap-0.5'}>
                    <span
                      className={
                        'text-accent-fg text-caption font-semibold uppercase tracking-[0.09em]'
                      }
                    >
                      {t('send_message.writing_to', 'Writing to')}
                    </span>
                    <span className={'text-fg text-body font-semibold leading-tight'}>
                      {toUser.name}
                    </span>
                    <ReplyStatsLine stats={replyStats} className="mt-0.5" />
                  </Col>
                </Row>

                {/* A row, not the h2 alone: the mark's open tooltip is a div, which a heading cannot
                  hold. The mark stands only where this message will be read by the model, which is
                  the receiver's choice (docs/first-messages.md, "The receiver's switch"). */}
                <Row className="mb-3 items-baseline justify-between gap-3">
                  <h2
                    className={
                      'font-heading text-headline font-medium leading-[1.15] text-fg mt-0! mb-0!'
                    }
                  >
                    {t('send_message.title', 'Start a meaningful conversation')}
                  </h2>
                  {aiCheck && (
                    <AiMark
                      placement="bottom-end"
                      text={t(
                        'ai_mark.first_message_composer',
                        "{name} has AI features turned on, so once this message passes the fixed rules in our code, an AI model run by a third party (Google's Gemini) reads it to catch obvious abuse, and nothing else. Only the text is sent, with nothing about you or {name}. This is for the first message only: your later messages, and {name}'s, are never sent to an AI.",
                        {name: firstName},
                      )}
                    />
                  )}
                </Row>
                <p className={'text-fg-subtle text-body leading-[1.55] max-w-[92%]'}>
                  {/* The rules, not a mood. "Take a moment to write something genuine" was gentle
                    enough to ignore, and the reports showed it being ignored. Each clause here names
                    a consequence the server actually applies. "Mostly" is the server's test too: a
                    message is held when looks are its main subject, not for one compliment, which
                    at worst is sent back with the rest of a generic message
                    (docs/first-messages.md). */}
                  {/* v4, 2026-12-29: the model review judges obvious abuse alone, so nothing holds an account for
                    looks any more, and the fixed rules send back a link. */}
                  {t(
                    'send_message.guidance.v4',
                    'Write about something {name} wrote, such as their values or prompt answers. A copy-pasted opener puts your account on hold, and a link waits until {name} has answered.',
                    {name: firstName},
                  )}
                </p>
                <div className={'h-px bg-surface-sunken mt-6'} />
              </Col>

              {/* skipEmailVerification is dev-only and cannot be enabled in a production build; the API
              still rejects unverified senders. See web/lib/dev-flags.ts. */}
              {onHold ? (
                <AccountOnHoldNotice
                  reason={'auto_rate_limit'}
                  cause={holdCause}
                  className="max-w-xl mt-2"
                />
              ) : spaceOnly ? (
                // The one sentence the profile's Connect section carried in the button's place.
                <p className="text-fg max-w-xl mt-2 text-small" data-testid="space-only-notice">
                  {t(
                    'profile.connect.space_only',
                    'This member is only open to messages from people in their space.',
                  )}
                </p>
              ) : needsVerification ? (
                // Before the sender's own profile, as on the server: a finished profile would not
                // let them write to this member either.
                <VerifiedSendersNotice name={firstName} className="max-w-xl mt-2" />
              ) : needsVerifiedPhoto ? (
                <VerifiedPhotoSendersNotice name={firstName} className="max-w-xl mt-2" />
              ) : profileIssues ? (
                <ProfileIncompleteNotice issues={profileIssues} className="max-w-xl mt-2" />
              ) : firebaseUser?.emailVerified || skipEmailVerification ? (
                <>
                  <ComposerMismatchNotice mismatches={mismatches} name={firstName} />
                  {/* Topics box: a 40% tint rather than solid canvas-100. At full strength the fill sat a
                  whole step away from the modal's canvas-50 surface and read as a separate panel. The
                  border is what defines the box; the fill only needs to hint at it. Works in both
                  themes, since canvas-100 sits on the far side of canvas-50 either way. */}
                  {!!profile.keywords?.length && (
                    <div className={'w-full bg-page/80 border border-line rounded-card p-4.5'}>
                      <p className={'text-accent-fg mb-3 text-small font-semibold'}>
                        {t('send_message.keywords_hint', `Insert some of {name}'s topics`, {
                          name: firstName,
                        })}
                      </p>
                      <div className={'flex flex-wrap gap-2'}>
                        {profile.keywords.map((k) => (
                          <TopicChip
                            key={k}
                            topic={k}
                            selected={insertedChips.includes(k)}
                            onToggle={() => toggleChip(k)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  {/* No wrapper here. TextEditor already draws its own bordered shell
                  (`border-line ... rounded-field` in editor.tsx), so adding one produced two nested
                  outlines. Restyle that single shell instead — `!` because cn just concatenates and
                  the base classes would otherwise win by stylesheet order. */}
                  {/* Plain wrapper purely so the effect above has something whose height it can observe;
                  it stretches like any flex child, so it doesn't change the layout. */}
                  <div ref={editorWrapRef} className={'w-full'}>
                    <CommentInputTextArea
                      editor={editor}
                      user={currentUser}
                      submit={sendMessage}
                      isSubmitting={!editor || submitting}
                      isDisabled={!isReady}
                      hideSubmitButton
                      submitOnEnter={false}
                      // max-h-none: let the editor grow and let the *modal* do the scrolling instead of
                      // trapping the message in a ~25vh inner scroller. That inner box made it awkward to
                      // scroll back to the top of a long message, and pushed the image/emoji toolbar —
                      // which sits below it — out of reach on shorter windows.
                      maxHeight={'max-h-none'}
                      className={
                        'rounded-card! border-[1.5px]! border-line! bg-surface/50! shadow-none! focus-within:border-accent! focus-within:ring-0!'
                      }
                    />
                  </div>
                  {/* In the scroller, under the editor, not in the pinned footer: there it cost the
                  editor about 50px of every window, which left two lines to write in at ~890px. */}
                  {offersShortNoSwitch && (
                    <ShortNoWelcomeSwitch
                      name={firstName}
                      checked={rememberedShortNoWelcome}
                      onChange={setShortNoWelcome}
                    />
                  )}
                </>
              ) : (
                <EmailVerificationPrompt t={t} className="max-w-xl" />
              )}
              {error && (
                <span
                  className={
                    'text-danger-fg bg-danger-soft border border-danger/30 rounded-field px-3 py-2 text-small mt-2'
                  }
                >
                  {error}
                </span>
              )}
            </Col>
          </div>

          {/* Pinned footer — outside the scroller, so it is visible no matter how long the message is.
            Hidden once the account is on hold: there is nothing left to send until we've reviewed it.
            Hidden too where the recipient only takes first messages from verified members, or is
            only open to people in their space. */}
          {(firebaseUser?.emailVerified || skipEmailVerification) &&
            !onHold &&
            !profileIssues &&
            !spaceOnly &&
            !needsVerification &&
            !needsVerifiedPhoto && (
              <Col className={'w-full shrink-0 gap-3.5 pt-4'}>
                {/* Progress toward the minimum length, with the count beside it. */}
                <MessageLengthMeter charCount={charCount} />

                {/* What a fixed rule found in the message, before it is sent: the same sentence
                  the API would answer, and who checks it. */}
                {blockingIssue && (
                  <div
                    data-testid="send-message-rule-issue"
                    className={
                      'text-accent-fg bg-accent-soft border border-accent/30 rounded-field px-3 py-2 text-small'
                    }
                  >
                    <p>{issueText(blockingIssue)}</p>
                    <RuleCheckNote className="mt-1" />
                  </div>
                )}

                {/* The brand amber ramp rather than Tailwind's amber-50: the ramp inverts in dark mode,
                  so the fill stays a tint of the surface and primary-700 stays legible on it. A raw
                  amber-50 fill under dark-mode ink was a cream box with near-white text. */}
                {showReferenceWarning && (
                  <p
                    data-testid="send-message-reference-warning"
                    className={
                      'text-accent-fg bg-accent-soft border border-accent/30 rounded-field px-3 py-2 text-small'
                    }
                  >
                    {t(
                      // v2: without "and our review may hold it back", untrue since the model
                      // review judges abuse alone (`OPENER_REVIEW_SCOPE`), and nothing refuses for this alone.
                      'send_message.reference_warning.v2',
                      "This doesn't seem to mention anything from {name}'s profile. Openers that could be sent to anyone tend to go unanswered.",
                      {name: firstName},
                    )}
                  </p>
                )}
                <button
                  type={'button'}
                  data-testid="send-message-submit"
                  onClick={sendMessage}
                  disabled={!isReady || submitting}
                  className={cn(
                    'w-full rounded-control px-5 py-4 text-body font-semibold transition-colors duration-(--duration-fast)',
                    isReady
                      ? 'bg-accent text-fg-inverse hover:bg-accent cursor-pointer'
                      : 'bg-surface-sunken text-fg-subtle cursor-not-allowed',
                  )}
                >
                  {isReady
                    ? t('send_message.send', 'Send message')
                    : blockingIssue
                      ? t('send_message.fix_first', 'Change the message to send it')
                      : t('send_message.unlock', 'Write {count} more characters to unlock', {
                          count: MIN_CHARS - charCount,
                        })}
                </button>
              </Col>
            )}
        </Col>
      </Modal>
    </>
  )
}
