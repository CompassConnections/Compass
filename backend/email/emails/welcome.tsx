import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {MIN_BIO_CHARS_TO_MESSAGE} from 'common/moderation/first-message'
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

interface WelcomeEmailProps {
  toUser: User
  unsubscribeUrl: string
  email?: string
  /** Absent when the address is already verified (Google, Apple): the confirm step is then left out. */
  verificationLink?: string
  locale?: string
  /** False for a member who joined a space while signing up: the sentence would tell them nothing. */
  mentionSpaces?: boolean
}

export const WelcomeEmail = ({
  toUser,
  unsubscribeUrl,
  email,
  verificationLink,
  locale,
  mentionSpaces = true,
}: WelcomeEmailProps) => {
  const name = toUser.name.split(' ')[0]
  const t = createT(locale)

  // Tagged with their own username, so a share made in the first hour is still credited to them — the
  // same attribution /referrals and the about-page share block already speak.
  const referralUrl = `${DEPLOYED_WEB_URL}/?referrer=${toUser.username}`

  return (
    <EmailShell
      preview={
        verificationLink
          ? t('email.welcome.preview', 'Welcome to Compass. Please confirm your email')
          : t('email.welcome.preview_verified', 'Your Compass account is ready')
      }
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      <Heading>{t('email.welcome.title', 'Welcome to Compass, {name}!', {name})}</Heading>

      <LetterParagraph>
        {/* A new key rather than a reword of `email.welcome.intro`, since fr and de resolve ahead
            of this fallback and would otherwise keep serving the old sentence. The old one described
            Compass by what it isn't ("no ads, no hidden algorithms, no subscriptions") and never
            said the one thing a new member needs on day zero: that this is a searchable directory
            and searching is the thing to go do. Same vocabulary as the home hero ("Don't Swipe.
            Search.", "No algorithm decides for you who's worth writing to") and the /about subtitle
            ("a free, public directory of people looking for depth"), so the email a member reads
            first and the page that convinced them read as one product. */}
        {t(
          'email.welcome.intro.v2',
          'Compass is a free directory to find you a life partner and close friends. Profiles are written by hand and searchable by shared values. No swiping. No ads. It’s built by volunteers like me and funded by donations.',
        )}
      </LetterParagraph>

      {/* The confirm step used to sit in a bordered card on the sheet — a box inside a box for one
          sentence and one button. The button is already the loudest thing on the page; a frame around
          it adds a boundary without adding a distinction. It was then a centred 20px serif line, a
          second headline competing with the first; it is a sentence, so it is set as one. */}
      {verificationLink && (
        <>
          <LetterParagraph>
            {t(
              'email.welcome.confirmation',
              'To finish creating your account and start exploring Compass, please confirm your email below:',
            )}
          </LetterParagraph>

          <LetterButton href={verificationLink}>
            {t('email.welcome.confirmButton', 'Confirm my email')}
          </LetterButton>
        </>
      )}

      {/*<Text*/}
      {/*  style={{*/}
      {/*    marginTop: '32px',*/}
      {/*    fontSize: '12px',*/}
      {/*    color: '#beaea2',*/}
      {/*    textAlign: 'center',*/}
      {/*    lineHeight: '1.6',*/}
      {/*  }}*/}
      {/*>*/}
      {/*  {t('email.welcome.copyLink', 'Or copy and paste this link into your browser:')} <br />*/}
      {/*  <a*/}
      {/*    href={verificationLink}*/}
      {/*    style={{*/}
      {/*      color: '#c17f3e',*/}
      {/*      textDecoration: 'none',*/}
      {/*      wordBreak: 'break-all',*/}
      {/*    }}*/}
      {/*  >*/}
      {/*    {verificationLink}*/}
      {/*  </a>*/}
      {/*</Text>*/}

      {/*<Text*/}
      {/*  style={{*/}
      {/*    marginTop: '40px',*/}
      {/*    fontSize: '13px',*/}
      {/*    color: '#8c8070',*/}
      {/*    lineHeight: '1.75',*/}
      {/*    fontStyle: 'italic',*/}
      {/*    fontFamily: "'Cormorant Garamond', serif",*/}
      {/*  }}*/}
      {/*>*/}
      {/*  {t(*/}
      {/*    'email.welcome.thanks',*/}
      {/*    'Your presence and participation are what make Compass possible. Thank you for helping us build an internet space that prioritizes depth, trust, and community over monetization.',*/}
      {/*  )}*/}
      {/*</Text>*/}

      {/* What to do once the account exists. The profile is the first thing a new member can do, and
          the bio length is the one rule they will meet first: their first message is refused until
          the bio is long enough. Told here, with the same constant the API enforces, it is a step
          they expected rather than a wall they hit. Search comes next, since nobody is pushed at
          them. Plain text, no link: "Confirm my email" stays the only button (see below). */}
      <LetterParagraph>
        {t(
          'email.welcome.profile_tip',
          "Your profile doesn't have to be right today. Start with what you want and what you won't compromise on, then rewrite it as you learn what you're looking for. You can also get inspiration from other profiles. You need about {minChars} sentences in your bio before you can write to anyone.",
          {minChars: Math.round(MIN_BIO_CHARS_TO_MESSAGE / 100)},
        )}
      </LetterParagraph>

      <LetterParagraph>
        {t(
          'email.welcome.search_tip',
          "Then search. Look for people by what matters to you. If no one fits yet, save the search and we'll email you when someone does.",
        )}
      </LetterParagraph>

      {/* The spaces, in one sentence (2026-11-29). A member who signed up from the general home page
          and never opened their profile form again had no way to learn they exist, and the members
          of a space who chose to be found only there cannot be found by them. A text link, not a
          button: "Confirm my email" stays the only button. Left out for a member who joined a
          space while signing up. */}
      {mentionSpaces && (
        <LetterParagraph>
          {t(
            'email.welcome.spaces',
            'We also have three exclusive spaces: one for vegans, one for people who dedicate their life to doing good, and one for people who still take precautions against COVID. If you fit one of them, join it! Some of its members can be found only there: ',
          )}
          <TextLink href={`${DEPLOYED_WEB_URL}/spaces`}>
            {t('email.welcome.spaces_link', 'see the spaces')}
          </TextLink>
          .
        </LetterParagraph>
      )}

      {/* The one ask this email makes, and deliberately not a share ask: on day zero the reader has
          had no experience of Compass yet, so asking them to recommend it costs credibility and
          converts badly. A reply costs them one sentence, and it is what opens the founder sequence
          (see martin/outreach/new-members.md, Contact #1). It also gives before it asks — the offer
          to hand back two or three profiles is the reciprocity turn, moved to day zero because it
          is cheap and it is the thing a new member actually wants.

          No button here on purpose: "Confirm my email" must stay the only button in this email, or
          the account never gets created and nothing else matters. (When the address is already
          verified there is no button at all, and the email is simply a letter.) */}
      <LetterParagraph>
        {t(
          'email.welcome.founder_note',
          "I'm the person who brought Compass to life. If you'd like, tell me what brought you here and who you're hoping to find. I can point you at a few people worth writing to.",
        )}
      </LetterParagraph>

      <Signature title={t('email.welcome.signature_title', 'Founder, Compass')} />

      {/* The share seed. A P.S. rather than a section, because at this moment it is a thought to
          plant, not an action to demand — the real ask comes a week later once a saved search has
          fired. Framed as the reader's own upside, the same argument as the /about closing block:
          growth is a network effect they benefit from, never a favour to us. */}
      <Muted>
        {t(
          'email.welcome.ps',
          'P.S.: If someone you know is looking for meaningful relationships, here’s your link: ',
        )}
        <TextLink href={referralUrl} style={{wordBreak: 'break-word'}}>
          {referralUrl.replace(/^https?:\/\//, '')}
        </TextLink>
      </Muted>
    </EmailShell>
  )
}

WelcomeEmail.PreviewProps = {
  toUser: mockUser,
  email: 'someone@gmail.com',
  verificationLink: 'https://compassmeet.com/confirm-email?preview',
  unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
} as WelcomeEmailProps

export default WelcomeEmail
