import {Section} from '@react-email/components'
import {DOMAIN} from 'common/envs/constants'
import {FilterFields} from 'common/filters'
import {formatFilters, locationType} from 'common/filters-format'
import {MatchesType} from 'common/profiles/bookmarked_searches'
import {type User} from 'common/user'
import {
  EmailShell,
  Heading,
  LetterButton,
  LetterParagraph,
  Muted,
  Person,
  SectionTitle,
} from 'email/utils'
import React from 'react'
import {createT} from 'shared/locale'

import {mockUser} from './functions/mock'

interface NewMessageEmailProps {
  toUser: User
  matches: MatchesType[]
  unsubscribeUrl: string
  email?: string
  optionIdsToLabels?: Record<string, Record<string, string>>
  locale?: string
}

export const NewSearchAlertsEmail = ({
  toUser,
  unsubscribeUrl,
  matches,
  email,
  optionIdsToLabels = {},
  locale,
}: NewMessageEmailProps) => {
  const name = toUser.name.split(' ')[0]
  const t = createT(locale)
  const measurementSystem = locale === 'en' ? 'imperial' : 'metric'

  return (
    <EmailShell
      preview={t(
        'email.search_alerts.preview',
        'New people share your values. Reach out and connect',
      )}
      unsubscribeUrl={unsubscribeUrl}
      email={email ?? name}
      locale={locale}
    >
      {/* The heading is the subject line, and the list starts right under it. It used to be a
          "Hi {name}," headline over a paragraph saying that people had joined and that Compass is a
          gift from the community, which the note at the bottom says again. */}
      <Heading style={{margin: '0'}}>
        {t('email.search_alerts.subject', 'People aligned with your values just joined')}
      </Heading>

      {/* One group per saved search: the search as a section heading, the people as rows under it.
          It used to be a filled card wrapping filled chips — two nested surfaces for what is really a
          label and a list. Same shape the site uses for its own sections: the heading names the
          group, a hairline closes it, and the content sits on the page.
          The filters are listed as a sentence would list them, not with bullets: with commas, or
          with semicolons when a filter has several values of its own ("Woman, Other gender; Age:
          22-45"), since a comma could then be either kind of break. */}
      {(matches || []).map((match) => (
        <Section key={match.id}>
          <SectionTitle>
            {joinFilters(
              formatFilters(
                match.description.filters as Partial<FilterFields>,
                match.description.location as locationType,
                optionIdsToLabels,
                measurementSystem,
                t,
                // Spelled out for a reader who is not looking at the filter panel: "Looking for
                // someone like you" for the two-way search, "Speaking English" for a language.
                {inWords: true},
              ),
            )}
          </SectionTitle>

          {/* No pill and no border on the rows below. They used to be bordered chips inside a bordered
              card inside the sheet — three nested boundaries for a list of names. The avatar is the only
              shape a member row needs; without it the name and handle carry themselves.
              One person per line: they were inline blocks that wrapped wherever the names ran out,
              which lined nothing up. */}
          {match.matches.map((p) => (
            <Person
              key={p.username}
              href={`https://${DOMAIN}/${p.username}`}
              avatarUrl={p.avatarUrl}
              name={p.name || p.username}
              meta={`@${p.username}`}
              size={40}
              style={{margin: '0 0 12px 0'}}
            />
          ))}
        </Section>
      ))}

      <LetterParagraph style={{margin: '28px 0 16px 0'}}>
        {t(
          'email.search_alerts.callToAction',
          "If someone resonates with you, reach out! Mention a few things from their profile that caught your eye and you'll soon see if it's mutual.",
        )}
      </LetterParagraph>

      <LetterButton href={`https://${DOMAIN}/messages`} style={{margin: '4px 0 0 0'}}>
        {t('email.search_alerts.startConversation', 'Start a conversation')}
      </LetterButton>

      <Muted>
        {t(
          'email.search_alerts.communityNote',
          'Compass is built and sustained by the community: no ads, no hidden algorithms, no subscriptions. Your presence and participation make it possible.',
        )}
      </Muted>
    </EmailShell>
  )
}

const joinFilters = (entries: string[] | null) =>
  entries?.join(entries.some((e) => e.includes(',')) ? '; ' : ', ')

const matchSamples = [
  {
    id: 'ID search 1',
    description: {
      filters: {
        orderBy: 'created_time',
      },
      location: null,
    },
    matches: [
      {
        name: 'James Bond Junior',
        username: 'jamesbond',
        avatarUrl: 'https://ui-avatars.com/api/?name=JB',
      },
      {
        name: 'Lily',
        username: 'lilyrose',
      },
    ],
  },
  {
    id: 'ID search 2',
    description: {
      filters: {
        genders: ['female', 'other'],
        is_smoker: false,
        pref_gender: ['male', 'other'],
        // A retired filter, as an old saved search still carries it: it must not be shown.
        wants_kids_strength: 2,
        wants_kids_range_min: 3,
        pref_relation_styles: ['relationship'],
        pref_age_min: 22,
        pref_age_max: 45,
        orderBy: 'created_time',
      },
      location: null,
    },
    matches: [
      {
        name: 'Lily',
        username: 'lilyrose',
      },
    ],
  },
]

NewSearchAlertsEmail.PreviewProps = {
  toUser: mockUser,
  email: 'someone@gmail.com',
  unsubscribeUrl: 'https://compassmeet.com/unsubscribe',
  matches: matchSamples,
} as NewMessageEmailProps

export default NewSearchAlertsEmail
