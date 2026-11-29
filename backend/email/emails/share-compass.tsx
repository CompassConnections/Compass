import {Section} from '@react-email/components'
import {DEPLOYED_WEB_URL, ENV_CONFIG} from 'common/envs/constants'
import {formatDistance, kmToMiles} from 'common/measurement-utils'
import {
  getFacebookShareCompassUrl,
  getFacebookShareProfileUrl,
  getXShareCompassUrl,
  getXShareProfileUrl,
} from 'common/socials'
import {type User} from 'common/user'
import {UNSUBSCRIBE_URL} from 'common/user-notification-preferences'
import {EmailShell, LetterButton, LetterParagraph, Signature, TextLink} from 'email/utils'
import React from 'react'
import {createT} from 'shared/locale'

import {mockUser} from './functions/mock'

/** Radius used for the "members near you" line. Stored in miles, like every other radius here. */
export const NEARBY_RADIUS_MILES = 200

/**
 * Below this, the number reads as discouraging rather than compelling ("3 people near you"),
 * so we fall back to the generic growth copy.
 */
export const MIN_NEARBY_COUNT = 5

export const hasNearbyCount = (nearbyCount?: number, city?: string): boolean =>
  nearbyCount !== undefined && nearbyCount >= MIN_NEARBY_COUNT && !!city

interface ShareCompassEmailProps {
  toUser: User
  unsubscribeUrl: string
  email?: string
  locale?: string
  /** Members within `nearbyRadiusKm` of this user's city. Undefined when unknown. */
  nearbyCount?: number
  /** This user's city, e.g. "Brussels". Undefined when unknown. */
  city?: string
  /**
   * The radius `nearbyCount` was measured at. Defaults to the historical 200 miles; the outreach job
   * passes the much tighter `OUTREACH_RADIUS_KM` so the number here is the same one the dashboard and
   * Contact #E quote, rather than a second, friendlier figure for the same member.
   */
  nearbyRadiusKm?: number
  /**
   * A few members near them whose profile is public, rendered as plain profile links.
   * Public only, because the copy calls them that and suggests posting them outside Compass.
   *
   * This is the lowest-friction version of the ask and the one worth putting in a mass email: "I
   * joined a platform to meet someone, you should too" is a confession, "these three people are
   * interesting" is a recommendation, and only the second one gets pasted into a group chat. Profile
   * links already carry `?referrer=`, so it is credited exactly like the signup link.
   */
  nearbyProfiles?: {name: string; username: string}[]
  /**
   * Whether their profile is visible to people who are not signed in. Decides what the share buttons
   * post: the profile when it is, Compass itself when it is members-only, the same split as the
   * onboarding soft gate (`web/pages/onboarding/soft-gate.tsx`). A link to a members-only profile
   * shows an outsider a name and a sign-up wall, so "post your profile" would be a promise the link
   * cannot keep. Defaults to members-only, which is the default visibility.
   */
  profileIsPublic?: boolean
}

export const ShareCompassEmail = ({
  toUser,
  unsubscribeUrl,
  email,
  locale,
  nearbyCount,
  city,
  nearbyRadiusKm,
  nearbyProfiles,
  profileIsPublic = false,
}: ShareCompassEmailProps) => {
  const name = toUser.name.split(' ')[0]
  const t = createT(locale)

  const personalised = hasNearbyCount(nearbyCount, city)
  const radius = formatDistance(
    nearbyRadiusKm === undefined ? NEARBY_RADIUS_MILES : kmToMiles(nearbyRadiusKm),
    !locale || locale === 'en' ? 'imperial' : 'metric',
    // To the nearest hundred in the unit shown, as in the empty-room email: "300 km", not "322 km".
    100,
  )
  // Tagged so anyone who follows a link from this email is credited to the member who was sent it.
  const profileUrl = (username: string) =>
    `https://${ENV_CONFIG.domain}/${username}?referrer=${toUser.username}`
  // The link to hand on, credited the same way, and the same one the welcome email's P.S. gives.
  const referralUrl = `${DEPLOYED_WEB_URL}/?referrer=${toUser.username}`
  // What the two buttons post. Their own profile link is referrer-tagged too, as the site's share
  // panel does it (`web/components/widgets/share-profile-button.tsx`).
  const ownProfileUrl = profileUrl(toUser.username)
  // Their own profile, so the post speaks of it as theirs (`share_profile.own.text`), not as "a
  // profile worth reading".
  const xShareUrl = profileIsPublic
    ? getXShareProfileUrl(t, toUser.username, ownProfileUrl, true)
    : getXShareCompassUrl(t, referralUrl)
  const facebookShareUrl = profileIsPublic
    ? getFacebookShareProfileUrl(toUser.username, ownProfileUrl)
    : getFacebookShareCompassUrl(referralUrl)

  return (
    <EmailShell
      preview={
        personalised
          ? t('email.share.preview_nearby', '{count} people near {city} are already on Compass', {
              count: String(nearbyCount),
              city: city as string,
            })
          : t('email.share.preview.v2', 'How to bring more of your people to Compass')
      }
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      {/* A letter opens with a greeting in the size of the letter. It was a 26px serif headline, which
          made "Hi Martin," the most important thing in the message. */}
      <LetterParagraph>{t('email.share.greeting', 'Hi {name},', {name})}</LetterParagraph>

      {/* The copy below is on `.v2` keys: it was reworded against the copy rules in
          docs/ui-guidelines.md (section 5 and the anti-pattern list), and fr and de resolve ahead of
          the English fallback, so the old keys would have kept serving the old sentences. What went:
          the filler ("so much more than", "truly", "real signal", "only the beginning", "kindred
          spirits", "found their way here"), the slogan pairs ("depth over vanity metrics"), and the
          "isn't just a favour, it's an investment" turn. What stayed is one fact or one argument per
          sentence. */}

      {/* Two paragraphs: why Compass exists and how many people are near them, then why telling
          someone is in the reader's own interest. It was five, with a quoted objection ("But my
          friends aren't really my type on here…") and its answer in the middle; the answer is now
          the second half of one sentence, and the objection it replied to is not raised for them. */}
      <LetterParagraph>
        {t(
          'email.share.opening.v2',
          'I started Compass to help people find each other by shared values, against mainstream dating apps.',
        )}{' '}
        {personalised
          ? t(
              'email.share.growth_nearby.v2',
              'Right now, {count} members are within {radius} of {city}.',
              {
                count: String(nearbyCount),
                radius,
                city: city as string,
              },
            )
          : t('email.share.growth.v2', 'More than 800 people joined in its first six months.')}
      </LetterParagraph>

      {/*<Text style={paragraph}>*/}
      {/*  {t(*/}
      {/*    'email.share.growth_nearby_context',*/}
      {/*    "That's what 6 months and 700 members across the platform look like where you live. It's a real signal — and it's only the beginning.",*/}
      {/*  )}*/}
      {/*</Text>*/}

      <LetterParagraph>
        {t(
          'email.share.circle',
          "The platform will become more useful to you as more people join since they bring their own circle. One of their friends might be who you're looking for!",
        )}
      </LetterParagraph>

      {/* Two ways to share, as two sentences: a pair of buttons, and the link itself. This used to be a rule,
          a centred "How to share:" heading and two centred buttons, the second of which ("Share
          Compass") only opened the home page. A button that shares nothing is a link, so it is now
          the address to copy, tagged with the reader's username like the one in the welcome email. */}
      {/* The sentence says what gets posted, so the two labels only have to say where. */}
      <LetterParagraph>
        {profileIsPublic
          ? t('email.share.cta_post_profile', "Post your profile where you're active:")
          : t('email.share.cta_post_compass', "Post about Compass where you're active:")}
      </LetterParagraph>

      {/* Our own navy pill, like every other button here, with the destination named in words. It was
          a black 12px-corner button led by an "𝕏" glyph. Facebook is the same action through another
          door, so it is the outlined twin rather than a second filled button. */}
      <LetterButton
        href={xShareUrl}
        second={{
          href: facebookShareUrl,
          label: t('email.share.share_on_facebook', 'Share on Facebook'),
        }}
        style={{margin: '4px 0 14px 0'}}
      >
        {t('email.share.post_on_x.v2', 'Post on X')}
      </LetterButton>

      <LetterParagraph>
        {t('email.share.cta_link.v2', 'Or share your link to Compass:')}{' '}
        <TextLink href={referralUrl} style={{wordBreak: 'break-word'}}>
          {referralUrl.replace(/^https?:\/\/(www\.)?/, '')}
        </TextLink>
      </LetterParagraph>

      {!!nearbyProfiles?.length && (
        <Section style={{margin: '0 0 16px 0'}}>
          <LetterParagraph>
            {t(
              'email.share.link_profiles.v2',
              'Feel free to link a few profiles you found interesting and let people read them. If you are sharing locally, here are some public ones near you:',
            )}
          </LetterParagraph>
          {nearbyProfiles.map((p) => (
            <LetterParagraph key={p.username} style={{margin: '0 0 4px 0'}}>
              {p.name}:{' '}
              <TextLink href={profileUrl(p.username)}>compassmeet.com/{p.username}</TextLink>
            </LetterParagraph>
          ))}
        </Section>
      )}

      {/*<Muted style={{marginTop: '32px'}}>*/}
      {/*  {t(*/}
      {/*    'email.share.community_note',*/}
      {/*    "One share. One person. That's how communities like this are built — not by ads, but by people who believe in something ethical.",*/}
      {/*  )}*/}
      {/*</Muted>*/}

      <LetterParagraph>
        {t('email.share.signature_thanks', 'Thank you for being part of our community!')}
      </LetterParagraph>

      <Signature title={t('email.share.signature_title', 'Founder, Compass')} />
    </EmailShell>
  )
}

ShareCompassEmail.PreviewProps = {
  toUser: mockUser,
  email: 'someone@gmail.com',
  unsubscribeUrl: UNSUBSCRIBE_URL,
  nearbyCount: 47,
  city: 'Brussels',
  nearbyProfiles: [
    {name: 'Ada Lovelace', username: 'ada'},
    {name: 'Julien Sarr', username: 'juliensarr'},
    {name: 'Lily Rose', username: 'lilyrose'},
  ],
  profileIsPublic: true,
  // locale: 'fr',
} as ShareCompassEmailProps

export default ShareCompassEmail
