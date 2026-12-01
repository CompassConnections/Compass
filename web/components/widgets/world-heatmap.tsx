import {CountryCount} from 'common/stats'
import {geoPath, geoProjection} from 'd3-geo'
import type {Feature, FeatureCollection, Geometry, MultiPoint} from 'geojson'
import {sumBy} from 'lodash'
import {MouseEvent, useEffect, useMemo, useRef, useState} from 'react'
import {feature} from 'topojson-client'
import type {Topology} from 'topojson-specification'
import {
  FILL_MS,
  fillDelays,
  sequenceMs,
  staggerDelay,
} from 'web/components/widgets/heatmap-fill-order'
import {statTitle} from 'web/components/widgets/stat-split'
import {surface} from 'web/components/widgets/surface'
import {useCountUp} from 'web/hooks/use-count-up'
import {useSafeLayoutEffect} from 'web/hooks/use-safe-layout-effect'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {localizeCountryName} from 'web/lib/util/location'
import worldTopo from 'world-atlas/countries-110m.json'

/**
 * Where members are, as a choropleth heatmap (the counterpart to the ranked-bar `CountrySpread`).
 *
 * A world map is the one form that shows *reach* at a glance — a bar list ranks the top few, but only a
 * map makes "not tied to one country" legible instantly. Fill is a single warm ramp (sequential, the
 * right encoding for a magnitude), so it stays on-brand rather than pulling in map-primary blues; the
 * top few countries are named directly on the map, and any country is hoverable for its exact count.
 *
 * Geometry (world-atlas 110m) and the projection are computed once at module load — the extent is fixed
 * to the viewBox, so nothing here is per-render. Antarctica is dropped: it's always empty and eats a
 * third of the vertical space.
 *
 * **Motion.** The map is the stats page's one orchestrated moment. When it scrolls into view the
 * countries take their colour in ranked order (see `heatmap-fill-order.ts` for why by size), the country
 * total counts up over the same span, and each chip under the map appears on its country's beat. After
 * that the map and the list are linked: pointing at (or tapping, or focusing) either one highlights the
 * country in both and dims the rest. Reduced-motion visitors get the finished map with no entrance.
 */

type CountryFeature = Feature<Geometry, {name: string}>

// Fixed internal coordinate system; the SVG scales to its container via viewBox.
//
// The projection is Miller cylindrical, built here from its raw formula because d3-geo ships Mercator and
// equirectangular but not Miller. Picking it is what makes the map fill its box without looking wrong:
//   • Pseudocylindrical (NaturalEarth, EqualEarth) curves the edges inward toward the poles, pushing
//     Alaska a long way from the left border and leaving the corners empty.
//   • Equirectangular has straight edges but a *constant* vertical scale, so high-latitude land — Alaska,
//     Russia, Greenland — comes out horizontally smeared.
//   • Mercator cures the smearing but balloons Greenland and Russia.
// Miller keeps straight vertical meridians, so every latitude spans the full width and Alaska sits against
// the left border with New Zealand against the right, while its vertical scale grows gently toward the
// poles so shapes stay natural. Latitudes are trimmed to the inhabited band, cropping empty polar water.
const LAT_TOP = 84
const LAT_BOTTOM = -57
const VIEW_W = 820
const MARGIN = 6
const DEG = Math.PI / 180

/** Miller's vertical coordinate for a latitude in degrees (its raw y, in projection units). */
function millerY(latDeg: number) {
  return 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * latDeg * DEG))
}

function millerRaw(lambda: number, phi: number): [number, number] {
  return [lambda, 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi))]
}
millerRaw.invert = function (x: number, y: number): [number, number] {
  return [x, 2.5 * Math.atan(Math.exp(0.8 * y)) - 0.625 * Math.PI]
}

// Height follows the window's own aspect (full 360° of longitude against the trimmed latitude band), so
// the map fills the box with no letterboxing in either axis.
const VIEW_H = Math.round(
  ((VIEW_W - 2 * MARGIN) * (millerY(LAT_TOP) - millerY(LAT_BOTTOM))) / (2 * Math.PI) + 2 * MARGIN,
)

// The four corners of that window. Fitting to these (rather than to the country shapes) is what makes the
// map fill the box exactly: the shapes' own bounds are useless here because Fiji and Russia straddle the
// antimeridian and each report a full-width bounding box.
const WINDOW: MultiPoint = {
  type: 'MultiPoint',
  coordinates: [
    [-179.999, LAT_TOP],
    [179.999, LAT_TOP],
    [179.999, LAT_BOTTOM],
    [-179.999, LAT_BOTTOM],
  ],
}

// How many countries the ranked list under the map names before collapsing the rest into "+N more".
const TOP_LIST = 16

const topology = worldTopo as unknown as Topology
const collection = feature(topology, topology.objects.countries) as FeatureCollection<
  Geometry,
  {name: string}
>

const FEATURES: CountryFeature[] = collection.features.filter(
  (f) => f.properties.name !== 'Antarctica',
)

const projection = geoProjection(millerRaw).fitExtent(
  [
    [MARGIN, MARGIN],
    [VIEW_W - MARGIN, VIEW_H - MARGIN],
  ],
  WINDOW,
)
const pathGen = geoPath(projection)

const SHAPES = FEATURES.map((f) => ({
  name: f.properties.name,
  d: pathGen(f) ?? '',
  centroid: pathGen.centroid(f) as [number, number],
}))

// The stored `profiles.country` is an English display name; world-atlas uses its own short forms for a
// handful of countries. Map our name → the atlas name for the common mismatches. Everything else matches
// directly. Keys and the atlas lookup are both diacritic-stripped + lowercased, so accents never matter.
const NAME_ALIASES: Record<string, string> = {
  'united states': 'united states of america',
  usa: 'united states of america',
  us: 'united states of america',
  'czech republic': 'czechia',
  'democratic republic of the congo': 'dem. rep. congo',
  'republic of the congo': 'congo',
  'bosnia and herzegovina': 'bosnia and herz.',
  'dominican republic': 'dominican rep.',
  'central african republic': 'central african rep.',
  'south sudan': 's. sudan',
  'equatorial guinea': 'eq. guinea',
  'solomon islands': 'solomon is.',
  'ivory coast': "cote d'ivoire",
  eswatini: 'eswatini',
  'north macedonia': 'macedonia',
}

function normalize(name: string) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
}

const SHAPE_BY_NORM = new Map(SHAPES.map((s) => [normalize(s.name), s.name]))
const SHAPE_BY_NAME = new Map(SHAPES.map((s) => [s.name, s]))

/** The atlas shape name for a stored country name, if the atlas has that country. */
function resolveShape(country: string): string | undefined {
  const norm = normalize(country)
  return SHAPE_BY_NORM.get(NAME_ALIASES[norm] ?? norm)
}

// Colour for a country with no members — a neutral land tone, deliberately outside the amber ramp so
// that even a single member (the lightest ramp step) reads as clearly "someone is here" against it.
const EMPTY_VAR = '--color-surface-sunken'

// Sequential ramp, light → dark (`--color-ramp-*` in tokens.css). It starts at a *saturated* step, not a near-white
// one, precisely so 1 member is visibly amber against the empty-land tone — the difference between nobody
// and one person has to show. Referenced as CSS vars so the fills track the theme toggle without any JS.
const RAMP = [
  '--color-ramp-1',
  '--color-ramp-2',
  '--color-ramp-3',
  '--color-ramp-4',
  '--color-ramp-5',
]

// One curve for everything that moves here (expo-style ease-out: quick to commit, long to settle).
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
// How fast the highlight/dim responds to the pointer. Short: it answers a hover, it isn't a show.
const LINK_MS = 240
// How long the pointer must rest on a country before the highlight moves to it from another one (and
// how long it lingers after the pointer leaves). Without it, sweeping the mouse across Europe retargets
// the highlight and tooltip a dozen times a second; with it, countries merely passed over are skipped
// and the highlight holds across the gaps of sea and empty land in between. The first country is
// exempt — nothing is showing yet, so answering instantly costs no flicker.
const DWELL_MS = 120
// A tooltip re-shown within this long of being hidden glides from where it was instead of popping in
// afresh — crossing a border fires leave-then-enter, and that must read as one continuous move.
const GLIDE_WINDOW_MS = 140

/**
 * Entrance state. `static` is both the first render and where reduced-motion visitors stay: the
 * finished map, no entrance. Otherwise `armed` (blank, waiting to be seen) → `playing` → `settled`.
 * As in `Reveal`, hiding is opt-in from a layout effect, so a failure to run leaves a complete map.
 */
type Phase = 'static' | 'armed' | 'playing' | 'settled'

function rampVar(count: number, max: number): string {
  if (count <= 0) return EMPTY_VAR
  // sqrt so a long tail of 1-member countries doesn't all collapse onto the lightest step.
  const t = Math.sqrt(count / max)
  const i = Math.min(RAMP.length - 1, Math.max(0, Math.ceil(t * RAMP.length) - 1))
  return RAMP[i]
}

export function WorldHeatmap({
  countries,
  countryCount,
}: {
  countries?: CountryCount[]
  countryCount?: number
}) {
  const t = useT()
  const {locale} = useLocale()
  const mapRef = useRef<HTMLDivElement | null>(null)
  const [phase, setPhase] = useState<Phase>('static')
  // The highlighted country (an atlas shape name), shared by the map and the chips.
  const [active, setActive] = useState<string | null>(null)
  // What the tooltip shows. Kept after `active` clears so it can fade out with its content intact.
  const [tip, setTip] = useState<{name: string; count: number; x: number; y: number} | null>(null)
  const [glide, setGlide] = useState(false)
  const clearedAt = useRef(0)
  // Mirrors `active` for the dwell timer, whose callback outlives the render that scheduled it.
  const activeRef = useRef<string | null>(null)
  const dwellTimer = useRef<number | null>(null)

  const {countByShape, delays, ranked} = useMemo(() => {
    const rows = countries ?? []
    // Resolve each data row to an atlas shape name, then sum onto it (two data spellings could collide).
    const countByShape = new Map<string, number>()
    for (const row of rows) {
      const shapeName = resolveShape(row.country)
      if (!shapeName) continue
      countByShape.set(shapeName, (countByShape.get(shapeName) ?? 0) + row.count)
    }
    const delays = fillDelays(
      SHAPES.map((s) => ({
        name: s.name,
        count: countByShape.get(s.name) ?? 0,
        centroid: s.centroid,
      })),
    )
    // The ranked list under the map — the country names and counts live here now, not on the map itself.
    const ranked = [...rows].sort((a, b) => b.count - a.count)
    return {countByShape, delays, ranked}
  }, [countries])

  const max = Math.max(1, ...Array.from(countByShape.values()))
  const total = countryCount ?? ranked.length

  const shownList = ranked.slice(0, TOP_LIST)
  const remaining = ranked.length - shownList.length

  const fillMs = sequenceMs(delays.size)

  useSafeLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setPhase('armed')
  }, [])

  // Play once a fair slice of the map itself is on screen, not when the card's top edge appears: the
  // sequence lasts barely more than a second, so it has to start when there is something to watch.
  useEffect(() => {
    const el = mapRef.current
    if (phase !== 'armed' || !el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        observer.disconnect()
        setPhase('playing')
      },
      {threshold: 0.3},
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [phase])

  // Once everything has landed, drop the per-country delays so later fill changes (a theme toggle) are
  // immediate rather than replaying the stagger.
  useEffect(() => {
    if (phase !== 'playing') return
    const timer = window.setTimeout(() => setPhase('settled'), fillMs + 100)
    return () => window.clearTimeout(timer)
  }, [phase, fillMs])

  const blank = phase === 'armed'
  const playing = phase === 'playing'

  // The country total is not a free-running counter: it is the number of countries that have started
  // to light up so far, read off the same schedule as the fills. So it ticks once per beat through the
  // head and races through the tail, exactly as the map does. Only the hook's raw clock is used — its
  // own easing would front-load the count and finish a second before the map.
  const lastStart = Math.max(1, fillMs - FILL_MS)
  const {progress} = useCountUp(total, {
    run: phase === 'playing' || phase === 'settled',
    duration: lastStart,
  })
  const elapsed = progress * lastStart
  const lit = sumBy(Array.from(delays.values()), (d) => (d <= elapsed ? 1 : 0))
  const shownTotal = progress >= 1 || !delays.size ? total : Math.round((total * lit) / delays.size)

  const cancelDwell = () => {
    if (dwellTimer.current !== null) window.clearTimeout(dwellTimer.current)
    dwellTimer.current = null
  }
  useEffect(() => cancelDwell, [])

  const activate = (name: string) => {
    const shape = SHAPE_BY_NAME.get(name)
    const count = countByShape.get(name) ?? 0
    if (!shape || count <= 0) return
    cancelDwell()
    setGlide(activeRef.current !== null || performance.now() - clearedAt.current < GLIDE_WINDOW_MS)
    activeRef.current = name
    setActive(name)
    setTip({
      name,
      count,
      x: (shape.centroid[0] / VIEW_W) * 100,
      y: (shape.centroid[1] / VIEW_H) * 100,
    })
  }
  const deactivate = () => {
    cancelDwell()
    if (activeRef.current !== null) clearedAt.current = performance.now()
    activeRef.current = null
    setActive(null)
  }
  // Mouse over the map: see DWELL_MS. Chips, clicks, taps and keyboard focus stay immediate — those are
  // deliberate, and a chip is a far bigger target than Belgium.
  const hoverCountry = (name: string) => {
    cancelDwell()
    if (activeRef.current === name) return
    if (activeRef.current === null) return activate(name)
    dwellTimer.current = window.setTimeout(() => activate(name), DWELL_MS)
  }
  const leaveCountry = () => {
    cancelDwell()
    dwellTimer.current = window.setTimeout(deactivate, DWELL_MS)
  }
  // A mouse click only ever selects (hover already did, and leaving clears). A tap has no hover and no
  // leave, so tapping the selected chip again is how a touch visitor dismisses it.
  const onChipClick = (e: MouseEvent, name: string) => {
    const pointerType = (e.nativeEvent as PointerEvent).pointerType
    const isTap = pointerType === 'touch' || pointerType === 'pen'
    if (isTap && active === name) deactivate()
    else activate(name)
  }

  const activeShape = active ? SHAPE_BY_NAME.get(active) : undefined

  return (
    <div className={cn(surface, 'flex h-full flex-col p-5 sm:p-6')}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <div>
          {/* The same title as the gender and age cards beside it, without its bottom margin: the
              reach line sits directly under this one. */}
          <h3 className={cn(statTitle, 'mb-0')}>
            {t('stats.countries.title', 'Where members are')}
          </h3>
          {/* Held back until the fill starts, so the count is never seen sitting at its final value (or
              at zero) before it runs. `tabular-nums` keeps the line from jittering as digits change. */}
          <p
            className={cn(
              'text-caption tabular-nums text-fg-muted transition-opacity duration-(--duration-base)',
              blank ? 'opacity-0' : 'opacity-100',
            )}
          >
            {total > 1
              ? t('stats.countries.reach', '{count} countries and counting', {
                  count: shownTotal,
                })
              : t('stats.countries.subtitle', 'Compass is not tied to one city or one country.')}
          </p>
        </div>
        {/* Compact sequential legend: light = few, dark = many. */}
        <div className="hidden items-center gap-1.5 sm:flex">
          <span className="text-caption text-fg-muted">
            {t('stats.countries.legend_fewer', 'Fewer')}
          </span>
          <div className="flex overflow-hidden rounded-full ring-1 ring-line">
            {RAMP.map((v) => (
              <span key={v} className="h-2.5 w-4" style={{background: `var(${v})`}} />
            ))}
          </div>
          <span className="text-caption text-fg-muted">
            {t('stats.countries.legend_more', 'More')}
          </span>
        </div>
      </div>

      {/* Bled out to the card's edges (cancelling its horizontal padding) so the map really does span the
          full width. The overlay tooltip is positioned inside this same box, so it scales with the map. */}
      <div ref={mapRef} className="relative -mx-5 mt-2 w-auto sm:-mx-6">
        {/* A click that lands on open water or an empty country dismisses the selection — the way out
            for a touch visitor, who has no pointer-leave. Populated countries stop it reaching here. */}
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="h-auto w-full"
          role="img"
          aria-label={t('stats.countries.title', 'Where members are')}
          onClick={deactivate}
        >
          {SHAPES.map((s) => {
            const count = countByShape.get(s.name) ?? 0
            const populated = count > 0
            const dimmed = active !== null && active !== s.name
            return (
              <path
                key={s.name}
                d={s.d}
                style={{
                  fill: `var(${blank ? EMPTY_VAR : rampVar(count, max)})`,
                  fillOpacity: dimmed ? 0.45 : 1,
                  // The fill transition exists only while the entrance plays; the dim always eases.
                  transition: [
                    `fill-opacity ${LINK_MS}ms ${EASE}`,
                    playing && populated
                      ? `fill ${FILL_MS}ms ${EASE} ${delays.get(s.name) ?? 0}ms`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(', '),
                }}
                stroke="var(--color-surface)"
                strokeWidth={0.5}
                className={cn(populated && 'cursor-default', 'motion-reduce:transition-none!')}
                onPointerEnter={
                  populated ? (e) => e.pointerType === 'mouse' && hoverCountry(s.name) : undefined
                }
                onPointerLeave={
                  populated ? (e) => e.pointerType === 'mouse' && leaveCountry() : undefined
                }
                onClick={
                  populated
                    ? (e) => {
                        e.stopPropagation()
                        activate(s.name)
                      }
                    : undefined
                }
              />
            )
          })}
          {/* The highlighted country's outline, drawn last: a stroke on the country's own path would be
              painted over by whichever neighbours come after it in the atlas. */}
          {activeShape && (
            <path
              d={activeShape.d}
              fill="none"
              stroke="var(--color-fg)"
              strokeWidth={1.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="pointer-events-none"
            />
          )}
        </svg>

        {tip && (
          <div
            className={cn(
              'pointer-events-none absolute z-10 rounded-field bg-surface-inverse px-2.5 py-1.5 text-center shadow-overlay',
              'motion-reduce:transition-none!',
              active ? 'opacity-100' : 'opacity-0',
            )}
            style={{
              left: `${tip.x}%`,
              top: `${tip.y}%`,
              // Horizontally the tooltip is anchored at the same fraction of its own width as the
              // country is across the map (centred mid-map, left-aligned at the left edge), so it can
              // never hang outside the card — on a phone the widest names otherwise clip.
              // Vertically it rises into place as it appears and sinks as it leaves; `glide` adds the
              // position, so it slides between neighbours but never flies in from wherever it last was.
              transform: `translate(-${tip.x}%, calc(-100% - ${active ? 6 : 0}px))`,
              transition: [
                `opacity ${LINK_MS}ms ${EASE}`,
                `transform ${LINK_MS}ms ${EASE}`,
                glide ? `left ${LINK_MS}ms ${EASE}, top ${LINK_MS}ms ${EASE}` : null,
              ]
                .filter(Boolean)
                .join(', '),
            }}
          >
            <div className="text-caption font-bold leading-tight text-fg-inverse">
              {localizeCountryName(tip.name, locale)}
            </div>
            {}
            <div className="text-caption font-semibold tabular-nums text-accent">
              {tip.count === 1
                ? t('stats.countries.member_one', '1 member')
                : t('stats.countries.members', '{count} members', {
                    count: tip.count.toLocaleString(locale),
                  })}
            </div>
          </div>
        )}
      </div>

      {/* Country names + counts, below the map. Each swatch matches that country's fill on the map, so
          the list and the map read as one object; the tail collapses into a "+N more". */}
      {!!shownList.length && (
        <div className="-mx-1.5 mt-4 flex flex-wrap gap-x-1 gap-y-1 border-t border-line/70 pt-3">
          {shownList.map((r, index) => {
            const resolved = resolveShape(r.country)
            const fillVar = resolved ? rampVar(r.count, max) : EMPTY_VAR
            // On its country's beat, so chip and country arrive together. A row the atlas has no shape
            // for still takes its place in the ranking.
            const delay =
              (resolved && delays.get(resolved)) ?? staggerDelay(index, shownList.length)
            const chipClass = cn(
              'inline-flex items-center gap-1.5 rounded-field px-1.5 py-1 text-small',
              'motion-reduce:transition-none!',
              blank ? 'translate-y-1' : 'translate-y-0',
              // Fade the other chips back a little, as the map does with the other countries.
              blank
                ? 'opacity-0'
                : active !== null && active !== resolved
                  ? 'opacity-60'
                  : 'opacity-100',
              resolved && active === resolved && 'bg-page ring-1 ring-line',
            )
            const chipStyle = {
              transition: `opacity ${playing ? 360 : LINK_MS}ms ${EASE}, transform 360ms ${EASE}, background-color ${LINK_MS}ms ${EASE}`,
              transitionDelay: playing ? `${delay}ms` : undefined,
            }
            const content = (
              <>
                <span
                  className="size-2.5 rounded-detail ring-1 ring-inset ring-black/5"
                  style={{background: `var(${fillVar})`}}
                />
                <span className="text-fg-muted">{localizeCountryName(r.country, locale)}</span>
                <span className="font-bold tabular-nums text-fg">
                  {r.count.toLocaleString(locale)}
                </span>
              </>
            )
            // Only a country the map can point at is interactive; the rest stay plain text.
            if (!resolved)
              return (
                <span key={r.country} className={chipClass} style={chipStyle}>
                  {content}
                </span>
              )
            return (
              <button
                key={r.country}
                type="button"
                className={cn('cursor-default text-left', chipClass)}
                style={chipStyle}
                onPointerEnter={(e) => e.pointerType === 'mouse' && activate(resolved)}
                onPointerLeave={(e) => e.pointerType === 'mouse' && deactivate()}
                // Keyboard focus only: a tap or click also focuses the button, and is handled below.
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && activate(resolved)}
                onBlur={deactivate}
                onClick={(e) => onChipClick(e, resolved)}
              >
                {content}
              </button>
            )
          })}
          {remaining > 0 && (
            <span
              className={cn(
                'px-1.5 py-1 text-small text-fg-subtle transition-opacity duration-(--duration-base)',
                'motion-reduce:transition-none!',
                blank ? 'opacity-0' : 'opacity-100',
              )}
              style={{
                transitionDelay: playing ? `${sequenceMs(delays.size) - FILL_MS}ms` : undefined,
              }}
            >
              {t('stats.countries.remaining', '+ {count} more countries', {count: remaining})}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
