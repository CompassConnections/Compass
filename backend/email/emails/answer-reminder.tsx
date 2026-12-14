import {isDeclineOfferedFor} from 'common/closed-conversations'
import {DOMAIN} from 'common/envs/constants'
import {type ProfileRow} from 'common/profiles/profile'
import {type User} from 'common/user'
import {DECLINE_QUERY_PARAM} from 'common/waiting-answers'
import {
  EmailShell,
  Heading,
  LetterButton,
  LetterParagraph,
  Muted,
  Person,
  TextLink,
} from 'email/utils'
import React from 'react'
import {createT} from 'shared/locale'

import {jamesProfile, jamesUser, mockUser} from './functions/mock'

export interface AnswerReminderEmailProps {
  /** Who wrote the first message. */
  fromUser: User
  fromUserProfile: ProfileRow
  /** Who it was written to, and who reads this. */
  toUser: User
  channelId: number
  /** How long the message has waited, in whole days. */
  days: number
  unsubscribeUrl: string
  email?: string
  locale?: string
}

/**
 * The one reminder about a first message left unanswered (docs/waiting-answers.md): sent once per
 * conversation, a few days in, while an answer is still likely.
 *
 * Two ways out, as under the message in the app: reply, or decline kindly. The second is a link and
 * not a second button, and it only opens the conversation with the short no ready to edit. It must
 * not send on click: mail clients follow links on their own.
 *
 * A first message from an admin is answered or left alone (`isDeclineOfferedFor`): its reminder says
 * who wrote and when, with the one button and nothing about a short no.
 */
export const AnswerReminderEmail = ({
  fromUser,
  fromUserProfile,
  toUser,
  channelId,
  days,
  unsubscribeUrl,
  email,
  locale,
}: AnswerReminderEmailProps) => {
  const t = createT(locale)
  const name = toUser.name.split(' ')[0]
  const creatorName = fromUser.name
  const firstName = creatorName.split(' ')[0]
  const messagesUrl = `https://${DOMAIN}/messages/${channelId}`
  const declineUrl = `${messagesUrl}?${DECLINE_QUERY_PARAM}=1`
  const offersDecline = isDeclineOfferedFor(fromUser.id)
  const profileUrl = `https://${DOMAIN}/${fromUser.username}`
  // As in the first-message email: the two facts a reader can act on at a glance.
  const meta = [fromUserProfile?.age, fromUserProfile?.city].filter(Boolean).join(', ')

  return (
    <EmailShell
      preview={t('email.answer_reminder.subject', '{creatorName} is still waiting for an answer', {
        creatorName,
      })}
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      <Heading>
        {t('email.answer_reminder.heading', '{creatorName} is still waiting for an answer.', {
          creatorName,
        })}
      </Heading>

      {/* The reader may not remember who this is: the first email introduced them days ago. */}
      <Person
        href={profileUrl}
        avatarUrl={fromUser.avatarUrl}
        name={creatorName}
        meta={meta}
        style={{margin: '4px 0 20px 0'}}
      />

      <LetterParagraph>
        {offersDecline
          ? t(
              'email.answer_reminder.body',
              '{name} wrote to you {days} days ago and mentioned things in your profile. A short "no" is fine: you can edit our template and close the conversation below.',
              {name: firstName, days},
            )
          : t('email.answer_reminder.body_plain', '{name} wrote to you {days} days ago.', {
              name: firstName,
              days,
            })}
      </LetterParagraph>

      <LetterButton
        href={messagesUrl}
        aside={
          offersDecline ? (
            <TextLink href={declineUrl}>
              {t('email.answer_reminder.decline', 'Decline kindly')}
            </TextLink>
          ) : undefined
        }
      >
        {t('email.new_message.viewButton', 'Read & reply')}
      </LetterButton>

      <Muted style={{margin: '0'}}>
        {t('email.answer_reminder.once', 'This is the only reminder we send about this message.')}
      </Muted>
    </EmailShell>
  )
}

AnswerReminderEmail.PreviewProps = {
  fromUser: jamesUser,
  fromUserProfile: jamesProfile,
  toUser: mockUser,
  channelId: 1,
  days: 3,
  email: 'someone@gmail.com',
  unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
  // locale: 'fr',
} as AnswerReminderEmailProps

export default AnswerReminderEmail
