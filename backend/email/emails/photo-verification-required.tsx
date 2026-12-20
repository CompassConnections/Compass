import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {PHOTO_VERIFICATION_PATH} from 'common/photo-verification'
import {type User} from 'common/user'
import {EmailShell, Heading, LetterButton, LetterParagraph, Muted, TextLink} from 'email/utils'
import React from 'react'
import {createT} from 'shared/locale'

import {mockUser} from './functions/mock'

interface PhotoVerificationRequiredEmailProps {
  toUser: User
  unsubscribeUrl: string
  email?: string
  locale?: string
}

/**
 * Sent once to a member a moderator asked to verify their main photo (docs/photo-verification.md
 * §5.1). It says what is on hold and what is not, what the check is, that passing it lifts the hold
 * at once, and where to write if they would rather not or if the check gets it wrong.
 */
export const PhotoVerificationRequiredEmail = ({
  toUser,
  unsubscribeUrl,
  email,
  locale,
}: PhotoVerificationRequiredEmailProps) => {
  const name = toUser.name.split(' ')[0]
  const t = createT(locale)
  const verifyUrl = `${DEPLOYED_WEB_URL}${PHOTO_VERIFICATION_PATH}`

  return (
    <EmailShell
      preview={t(
        'email.photo_verification_required.preview',
        'A selfie that takes a minute, and your account is back to normal',
      )}
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      <Heading>
        {t('email.photo_verification_required.title', 'Please verify your main photo')}
      </Heading>

      <LetterParagraph>
        {t(
          'email.photo_verification_required.what',
          'A moderator asked that the main photo of your Compass profile be verified. Until it is, you can browse and edit your profile, but not write to other members or post.',
        )}
      </LetterParagraph>
      <LetterParagraph>
        {t(
          'email.photo_verification_required.how',
          'It takes a minute: you take a live selfie, and it is compared with your main photo. As soon as it matches, the hold is lifted, without waiting for anyone. The selfie is not kept and never appears on your profile.',
        )}
      </LetterParagraph>

      <LetterButton href={verifyUrl}>
        {t('email.photo_verification_required.button', 'Verify my photos')}
      </LetterButton>

      <Muted>
        {t(
          'email.photo_verification_required.contact',
          'This check is new and it may get things wrong. If it does not work for you, or you would rather not take a selfie, reply to this email or',
        )}{' '}
        <TextLink href={`${DEPLOYED_WEB_URL}/contact`}>
          {t('email.photo_verification_required.contact_link', 'write to us')}
        </TextLink>
        {t(
          'email.photo_verification_required.contact_end',
          ': a person will look at your account.',
        )}
      </Muted>
    </EmailShell>
  )
}

PhotoVerificationRequiredEmail.PreviewProps = {
  toUser: mockUser,
  email: 'someone@gmail.com',
  unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
} as PhotoVerificationRequiredEmailProps

export default PhotoVerificationRequiredEmail
