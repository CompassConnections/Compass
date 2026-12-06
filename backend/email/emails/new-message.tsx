import {DEPLOYED_WEB_URL, DOMAIN, isAdminUserId} from 'common/envs/constants'
import {type ProfileRow} from 'common/profiles/profile'
import {type User} from 'common/user'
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

/**
 * Where the conversation is when this email goes out. `opener`: the reader has never written back
 * in this channel, so the sender is still a stranger to them and the email introduces them.
 * `ongoing`: the reader has written in this channel at least once, so the two are already talking
 * and the email only has to say that the conversation moved. Not "replied": the reader may have
 * gone quiet for weeks and this message may be the sender picking the thread back up, or the
 * sender's second message in a row — all the email knows is that it is not a first hello.
 * `decline`: the reader wrote a first message and the sender answered it with "Not for me", which
 * closed the conversation (docs/closed-conversations.md). There is nothing to reply to, so no Reply
 * button; it carries the one sentence on what a no to a first message means.
 */
export type NewMessageStage = 'opener' | 'ongoing' | 'decline'

export interface NewMessageEmailProps {
  fromUser: User
  fromUserProfile: ProfileRow
  toUser: User
  channelId: number
  stage?: NewMessageStage
  unsubscribeUrl: string
  email?: string
  locale?: string
}

export const NewMessageEmail = ({
  fromUser,
  fromUserProfile,
  toUser,
  channelId,
  stage = 'opener',
  unsubscribeUrl,
  email,
  locale,
}: NewMessageEmailProps) => {
  const isOngoing = stage === 'ongoing'
  // Keyed on the user id, like the site's AdminBadge, so no display name can earn the wording.
  const fromAdmin = isAdminUserId(fromUser.id)
  const name = toUser.name.split(' ')[0]
  const creatorName = fromUser.name
  const messagesUrl = `https://${DOMAIN}/messages/${channelId}`
  const profileUrl = `https://${DOMAIN}/${fromUser.username}`
  // Every client renders <img> reliably, none of them render a CSS-generated placeholder — so an absent
  // avatar falls back to the same placeholder the web app uses rather than to a broken image icon.
  // Only a photo we host: a mail client loads it the moment the email is opened, so one on the
  // sender's own server would hand them the reader's IP and a read receipt (see `isOwnImageUrl`).
  // `Person` applies both rules, through `avatarSrc`.
  const t = createT(locale)

  // Age and city are the two facts a reader can act on at a glance; anything more turns the row into a
  // profile page and competes with the one button this email has. Written as "32, San Francisco": the
  // handle and the middle dots it was joined with ("@james · 32 · San Francisco") are gone, since the
  // name is right above it and the row links to the profile.
  const meta = [fromUserProfile?.age, fromUserProfile?.city].filter(Boolean).join(', ')

  if (stage === 'decline') {
    const senderFirstName = creatorName.split(' ')[0]
    return (
      <EmailShell
        preview={t('email.new_message.decline.preview', '{creatorName} answered your message', {
          creatorName,
        })}
        unsubscribeUrl={unsubscribeUrl}
        email={email ?? name}
        locale={locale}
      >
        <Heading>
          {t('email.new_message.decline.message', '{creatorName} answered your message.', {
            creatorName,
          })}
        </Heading>
        {/* The same words as the notice under the conversation, so the email and the app agree. No
            Reply button: the conversation is closed, and a button would promise an answer that the
            app then refuses. */}
        <LetterParagraph>
          {t(
            'email.new_message.decline.body',
            "{name} closed the conversation, so you can't reply. A no this early is about fit between you two (shared goals and values), not about your worth. It took care to write to them, and that was worth doing.",
            {name: senderFirstName},
          )}
        </LetterParagraph>
        <LetterButton href={messagesUrl}>
          {t('email.new_message.decline.viewButton', 'Read their answer')}
        </LetterButton>
      </EmailShell>
    )
  }

  return (
    <EmailShell
      preview={
        // Same preview in both stages: "new message from" is what any stage of a conversation is.
        t('email.new_message.preview', 'New message from {creatorName}', {creatorName})
      }
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      {/* The heading is the news. It used to be the third thing on the page, under a "New message"
          badge and a "Hi {name}," headline, by which point the reader had been told twice that
          something happened and not yet what.
          "Just messaged you!" is for a first hello; once the reader has written back, the same words
          would greet every message as if it were the first one. "Sent you a new message" rather than
          "replied": the sender may be reviving a thread that went quiet, or writing twice in a row. */}
      <Heading>
        {/* An admin is named as one: on a platform for meeting people, a bare "Martin just messaged
            you!" reads as an approach, which is not what an admin's message is. */}
        {fromAdmin
          ? isOngoing
            ? t(
                'email.new_message.admin.ongoing.message',
                '{creatorName}, the admin of Compass, sent you a new message.',
                {creatorName},
              )
            : t(
                'email.new_message.admin.message',
                '{creatorName}, the admin of Compass, just messaged you!',
                {creatorName},
              )
          : isOngoing
            ? t('email.new_message.ongoing.message', '{creatorName} sent you a new message.', {
                creatorName,
              })
            : t('email.new_message.message', '{creatorName} just messaged you!', {creatorName})}
      </Heading>

      {/* The person sits straight on the page, as a photo beside a name. This used to be a bordered
          card, then a centred 96px portrait in a gold ring — a rectangle and then a halo around what
          is really just an avatar and a name. The face is the whole point either way: a face converts
          where a name does not.
          In an ongoing conversation the reader already knows who this is, and the heading has just
          named them, so the row is left out rather than shrunk: an introduction to someone you are
          already talking to is the form-letter tell. */}
      {!isOngoing && (
        <Person
          href={profileUrl}
          avatarUrl={fromUser.avatarUrl}
          name={creatorName}
          meta={meta}
          style={{margin: '4px 0 20px 0'}}
        />
      )}

      {/* The nudge asks for a reply either way: look at who wrote, then answer, even if the answer is
          no. Someone who has already replied does not need to be told; to them it reads as a form
          letter. On a `.v2` key because it says something different from the old line ("One sentence
          back is usually all it takes…"), which fr and de would otherwise keep serving.
          A sentence like the others, above the button it is about. It was a centred italic serif line
          under it, which is how a template sets a motto. */}
      {!isOngoing && (
        <LetterParagraph>
          {t(
            'email.new_message.nudge.v2',
            "We encourage you to have a look at their profile and reply. A first message deserves an answer, whether you'd like to get to know them or only want to say you're not interested.",
          )}
        </LetterParagraph>
      )}

      <LetterButton
        href={messagesUrl}
        aside={
          !isOngoing && (
            <TextLink href={profileUrl}>
              {t('email.new_message.view_profile', 'View profile')}
            </TextLink>
          )
        }
      >
        {isOngoing
          ? t('email.new_message.ongoing.viewButton', 'Continue the conversation')
          : t('email.new_message.viewButton', 'Read & reply')}
      </LetterButton>

      <Muted style={{margin: '0'}}>
        {t(
          'email.new_message.daily_limit',
          "To avoid overloading your inbox, you'll get at most one email a day per conversation, so further messages from {creatorName} today won't be emailed.",
          {creatorName},
        )}{' '}
        {/* A new key rather than a reword: the fr/de files already translate the old one as
            "the Compass app for Android", and those resolve ahead of this fallback — so
            reusing it would leave two of three languages saying Android-only. */}
        {t('email.new_message.app_prompt.v2', 'Want real-time notifications? Get the Compass app:')}{' '}
        {/* Our own /download rather than a store link. Mail is the one place where the
            device that opens it is genuinely unknowable — the same message gets read on a
            laptop and on the phone it is about.
            The address is the link text. It used to be a "Get the app" label, straight after a
            sentence ending "Get the Compass app:". */}
        <TextLink href={`${DEPLOYED_WEB_URL}/download`}>
          {`${DEPLOYED_WEB_URL}/download`.replace(/^https?:\/\/(www\.)?/, '')}
        </TextLink>
        {'.'}
      </Muted>
    </EmailShell>
  )
}

NewMessageEmail.PreviewProps = {
  fromUser: jamesUser,
  fromUserProfile: jamesProfile,
  toUser: mockUser,
  channelId: 1,
  // stage: 'ongoing',
  email: 'someone@gmail.com',
  unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
  // locale: 'fr',
} as NewMessageEmailProps

export default NewMessageEmail
