import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {type ImpactPath, SPACES, type SpaceSlug} from 'common/spaces'
import {type User} from 'common/user'
import {
  EmailShell,
  Heading,
  LetterButton,
  LetterParagraph,
  Muted,
  Signature,
  TextLink,
} from 'email/utils'
import React from 'react'
import {createT} from 'shared/locale'

import {mockUser} from './functions/mock'

interface SpaceAddedEmailProps {
  toUser: User
  space: SpaceSlug
  /** Impact: the paths the moderator picked for the member, which the email names so they can correct them. */
  paths?: ImpactPath[]
  unsubscribeUrl: string
  email?: string
  locale?: string
}

/** The paths as the sentence of the email names them: "work, giving". */
export const pathsAsText = (paths: ImpactPath[], t: ReturnType<typeof createT>) =>
  paths
    .map((path) =>
      path === 'work'
        ? t('spaces.path.work.short', 'work')
        : path === 'giving'
          ? t('spaces.path.giving.short', 'giving')
          : path === 'time'
            ? t('spaces.path.time.short', 'time')
            : t('spaces.path.preparing.short', 'preparing'),
    )
    .join(', ')

/**
 * Sent once to a member a moderator placed in a space (docs/spaces.md §10). It says what the space is,
 * that nothing else changed (everyone can still find them), and how to leave. In the first person and
 * signed by Martin, because he is the one who added them.
 */
export const SpaceAddedEmail = ({
  toUser,
  space,
  paths = [],
  unsubscribeUrl,
  email,
  locale,
}: SpaceAddedEmailProps) => {
  const name = toUser.name.split(' ')[0]
  const t = createT(locale)
  const spaceUrl = `${DEPLOYED_WEB_URL}${SPACES[space].href}`
  // Opens the settings on the "leave this space?" question: one tap from there, and never a link
  // that changes something merely by being opened (mail scanners follow links).
  const leaveUrl = `${DEPLOYED_WEB_URL}/settings?leaveSpace=${space}`
  const pathsText = pathsAsText(paths, t)

  return (
    <EmailShell
      preview={
        space === 'vegan'
          ? t('email.space_added.vegan.preview', 'A directory where every member is vegan')
          : t(
              'email.space_added.impact.preview',
              'For people who have built their life around helping others',
            )
      }
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      <Heading>
        {space === 'vegan'
          ? t('email.space_added.vegan.title', "You're in the new Vegan space")
          : t('email.space_added.impact.title', "You're in the new Impact space")}
      </Heading>

      <LetterParagraph>{t('email.space_added.greeting', 'Hi {name},', {name})}</LetterParagraph>

      {space === 'vegan' ? (
        <>
          <LetterParagraph>
            {t(
              'email.space_added.vegan.what',
              'Compass now has a Vegan space: a directory where every member is vegan. Your profile says you are, so I added you.',
            )}
          </LetterParagraph>
          <LetterParagraph>
            {t(
              'email.space_added.vegan.unchanged',
              'Nothing else has changed. Everyone on Compass can still find you and write to you, and you can still search everyone. If you would rather meet only vegans, you can choose that in your settings. If you would rather not be in the space, leaving takes one tap.',
            )}
          </LetterParagraph>
        </>
      ) : (
        <>
          <LetterParagraph>
            {pathsText
              ? t(
                  'email.space_added.impact.what',
                  'Compass now has an Impact space, for people who have built their life around helping others. From your profile, that is you, so I added you, with: {paths}. Correct me if I read it wrong.',
                  {paths: pathsText},
                )
              : t(
                  'email.space_added.impact.what_no_paths',
                  'Compass now has an Impact space, for people who have built their life around helping others. From your profile, that is you, so I added you. Correct me if I read it wrong.',
                )}
          </LetterParagraph>
          <LetterParagraph>
            {t(
              'email.space_added.impact.unchanged',
              'Nothing else has changed: everyone on Compass can still find you and write to you. You can choose to meet only people in the space, ask for the Verified badge, or leave, all from your settings.',
            )}
          </LetterParagraph>
        </>
      )}

      <LetterButton href={spaceUrl}>
        {space === 'vegan'
          ? t('email.space_added.vegan.button', 'See the Vegan space')
          : t('email.space_added.impact.button', 'See the Impact space')}
      </LetterButton>

      <Signature title={t('email.welcome.signature_title', 'Founder, Compass')} />

      <Muted>
        <TextLink href={leaveUrl}>{t('email.space_added.leave', 'Leave the space')}</TextLink>
      </Muted>
    </EmailShell>
  )
}

SpaceAddedEmail.PreviewProps = {
  toUser: mockUser,
  space: 'impact',
  paths: ['work', 'giving'],
  email: 'someone@gmail.com',
  unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
} as SpaceAddedEmailProps

export default SpaceAddedEmail
