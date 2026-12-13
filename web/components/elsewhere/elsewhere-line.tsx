import {elsewhereHref} from 'common/elsewhere'
import {type SpaceSlug} from 'common/spaces'
import Link from 'next/link'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

/**
 * The way to `/elsewhere` (docs/elsewhere.md), under a search that found nobody or only a handful
 * of people: the one moment "other places to meet people" is help and not an admission.
 *
 * The last line of the block, after the filters to drop and the alert: those may still find someone
 * on Compass, and this is for when they have not. A quiet line with one underlined link, not a
 * button: the block already has its filled button.
 *
 * Shown to a signed-in member only, as the page is. In a space it leads to that space's own
 * category, and a space with no category shows no line (`elsewhereHref`).
 */
export function ElsewhereLine(props: {space?: SpaceSlug; className?: string}) {
  const {space, className} = props
  const t = useT()
  const user = useUser()
  const href = elsewhereHref(space)
  if (!user || !href) return null

  return (
    // `max-w-md`: at `max-w-sm` the French link broke with room to spare and left "des gens" alone
    // on a second line. No `text-balance`: with the link moving down whole (below), balancing the
    // two rows pulled "small." down with it and cut the first sentence in two.
    <p className={cn('max-w-md text-small text-fg-muted', className)} data-testid="elsewhere-line">
      {t('elsewhere.line.text', 'Compass is still small.')}{' '}
      <Link
        href={href}
        onClick={() => track('elsewhere line click', {space: space ?? 'general'})}
        // `inline-block`: on a phone the line takes two rows, and the link then moves to the second
        // one whole. Inline, it broke after its first word ("See / other places to meet people") and
        // its focus ring was drawn as two open boxes, one per row.
        className="inline-block rounded-detail text-fg underline decoration-fg-subtle/60 underline-offset-4 transition-colors hover:decoration-fg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus"
      >
        {t('elsewhere.line.link', 'See other places to meet people')}
      </Link>
    </p>
  )
}
