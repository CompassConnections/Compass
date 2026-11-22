import {
  AcademicCapIcon,
  ArrowTrendingUpIcon,
  BuildingLibraryIcon,
  CakeIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  FingerPrintIcon,
  FlagIcon,
  GlobeAltIcon,
  HeartIcon,
  LanguageIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  PuzzlePieceIcon,
  SunIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline'
import {type DemographicField, type Distribution, type Stats} from 'common/stats'
import dynamic from 'next/dynamic'
import {ComponentType, SVGProps, useEffect, useState} from 'react'
import {SectionLabel} from 'web/components/about/section'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import ChartMembers from 'web/components/widgets/charts'
import {MIN_COUNTRIES} from 'web/components/widgets/country-spread'
import {Reveal} from 'web/components/widgets/reveal'
import {DistributionCard} from 'web/components/widgets/stat-distribution'
import {
  SplitSegment,
  StatColumn,
  StatColumns,
  StatSplitBar,
} from 'web/components/widgets/stat-split'
import {eyebrow, Section, surface} from 'web/components/widgets/surface'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

// The map pulls in the world-atlas geometry (~100KB) plus d3-geo; code-split it so it never weighs on the
// initial load, and never runs on the server — it's a client-only visual on an already client-fetched page.
const WorldHeatmap = dynamic(
  () => import('web/components/widgets/world-heatmap').then((m) => m.WorldHeatmap),
  {
    ssr: false,
    loading: () => (
      <div className={cn(surface, 'h-full min-h-80 animate-pulse p-6')}>
        <div className="h-4 w-40 rounded-detail bg-surface-sunken" />
        <div className="mt-6 h-60 rounded-card bg-page" />
      </div>
    ),
  },
)

// ─── Types ────────────────────────────────────────────────────────────────────

type IconType = ComponentType<SVGProps<SVGSVGElement>>

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toLocaleString()
}

// ─── Hero band ──────────────────────────────────────────────────────────────────

/**
 * The headline numbers as one dark, rule-divided band rather than a row of identical tiles — the tiles
 * were the start of the "wall of same block" the rest of the page also fights. A single feature surface
 * with an amber glow reads as an opening statement; it appears exactly once, so it never becomes texture.
 */
function HeroBand({
  members,
  active,
  countries,
  discussions,
  messages,
}: {
  members: number | null
  active: number | null | undefined
  countries: number | null | undefined
  discussions: number | null | undefined
  messages: number | null | undefined
}) {
  const t = useT()
  const items = [
    // The headline is shown to the last member: "1.1K" hides every signup between 1,050 and 1,149, and
    // this is the one number people come back to watch move. The rest stay abbreviated.
    {value: members, label: t('stats.highlight.members', 'Members'), exact: true},
    {value: active, label: t('stats.highlight.active', 'Active this month')},
    {
      value: countries && countries > 1 ? countries : undefined,
      label: t('stats.highlight.countries', 'Countries'),
    },
    {value: discussions, label: t('stats.discussions', 'Discussions')},
    {value: messages, label: t('stats.messages', 'Messages')},
  ].filter((i) => !!i.value)

  if (!items.length) return null

  return (
    <div className="relative overflow-hidden rounded-media bg-surface-inverse px-6 py-8 sm:px-10 sm:py-10">
      {/* Mobile is a 2-column grid rather than a wrapping flex row: with flex-wrap the tiles are sized by
          their digits, so the labels never line up and the last stat is left dangling at a different
          x-offset than the one above it. The grid keeps every label on a shared baseline and gives the
          headline number its own full-width row, which is where the emphasis belonged anyway. From `sm`
          up there is room for the single-row band, so it reverts to the flex layout. */}
      <div className="relative grid grid-cols-2 gap-x-8 gap-y-7 sm:flex sm:flex-wrap sm:gap-x-14">
        {items.map((item, i) => (
          <div
            key={item.label}
            className={cn(
              i === 0 &&
                'col-span-2 border-b border-fg-inverse/10 pb-7 sm:border-b-0 sm:border-r sm:border-fg-inverse/10 sm:pb-0 sm:pr-14',
              i > 0 && 'sm:min-w-23',
            )}
          >
            <div
              className={cn(
                'font-black leading-none tracking-tight tabular-nums text-accent',
                i === 0 ? 'text-display sm:text-display' : 'text-headline sm:text-headline',
              )}
            >
              {typeof item.value !== 'number'
                ? item.value
                : 'exact' in item
                  ? item.value.toLocaleString()
                  : formatNumber(item.value)}
            </div>
            <div className={cn(eyebrow, 'mt-2.5 text-fg-inverse/55')}>{item.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Growth chart ────────────────────────────────────────────────────────────

function ChartCard() {
  const t = useT()
  return (
    <div className={cn(surface, 'p-5 sm:p-6')}>
      <div className="mb-1 flex items-center gap-2.5">
        <div className="flex size-9 items-center justify-center rounded-field bg-accent-soft ring-1 ring-accent/30">
          <ArrowTrendingUpIcon className="size-icon-sm text-accent-fg" strokeWidth={1.8} />
        </div>
        <div>
          <h2 className="text-small font-bold leading-tight text-fg">
            {t('stats.chart.title', 'Member Growth')}
          </h2>
          <p className="text-caption text-fg-subtle">
            {t('stats.chart.subtitle', 'Total & completed profiles over time')}
          </p>
        </div>
      </div>
      <ChartMembers />
    </div>
  )
}

// ─── Activity panel ──────────────────────────────────────────────────────────

/**
 * A small labelled list of related counts (conversations, compatibility, democracy). Replaces three
 * near-identical two-card sections with three compact panels in one row — same information, a fraction of
 * the vertical run, and no more repeated card grid at the foot of the page.
 */
function ActivityPanel({
  icon: Icon,
  title,
  rows,
}: {
  icon: IconType
  title: string
  rows: {label: string; value: number | null | undefined}[]
}) {
  const shown = rows.filter((r) => !!r.value)
  if (!shown.length) return null
  return (
    <div className={cn(surface, 'flex h-full flex-col p-5 sm:p-6')}>
      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-field bg-accent-soft ring-1 ring-accent/30">
          <Icon className="size-icon-sm text-accent-fg" strokeWidth={1.8} />
        </div>
        <h3 className="text-small font-bold text-fg">{title}</h3>
      </div>
      <dl className="space-y-3">
        {shown.map((r) => (
          <div
            key={r.label}
            className="flex items-baseline justify-between gap-3 border-t border-line/70 pt-3 first:border-0 first:pt-0"
          >
            <dt className="text-small text-fg-muted">{r.label}</dt>
            <dd className="text-lead font-black tabular-nums text-accent-fg">
              {formatNumber(r.value as number)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * The three activity panels as a row, with empty ones dropped entirely rather than left as blank grid
 * cells — a young platform may have votes but no messages yet, and a hole in the row reads as a bug.
 */
function ActivitySection({
  prompts,
  answers,
  discussions,
  messages,
  proposals,
  ballots,
}: {
  prompts: number | null | undefined
  answers: number | null | undefined
  discussions: number | null | undefined
  messages: number | null | undefined
  proposals: number | null | undefined
  ballots: number | null | undefined
}) {
  const t = useT()
  const panels = [
    {
      icon: ChatBubbleLeftRightIcon,
      title: t('stats.group.conversations', 'Conversations'),
      rows: [
        {label: t('stats.discussions', 'Discussions'), value: discussions},
        {label: t('stats.messages', 'Messages'), value: messages},
      ],
    },
    {
      icon: PuzzlePieceIcon,
      title: t('stats.group.compatibility', 'Compatibility'),
      rows: [
        {
          label: t('stats.compatibility_prompts', 'Prompts created'),
          value: prompts,
        },
        {label: t('stats.prompts_answered', 'Prompts answered'), value: answers},
      ],
    },
    {
      icon: BuildingLibraryIcon,
      title: t('stats.group.democracy', 'Democracy'),
      rows: [
        {label: t('stats.proposals', 'Proposals'), value: proposals},
        {label: t('stats.votes', 'Votes cast'), value: ballots},
      ],
    },
  ].filter((p) => p.rows.some((r) => !!r.value))

  if (!panels.length) return null

  return (
    <Section>
      <SectionLabel>{t('stats.group.activity', 'Activity & participation')}</SectionLabel>
      <div
        className={cn(
          'grid grid-cols-1 gap-3 sm:gap-4',
          panels.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2',
        )}
      >
        {panels.map((p, i) => (
          <Reveal key={p.title} delay={i * 70}>
            <ActivityPanel icon={p.icon} title={p.title} rows={p.rows} />
          </Reveal>
        ))}
      </div>
    </Section>
  )
}

// ─── Demographics ───────────────────────────────────────────────────────────────

/**
 * The bar-list breakdowns, in a masonry rather than a fixed grid. Their natural heights differ (education
 * has five rows, languages seven, "looking for" three), so a rigid grid would pad them all to the tallest
 * in the row — the exact uniformity that made the section read as wallpaper. CSS columns let each card
 * keep its own height and pack organically. Gender, age and countries are pulled out above as a split bar /
 * columns / map trio, so the wall is broken before the bar lists even begin.
 */
const BAR_CARDS: {field: DemographicField; title: string; icon: IconType}[] = [
  {field: 'education_level', title: 'Education', icon: AcademicCapIcon},
  {field: 'political_beliefs', title: 'Politics', icon: FlagIcon},
  {field: 'religion', title: 'Religion & spirituality', icon: SunIcon},
  {field: 'mbti', title: 'Personality (MBTI)', icon: FingerPrintIcon},
  {field: 'diet', title: 'Diet', icon: CakeIcon},
  {field: 'orientation', title: 'Orientation', icon: HeartIcon},
  {field: 'ethnicity', title: 'Ethnicity', icon: GlobeAltIcon},
  {field: 'pref_relation_styles', title: 'Looking for', icon: MagnifyingGlassIcon},
  {field: 'relationship_status', title: 'Relationship status', icon: LinkIcon},
  {field: 'languages', title: 'Languages spoken', icon: LanguageIcon},
]

// Gender is folded to man / woman / other for the split bar: three parts read at a glance where the full
// gender vocabulary would not, and "other" is exact (base − men − women) regardless of how the tail was
// truncated. Colour follows the entity, on the brand's warm ramp; the legend carries identity.
function genderSegments(
  dist: Distribution | undefined,
  t: ReturnType<typeof useT>,
): SplitSegment[] {
  if (!dist) return []
  const male = dist.items.find((i) => i.value === 'male')?.count ?? 0
  const female = dist.items.find((i) => i.value === 'female')?.count ?? 0
  const other = Math.max(0, dist.base - male - female)
  return [
    // Fill and the figure printed on it travel together, so each pair is known to hold contrast. The
    // `cta` tokens are identical in both themes (white on them is 4.5:1 and ~9:1); the neutral flips with
    // the theme, so its figure takes the surface colour rather than white.
    {
      label: t('stats.gender.women', 'Women'),
      value: female,
      fillClass: 'bg-primary',
      textClass: 'text-fg-on-primary',
    },
    {
      label: t('stats.gender.men', 'Men'),
      value: male,
      // The gold, with the label colour that goes on it (the same pair as a hovered primary button).
      fillClass: 'bg-primary-hover',
      textClass: 'text-fg-on-primary-hover',
    },
    {
      label: t('stats.gender.other', 'Other'),
      value: other,
      fillClass: 'bg-surface-sunken',
      textClass: 'text-fg',
    },
  ].sort((a, b) => b.value - a.value)
}

// Age keeps its buckets in age order (not by size): the columns are read as a shape along an age axis,
// so position carries "older" and no colour ramp is needed to say it.
function ageSegments(dist: Distribution | undefined): StatColumn[] {
  if (!dist) return []
  return dist.items.map((it) => ({label: it.value, value: it.count}))
}

function Demographics({stats}: {stats: Stats}) {
  const t = useT()
  const {demographics, countries, countryCount} = stats
  const barCards = BAR_CARDS.filter((c) => demographics[c.field])
  const hasCountries = (countries?.length ?? 0) >= MIN_COUNTRIES
  const gender = genderSegments(demographics.gender, t)
  const age = ageSegments(demographics.age)

  if (!barCards.length && !hasCountries && !gender.length && !age.length) return null

  return (
    <Section>
      <SectionLabel>{t('stats.demographics.label', "Who's on Compass")}</SectionLabel>
      <p className="mb-6 max-w-2xl text-small leading-relaxed text-fg-muted">
        {t(
          'stats.demographics.subtitle',
          'Self-reported by members, shown as a share of everyone who answered. Multi-choice fields can add up to more than 100%.',
        )}
      </p>

      {/* Feature block: a full-width map, then the gender split bar and the age columns side by side —
          three different marks before the bar lists, so the section never opens on a grid of identical
          cards. */}
      {hasCountries && (
        <Reveal>
          <WorldHeatmap countries={countries} countryCount={countryCount} />
        </Reveal>
      )}
      <div className={cn('grid gap-3 sm:grid-cols-2 sm:gap-4', hasCountries && 'mt-3 sm:mt-4')}>
        {!!gender.length && (
          <Reveal delay={80}>
            <StatSplitBar
              title={t('stats.demographics.field.gender', 'Gender')}
              base={demographics.gender?.base ?? 0}
              icon={UserGroupIcon}
              segments={gender}
            />
          </Reveal>
        )}
        {!!age.length && (
          <Reveal delay={140}>
            <StatColumns
              title={t('stats.demographics.field.age', 'Age')}
              base={demographics.age?.base ?? 0}
              icon={CalendarDaysIcon}
              columns={age}
            />
          </Reveal>
        )}
      </div>

      {/* Masonry bar lists. CSS columns give each card its own height. */}
      <div className="mt-3 gap-3 [column-fill:balance] sm:mt-4 sm:gap-4 sm:columns-2 lg:columns-3">
        {barCards.map((c, i) => (
          <div key={c.field} className="mb-3 break-inside-avoid sm:mb-4">
            <Reveal delay={(i % 3) * 60}>
              <DistributionCard
                field={c.field}
                title={t(`stats.demographics.field.${c.field}`, c.title)}
                icon={c.icon}
                dist={demographics[c.field]}
              />
            </Reveal>
          </div>
        ))}
      </div>
    </Section>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Stats() {
  const t = useT()
  const [statsData, setStatsData] = useState<Stats | undefined>(undefined)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      // No 'profiles' here: the anon/authenticated SELECT grant on that table was revoked (bulk-read
      // cap, migration 20260730_cap_profiles_users_reads.sql), so the PostgREST count threw and the
      // member count silently dropped out of the hero band. It comes from the cached /stats aggregate.
      // No 'private_user_message_channels' here either: the discussion count comes from /stats
      // (`conversations` = channels with at least one message), so the stats page and the
      // home/about stat bands report the same number. Counting the channels table instead also
      // counted channels created but never written in, which read higher than the about page.
      // No 'votes' or 'vote_results' either: neither is readable by the client roles (ballots and
      // anonymous authors are private), so both counts come from /stats.
      // No 'compatibility_answers' either, for the same reason: SELECT on it is revoked from the client
      // roles, so the count was refused and "Prompts answered" silently dropped out of its panel. With
      // that, nothing on this page is counted through PostgREST any more — every number is one cached
      // /stats call, which is also the only shape that keeps working as table grants are tightened.
      const [statsResult] = await Promise.allSettled([api('stats', {})])

      if (statsResult.status === 'fulfilled') setStatsData(statsResult.value)

      setLoading(false)
    }

    void load()
  }, [])

  return (
    <PageBase trackPageView={'stats'}>
      <SEO
        title={t('stats.seo.title', 'Platform Statistics & Growth')}
        description={t(
          'stats.seo.description',
          'Explore Compass platform growth metrics, member statistics, active discussions, and community engagement data.',
        )}
        url="/stats"
      />

      <div className="mx-auto max-w-6xl px-5 pb-24 pt-12 sm:px-8">
        {/* ── Page header ── */}
        <div className="mb-10">
          <h1 className="mb-4 text-page-title font-black leading-[1.08] tracking-tight text-fg">
            {t('stats.title', 'Growth & Stats')}
          </h1>
          <p className="max-w-2xl text-lead leading-relaxed text-fg-muted">
            {t('stats.subtitle', "Here's exactly who we are and how we're growing.")}
          </p>
        </div>

        {/* ── Loading skeleton ── */}
        {loading && (
          <div className="rounded-media bg-surface-inverse px-6 py-8 sm:px-10 sm:py-10">
            <div className="flex flex-wrap gap-x-14 gap-y-7">
              {Array.from({length: 4}).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="h-10 w-24 rounded-detail bg-fg-inverse/10" />
                  <div className="mt-3 h-3 w-16 rounded-detail bg-fg-inverse/10" />
                </div>
              ))}
            </div>
          </div>
        )}

        {!loading && (
          <>
            {/* ── Hero band ── */}
            <HeroBand
              members={statsData?.profiles ?? null}
              active={statsData?.activeMembers}
              countries={statsData?.countryCount}
              discussions={statsData?.conversations}
              messages={statsData?.messages}
            />

            {/* ── Who's on Compass (map, gender bar, age columns + demographic breakdowns) ── */}
            {statsData && <Demographics stats={statsData} />}

            {/* ── Growth over time ── */}
            <Section>
              <SectionLabel>{t('stats.group.growth', 'Growth over time')}</SectionLabel>
              <ChartCard />
            </Section>

            {/* ── Activity & participation ── */}
            <ActivitySection
              prompts={statsData?.compatibilityPrompts}
              answers={statsData?.compatibilityAnswers}
              discussions={statsData?.conversations}
              messages={statsData?.messages}
              proposals={statsData?.proposals}
              ballots={statsData?.ballots}
            />
          </>
        )}
      </div>
    </PageBase>
  )
}
