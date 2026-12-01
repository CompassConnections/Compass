import {formatWholePercent} from 'common/util/format'
import {StatBaseNote} from 'web/components/widgets/stat-base-note'
import {surface} from 'web/components/widgets/surface'
import {useEnterOnce} from 'web/hooks/use-enter-once'
import {useLocale} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The two "few-valued" splits on /stats — gender and age — each drawn so it can be read without a
 * legend. They replaced a pair of donuts, which were slow for three reasons: the legend was a lookup
 * (match a dot to a slice, in shades of amber that barely differ), a ring asks the eye to compare arc
 * lengths, and the ring sat in one corner of a half-empty card.
 *
 * - `StatSplitBar` (gender): one thick bar that is the whole, cut into its parts. The share is printed
 *   inside each part and the name sits directly under it, so the labels are *on* the thing they name.
 * - `StatColumns` (age): columns in age order. Age is an ordered range and what a reader wants from it
 *   is the shape — where the peak is, how fast it falls away — which a stacked bar would hide.
 *
 * Both still differ from the ranked bar lists of `DistributionCard` below them, which is the job the
 * donuts were originally given: the section should not open on a wall of identical cards.
 *
 * Because every label is direct, colour never has to carry identity here. Fills use the `cta` tokens,
 * which hold the same value in both themes, so white type inside them keeps its contrast when the
 * primary ramp inverts in dark mode.
 */

// Same curve as the world map above: quick to commit, long to settle.
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

// A part narrower than this share of the bar cannot hold its percentage (about 40px on a phone-width
// card), so the figure moves down beside the name instead.
const MIN_SHARE_FOR_INSIDE_LABEL = 0.14

export type SplitSegment = {
  label: string
  value: number
  /** Background utility for the part, e.g. `bg-cta`. */
  fillClass: string
  /** Text utility for the figure printed inside the part; must hold contrast on `fillClass`. */
  textClass: string
}

// A title and nothing else. It used to lead with a tinted icon chip, the same one on every card of the
// page; the chip said nothing the title did not, and twelve of them were texture.
function StatHeader({title}: {title: string}) {
  return <h3 className={statTitle}>{title}</h3>
}

/**
 * The title of one chart on /stats: a card (gender, age), a column of a group surface, a part of the
 * activity strip. One spec so they agree, a step under `itemTitle`, which the group headings above them
 * use. Weight 600 like every heading; `mt-0` because the global heading rule adds 1.5rem above, which
 * left each chart with twice the space over its title that it had beside it.
 */
export const statTitle = 'mb-4 mt-0 font-heading text-body font-semibold leading-snug text-fg'

export function StatSplitBar({
  title,
  base,
  segments,
}: {
  title: string
  /** How many members the shares are out of; shown as the card's footnote. Leave it out when the page
   *  already states that base for all its charts. */
  base?: number
  segments: SplitSegment[]
}) {
  const [ref, state] = useEnterOnce<HTMLDivElement>()
  const {locale} = useLocale()
  const data = segments.filter((s) => s.value > 0)
  const total = data.reduce((sum, s) => sum + s.value, 0)

  if (!total) return null

  const before = state === 'armed'
  const animate = state === 'entered'

  return (
    <div className={cn(surface, 'flex h-full flex-col p-5 sm:p-6')}>
      <StatHeader title={title} />

      {/* Centred in whatever height the neighbouring card gives the row. */}
      <div ref={ref} className="flex flex-1 flex-col justify-center">
        {/* The bar wipes in from the left as one piece — it is one whole being revealed, so the parts
            do not animate separately. */}
        <div
          className="flex h-14 gap-0.5"
          style={{
            clipPath: `inset(0 ${before ? 100 : 0}% 0 0 round 0.75rem)`,
            transition: animate ? `clip-path 900ms ${EASE}` : undefined,
          }}
        >
          {data.map((s) => {
            const share = s.value / total
            return (
              <div
                key={s.label}
                className={cn('flex min-w-1.5 items-center overflow-hidden pl-3', s.fillClass)}
                style={{flex: `${s.value} 1 0%`}}
              >
                {share >= MIN_SHARE_FOR_INSIDE_LABEL && (
                  <span
                    className={cn(
                      'text-lead font-semibold leading-none tabular-nums sm:text-title/8',
                      s.textClass,
                    )}
                  >
                    {formatWholePercent(Math.round(share * 100), locale)}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {/* Names under their parts. Each column starts as wide as its part, so a name begins at its
            part's left edge — but never shrinks below its own text, so a 4% sliver still gets a readable
            label rather than a clipped one. The room a sliver's label needs is taken from the column just
            before it (hence that column's huge shrink factor), not from all of them in proportion: that
            way only the sliver's own label is displaced, and every other name stays under its part. Only
            if that neighbour runs out of room too does the shortfall spread further left. A small last
            part hugs the right edge. */}
        <div
          className="mt-2.5 flex gap-0.5"
          style={{
            opacity: before ? 0 : 1,
            transition: animate ? `opacity 500ms ${EASE} 350ms` : undefined,
          }}
        >
          {data.map((s, i) => {
            const share = s.value / total
            const inside = share >= MIN_SHARE_FOR_INSIDE_LABEL
            const hugRight = i > 0 && i === data.length - 1 && share < 0.2
            const next = data[i + 1]
            const yieldsToNext = !!next && next.value / total < MIN_SHARE_FOR_INSIDE_LABEL
            return (
              <div
                key={s.label}
                className={cn('whitespace-nowrap', hugRight ? 'pl-3 text-right' : 'pr-3')}
                style={{
                  flex: `0 ${yieldsToNext ? 1000 : 1} ${share * 100}%`,
                  minWidth: 'max-content',
                }}
              >
                <div className="text-small leading-tight text-fg-muted">
                  {s.label}
                  {!inside && (
                    <span className="ml-1.5 font-semibold tabular-nums text-fg">
                      {formatWholePercent(Math.round(share * 100), locale)}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {base !== undefined && <StatBaseNote count={base} />}
    </div>
  )
}

export type StatColumn = {label: string; value: number}

// Room kept above the tallest column for its figure, so the figure never leaves the plot.
const FIGURE_ROOM_PX = 30

export function StatColumns({
  title,
  base,
  columns,
}: {
  title: string
  /** How many members the shares are out of; shown as the card's footnote. Leave it out when the page
   *  already states that base for all its charts. */
  base?: number
  /** In the order they should read, left to right. Empty buckets are kept: the axis is ordinal. */
  columns: StatColumn[]
}) {
  const [ref, state] = useEnterOnce<HTMLDivElement>()
  const {locale} = useLocale()
  const total = columns.reduce((sum, c) => sum + c.value, 0)
  const max = Math.max(0, ...columns.map((c) => c.value))

  if (!total) return null

  const before = state === 'armed'
  const animate = state === 'entered'

  return (
    <div className={cn(surface, 'flex h-full flex-col p-5 sm:p-6')}>
      <StatHeader title={title} />

      {/* At least `h-40`, and taller when the card is stretched to match a neighbour (beside the map on
          /stats), so the slack goes into the plot rather than under it. */}
      <div
        ref={ref}
        className="flex min-h-40 flex-1 items-stretch gap-2 border-b border-line sm:gap-3"
      >
        {columns.map((c, i) => {
          const delay = i * 80
          return (
            <div key={c.label} className="flex min-w-0 flex-1 flex-col justify-end">
              <span
                className="mb-1.5 text-center text-body font-semibold leading-none tabular-nums text-fg sm:text-lead/7"
                style={{
                  opacity: before ? 0 : 1,
                  transition: animate ? `opacity 400ms ${EASE} ${delay + 300}ms` : undefined,
                }}
              >
                {formatWholePercent(Math.round((c.value / total) * 100), locale)}
              </span>
              {/* Every column at the same strength: height and the figure above already say which is
                  the peak. The others used to step back to 40%, which put them near 2:1 against the
                  card in both themes, under the 3:1 a mark that carries meaning needs.

                  `accent-fg`, the same fill as the bar lists below: one colour for every
                  single-series mark on the page. It was `primary`, which is navy in light (so the
                  quieter columns came out slate grey, unrelated to anything else here) and white in
                  dark (so the peak was a white slab). */}
              <div
                className="min-h-0.5 origin-bottom rounded-t-field bg-accent-fg"
                style={{
                  height: `calc((100% - ${FIGURE_ROOM_PX}px) * ${c.value / max})`,
                  transform: before ? 'scaleY(0)' : 'scaleY(1)',
                  transition: animate ? `transform 700ms ${EASE} ${delay}ms` : undefined,
                }}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3">
        {columns.map((c) => (
          <div key={c.label} className="min-w-0 flex-1 text-center text-small text-fg-muted">
            {c.label}
          </div>
        ))}
      </div>

      {base !== undefined && <StatBaseNote count={base} />}
    </div>
  )
}
