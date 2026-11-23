import {ArrowTrendingUpIcon} from '@heroicons/react/24/outline'
import {type DemographicField, type Distribution, type Stats} from 'common/stats'
import {countBy, maxBy, sumBy} from 'lodash'
import dynamic from 'next/dynamic'
import {useEffect, useState} from 'react'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import ChartMembers from 'web/components/widgets/charts'
import {MIN_COUNTRIES} from 'web/components/widgets/country-spread'
import {itemTitle, pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {Reveal} from 'web/components/widgets/reveal'
import {DistributionBlock} from 'web/components/widgets/stat-distribution'
import {
  SplitSegment,
  StatColumn,
  StatColumns,
  StatSplitBar,
  statTitle,
} from 'web/components/widgets/stat-split'
import {Section, surface} from 'web/components/widgets/surface'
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return n.toLocaleString()
}

// ─── Section spacing ────────────────────────────────────────────────────────────

// `Section` pads both ends, which suits a page made only of sections. Here the first one follows the
// hero band, which has no padding of its own, so that gap was one padding (about 90px) while every
// later gap was two (about 170px). Dropping the bottom padding makes every gap the same single step;
// the page wrapper's own `pb-24` closes the last section.
const sectionGap = 'pb-0 sm:pb-0'

// ─── Section heading ────────────────────────────────────────────────────────────

/**
 * The heading of a page section. It was the about page's `SectionLabel`, small tracked capitals with a
 * fading rule; once the demographic groups under it had serif headings of their own, the parent read
 * weaker than its children. `sectionTitle` puts it a step above them (`itemTitle`).
 */
function StatsSectionTitle({children}: {children: string}) {
  return <h2 className={cn(sectionTitle, 'mb-5 mt-0')}>{children}</h2>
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
}: {
  members: number | null
  active: number | null | undefined
  countries: number | null | undefined
}) {
  const t = useT()
  // Three numbers, not five. Discussions and messages used to be here too, and again in the activity
  // strip at the foot of the page with the same values; they belong there, with the other counts of
  // what members do. The band says how many people there are and where.
  const items = [
    // The headline is shown to the last member: "1.1K" hides every signup between 1,050 and 1,149, and
    // this is the one number people come back to watch move. The rest stay abbreviated.
    {value: members, label: t('stats.highlight.members', 'Members'), exact: true},
    {value: active, label: t('stats.highlight.active', 'Active this month')},
    {
      value: countries && countries > 1 ? countries : undefined,
      label: t('stats.highlight.countries', 'Countries'),
    },
  ].filter((i) => !!i.value)

  if (!items.length) return null

  return (
    <div className="relative overflow-hidden rounded-media bg-surface-inverse px-6 py-8 sm:px-10 sm:py-10">
      {/* Mobile is a 2-column grid rather than a wrapping flex row: with flex-wrap the tiles are sized by
          their digits, so the labels never line up and the last stat is left dangling at a different
          x-offset than the one above it. The grid keeps every label on a shared baseline and gives the
          headline number its own full-width row, which is where the emphasis belonged anyway. From `sm`
          up it is a grid too, of the headline at its own width and the rest sharing what is left: the
          flex row it used to be wrapped its last tile onto a second line and left the right third of the
          band empty. `items-end` puts the labels of the small numbers on the headline's label line. */}
      <div className="relative grid grid-cols-2 gap-x-8 gap-y-7 sm:grid-cols-[auto_1fr_1fr] sm:items-end sm:gap-x-14">
        {items.map((item, i) => (
          <div
            key={item.label}
            className={cn(
              i === 0 &&
                'col-span-2 border-b border-fg-inverse/10 pb-7 sm:col-span-1 sm:border-b-0 sm:border-r sm:border-fg-inverse/10 sm:pb-0 sm:pr-14',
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
            {/* Sentence case, not tracked capitals: uppercase labels run long in German and French, and
                "ACTIVE THIS MONTH" already wrapped on a phone in English. */}
            <div className="mt-2.5 text-small text-fg-inverse/70">{item.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Growth chart ────────────────────────────────────────────────────────────

// New profiles over the 30 days up to the last day in the series: the same figure the about page's
// growth badge shows, read from the same rows.
function recentGrowth(memberGrowth: Stats['memberGrowth']): number {
  if (!memberGrowth.length) return 0
  const cutoff = new Date(memberGrowth[memberGrowth.length - 1].day + 'T00:00:00.000Z')
  cutoff.setUTCDate(cutoff.getUTCDate() - 30)
  const cutoffDay = cutoff.toISOString().split('T')[0]
  return sumBy(memberGrowth, (d) => (d.day > cutoffDay ? d.total : 0))
}

function ChartCard({memberGrowth}: {memberGrowth: Stats['memberGrowth']}) {
  const t = useT()
  const recent = recentGrowth(memberGrowth)
  return (
    <div className={cn(surface, 'p-5 sm:p-6')}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* No title of its own: the section heading above already says "Growth over time", and a
            "Member growth" under it said it twice. This line says what the two series are. */}
        <p className="text-small text-fg-muted">
          {t('stats.chart.subtitle', 'Total & completed profiles over time')}
        </p>
        {/* The momentum badge from the about page's growth figure, in the same wording. Only when
            positive: a flat month omits it rather than showing "+0". */}
        {recent > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-caption font-semibold text-accent-fg ring-1 ring-accent/30">
            <ArrowTrendingUpIcon className="size-icon-xs" strokeWidth={2.2} />
            {t('about.growth.recent', '+{count} this month', {count: recent})}
          </span>
        )}
      </div>
      <ChartMembers memberGrowth={memberGrowth} />
    </div>
  )
}

// ─── Activity strip ──────────────────────────────────────────────────────────

/** A ratio to one decimal ("3.3"), or nothing when either side is missing or zero. */
function ratio(a: number | null | undefined, b: number | null | undefined): string | undefined {
  if (!a || !b) return undefined
  return (a / b).toLocaleString(undefined, {maximumFractionDigits: 1})
}

/**
 * What members do, as one surface cut into three by hairlines (conversations, compatibility,
 * democracy). It was three cards of two rows each, which made six bare totals look like more than they
 * were. Each part now also carries the one ratio that gives its totals a scale: a count of messages
 * says little until it is set against the number of discussions they were in.
 *
 * Empty parts are dropped entirely rather than left as blank cells — a young platform may have votes
 * but no messages yet, and a hole in the row reads as a bug.
 */
function ActivitySection({
  members,
  prompts,
  answers,
  discussions,
  messages,
  proposals,
  ballots,
}: {
  members: number | null | undefined
  prompts: number | null | undefined
  answers: number | null | undefined
  discussions: number | null | undefined
  messages: number | null | undefined
  proposals: number | null | undefined
  ballots: number | null | undefined
}) {
  const t = useT()
  const perDiscussion = ratio(messages, discussions)
  const perMember = ratio(answers, members)
  const perProposal = ratio(ballots, proposals)
  const panels = [
    {
      title: t('stats.group.conversations', 'Conversations'),
      rows: [
        {label: t('stats.discussions', 'Discussions'), value: discussions},
        {label: t('stats.messages', 'Messages'), value: messages},
      ],
      note:
        perDiscussion &&
        t('stats.ratio.messages_per_discussion', '{count} messages per discussion', {
          count: perDiscussion,
        }),
    },
    {
      title: t('stats.group.compatibility', 'Compatibility'),
      rows: [
        {
          label: t('stats.compatibility_prompts', 'Prompts created'),
          value: prompts,
        },
        {label: t('stats.prompts_answered', 'Prompts answered'), value: answers},
      ],
      note:
        perMember &&
        t('stats.ratio.answers_per_member', '{count} answers per member', {count: perMember}),
    },
    {
      title: t('stats.group.democracy', 'Democracy'),
      rows: [
        {label: t('stats.proposals', 'Proposals'), value: proposals},
        {label: t('stats.votes', 'Votes cast'), value: ballots},
      ],
      note:
        perProposal &&
        t('stats.ratio.votes_per_proposal', '{count} votes per proposal', {count: perProposal}),
    },
  ]
    .map((p) => ({...p, rows: p.rows.filter((r) => !!r.value)}))
    .filter((p) => p.rows.length)

  if (!panels.length) return null

  return (
    <Section className={sectionGap}>
      <StatsSectionTitle>{t('stats.group.activity', 'Activity & participation')}</StatsSectionTitle>
      <div
        className={cn(
          surface,
          'grid divide-y divide-line md:divide-x md:divide-y-0',
          panels.length >= 3 ? 'md:grid-cols-3' : panels.length === 2 && 'md:grid-cols-2',
        )}
      >
        {panels.map((p) => (
          <div key={p.title} className="flex flex-col p-5 sm:p-6">
            <h3 className={statTitle}>{p.title}</h3>
            <dl className="grid grid-cols-2 gap-x-4 [&>div]:min-w-0">
              {p.rows.map((r) => (
                // Label after the figure on screen, before it in the markup (a `dt` precedes its `dd`).
                <div key={r.label} className="flex flex-col-reverse justify-end">
                  <dt className="mt-1 text-caption text-fg-muted">{r.label}</dt>
                  <dd className="text-title font-semibold leading-none tabular-nums text-accent-fg">
                    {formatNumber(r.value as number)}
                  </dd>
                </div>
              ))}
            </dl>
            {p.note && (
              <p className="mt-auto pt-4 text-caption tabular-nums text-fg-muted">{p.note}</p>
            )}
          </div>
        ))}
      </div>
    </Section>
  )
}

// ─── Demographics ───────────────────────────────────────────────────────────────

/**
 * The bar-list breakdowns, as four groups rather than ten cards. Each group is one surface whose fields
 * sit side by side, divided by hairlines, under a heading that says what they have in common.
 *
 * They used to be a masonry of ten cards. That gave each its own height, but ten boxes of the same
 * make still read as wallpaper, the three columns ended at three different heights, and nothing told a
 * reader looking for "religion" where to look. Grouped, the page has four things to scan instead of
 * ten, and the fields in a row are ones worth reading against each other. Gender, age and countries
 * are pulled out above as a map / split bar / columns trio, so the section opens on three different
 * marks before the bar lists begin.
 */
const GROUPS: {
  key: string
  title: string
  // `limit` keeps a long-tailed field to its most common values.
  fields: {field: DemographicField; title: string; limit?: number}[]
}[] = [
  {
    key: 'background',
    title: 'Background',
    fields: [
      {field: 'education_level', title: 'Education'},
      {field: 'ethnicity', title: 'Ethnicity'},
      {field: 'languages', title: 'Languages spoken'},
    ],
  },
  {
    key: 'beliefs',
    title: 'Beliefs and lifestyle',
    fields: [
      {field: 'political_beliefs', title: 'Politics'},
      {field: 'religion', title: 'Religion & spirituality'},
      {field: 'diet', title: 'Diet'},
    ],
  },
  {
    key: 'relationships',
    title: 'Relationships',
    fields: [
      {field: 'orientation', title: 'Orientation', limit: 4},
      {field: 'pref_relation_styles', title: 'Looking for'},
      {field: 'relationship_status', title: 'Relationship status'},
    ],
  },
  // A group of one: none of the other fields is its kin. Cut to the six most common types, which fill
  // two rows of three; all sixteen made a long tail of near-equal bars.
  {
    key: 'personality',
    title: 'Personality (MBTI)',
    fields: [{field: 'mbti', title: 'MBTI', limit: 6}],
  },
]

function DemographicGroup({
  group,
  demographics,
  commonBase,
}: {
  group: (typeof GROUPS)[number]
  demographics: Stats['demographics']
  commonBase: number | undefined
}) {
  const t = useT()
  // A field is absent when too few members answered it to publish; a group with none left is dropped.
  const fields = group.fields.filter((f) => demographics[f.field]?.items.length)
  if (!fields.length) return null
  const alone = group.fields.length === 1

  return (
    <div className="mt-10">
      <h3 className={cn(itemTitle, 'mb-3 mt-0')}>
        {alone
          ? t(`stats.demographics.field.${fields[0].field}`, group.title)
          : t(`stats.demographics.group.${group.key}`, group.title)}
      </h3>
      <div
        className={cn(
          surface,
          'grid divide-y divide-line md:divide-x md:divide-y-0',
          fields.length >= 3 ? 'md:grid-cols-3' : fields.length === 2 && 'md:grid-cols-2',
        )}
      >
        {fields.map((f) => (
          <DistributionBlock
            key={f.field}
            className="p-5 sm:p-6"
            field={f.field}
            // The group heading already names a field that has the surface to itself.
            title={alone ? undefined : t(`stats.demographics.field.${f.field}`, f.title)}
            dist={demographics[f.field]}
            commonBase={commonBase}
            wide={alone}
            limit={f.limit}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * The base most of the charts share, so it can be said once above them instead of under every one.
 *
 * Fields are optional on a profile, so the bases can all differ; the line is only worth writing when
 * at least half the charts would otherwise repeat it. Below that there is no "usual" base, this
 * returns nothing, and every chart keeps its own footnote.
 */
function commonBaseOf(demographics: Stats['demographics']): number | undefined {
  const bases = Object.values(demographics).map((d) => d.base)
  const top = maxBy(Object.entries(countBy(bases)), ([, n]) => n)
  if (!top || top[1] < 2 || top[1] < bases.length / 2) return undefined
  return Number(top[0])
}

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
  const hasBars = GROUPS.some((g) => g.fields.some((f) => demographics[f.field]))
  const hasCountries = (countries?.length ?? 0) >= MIN_COUNTRIES
  const gender = genderSegments(demographics.gender, t)
  const age = ageSegments(demographics.age)
  const commonBase = commonBaseOf(demographics)
  // The footnote a chart still needs: its own base, unless that is the one stated above.
  const ownBase = (dist: Distribution | undefined) =>
    dist && dist.base !== commonBase ? dist.base : undefined

  if (!hasBars && !hasCountries && !gender.length && !age.length) return null

  return (
    <Section className={sectionGap}>
      <StatsSectionTitle>{t('stats.demographics.label', "Who's on Compass")}</StatsSectionTitle>
      <p className="mb-6 max-w-2xl text-small leading-relaxed text-fg-muted">
        {t(
          'stats.demographics.subtitle',
          'Self-reported by members. Multi-choice fields can add up to more than 100%.',
        )}
        {/*{commonBase !== undefined && (*/}
        {/*  <>*/}
        {/*    {' '}*/}
        {/*    {t(*/}
        {/*      'stats.demographics.common_base',*/}
        {/*      'Each chart is based on {count} members unless it says otherwise.',*/}
        {/*      {count: commonBase.toLocaleString()},*/}
        {/*    )}*/}
        {/*  </>*/}
        {/*)}*/}
      </p>

      {/* Feature block: the map with the gender split bar and the age columns stacked beside it — three
          different marks before the bar lists. The map takes two thirds from `lg` up rather than the
          full width: at full width it ran to 600px of mostly empty ocean for a list of countries that
          the chips under it repeat, and gender and age sat below it in two half-empty cards. Below
          `lg` the map is full width and the pair sits side by side under it. */}
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        {hasCountries && (
          <Reveal className="lg:col-span-2">
            <WorldHeatmap countries={countries} countryCount={countryCount} />
          </Reveal>
        )}
        <div
          className={cn(
            'grid gap-3 sm:grid-cols-2 sm:gap-4',
            hasCountries ? 'lg:grid-cols-1 lg:grid-rows-[auto_1fr]' : 'lg:col-span-3',
          )}
        >
          {!!gender.length && (
            <Reveal delay={80}>
              <StatSplitBar
                title={t('stats.demographics.field.gender', 'Gender')}
                base={ownBase(demographics.gender)}
                segments={gender}
              />
            </Reveal>
          )}
          {!!age.length && (
            <Reveal delay={140}>
              <StatColumns
                title={t('stats.demographics.field.age', 'Age')}
                base={ownBase(demographics.age)}
                columns={age}
              />
            </Reveal>
          )}
        </div>
      </div>

      {GROUPS.map((g) => (
        <DemographicGroup
          key={g.key}
          group={g}
          demographics={demographics}
          commonBase={commonBase}
        />
      ))}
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

      <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-12 sm:px-8">
        {/* ── Page header ── */}
        <div className="mb-10">
          <h1 className={cn(pageTitle, 'mb-4')}>{t('stats.title', 'Growth & Stats')}</h1>
          <p className="max-w-2xl text-lead leading-relaxed text-fg-muted">
            {t('stats.subtitle', "Here's exactly who we are and how we're growing.")}
          </p>
        </div>

        {/* ── Loading skeleton ── */}
        {loading && (
          <div className="rounded-media bg-surface-inverse px-6 py-8 sm:px-10 sm:py-10">
            {/* The band's own grid and its three tiles, so nothing moves when the numbers arrive. */}
            <div className="grid grid-cols-2 gap-x-8 gap-y-7 sm:grid-cols-[auto_1fr_1fr] sm:items-end sm:gap-x-14">
              {Array.from({length: 3}).map((_, i) => (
                <div
                  key={i}
                  className={cn('animate-pulse', i === 0 && 'col-span-2 sm:col-span-1 sm:pr-14')}
                >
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
            />

            {/* ── Growth over time ── straight after the headline number: the page is called "Growth &
                Stats", and this used to sit below every demographic chart. */}
            {!!statsData?.memberGrowth?.length && (
              <Section className={sectionGap}>
                <StatsSectionTitle>{t('stats.group.growth', 'Growth over time')}</StatsSectionTitle>
                <ChartCard memberGrowth={statsData.memberGrowth} />
              </Section>
            )}

            {/* ── Who's on Compass (map, gender bar, age columns + demographic breakdowns) ── */}
            {statsData && <Demographics stats={statsData} />}

            {/* ── Activity & participation ── */}
            <ActivitySection
              members={statsData?.profiles}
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
