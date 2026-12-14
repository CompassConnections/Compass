import {formatDistance} from 'common/measurement-utils'
import {type ScoringProfile} from 'common/profiles/compatibility-util'
import {type StatedMismatch, statedMismatches} from 'common/profiles/stated-mismatches'
import {useMemo} from 'react'
import {useCompatibilityFactorLabels} from 'web/components/profile/compatibility-factor-labels'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useProfile} from 'web/hooks/use-profile'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Where the two profiles of a first message differ on what each member stated
 * (docs/first-messages.md, "Where the two profiles differ"): the writer reads it in the composer
 * before writing, and the person written to reads the same list under the message. Nothing is
 * refused for it.
 */

/** Who is reading: the one writing the first message, or the one it was written to. */
type Reader = 'writer' | 'recipient'

/**
 * The mismatches as sentences for this reader. The dealbreakers are worded for both sides alike
 * ("You gave opposite answers about wanting children"), as on the profile; the age and distance
 * lines name whose range it is, and so does the gender line when it is only that trans people were
 * not included.
 */
export function useStatedMismatchLines(
  mismatches: StatedMismatch[],
  reader: Reader,
  /** The other person's first name. */
  name: string,
): string[] {
  const t = useT()
  const labels = useCompatibilityFactorLabels()
  const {measurementSystem} = useMeasurementSystem()
  return mismatches.map((m) => {
    if (m.key === 'distance') {
      // To the nearest 10, in the reader's unit, as the maximum reads on the profile: the member
      // picked "100 miles" off a list, and the distance between two cities is no sharper than that.
      const params = {
        name,
        max: formatDistance(m.max, measurementSystem, 10),
        distance: formatDistance(m.miles, measurementSystem, 10),
      }
      return reader === 'writer'
        ? t(
            'stated_mismatch.distance.writer',
            '{name} is looking for people within {max}, and you live about {distance} away',
            params,
          )
        : t(
            'stated_mismatch.distance.recipient',
            'You are looking for people within {max}, and {name} lives about {distance} away',
            params,
          )
    }
    if (m.key === 'gender') {
      // "You" is whoever is reading, so the side is turned round for the person written to.
      return labels.genderDealbreaker(
        m.transLeftOutBy && m.transGender
          ? {by: m.transLeftOutBy === reader ? 'you' : 'them', gender: m.transGender}
          : null,
      )
    }
    if (m.key !== 'age') return labels.dealbreaker[m.key]
    const {age, min, max} = m
    if (reader === 'writer') {
      return min != null && max != null
        ? t(
            'stated_mismatch.age.writer.range',
            '{name} is looking for ages {min} to {max}, and you are {age}',
            {name, min, max, age},
          )
        : min != null
          ? t(
              'stated_mismatch.age.writer.min',
              '{name} is looking for ages {min} and over, and you are {age}',
              {name, min, age},
            )
          : t(
              'stated_mismatch.age.writer.max',
              '{name} is looking for ages up to {max}, and you are {age}',
              {name, max: max ?? '', age},
            )
    }
    return min != null && max != null
      ? t(
          'stated_mismatch.age.recipient.range',
          'You are looking for ages {min} to {max}, and {name} is {age}',
          {name, min, max, age},
        )
      : min != null
        ? t(
            'stated_mismatch.age.recipient.min',
            'You are looking for ages {min} and over, and {name} is {age}',
            {name, min, age},
          )
        : t(
            'stated_mismatch.age.recipient.max',
            'You are looking for ages up to {max}, and {name} is {age}',
            {name, max: max ?? '', age},
          )
  })
}

/**
 * The mismatches between the reader's own profile and the other member's, worked out in the browser
 * from the two profiles as the reader is sent them, so a field hidden from the reader says nothing.
 *
 * `other` is the other member's whole profile when the caller already holds it; with only a
 * `username`, it is fetched (the same request the chat's profile panel makes, so it is shared).
 * A profile card will not do: it carries neither the age range nor the answer about children.
 */
export function useStatedMismatches(props: {
  reader: Reader
  other?: ScoringProfile | null
  /** Fetch the other member's profile; undefined to fetch nothing. */
  username?: string
}): StatedMismatch[] {
  const {reader, other, username} = props
  const you = useProfile()
  const {data} = useAPIGetter('get-profile', !other && username ? {username} : undefined)
  const them = other ?? data?.profile
  return useMemo(() => {
    if (!you || !them) return []
    return reader === 'writer' ? statedMismatches(you, them) : statedMismatches(them, you)
  }, [you, them, reader])
}

/** The sentences as a list, under whatever introduces them. */
export function StatedMismatchList(props: {lines: string[]; className?: string}) {
  const {lines, className} = props
  return (
    <ul className={cn('m-0 list-disc pl-5 text-small text-fg', className)}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  )
}

/**
 * In the composer of a first message, above the editor: what the writer does not meet of what this
 * member is looking for, before a word is written. Draws nothing when the profiles agree.
 */
export function ComposerMismatchNotice(props: {
  mismatches: StatedMismatch[]
  /** The first name of the member being written to. */
  name: string
  className?: string
}) {
  const {mismatches, name, className} = props
  const t = useT()
  const lines = useStatedMismatchLines(mismatches, 'writer', name)
  if (!lines.length) return null
  return (
    <div
      className={cn('w-full rounded-card border border-line bg-page/80 p-4.5', className)}
      data-testid="composer-mismatch-notice"
    >
      <p className="mb-2 text-small font-semibold text-fg">
        {t('stated_mismatch.composer.title', 'Before you write to {name}', {name})}
      </p>
      <p className="mb-2 text-small text-fg-muted">
        {t(
          'stated_mismatch.composer.intro',
          'Your profiles differ on what you are each looking for:',
        )}
      </p>
      <StatedMismatchList lines={lines} />
      <p className="mt-2 text-small text-fg-muted">
        {t(
          'stated_mismatch.composer.outro',
          'You can still write. {name} is shown the same list with your message.',
          {name},
        )}
      </p>
    </div>
  )
}
