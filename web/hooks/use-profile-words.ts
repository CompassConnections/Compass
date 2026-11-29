import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useLocale} from 'web/lib/locale'
import {MIN_MEMBERS_SHOWN, profileWordsShown} from 'web/lib/marketing-stats'

/**
 * How many words a Compass profile runs to on average, read live from `/stats` and formatted in the
 * reader's language, for the sentences on About and How it works that carry "{words}". `undefined`
 * while loading, when the figure is missing, under its floor, or measured over fewer members than
 * the home page shows a count for: the caller then prints the sentence without the figure.
 * The same conditions as "Who you'd be joining" on the home page (`home-content.ts`).
 */
export function useProfileWords(): string | undefined {
  const {locale} = useLocale()
  const {data} = useAPIGetter('stats', {})
  if (!data || data.profiles < MIN_MEMBERS_SHOWN) return undefined
  const words = profileWordsShown(data.averageFreeTextChars)
  return words === undefined ? undefined : words.toLocaleString(locale)
}
