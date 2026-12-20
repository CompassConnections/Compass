import {render} from '@react-email/render'
import {defaultLocale} from 'common/constants'
import {isAdminUserId} from 'common/envs/constants'
import {debug} from 'common/logger'
import {milesToKm} from 'common/measurement-utils'
import {LocalDensity, OUTREACH_RADIUS_KM} from 'common/outreach/outreach'
import {MatchesType} from 'common/profiles/bookmarked_searches'
import {type ImpactPath, type SpaceSlug} from 'common/spaces'
import {PrivateUser, User} from 'common/user'
import {
  getNotificationDestinationsForUser,
  UNSUBSCRIBE_URL,
} from 'common/user-notification-preferences'
import EmptyRoomEmail from 'email/empty-room'
import NewSearchAlertsEmail from 'email/new-search-alerts'
import PhotoVerificationRequiredEmail from 'email/photo-verification-required'
import ShareCompassEmail, {hasNearbyCount, NEARBY_RADIUS_MILES} from 'email/share-compass'
import SpaceAddedEmail from 'email/space-added'
import UnfinishedSignupEmail from 'email/unfinished-signup'
import WelcomeEmail from 'email/welcome'
import * as admin from 'firebase-admin'
import React from 'react'
import {createT} from 'shared/locale'
import {getNearbyMemberCount, getProfile} from 'shared/profiles/supabase'
import {getOptionsIdsToLabels} from 'shared/supabase/options'
import {createUnsubscribeToken, getUnsubscribeUrlOneClick} from 'shared/unsubscribe-tokens'

import {AnswerReminderEmail} from '../answer-reminder'
import {CircleEmail, type CircleEmailKind} from '../circle'
import {NewEndorsementEmail} from '../new-endorsement'
import {NewMessageEmail, type NewMessageStage} from '../new-message'
import {ProposalCommentEmail} from '../proposal-comment'
import {sendEmail} from './send-email'

export const fromEmail = 'Compass <compass@compassmeet.com>'

// export const sendNewMatchEmail = async (
//   privateUser: PrivateUser,
//   matchedWithUser: User
// ) => {
//   const {sendToEmail, unsubscribeUrl} = getNotificationDestinationsForUser(
//     privateUser,
//     'new_match'
//   )
//   if (!privateUser.email || !sendToEmail) return
//   const profile = await getProfile(privateUser.id)
//   if (!profile) return
//
//   return await sendEmail({
//     from,
//     subject: `You have a new match!`,
//     to: privateUser.email,
//     react: (
//       <NewMatchEmail
//         onUser={profile.user}
//         email={privateUser.email}
//         matchedWithUser={matchedWithUser}
//         matchedProfile={profile}
//         unsubscribeUrl={unsubscribeUrl}
//       />
//     ),
//   })
// }

export const sendNewMessageEmail = async (
  privateUser: PrivateUser,
  fromUser: User,
  toUser: User,
  channelId: number,
  // Defaults to the opener so an older caller keeps the email it always sent.
  {stage = 'opener'}: {stage?: NewMessageStage} = {},
) => {
  const {sendToEmail, unsubscribeUrl} = getNotificationDestinationsForUser(
    privateUser,
    'new_message',
  )
  if (!privateUser.email || !sendToEmail) return

  const profile = await getProfile(fromUser.id)

  if (!profile) {
    console.error('Could not send email notification: User not found')
    return
  }

  const locale = privateUser?.locale
  const t = createT(locale)
  console.log(`Sending email to ${privateUser.email} in ${locale}`)

  // Once the reader has written back, the subject line drops the exclamation and the "sent you a
  // message" of a first hello: a message from someone they are already talking to is a different
  // event from a stranger's opener. Not "replied" — the thread may have gone quiet for weeks, or
  // the sender may be writing twice in a row.
  // An admin's subject says so before the email is opened, so it does not read as an approach.
  const creatorName = fromUser.name
  const subject =
    stage === 'decline'
      ? t('email.new_message.decline.subject', '{creatorName} answered your message', {
          creatorName,
        })
      : isAdminUserId(fromUser.id)
        ? stage === 'ongoing'
          ? t(
              'email.new_message.admin.ongoing.subject',
              'New message from {creatorName}, Compass admin',
              {creatorName},
            )
          : t(
              'email.new_message.admin.subject',
              '{creatorName}, Compass admin, sent you a message!',
              {
                creatorName,
              },
            )
        : stage === 'ongoing'
          ? t('email.new_message.ongoing.subject', 'New message from {creatorName}', {creatorName})
          : t('email.new_message.subject', '{creatorName} sent you a message!', {creatorName})

  return await sendEmail({
    from: fromEmail,
    subject,
    to: privateUser.email,
    html: await render(
      <NewMessageEmail
        fromUser={fromUser}
        fromUserProfile={profile}
        toUser={toUser}
        channelId={channelId}
        stage={stage}
        unsubscribeUrl={unsubscribeUrl}
        email={privateUser.email}
        locale={locale}
      />,
    ),
  })
}

/**
 * The one reminder about an unanswered first message (docs/waiting-answers.md). Under the member's
 * setting for new-message emails: it is about a message, and someone who turned those off has said
 * they do not want mail about their inbox. Resolves to false when nothing was sent.
 */
export const sendAnswerReminderEmail = async (
  privateUser: PrivateUser,
  fromUser: User,
  toUser: User,
  channelId: number,
  days: number,
) => {
  const {sendToEmail, unsubscribeUrl} = getNotificationDestinationsForUser(
    privateUser,
    'new_message',
  )
  if (!privateUser.email || !sendToEmail) return false

  const profile = await getProfile(fromUser.id)
  if (!profile) return false

  const locale = privateUser.locale
  const t = createT(locale)
  const sent = await sendEmail({
    from: fromEmail,
    subject: t('email.answer_reminder.subject', '{creatorName} is still waiting for an answer', {
      creatorName: fromUser.name,
    }),
    to: privateUser.email,
    html: await render(
      <AnswerReminderEmail
        fromUser={fromUser}
        fromUserProfile={profile}
        toUser={toUser}
        channelId={channelId}
        days={days}
        unsubscribeUrl={unsubscribeUrl}
        email={privateUser.email}
        locale={locale}
      />,
    ),
  })
  return !!sent
}

export const sendWelcomeEmail = async (
  toUser: User,
  privateUser: PrivateUser,
  /** `mentionSpaces: false` for a member who joined a space while signing up: they know. */
  opts: {mentionSpaces?: boolean} = {},
) => {
  if (!privateUser.email) return
  // Google and Apple sign-ins arrive with the address already verified by the provider, so asking
  // those members to "confirm your email" sends them to click a link that does nothing. Only a
  // password sign-up still has something to confirm; the template drops the step when there is no link.
  const {emailVerified} = await admin.auth().getUser(toUser.id)
  const verificationLink = emailVerified
    ? undefined
    : await admin.auth().generateEmailVerificationLink(privateUser.email)

  const locale = privateUser?.locale
  const t = createT(locale)
  console.log(`Sending welcome email to ${privateUser.email} in ${locale}`)

  const subject = t('email.welcome.subject', 'Welcome to Compass!')

  // From Martin rather than the generic `fromEmail`, and replying to him rather than to the shared
  // hello@ inbox that `sendEmail` defaults to: this email now asks the reader to hit reply and talk to
  // the founder, and that ask is only true if the reply actually lands in his inbox.
  return await sendEmail({
    from: 'Martin from Compass <martin@compassmeet.com>',
    subject,
    to: privateUser.email,
    html: await render(
      <WelcomeEmail
        toUser={toUser}
        unsubscribeUrl={UNSUBSCRIBE_URL}
        email={privateUser.email}
        verificationLink={verificationLink}
        locale={locale}
        mentionSpaces={opts.mentionSpaces}
      />,
    ),
  })
}

/**
 * Tells a member a moderator asked them to verify their main photo (docs/photo-verification.md
 * §5.1). Sent whatever their notification settings say: it is about the state of their account,
 * and it carries the only way to lift the hold without writing to us.
 */
export const sendPhotoVerificationRequiredEmail = async (
  toUser: User,
  privateUser: PrivateUser,
) => {
  if (!privateUser.email) return
  const locale = privateUser?.locale
  const t = createT(locale)
  return await sendEmail({
    from: fromEmail,
    subject: t(
      'email.photo_verification_required.subject',
      'Please verify your main photo on Compass',
    ),
    to: privateUser.email,
    html: await render(
      <PhotoVerificationRequiredEmail
        toUser={toUser}
        unsubscribeUrl={UNSUBSCRIBE_URL}
        email={privateUser.email}
        locale={locale}
      />,
    ),
  })
}

/**
 * Tells a member a moderator placed them in a space (docs/spaces.md §10): one email, from Martin,
 * since he is the one who added them and the one a reply should reach.
 */
export const sendSpaceAddedEmail = async (
  toUser: User,
  privateUser: PrivateUser,
  space: SpaceSlug,
  paths: ImpactPath[],
) => {
  if (!privateUser.email) return
  const locale = privateUser?.locale
  const t = createT(locale)
  const subject =
    space === 'vegan'
      ? t('email.space_added.vegan.subject', "You're in the new Vegan space on Compass")
      : space === 'covid-conscious'
        ? t(
            'email.space_added.covid-conscious.subject',
            "You're in the new Covid-conscious space on Compass",
          )
        : t('email.space_added.impact.subject', "You're in the new Impact space on Compass")

  return await sendEmail({
    from: 'Martin from Compass <martin@compassmeet.com>',
    subject,
    to: privateUser.email,
    html: await render(
      <SpaceAddedEmail
        toUser={toUser}
        space={space}
        paths={paths}
        unsubscribeUrl={UNSUBSCRIBE_URL}
        email={privateUser.email}
        locale={locale}
      />,
    ),
  })
}

export const sendSearchAlertsEmail = async (
  toUser: User,
  privateUser: PrivateUser,
  matches: MatchesType[],
) => {
  const {sendToEmail, unsubscribeUrl} = getNotificationDestinationsForUser(
    privateUser,
    'new_search_alerts',
  )
  const email = privateUser.email
  if (!email || !sendToEmail) return

  const locale = privateUser?.locale
  const t = createT(locale)
  console.log(`Sending email to ${privateUser.email} in ${locale}`)

  const optionIdsToLabels = await getOptionsIdsToLabels(locale)

  const subject = t('email.search_alerts.subject', 'People aligned with your values just joined')

  return await sendEmail({
    from: fromEmail,
    subject,
    to: email,
    html: await render(
      <NewSearchAlertsEmail
        toUser={toUser}
        matches={matches}
        unsubscribeUrl={unsubscribeUrl}
        email={email}
        optionIdsToLabels={optionIdsToLabels}
        locale={locale}
      />,
    ),
  })
}

export const sendNewEndorsementEmail = async (
  privateUser: PrivateUser,
  fromUser: User,
  onUser: User,
  text: string,
) => {
  const {sendToEmail, unsubscribeUrl} = getNotificationDestinationsForUser(
    privateUser,
    'new_endorsement',
  )
  if (!privateUser.email || !sendToEmail) return

  const locale = privateUser?.locale
  const t = createT(locale)
  console.log(`Sending email to ${privateUser.email} in ${locale}`)

  const subject = t('email.new_endorsement.subject', '{fromUserName} just endorsed you!', {
    fromUserName: fromUser.name,
  })

  return await sendEmail({
    from: fromEmail,
    subject,
    to: privateUser.email,
    html: await render(
      <NewEndorsementEmail
        fromUser={fromUser}
        onUser={onUser}
        endorsementText={text}
        unsubscribeUrl={unsubscribeUrl}
        email={privateUser.email}
        locale={locale}
      />,
    ),
  })
}

/**
 * The email for a circle request (to the owner) or for being added to a circle (to the member).
 *
 * These have no preference of their own: they follow the reader's global email opt-out. A request
 * can only come from someone the reader has already written to, and an addition is something the
 * reader may have asked for, so neither is unsolicited.
 */
export const sendCircleEmail = async (
  privateUser: PrivateUser,
  fromUser: User,
  toUser: User,
  kind: CircleEmailKind,
) => {
  if (!privateUser.email) return
  if (privateUser.notificationPreferences?.opt_out_all?.includes('email')) return

  const locale = privateUser?.locale
  const t = createT(locale)

  const subject =
    kind === 'requested'
      ? t('email.circle.requested.subject', '{fromUserName} asked to join your circle', {
          fromUserName: fromUser.name,
        })
      : t('email.circle.added.subject', '{fromUserName} added you to their circle', {
          fromUserName: fromUser.name,
        })

  return await sendEmail({
    from: fromEmail,
    subject,
    to: privateUser.email,
    html: await render(
      <CircleEmail
        kind={kind}
        fromUser={fromUser}
        toUser={toUser}
        unsubscribeUrl={UNSUBSCRIBE_URL}
        email={privateUser.email}
        locale={locale}
      />,
    ),
  })
}

export const sendProposalCommentEmail = async (
  privateUser: PrivateUser,
  fromUser: User,
  toUser: User,
  params: {proposalId: number; proposalTitle: string; commentText: string; stance?: string},
) => {
  const {sendToEmail, unsubscribeUrl} = getNotificationDestinationsForUser(
    privateUser,
    'comment_on_proposal',
  )
  if (!privateUser.email || !sendToEmail) return

  const locale = privateUser?.locale
  const t = createT(locale)

  const subject = t(
    'email.proposal_comment.subject',
    'New discussion on a proposal you voted on: {proposalTitle}',
    {proposalTitle: params.proposalTitle},
  )

  return await sendEmail({
    from: fromEmail,
    subject,
    to: privateUser.email,
    html: await render(
      <ProposalCommentEmail
        fromUser={fromUser}
        toUser={toUser}
        proposalId={params.proposalId}
        proposalTitle={params.proposalTitle}
        commentText={params.commentText}
        stance={params.stance}
        unsubscribeUrl={unsubscribeUrl}
        email={privateUser.email}
        locale={locale}
      />,
    ),
  })
}

/**
 * @param density Precomputed local numbers, quoted verbatim instead of the historical 200-mile count.
 *   The outreach job passes this so the figure a member is emailed is the same one the dashboard shows
 *   next to their name; called without it (the ad-hoc script path) nothing changes.
 */
export const sendShareCompassEmail = async (
  toUser: User,
  privateUser: PrivateUser,
  density?: LocalDensity,
) => {
  const notificationType = 'platform_updates'
  const {sendToEmail, unsubscribeUrl} = getNotificationDestinationsForUser(
    privateUser,
    notificationType,
  )
  const email = privateUser.email
  if (!email || !sendToEmail) {
    debug('No email or user turned off emails', toUser.username, toUser.id)
    return
  }

  const locale = privateUser?.locale
  const t = createT(locale)
  console.log(`Sending email to ${privateUser.email} in ${locale ?? defaultLocale} (${toUser.id})`)

  // Always fetched, even when `density` already carries the city and the count: the profile's
  // visibility decides whether the share buttons post the profile or Compass.
  const profile = await getProfile(toUser.id)
  const city = density ? (density.city ?? undefined) : (profile?.city ?? undefined)
  const nearbyCount = density
    ? density.count
    : profile
      ? await getNearbyMemberCount(profile, milesToKm(NEARBY_RADIUS_MILES)).catch((e) => {
          // A failed count must not block the send — fall back to the generic copy.
          debug('Failed to count nearby members', toUser.id, e)
          return undefined
        })
      : undefined

  const personalised = hasNearbyCount(nearbyCount, city)

  const subject = personalised
    ? t('email.share.preview_nearby', '{count} people near {city} are already on Compass', {
        count: String(nearbyCount),
        city: city as string,
      })
    : t('email.share.preview.v2', 'How to bring more of your people to Compass')

  const token = await createUnsubscribeToken(toUser.id, notificationType)
  const unsubscribeUrlOneClick = getUnsubscribeUrlOneClick(token)

  return await sendEmail({
    from: 'Martin from Compass <martin@compassmeet.com>',
    replyTo: 'hello@compassmeet.com',
    subject,
    to: email,
    html: await render(
      <ShareCompassEmail
        toUser={toUser}
        unsubscribeUrl={unsubscribeUrl}
        email={email}
        locale={locale}
        nearbyCount={nearbyCount}
        city={city}
        nearbyRadiusKm={density ? OUTREACH_RADIUS_KM : undefined}
        nearbyProfiles={density?.nearbyPublic}
        profileIsPublic={profile?.visibility === 'public'}
      />,
    ),
    headers: {
      'List-Unsubscribe': `<mailto:unsubscribe@compassmeet.com?subject=${token}>, <${unsubscribeUrlOneClick}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      'List-ID': 'Compass <compassmeet.com>',
    },
  })
}

/**
 * Contact #E. Sent once per member, ever — the caller claims the send through `outreach_sends` before
 * calling this, so nothing here re-checks it.
 */
export const sendEmptyRoomEmail = async (
  toUser: User,
  privateUser: PrivateUser,
  density: {count: number; city: string},
  opts?: {wasInactive?: boolean},
) => {
  const notificationType = 'platform_updates'
  const {sendToEmail, unsubscribeUrl} = getNotificationDestinationsForUser(
    privateUser,
    notificationType,
  )
  const email = privateUser.email
  if (!email || !sendToEmail) {
    debug('No email or user turned off emails', toUser.username, toUser.id)
    return
  }

  const locale = privateUser?.locale
  const t = createT(locale)

  const token = await createUnsubscribeToken(toUser.id, notificationType)
  const unsubscribeUrlOneClick = getUnsubscribeUrlOneClick(token)

  return await sendEmail({
    // From Martin rather than from Compass: it is a message admitting the product does not work for
    // them yet, and that is not a thing a platform says about itself.
    from: 'Martin from Compass <martin@compassmeet.com>',
    replyTo: 'hello@compassmeet.com',
    subject: t('email.empty_room.subject', 'The honest number for {city}', {city: density.city}),
    to: email,
    html: await render(
      <EmptyRoomEmail
        toUser={toUser}
        unsubscribeUrl={unsubscribeUrl}
        email={email}
        locale={locale}
        nearbyCount={density.count}
        city={density.city}
        wasInactive={opts?.wasInactive}
      />,
    ),
    headers: {
      'List-Unsubscribe': `<mailto:unsubscribe@compassmeet.com?subject=${token}>, <${unsubscribeUrlOneClick}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      'List-ID': 'Compass <compassmeet.com>',
    },
  })
}

/**
 * The one notice for a login that never became an account. See `UnfinishedSignupEmail` for why it
 * is plain, once, and from Compass. There is no `PrivateUser` to consult here — that row is exactly
 * what does not exist — so no preference gate: the sweep's ledger is the only thing that decides
 * whether this goes out, and it says once.
 */
export const sendUnfinishedSignupEmail = async (
  email: string,
  {createdAt, deleteUrl, locale}: {createdAt: Date; deleteUrl: string; locale?: string},
) => {
  const t = createT(locale)
  return await sendEmail({
    from: fromEmail,
    subject: t('email.unfinished_signup.subject', 'Your unfinished Compass account'),
    to: email,
    html: await render(
      <UnfinishedSignupEmail
        email={email}
        createdAt={createdAt}
        deleteUrl={deleteUrl}
        locale={locale}
      />,
    ),
  })
}
