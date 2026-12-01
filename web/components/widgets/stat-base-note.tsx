import {useLocale, useT} from 'web/lib/locale'

/**
 * How many members a /stats card's percentages are out of — the same quiet line at the foot of every
 * card.
 *
 * It used to sit directly under each card's title, in two wordings ("826 shared", "of 826 who shared")
 * and two colours. That is the second thing the eye reads, and it is not what the card is about: the
 * base is a footnote that qualifies the percentages for whoever wants to check them. So it is one
 * wording, in one place, at footnote size, after the data rather than before it.
 *
 * `mt-auto` pins it to the bottom edge of the card, so in a row of cards of equal height the notes line
 * up even when the charts above them differ in height.
 *
 * `ink-600`, not the lighter `ink-500`: it has to be easy to ignore, but still legible to the reader
 * who goes looking for it, and `ink-500` fails AA as text.
 */
export function StatBaseNote({count}: {count: number}) {
  const t = useT()
  const {locale} = useLocale()
  return (
    <p className="mt-auto pt-4 text-caption leading-none tabular-nums text-fg-muted">
      {t('stats.based_on', 'Based on {count} members', {
        count: count.toLocaleString(locale),
      })}
    </p>
  )
}
