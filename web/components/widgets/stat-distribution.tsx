import {
  EDUCATION_CHOICES,
  INVERTED_DIET_CHOICES,
  INVERTED_EDUCATION_CHOICES,
  INVERTED_GENDERS,
  INVERTED_LANGUAGE_CHOICES,
  INVERTED_MBTI_CHOICES,
  INVERTED_ORIENTATION_CHOICES,
  INVERTED_POLITICAL_CHOICES,
  INVERTED_RACE_CHOICES,
  INVERTED_RELATIONSHIP_CHOICES,
  INVERTED_RELATIONSHIP_STATUS_CHOICES,
  INVERTED_RELIGION_CHOICES,
  MBTI_TYPE_NAMES,
} from 'common/choices'
import {DemographicField, Distribution} from 'common/stats'
import {formatWholePercent} from 'common/util/format'
import {StatTitleRow} from 'web/components/widgets/stat-base-note'
import {statTitleType} from 'web/components/widgets/stat-split'
import {useLocale, useT} from 'web/lib/locale'
import type {Translate} from 'web/lib/profile/profile-details'
import {cn} from 'web/lib/util/cn'

/**
 * A single profile-field breakdown as a ranked bar list — the building block of the "Who's on Compass"
 * section of /stats. Deliberately the same bar vocabulary as `country-spread.tsx`: a member scanning the
 * page reads one distribution the same way as the next, so education, religion and languages all share a
 * form and only the labels change.
 *
 * The raw stored values (`'bachelors'`, `'veg'`, `'intj'`) are turned into human labels here rather than
 * on the wire, so the payload stays small and the label maps live next to the rest of the choice tables.
 *
 * Percentages are always of `dist.base` — the members who answered the field — not of the whole platform.
 * For a multi-select field that base is the distinct answerers, so a member who picked three diets counts
 * once in the denominator; that is why the multi-select bars can each be large yet not sum to 100%, and
 * why the subtitle says so out loud.
 */

// value → English label, per field. Missing fields (age buckets are already human-readable) fall through
// to the raw value. Same maps the search filters use, so a label never disagrees between the two places.
// The English label is the fallback; the label shown is the reader's language's, under the same
// `profile.<namespace>.<value>` key a profile uses for that answer, so a value reads the same on a
// profile and here.
const LABELS: Partial<Record<DemographicField, [namespace: string, Record<string, string>]>> = {
  gender: ['gender', INVERTED_GENDERS],
  education_level: ['education', INVERTED_EDUCATION_CHOICES],
  political_beliefs: ['political', INVERTED_POLITICAL_CHOICES],
  religion: ['religion', INVERTED_RELIGION_CHOICES],
  diet: ['diet', INVERTED_DIET_CHOICES],
  ethnicity: ['race', INVERTED_RACE_CHOICES],
  orientation: ['orientation', INVERTED_ORIENTATION_CHOICES],
  pref_relation_styles: ['relationship', INVERTED_RELATIONSHIP_CHOICES],
  relationship_status: ['relationship_status', INVERTED_RELATIONSHIP_STATUS_CHOICES],
  languages: ['language', INVERTED_LANGUAGE_CHOICES],
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// Education reads best in level order rather than by popularity — the levels are an ordinal ladder, so
// showing PhD above High school (the choices dict, reversed) is clearer than "whichever is most common
// first". Everything else keeps the count ranking the backend already sorted it into.
const EDUCATION_ORDER: string[] = Object.values(EDUCATION_CHOICES).reverse()

function orderItems(field: DemographicField, items: Distribution['items']): Distribution['items'] {
  if (field !== 'education_level') return items
  return [...items].sort(
    (a, b) => EDUCATION_ORDER.indexOf(a.value) - EDUCATION_ORDER.indexOf(b.value),
  )
}

// Exported so the home and about pages label the same raw values the same way this card does — they name a
// few of these distributions in prose, and a "Bachelor's" here against a "bachelors" there would be the
// kind of drift the shared choices maps exist to prevent.
export function labelFor(field: DemographicField, value: string, t: Translate): string {
  // MBTI reads as the four-letter code plus its archetype — "INTJ" alone is jargon; "INTJ Architect"
  // tells the reader what it means without a second lookup.
  if (field === 'mbti') {
    const code = INVERTED_MBTI_CHOICES[value] ?? value.toUpperCase()
    const name = MBTI_TYPE_NAMES[code]
    return name ? `${code} · ${t(`profile.mbti.${code}`, name)}` : code
  }
  const labels = LABELS[field]
  const english = labels?.[1][value]
  if (!labels || !english) return capitalize(value)
  return t(`profile.${labels[0]}.${value}`, english)
}

// Exported so the compact mini-charts on the home and about pages (a single field's top values, with no
// surrounding card) draw the exact same bar as this one's own rows — one bar vocabulary everywhere a count
// is shown as a fraction of a base, rather than a second one invented per page. `rank` defaults to 0
// (no fade) for callers whose bar width is already the true percentage rather than normalised to a leader,
// where the fade's job of distinguishing near-equal bars doesn't apply.
export function DistRow({
  label,
  pct,
  widthPct,
  rank = 0,
  labelClassName,
  stacked,
}: {
  label: string
  pct: number
  widthPct: number
  rank?: number
  /** Overrides the label column's width, for callers whose labels are phrases rather than values. */
  labelClassName?: string
  /** Label and figure on one line, the bar full-width beneath. For narrow columns: see below. */
  stacked?: boolean
}) {
  const {locale} = useLocale()
  // The side-by-side row gives the label a fixed column, which is right beside prose (home, about) and
  // wrong in a third-of-the-page column: there the label took 112px, the track was left about 38px wide
  // (too short to compare two bars), and anything longer than "Bachelors" was cut to "Black/African
  // ori…". Stacked, the label has the whole line and wraps instead of truncating, and the bar has the
  // whole width, so a 17% and a 25% are visibly different lengths.
  if (stacked)
    return (
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 text-small text-fg-muted">{label}</span>
          <span className="shrink-0 text-small font-semibold tabular-nums text-fg">
            {formatWholePercent(pct, locale)}
          </span>
        </div>
        {/* `accent-fg`, not `accent`: on /stats the bar is the data, not a garnish beside a sentence, and
            gold on white is 2.2:1. `accent-fg` is the deep gold in light and the gold in dark, so the
            mark clears 3:1 on the card in both themes. No fade by rank: with the full width to work
            with, length alone carries the order. */}
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
          <div
            className="h-full rounded-full bg-accent-fg transition-[width] duration-(--duration-slow) ease-out"
            style={{width: `${widthPct}%`}}
          />
        </div>
      </div>
    )

  return (
    <div className="flex items-center gap-3">
      <div
        className={cn(
          'shrink-0 truncate text-small text-fg-muted',
          labelClassName ?? 'w-24 sm:w-28',
        )}
        title={label}
      >
        {label}
      </div>
      {/* Quieter than it was: 6px rather than 8, a half-strength track, and the fill held at 75%.
          Full-strength amber on a solid `canvas-200` track made every row read as two competing bars,
          which is loud beside prose and unnecessary even on /stats — the bar only has to show a
          proportion, and it does that at any weight.

          Opacity rather than a different step on the ramp, because the ramp inverts between themes:
          primary-400 is 208 147 82 in light but 166 104 46 in dark, so stepping down would calm one
          theme and brighten the other. primary-500 is 193 127 62 in both, so alpha on the base is the
          only lever that moves each theme the same direction. */}
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-sunken/50">
        <div
          className="h-full rounded-full bg-accent/75 transition-[width] duration-(--duration-slow) ease-out"
          // The bar shortens the ranking gently down the list — the top value stays at the fill's own
          // strength and each lower row loses a little (this multiplies with the 75% above), so the
          // order reads even where two counts are close.
          style={{width: `${widthPct}%`, opacity: Math.max(0.45, 1 - rank * 0.11)}}
        />
      </div>
      <div className="w-9 shrink-0 text-right text-caption tabular-nums text-fg-muted">
        {formatWholePercent(pct, locale)}
      </div>
    </div>
  )
}

/**
 * One field's breakdown, without a surface of its own: a title, the rows, and the base when it needs
 * saying. It is a column inside a group surface on /stats (see `DemographicGroup` there), divided from
 * its neighbours by a hairline.
 *
 * It used to be a card (`DistributionCard`) with a tinted icon chip, and /stats laid ten of them out in a
 * masonry. Ten boxes with the same chip, title, bars and footnote read as a wall, and the chips carried
 * no information the title did not.
 */
export function DistributionBlock({
  field,
  title,
  dist,
  wide,
  limit,
  className,
}: {
  field: DemographicField
  /** Omitted when the surrounding group's heading already names the field; that heading then carries
   *  the base's info icon too. */
  title?: string
  dist: Distribution | undefined
  /** Show only the most common `limit` values. The percentages are still of the whole base. */
  limit?: number
  /** Lay the rows out in several columns: for a field that has a group surface to itself. */
  wide?: boolean
  className?: string
}) {
  const t = useT()
  if (!dist || !dist.items.length) return null

  // Most fields arrive count-sorted from the backend; education is re-laid into level order here.
  // Cut to the top `limit` first: the backend's order is by count, so the head of the list is the top.
  const items = orderItems(field, limit ? dist.items.slice(0, limit) : dist.items)

  // Bar widths are the percentage itself, on a track that is the whole base. They used to be relative to
  // the largest bar, from when the track was about 40px wide and a field whose top answer was 20% came
  // out as a row of stubs. On a full-width track that normalisation misleads instead: Masters at 42%,
  // White/Caucasian at 33% and English at 100% all filled their tracks, side by side. A floor of 2% keeps
  // a 1% answer visible.

  return (
    <div className={cn('flex flex-col', className)}>
      {/* The members the percentages are out of sit behind an info icon at the right of the title. */}
      {title && (
        <StatTitleRow
          as="h4"
          title={title}
          base={dist.base}
          className="mb-4"
          titleClassName={statTitleType}
        />
      )}

      {/* `gap-x-12` in the wide layout is the 24px padding on each side of a hairline in the divided
          groups, so these columns start at the same x as the ones in the groups above and below. */}
      <div className={cn('grid gap-x-12 gap-y-3', wide && 'sm:grid-cols-2 md:grid-cols-3')}>
        {items.map((it) => (
          <DistRow
            key={it.value}
            label={labelFor(field, it.value, t)}
            pct={Math.max(1, Math.round((it.count / dist.base) * 100))}
            widthPct={Math.max(2, Math.round((it.count / dist.base) * 100))}
            stacked
          />
        ))}
      </div>
    </div>
  )
}
