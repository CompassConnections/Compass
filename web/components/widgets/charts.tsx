import {ArrowTrendingUpIcon} from '@heroicons/react/24/outline'
import {type Stats} from 'common/stats'
import {useEffect, useMemo, useRef, useState} from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {api} from 'web/lib/api'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function cumulativeFromCounts(counts: Record<string, number>, sortedDates: string[]) {
  const out: Record<string, number> = {}
  let prev = 0
  for (const d of sortedDates) {
    prev += counts[d] || 0
    out[d] = prev
  }
  return out
}

function toISODate(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
    .toISOString()
    .split('T')[0]
}

function addDays(d: Date, days: number) {
  const nd = new Date(d)
  nd.setUTCDate(nd.getUTCDate() + days)
  return nd
}

function buildDailyRange(startStr: string, endStr: string) {
  const out: string[] = []
  const start = new Date(startStr + 'T00:00:00.000Z')
  const end = new Date(endStr + 'T00:00:00.000Z')
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(toISODate(d))
  return out
}

function formatDate(ts: number, locale: string) {
  return new Date(ts).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: '2-digit',
  })
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function CustomTooltip({active, payload, label, locale}: any) {
  if (!active || !payload?.length) return null

  const date = payload[0]?.payload?.date
    ? new Date(payload[0].payload.date).toLocaleDateString(locale, {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : formatDate(label, locale)

  return (
    <div
      style={{
        background: 'var(--color-surface)', // canvas-50
        border: '1.5px solid var(--color-line)', // canvas-200
        borderRadius: '12px',
        padding: '12px 16px',
        boxShadow: 'var(--shadow-overlay)',
      }}
    >
      <p
        style={{
          fontSize: '11px',
          fontWeight: 700,
          color: 'var(--color-fg-subtle)',
          marginBottom: '8px',
          textTransform: 'uppercase',
          letterSpacing: '0.8px',
        }}
      >
        {date}
      </p>
      {payload.map((entry: any) => (
        <div
          key={entry.dataKey}
          style={{display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px'}}
        >
          <div
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: entry.color,
              flexShrink: 0,
            }}
          />
          <span style={{fontSize: '12px', color: 'var(--color-fg-subtle)', fontWeight: 500}}>
            {entry.name}
          </span>
          <span
            style={{
              fontSize: '14px',
              fontWeight: 800,
              color: 'var(--color-fg)',
              marginLeft: 'auto',
              paddingLeft: '12px',
            }}
          >
            {entry.value.toLocaleString(locale)}
          </span>
        </div>
      ))}
    </div>
  )
}

// ─── Custom Legend ────────────────────────────────────────────────────────────

function CustomLegend({payload}: any) {
  return (
    <div style={{display: 'flex', justifyContent: 'center', gap: '24px', marginTop: '8px'}}>
      {payload?.map((entry: any) => (
        <div key={entry.value} style={{display: 'flex', alignItems: 'center', gap: '7px'}}>
          <div
            style={{
              width: '24px',
              height: '3px',
              background: entry.color,
              borderRadius: '2px',
              ...(entry.payload?.strokeDasharray
                ? {
                    backgroundImage: `repeating-linear-gradient(90deg, ${entry.color} 0, ${entry.color} 4px, transparent 4px, transparent 7px)`,
                    background: 'none',
                  }
                : {}),
            }}
          />
          <span style={{fontSize: '12px', fontWeight: 600, color: 'var(--color-fg-muted)'}}>
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  )
}

// ─── Chart ────────────────────────────────────────────────────────────────────

/**
 * A stripped-down version of the growth curve for the about page (A3 in docs/marketing-visuals.md).
 *
 * Lives here rather than under components/about/ so it shares this file's date helpers — the shape of
 * the data is the same, only the presentation differs.
 *
 * Deliberately not the chart above. That one is an instrument: two series, axes, grid, tooltip, for
 * someone who came to /stats to read numbers. This one is a single claim on a page someone is
 * skimming, so it is one line, no axes, no tooltip, with the endpoints labelled in real HTML instead
 * of recharts ticks — which also sidesteps the hardcoded light-theme tick colours above.
 *
 * The number is queried live, never hardcoded. A count that quietly goes stale on a page arguing for
 * transparency is the one failure mode worth engineering against, and it is also why this renders
 * nothing at all rather than a placeholder when the query comes back empty.
 *
 * Data comes from the cached /stats endpoint (`Stats.memberGrowth`) as daily totals — the browser only
 * rolls those up into the cumulative curve. This used to pull one row per profile straight from
 * PostgREST, which grew linearly and forced max-rows to sit above the member count; the aggregate keeps
 * the payload flat (one row per day) regardless of how many members join.
 */
// How long the line takes to draw itself in on reveal. Reused as the delay before the endpoint dot
// fades in, so the dot lands exactly when the line reaches it rather than floating ahead of it.
const GROWTH_DRAW_MS = 1400

export function MemberGrowth({
  className,
  plotClassName = 'h-30 sm:h-35',
}: {
  /** Applied to the figure — call sites cap the width here. */
  className?: string
  /** Height of the plot box. Paired with a width cap, this is what sets the figure's aspect ratio. */
  plotClassName?: string
} = {}) {
  const t = useT()
  const {locale} = useLocale()
  const [data, setData] = useState<{dateTs: number; members: number}[]>([])
  const [failed, setFailed] = useState(false)
  // 'hidden' → <Area> not mounted; 'drawing' → recharts animates it in; 'done' → static, endpoint dot
  // shown. Driven by an IntersectionObserver so the curve grows when the reader scrolls to it.
  const [phase, setPhase] = useState<'hidden' | 'drawing' | 'done'>('hidden')
  const figureRef = useRef<HTMLElement>(null)

  useEffect(() => {
    async function load() {
      try {
        const {memberGrowth} = await api('stats', {})
        if (!memberGrowth?.length) return setFailed(true)

        // The endpoint already returns one row per day, oldest first — no per-profile rolling needed.
        const counts = Object.fromEntries(memberGrowth.map((d) => [d.day, d.total]))
        const days = memberGrowth.map((d) => d.day)
        const range = buildDailyRange(days[0], days[days.length - 1])
        const cumulative = cumulativeFromCounts(counts, range)

        setData(
          range.map((date) => ({
            dateTs: new Date(date + 'T00:00:00.000Z').getTime(),
            members: cumulative[date] || 0,
          })),
        )
      } catch {
        setFailed(true)
      }
    }
    void load()
  }, [])

  // Draw the curve on reveal, not on data load — a line "growing" only reads as growth if the reader
  // watches it happen. Re-armed when the data arrives (the figure, and so the ref, only mounts then).
  // Reduced-motion visitors skip the draw and get the final curve immediately.
  useEffect(() => {
    const el = figureRef.current
    if (!el || phase !== 'hidden') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPhase('done')
      return
    }
    // Hold off until the whole figure frame — plot plus its margin — has scrolled into view, not the
    // instant its top edge appears: the reader is still on the copy above it, and a curve that grows
    // off-screen isn't watched. threshold: 1 fires only once the entire element is within the viewport.
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.intersectionRatio >= 1)) {
          obs.disconnect()
          setPhase('drawing')
          window.setTimeout(() => setPhase('done'), GROWTH_DRAW_MS)
        }
      },
      {threshold: 1},
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [data.length, phase])

  // Render nothing rather than a zero or a spinner: this is supporting evidence on a page that reads
  // fine without it, and an empty chart frame claims more than it shows.
  if (failed || !data.length) return null

  const total = data[data.length - 1].members
  const monthYear = (ts: number) =>
    new Date(ts).toLocaleDateString(locale, {month: 'short', year: 'numeric'})

  // Trailing-30-day growth, shown as a momentum badge beside the total. Read from the real series (never
  // hardcoded), and rendered only when positive — a flat or empty period simply omits it rather than
  // showing "+0", the same "say nothing rather than something weak" rule the rest of the page follows.
  const lastIndex = data.length - 1
  const recent = total - data[Math.max(0, lastIndex - 30)].members

  return (
    <figure
      ref={figureRef}
      className={cn('bg-surface border-[1.5px] border-line rounded-card p-5 sm:p-7', className)}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 -mb-5 sm:-mb-10">
        <div className="flex items-baseline gap-2">
          <span className="text-headline font-bold text-fg">{total.toLocaleString(locale)}</span>
          <span className="text-small text-fg-muted">
            {t('about.growth.label', 'members and counting')}
          </span>
        </div>
        {recent > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-caption font-semibold text-accent-fg ring-1 ring-accent/30">
            <ArrowTrendingUpIcon className="size-icon-xs" strokeWidth={2.2} />
            {t('about.growth.recent', '+{count} this month', {count: recent})}
          </span>
        )}
      </div>

      <div className={cn('-mx-1', plotClassName)}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{top: 8, right: 8, bottom: 0, left: 4}}>
            <defs>
              <linearGradient id="gradGrowth" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.24} />
                <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            {/* Mounted only once in view, so recharts draws it in from the left on reveal. Held out
                entirely while 'hidden' rather than rendered invisibly — that keeps the animation from
                firing off-screen before the reader ever sees it. */}
            {phase !== 'hidden' && (
              <Area
                type="monotone"
                dataKey="members"
                stroke="var(--color-accent)"
                strokeWidth={2.5}
                strokeLinecap="round"
                fill="url(#gradGrowth)"
                isAnimationActive={phase === 'drawing'}
                animationDuration={GROWTH_DRAW_MS}
                animationEasing="ease-out"
                activeDot={false}
                // A marker on the last point only: the current value, haloed so the line reads as "still
                // climbing, you are here". Amber-on-amber, so it needs no theme-dependent ring colour.
                // Faded in only once the draw completes ('done'), so it never sits ahead of the line.
                dot={(props: any) => {
                  const {cx, cy, index} = props
                  if (index !== lastIndex || cx == null || cy == null)
                    return <g key={`d-${index}`} />
                  return (
                    <g
                      key="end"
                      style={{
                        opacity: phase === 'done' ? 1 : 0,
                        transition: 'opacity 300ms ease-out',
                      }}
                    >
                      <circle cx={cx} cy={cy} r={8} fill="var(--color-accent)" opacity={0.16} />
                      <circle cx={cx} cy={cy} r={3.5} fill="var(--color-accent)" />
                    </g>
                  )
                }}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Endpoints as text rather than an axis: two labels are all this needs, and they inherit the
          theme tokens instead of recharts' hardcoded tick colours. */}
      <figcaption className="flex justify-between text-caption text-fg-subtle mt-1">
        <span>{monthYear(data[0].dateTs)}</span>
        <span>{t('about.growth.today', 'Today')}</span>
      </figcaption>
    </figure>
  )
}

/**
 * The /stats growth chart. Takes the daily rows from the page's own /stats response rather than
 * fetching them again: it used to make a second call for a payload the page already held, and drew a
 * loading shimmer while the numbers above it were already on screen.
 */
export default function ChartMembers({memberGrowth}: {memberGrowth: Stats['memberGrowth']}) {
  const [chartHeight, setChartHeight] = useState(380)
  const t = useT()
  const {locale} = useLocale()

  useEffect(() => {
    function applyHeight() {
      setChartHeight(window.innerWidth < 420 ? 280 : 380)
    }
    applyHeight()
    window.addEventListener('resize', applyHeight)
    return () => window.removeEventListener('resize', applyHeight)
  }, [])

  const data = useMemo(() => {
    if (!memberGrowth?.length) return []

    const countsAll = Object.fromEntries(memberGrowth.map((d) => [d.day, d.total]))
    const countsCompleted = Object.fromEntries(memberGrowth.map((d) => [d.day, d.completed]))

    const days = memberGrowth.map((d) => d.day)
    const dates = buildDailyRange(days[0], days[days.length - 1])
    const cumAll = cumulativeFromCounts(countsAll, dates)
    const cumCompleted = cumulativeFromCounts(countsCompleted, dates)

    return dates.map((date) => ({
      date,
      dateTs: new Date(date + 'T00:00:00.000Z').getTime(),
      profilesCreations: cumAll[date] || 0,
      profilesCompletedCreations: cumCompleted[date] || 0,
    }))
  }, [memberGrowth])

  if (!data.length) return null

  // Colors from palette. The second series is a warm neutral taupe rather than a second loud hue —
  // "With a complete profile" is a subset of "Total", so it reads as a quieter companion line, not a
  // rival category. It counts the profiles the search lists (a bio of 500 characters or a headline).
  // `accent-fg` rather than `accent`: the gold is 2.2:1 on a white card, too faint for the line that is
  // the subject of the chart, and `accent-fg` is the colour of every other mark on /stats.
  const AMBER = 'var(--color-accent-fg)' // primary-500
  const NEUTRAL = 'var(--color-fg-muted)' // warm taupe (ink-600-ish), replaces the old green

  return (
    <div>
      <ResponsiveContainer width="100%" height={chartHeight}>
        <AreaChart data={data} margin={{top: 16, right: 16, bottom: 8, left: -8}}>
          {/* Gradient fills */}
          <defs>
            <linearGradient id="gradAmber" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={AMBER} stopOpacity={0.18} />
              <stop offset="95%" stopColor={AMBER} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradSage" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={NEUTRAL} stopOpacity={0.14} />
              <stop offset="95%" stopColor={NEUTRAL} stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid-stroke)" vertical={false} />

          <XAxis
            dataKey="dateTs"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(ts) => formatDate(ts, locale)}
            tick={{fontSize: 11, fill: 'var(--color-fg-muted)', fontWeight: 500}}
            axisLine={{stroke: 'var(--color-line)'}} // canvas-300
            tickLine={{stroke: 'var(--color-line)'}}
            tickCount={6}
          />

          <YAxis
            tick={{fontSize: 11, fill: 'var(--color-fg-muted)', fontWeight: 500}}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) =>
              v.toLocaleString(locale, {notation: 'compact', maximumFractionDigits: 1})
            }
            width={40}
          />

          <Tooltip
            content={<CustomTooltip locale={locale} />}
            cursor={{stroke: 'var(--color-accent)', strokeWidth: 1, strokeDasharray: '4 2'}}
          />

          <Legend content={<CustomLegend />} />

          {/* With a complete profile (warm neutral, behind) */}
          <Area
            type="monotone"
            dataKey="profilesCompletedCreations"
            name={t('stats.with_profile', 'With a complete profile')}
            stroke={NEUTRAL}
            strokeWidth={2}
            // Dashed only once there is a line to dash. A series of one day is drawn as a single dot,
            // and the dash pattern on a dot's outline breaks it into two arcs.
            strokeDasharray={data.length > 1 ? '5 3' : undefined}
            fill="url(#gradSage)"
            dot={false}
            activeDot={{r: 4, fill: NEUTRAL, stroke: 'var(--color-surface)', strokeWidth: 2}}
          />

          {/* Total (amber, on top) */}
          <Area
            type="monotone"
            dataKey="profilesCreations"
            name={t('stats.total', 'Total')}
            stroke={AMBER}
            strokeWidth={2.5}
            fill="url(#gradAmber)"
            dot={false}
            activeDot={{r: 5, fill: AMBER, stroke: 'var(--color-surface)', strokeWidth: 2}}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
