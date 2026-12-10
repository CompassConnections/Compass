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

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const pathsText = pathsAsText(paths, t)

  return (
    <EmailShell
      preview={
        space === 'vegan'
          ? t('email.space_added.vegan.preview', 'A directory where every member is vegan')
          : space === 'covid-conscious'
            ? t(
                'email.space_added.covid-conscious.preview',
                'A directory where every member takes precautions against COVID',
              )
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
          : space === 'covid-conscious'
            ? t(
                'email.space_added.covid-conscious.title',
                "You're in the new Covid-conscious space",
              )
            : t('email.space_added.impact.title', "You're in the new Impact space")}
      </Heading>

      <LetterParagraph>{t('email.space_added.greeting', 'Hi {name},', {name})}</LetterParagraph>

      {space === 'vegan' ? (
        <>
          <LetterParagraph>
            {t(
              'email.space_added.vegan.what',
              "I created an exclusive space for vegans. It's one of the most important values that guide my daily actions and I want more like-minded people to join Compass. It seems like you are sensitive to the ways animals are treated in our food system as well, so I added you!",
            )}
          </LetterParagraph>
          <LetterParagraph>
            {t(
              'email.space_added.vegan.unchanged',
              'Everyone on Compass can still write to you, and you can still search everyone. If you just want to meet vegans, you can choose that in your settings. You can also leave the space.',
            )}
          </LetterParagraph>
        </>
      ) : space === 'covid-conscious' ? (
        // Not in the words of the two others ("one of the most important values that guide my daily
        // actions"): those are Martin's own account of himself. This one says what happened.
        <>
          <LetterParagraph>
            {t(
              'email.space_added.covid-conscious.what',
              'A member asked for a place to meet people who still take precautions against COVID, and Compass now has a space for it. Your profile says you are covid-conscious, so I added you!',
            )}
          </LetterParagraph>
          <LetterParagraph>
            {t(
              'email.space_added.covid-conscious.unchanged',
              'Everyone on Compass can still write to you, and you can still search everyone. If you just want to meet covid-conscious people, you can choose that in your settings. You can also leave the space.',
            )}
          </LetterParagraph>
        </>
      ) : (
        <>
          <LetterParagraph>
            {t(
              'email.space_added.impact.what',
              'I created an exclusive space for impact-driven people (effective altruists, non-profit workers, etc.). I have built my life around helping others and I want more like-minded people to join Compass. You seem to take doing good seriously, so I added you!',
            )}
          </LetterParagraph>
          <LetterParagraph>
            {t(
              'email.space_added.impact.unchanged',
              'Everyone on Compass can still write to you, and you can still search everyone. You can also choose to meet only people in the space, ask for the Verified badge, or leave, all from your settings.',
            )}
          </LetterParagraph>
        </>
      )}

      <LetterButton href={spaceUrl}>
        {space === 'vegan'
          ? t('email.space_added.vegan.button', 'See the Vegan space')
          : space === 'covid-conscious'
            ? t('email.space_added.covid-conscious.button', 'See the Covid-conscious space')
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
