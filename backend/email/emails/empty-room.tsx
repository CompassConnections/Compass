import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {formatDistance, kmToMiles} from 'common/measurement-utils'
import {OUTREACH_RADIUS_KM} from 'common/outreach/outreach'
import {type User} from 'common/user'
import {UNSUBSCRIBE_URL} from 'common/user-notification-preferences'
import {EmailShell, LetterParagraph, Signature, TextLink} from 'email/utils'
import React from 'react'
import {createT} from 'shared/locale'

import {mockUser} from './functions/mock'

/**
 * Contact #E — the empty room.
 *
 * The largest group on the platform by a wide margin: far more people search, find nobody, and leave
 * than ever reply to anything. Everything else Compass sends them is beside the point, because the
 * point is that there is nobody there.
 *
 * It is also the only message that asks for something without having delivered something first. That
 * is not an exception to the rule so much as the rule read properly — what it delivers is the honest
 * account of the value *not* being there, which is the one thing nobody else will tell them. Hence no
 * feature announcements, no encouragement, and no suggestion that trying harder would work.
 *
 * The body is three things and nothing else: how many people are near them, that more people nearby
 * raises their own chances of finding who they are looking for, and the ask to pass Compass on (to
 * someone they know, on social media, or in a community online) with their link to do it.
 *
 * Design-wise it stays the plainest thing this package sends: a letter, left-aligned, with a link
 * where the others have a button. A card or a filled CTA here would dress up the one message whose
 * whole credibility rests on not being dressed up.
 */
interface EmptyRoomEmailProps {
  toUser: User
  unsubscribeUrl: string
  email?: string
  locale?: string
  /** Members within `radiusKm` of them. The number the message is built on. */
  nearbyCount: number
  city: string
  radiusKm?: number
  /** True when they were picked up for having gone quiet rather than for the count alone. */
  wasInactive?: boolean
}

export const EmptyRoomEmail = ({
  toUser,
  unsubscribeUrl,
  email,
  locale,
  nearbyCount,
  city,
  radiusKm = OUTREACH_RADIUS_KM,
  wasInactive,
}: EmptyRoomEmailProps) => {
  const name = toUser.name.split(' ')[0]
  const t = createT(locale)
  // Rounded to the nearest hundred in whichever unit is shown: the radius is 200 miles, which reads
  // as "322 km" in metric, a figure that looks measured when it is only a converted round number.
  const radius = formatDistance(kmToMiles(radiusKm), locale === 'en' ? 'imperial' : 'metric', 100)
  const referralUrl = `${DEPLOYED_WEB_URL}/?referrer=${toUser.username}`

  return (
    <EmailShell
      preview={t('email.empty_room.preview', 'The honest number for {city}', {city})}
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      <LetterParagraph>{t('email.empty_room.greeting', 'Hi {name},', {name})}</LetterParagraph>

      {wasInactive && (
        <LetterParagraph>
          {t(
            'email.empty_room.away',
            "You haven't been back in a couple of weeks, and it's probably because our community is too small.",
          )}
        </LetterParagraph>
      )}

      {/* The number is the message, and it is set like the rest of the letter. It was a larger serif
          lead; in a letter this plain, a second typeface for one sentence was the only dressed-up thing
          in it. */}
      <LetterParagraph>
        {nearbyCount === 0
          ? t(
              'email.empty_room.number_none',
              "There isn't anyone within {radius} of {city} on Compass yet.",
              {
                radius,
                city,
              },
            )
          : nearbyCount === 1
            ? t(
                'email.empty_room.number_one',
                'There is only one person within {radius} of {city} on Compass.',
                {radius, city},
              )
            : t(
                'email.empty_room.number',
                'There are only {count} people within {radius} of {city} on Compass.',
                {radius, city, count: String(nearbyCount)},
              )}{' '}
        {/* Why the number matters to the reader, said as their own gain: more people nearby is a
            better chance of finding someone, not a favour to Compass. In the same paragraph as the
            number, since it is the second half of one thought. */}
        {t(
          'email.empty_room.more_people',
          "The more people join near you, the better your chances of finding who you're looking for.",
        )}
      </LetterParagraph>

      {/* The ask, with the three places it can go, and the link to hand on right under it. The link is
          their own referral link (the one the welcome email's P.S. gives), so it can be pasted as it
          is and whoever follows it is credited to them. It used to point at /referrals, a page about
          sharing; this is the thing to share. */}
      <LetterParagraph>
        {t(
          'email.empty_room.share',
          "You can help with that! Send Compass to someone you know, or post it in an online community you're part of.",
        )}
      </LetterParagraph>
      <LetterParagraph>
        <TextLink href={referralUrl} style={{wordBreak: 'break-word'}}>
          {referralUrl.replace(/^https?:\/\//, '')}
        </TextLink>
      </LetterParagraph>

      <Signature title={t('email.empty_room.signature_title', 'Founder, Compass')} />
    </EmailShell>
  )
}

EmptyRoomEmail.PreviewProps = {
  toUser: mockUser,
  email: 'someone@gmail.com',
  unsubscribeUrl: UNSUBSCRIBE_URL,
  nearbyCount: 3,
  city: 'Groningen',
} as EmptyRoomEmailProps

export default EmptyRoomEmail
