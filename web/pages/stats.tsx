import {ArrowTrendingUpIcon} from '@heroicons/react/24/outline'
import {isSpaceSlug, SPACE_SLUGS, type SpaceSlug} from 'common/spaces'
import {
  averageFreeTextWords,
  type DemographicField,
  type Distribution,
  isReplyRatePublished,
  monthlyJoiners,
  type ReplyRate,
  type Stats,
} from 'common/stats'
import {formatWholePercent} from 'common/util/format'
import {sumBy} from 'lodash'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import ChartMembers from 'web/components/widgets/charts'
import {MIN_COUNTRIES} from 'web/components/widgets/country-spread'
import {itemTitle, pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {pillBase, pillSelected, pillUnselected} from 'web/components/widgets/pill'
import {Reveal} from 'web/components/widgets/reveal'
import {StatTitleRow} from 'web/components/widgets/stat-base-note'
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
import {useLocale, useT} from 'web/lib/locale'
import {MIN_MEMBERS_SHOWN, MIN_PROFILE_WORDS_SHOWN, statsHref} from 'web/lib/marketing-stats'
import {spaceName} from 'web/lib/spaces/labels'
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

// Written as the reader's language writes it: "4.2K" in English, "4,2 k" in French. German does not
// shorten thousands, so it gets "4200" rather than an abbreviation it would not use.
function formatNumber(n: number, locale: string): string {
  return n.toLocaleString(locale, {notation: 'compact', maximumFractionDigits: 1})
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

// ─── Space filter ───────────────────────────────────────────────────────────────

/**
 * Whose numbers the page shows: all of Compass, or the members of one space. A row of pills, the
 * shape of a one-of-a-few choice, but each is a link: the choice lives in the address, so a space's
 * landing page can link straight to its own numbers and a filtered page can be shared.
 */
function SpaceFilter({space}: {space: SpaceSlug | undefined}) {
  const t = useT()
  const options = [
    {key: 'all', label: t('stats.filter.all', 'All of Compass'), href: statsHref(), on: !space},
    ...SPACE_SLUGS.map((slug) => ({
      key: slug,
      label: spaceName(slug, t),
      href: statsHref(slug),
      on: space === slug,
    })),
  ]
  return (
    <nav
      aria-label={t('stats.filter.label', 'Show the numbers of')}
      className="flex flex-wrap gap-2"
    >
      {options.map((o) => (
        <Link
          key={o.key}
          href={o.href}
          scroll={false}
          aria-current={o.on ? 'page' : undefined}
          className={cn(pillBase, o.on ? pillSelected : pillUnselected)}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  )
}

// ─── Hero band ──────────────────────────────────────────────────────────────────

/**
 * The headline numbers as one dark band rather than a row of identical tiles — the tiles were the
 * start of the "wall of same block" the rest of the page also fights. It appears exactly once, so it
 * never becomes texture. The band is a small dark theme (`tokens.css`, "Dark bands"): `text-fg`,
 * `text-fg-muted` and `border-line` resolve to light values on it, so nothing here is "on dark".
 *
 * Shared with the loading skeleton below, so the two are the same box on the same grid.
 *
 * Two statements, one on each side. At the left, who is here: the member count (the one gold
 * element) and, beside it, three facts about it in one list: its growth this month, how many were
 * active this month, how many have a complete profile. "Active this month" used to be a figure beside
 * the reply rate; it is a part of the member count, so it reads as one ("85 active this month") with
 * it. At the right, what a profile and a first message are like here: words per complete profile and
 * the reply rate, up to two figures, or one, or none.
 *
 * Mobile: one column. The headline, its facts under the "Members" label, a hairline when figures
 * follow, then each figure on a row of its own, so its label has the width to stay on one line (side
 * by side, "of first messages get / a reply" broke in two). From `sm` up: one row of figures and one row
 * of labels across the band. Each cell spans those rows as a subgrid, and every figure stands on the
 * headline's line box (`bandFigureLine`), so the three figures share a baseline and the labels share
 * theirs. The facts go beside the headline figure only when the band itself is wide enough for them
 * and both figures on one line (`@4xl`, a container query: the sidebar takes a varying share of the
 * window); in a narrower band they stay under the label, in a third row.
 */
const bandBox = 'rounded-media bg-surface-inverse px-6 py-8 sm:px-10 sm:py-10'
const bandGrid = (others: number) =>
  cn(
    'grid grid-cols-1 gap-y-7 sm:grid-rows-[auto_auto_auto] sm:gap-x-14 sm:gap-y-0',
    // The headline takes what is left, so one figure or two sit at the right edge. With none, the
    // headline is the whole band: no empty column.
    others >= 2
      ? 'sm:grid-cols-[1fr_auto_auto]'
      : others === 1
        ? 'sm:grid-cols-[1fr_auto]'
        : 'sm:grid-cols-1',
  )
// Figure, then label, on screen, though the label (`dt`) comes first in the markup.
const bandCell = 'flex flex-col sm:row-span-3 sm:grid sm:grid-rows-subgrid'
// The headline cell has a second column in a wide band, for its facts beside the figure. The hairline
// under it on a phone separates it from the figures below, so it is drawn only when there are some.
const bandHeadlineCell = (others: number) =>
  cn(
    '@4xl:grid-cols-[auto_1fr] @4xl:gap-x-6',
    others > 0 && 'border-b border-line pb-7 sm:border-b-0 sm:pb-0',
  )
// One line box for every figure: the headline's size, in the heading face (Newsreader, as the page
// title above), lining figures. A smaller figure is a span inside it, so it sits on the same
// baseline as the headline rather than on a line box of its own size.
// On a phone each figure has a row of its own and no baseline to share, so a smaller figure keeps
// its own line there: the headline's line box over it was empty space.
const bandFigureLine = 'font-heading font-semibold leading-none lining-nums'
const bandFigure = cn('order-1 sm:row-start-1 sm:text-display', bandFigureLine)
const bandLabel = 'order-2 mt-2.5 text-small text-fg-muted sm:col-start-1 sm:row-start-2'
// The headline's facts: under its label, or beside the figure in a wide band, with the last line on
// the figure's baseline.
const bandFacts = cn(
  'order-3 mt-3 text-small text-fg-muted sm:col-start-1 sm:row-start-3',
  '@4xl:col-start-2 @4xl:row-start-1 @4xl:mt-0 @4xl:self-baseline-last @4xl:whitespace-nowrap',
)

/** `text` with `figure` in it set apart: the number of a fact, in the text colour at weight 600. */
function withFigure(text: string, figure: string) {
  const at = text.indexOf(figure)
  if (at < 0) return text
  return (
    <>
      {text.slice(0, at)}
      <span className="font-semibold text-fg">{figure}</span>
      {text.slice(at + figure.length)}
    </>
  )
}

function HeroBand({
  members,
  recent,
  active,
  written,
  averageChars,
  replies,
}: {
  members: number | null | undefined
  recent: number
  active: number | null | undefined
  written: number
  averageChars: number | undefined
  replies: ReplyRate | undefined
}) {
  const t = useT()
  const {locale} = useLocale()
  if (!members) return null

  // Conversations and messages used to be here too, and again in the activity strip at the foot of
  // the page with the same values; they belong there, with the other counts of what members do.
  // Countries left for the map further down, which says "N countries and counting" itself.
  // Each fact only when its count is there and above zero: a flat month omits "+0".
  const facts = [
    recent > 0 && {
      key: 'recent',
      // The momentum of the headline figure. It was a gold pill on the chart card; here it is one
      // of the facts, so the number stays the one gold element.
      figure: `+${recent.toLocaleString(locale)}`,
      text: t('about.growth.recent', '+{count} this month', {count: recent.toLocaleString(locale)}),
      icon: true,
    },
    !!active && {
      key: 'active',
      figure: active.toLocaleString(locale),
      text: t('stats.highlight.active_count', '{count} active this month', {
        count: active.toLocaleString(locale),
      }),
    },
    // The chart's second line, counted the way the search lists profiles, so the band, the chart
    // and the search agree.
    written > 0 && {
      key: 'written',
      figure: written.toLocaleString(locale),
      text: t('stats.highlight.written', '{count} with a complete profile', {
        count: written.toLocaleString(locale),
      }),
    },
  ].filter((f): f is {key: string; figure: string; text: string; icon?: boolean} => !!f)

  const words = averageFreeTextWords(averageChars ?? 0)
  const others = [
    // Averaged over the profiles the search lists (`Stats.averageFreeTextChars`), hence "complete".
    // Under the same floors as on the home page: a small count or a short average is left out.
    members >= MIN_MEMBERS_SHOWN && words >= MIN_PROFILE_WORDS_SHOWN
      ? {
          label: t('stats.highlight.words', 'words per complete profile'),
          value: words.toLocaleString(locale),
        }
      : null,
    // Absent when the sample is too small, when under 70% were answered
    // (`MIN_REPLY_RATE_PUBLISHED`), and on a space's tab.
    replies && isReplyRatePublished(replies)
      ? {
          // Read as one sentence with its figure, like the home page's "62% of first messages get a reply".
          label: t('stats.highlight.replies', 'of first messages get a reply'),
          value: formatWholePercent(Math.round((replies.replied / replies.base) * 100), locale),
        }
      : null,
  ].filter((o): o is {label: string; value: string} => !!o)

  return (
    <div className="@container">
      <dl className={cn(bandBox, bandGrid(others.length))}>
        <div className={cn(bandCell, bandHeadlineCell(others.length))}>
          {/* Sentence case, not tracked capitals: uppercase labels run long in German and French, and
            "ACTIVE THIS MONTH" already wrapped on a phone in English. */}
          <dt className={bandLabel}>{t('stats.highlight.members', 'Members')}</dt>
          {/* Shown to the last member: "1.1K" hides every signup between 1,050 and 1,149, and this is
            the one number people come back to watch move. The one gold element of the band. Its
            last baseline is what the facts beside it align to. */}
          <dd
            className={cn(
              bandFigure,
              'text-display tracking-tight text-accent sm:self-baseline-last',
            )}
          >
            {members.toLocaleString(locale)}
          </dd>
          {!!facts.length && (
            <dd className={bandFacts}>
              <ul className="m-0 list-none space-y-0.5 p-0">
                {facts.map((f) => (
                  <li key={f.key}>
                    {withFigure(f.text, f.figure)}
                    {f.icon && (
                      <ArrowTrendingUpIcon
                        className="ml-1 inline size-icon-xs align-baseline"
                        strokeWidth={2.2}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </dd>
          )}
        </div>
        {others.map((o) => (
          <div key={o.label} className={bandCell}>
            <dt className={bandLabel}>{o.label}</dt>
            <dd className={cn(bandFigure, 'text-headline sm:self-end')}>
              <span className="text-headline leading-none tracking-tight text-fg">{o.value}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * The band while the numbers load: the same box, grid and cells, each placeholder on a line of the
 * loaded text's own size and line height, so the band does not grow when the numbers arrive. A
 * space's tab has no reply rate, so its skeleton has one figure at the right, as its band will.
 */
function HeroBandSkeleton({others}: {others: number}) {
  // Each bar sits at the top of a line of the loaded text's size and is shorter than it, so the line
  // keeps the text's own height. The label bars are about as wide as the English labels, so the
  // figures at the right do not move sideways when the numbers arrive.
  const bar = 'inline-block rounded-detail bg-surface-sunken align-top'
  const labelBars = ['w-40', 'w-44']
  return (
    <div aria-hidden className="@container">
      <div className={cn(bandBox, bandGrid(others), 'animate-pulse')}>
        <div className={cn(bandCell, bandHeadlineCell(others))}>
          <div className={cn(bandFigure, 'text-display sm:self-baseline-last')}>
            <span className={cn(bar, 'h-10 w-32')} />
          </div>
          <div className={bandLabel}>
            <span className={cn(bar, 'h-3 w-20')} />
          </div>
          <div className={bandFacts}>
            <div className="space-y-0.5">
              {['w-28', 'w-36', 'w-44'].map((width) => (
                <div key={width}>
                  <span className={cn(bar, 'h-3', width)} />
                </div>
              ))}
            </div>
          </div>
        </div>
        {labelBars.slice(0, others).map((width) => (
          <div key={width} className={bandCell}>
            <div className={cn(bandFigure, 'text-headline sm:self-end')}>
              {/* On the baseline, where the smaller digits stand, not at the top of the line. */}
              <span className={cn(bar, 'h-4 w-16 align-baseline sm:h-5')} />
            </div>
            <div className={bandLabel}>
              <span className={cn(bar, 'h-3 max-w-full', width)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Growth chart ────────────────────────────────────────────────────────────

// New profiles over the 30 days up to the last day in the series: the same figure the about page's
// growth badge shows, read from the same rows.
// The window is `monthlyJoiners`'s, the one of the README's badge and the People directory's banner.
// Counted up to the last day in the series and not to today, so the server and the browser print
// the same number from the same rows whatever the hour.
function recentGrowth(memberGrowth: Stats['memberGrowth']): number {
  if (!memberGrowth.length) return 0
  const lastDay = new Date(memberGrowth[memberGrowth.length - 1].day + 'T00:00:00.000Z')
  return monthlyJoiners(memberGrowth, lastDay)
}

function ChartCard({
  memberGrowth,
  // Read by the subtitle, commented out below.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  space,
}: {
  memberGrowth: Stats['memberGrowth']
  space: SpaceSlug | undefined
}) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const t = useT()
  return (
    <div className={cn(surface, 'p-5 sm:p-6')}>
      {/*<div className="mb-1">*/}
      {/*  /!* No title of its own: the section heading above already says "Growth over time", and a*/}
      {/*      "Member growth" under it said it twice. This line says what the two series are. *!/*/}
      {/*  /!*<p className="text-small text-fg-muted">*!/*/}
      {/*  /!*  /!* A space grows when members join it, which for most of them came after their profile. *!/*!/*/}
      {/*  /!*  {space*!/*/}
      {/*  /!*    ? t(*!/*/}
      {/*  /!*        'stats.chart.subtitle_space',*!/*/}
      {/*  /!*        'Members, and those with a complete profile, by the day they joined',*!/*/}
      {/*  /!*      )*!/*/}
      {/*  /!*    : t('stats.chart.subtitle', 'Members, and those with a complete profile, over time')}*!/*/}
      {/*  /!*</p>*!/*/}
      {/*  /!* The "+N this month" badge that sat here moved to the hero band, beside the headline*/}
      {/*      number it is the momentum of. *!/*/}
      {/*</div>*/}
      <ChartMembers memberGrowth={memberGrowth} />
    </div>
  )
}

// ─── Activity strip ──────────────────────────────────────────────────────────

/** A ratio to one decimal ("3.3"), or nothing when either side is missing or zero. */
function ratio(
  a: number | null | undefined,
  b: number | null | undefined,
  locale: string,
): string | undefined {
  if (!a || !b) return undefined
  return (a / b).toLocaleString(locale, {maximumFractionDigits: 1})
}

/**
 * What members do, as one surface cut into three by hairlines (conversations, compatibility,
 * democracy). It was three cards of two rows each, which made six bare totals look like more than they
 * were. Each part now also carries the one ratio that gives its totals a scale: a count of messages
 * says little until it is set against the number of conversations they were in.
 *
 * "Conversations" in every label: the rows said "Discussions", a word the rest of the app does not use
 * for them, under a panel titled "Conversations". The panel is "Messaging" so its title and its first
 * row are not the same word.
 *
 * Empty parts are dropped entirely rather than left as blank cells — a young platform may have votes
 * but no messages yet, and a hole in the row reads as a bug.
 */
function ActivitySection({
  members,
  prompts,
  answers,
  conversations,
  messages,
  proposals,
  ballots,
}: {
  members: number | null | undefined
  prompts: number | null | undefined
  answers: number | null | undefined
  conversations: number | null | undefined
  messages: number | null | undefined
  proposals: number | null | undefined
  ballots: number | null | undefined
}) {
  const t = useT()
  const {locale} = useLocale()
  const perConversation = ratio(messages, conversations, locale)
  const perMember = ratio(answers, members, locale)
  const perProposal = ratio(ballots, proposals, locale)
  const panels = [
    {
      title: t('stats.group.messaging', 'Messaging'),
      rows: [
        {label: t('stats.conversations', 'Conversations'), value: conversations},
        {label: t('stats.messages', 'Messages'), value: messages},
      ],
      note:
        perConversation &&
        t('stats.ratio.messages_per_conversation', '{count} messages per conversation', {
          count: perConversation,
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
                    {formatNumber(r.value as number, locale)}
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
}: {
  group: (typeof GROUPS)[number]
  demographics: Stats['demographics']
}) {
  const t = useT()
  // A field is absent when too few members answered it to publish; a group with none left is dropped.
  const fields = group.fields.filter((f) => demographics[f.field]?.items.length)
  if (!fields.length) return null
  const alone = group.fields.length === 1

  return (
    <div className="mt-10">
      {/* A field alone in its group has no title of its own, so its base's info icon sits at the right
          of the group heading, above the card's right padding. */}
      <StatTitleRow
        title={
          alone
            ? t(`stats.demographics.field.${fields[0].field}`, group.title)
            : t(`stats.demographics.group.${group.key}`, group.title)
        }
        base={alone ? demographics[fields[0].field]?.base : undefined}
        // The card's own padding on the right, so the icon lines up with the icons of the charts above.
        className={cn('mb-3', alone && 'pr-5 sm:pr-6')}
        titleClassName={cn(itemTitle, 'my-0')}
      />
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
            wide={alone}
            limit={f.limit}
          />
        ))}
      </div>
    </div>
  )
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

function Demographics({stats, space}: {stats: Stats; space: SpaceSlug | undefined}) {
  const t = useT()
  const {demographics, countries, countryCount} = stats
  const hasBars = GROUPS.some((g) => g.fields.some((f) => demographics[f.field]))
  const hasCountries = (countries?.length ?? 0) >= MIN_COUNTRIES
  const gender = genderSegments(demographics.gender, t)
  const age = ageSegments(demographics.age)

  if (!hasBars && !hasCountries && !gender.length && !age.length) return null

  return (
    <Section className={sectionGap}>
      <StatsSectionTitle>
        {/* One whole sentence per space rather than the space's name dropped into one: a name
            inserted into German or French would need its own case and gender. */}
        {space === 'vegan'
          ? t('stats.demographics.label_vegan', "Who's in the Vegan space")
          : space === 'impact'
            ? t('stats.demographics.label_impact', "Who's in the Impact space")
            : space === 'covid-conscious'
              ? t('stats.demographics.label_covid-conscious', "Who's in the Covid-conscious space")
              : t('stats.demographics.label', "Who's on Compass")}
      </StatsSectionTitle>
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
                base={demographics.gender?.base}
                segments={gender}
              />
            </Reveal>
          )}
          {!!age.length && (
            <Reveal delay={140}>
              <StatColumns
                title={t('stats.demographics.field.age', 'Age')}
                base={demographics.age?.base}
                columns={age}
              />
            </Reveal>
          )}
        </div>
      </div>

      {GROUPS.map((g) => (
        <DemographicGroup key={g.key} group={g} demographics={demographics} />
      ))}
    </Section>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Stats() {
  const t = useT()
  const router = useRouter()
  // `?space=vegan` or `?space=impact`; anything else is all of Compass.
  const space = isSpaceSlug(router.query.space) ? router.query.space : undefined
  const [statsData, setStatsData] = useState<Stats | undefined>(undefined)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // The query is empty until the router is ready, and loading before then would fetch the numbers
    // of all of Compass for a page that asked for a space.
    if (!router.isReady) return
    let current = true
    setLoading(true)
    async function load() {
      // No 'profiles' here: the anon/authenticated SELECT grant on that table was revoked (bulk-read
      // cap, migration 20260730_cap_profiles_users_reads.sql), so the PostgREST count threw and the
      // member count silently dropped out of the hero band. It comes from the cached /stats aggregate.
      // No 'private_user_message_channels' here either: the conversation count comes from /stats
      // (`conversations` = channels with at least one message), so the stats page and the
      // home/about stat bands report the same number. Counting the channels table instead also
      // counted channels created but never written in, which read higher than the about page.
      // No 'votes' or 'vote_results' either: neither is readable by the client roles (ballots and
      // anonymous authors are private), so both counts come from /stats.
      // No 'compatibility_answers' either, for the same reason: SELECT on it is revoked from the client
      // roles, so the count was refused and "Prompts answered" silently dropped out of its panel. With
      // that, nothing on this page is counted through PostgREST any more — every number is one cached
      // /stats call, which is also the only shape that keeps working as table grants are tightened.
      const [statsResult] = await Promise.allSettled([api('stats', space ? {space} : {})])

      // A later pick of the filter wins over an answer still on its way.
      if (!current) return
      setStatsData(statsResult.status === 'fulfilled' ? statsResult.value : undefined)

      setLoading(false)
    }

    void load()
    return () => {
      current = false
    }
  }, [router.isReady, space])

  return (
    <PageBase trackPageView={'stats'}>
      <SEO
        title={t('stats.seo.title', 'Platform Statistics & Growth')}
        description={t(
          'stats.seo.description',
          'Explore Compass platform growth metrics, member statistics, active conversations, and community engagement data.',
        )}
        url={statsHref(space)}
      />

      <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-12 sm:px-8">
        {/* ── Page header ── */}
        <div className="mb-10">
          <h1 className={cn(pageTitle, 'mb-4')}>{t('stats.title.v2', 'Statistics')}</h1>
          <p className="max-w-2xl text-lead leading-relaxed text-fg-muted">
            {/* Whole sentences per space, as for the demographics heading. */}
            {space === 'vegan'
              ? t(
                  'stats.subtitle_vegan',
                  "Here's exactly who is in the Vegan space and how it's growing.",
                )
              : space === 'impact'
                ? t(
                    'stats.subtitle_impact',
                    "Here's exactly who is in the Impact space and how it's growing.",
                  )
                : space === 'covid-conscious'
                  ? t(
                      'stats.subtitle_covid-conscious',
                      "Here's exactly who is in the Covid-conscious space and how it's growing.",
                    )
                  : t('stats.subtitle', "Explore who we are and how we're growing.")}
          </p>
          <div className="mt-6">
            <SpaceFilter space={space} />
          </div>
        </div>

        {/* ── Loading skeleton ── */}
        {loading && <HeroBandSkeleton others={space ? 1 : 2} />}

        {!loading && (
          <>
            {/* ── Hero band ── */}
            <HeroBand
              members={statsData?.profiles}
              recent={recentGrowth(statsData?.memberGrowth ?? [])}
              active={statsData?.activeMembers}
              // The same series the chart draws as its second line, so the two agree.
              written={sumBy(statsData?.memberGrowth ?? [], 'completed')}
              averageChars={statsData?.averageFreeTextChars}
              replies={statsData?.firstMessageReplies}
            />

            {/* ── Growth over time ── straight after the headline number: the page is called "Growth &
                Stats", and this used to sit below every demographic chart. */}
            {!!statsData?.memberGrowth?.length && (
              <Section className={sectionGap}>
                <StatsSectionTitle>{t('stats.group.growth', 'Growth over time')}</StatsSectionTitle>
                <ChartCard memberGrowth={statsData.memberGrowth} space={space} />
              </Section>
            )}

            {/* ── Who's on Compass (map, gender bar, age columns + demographic breakdowns) ── */}
            {statsData && <Demographics stats={statsData} space={space} />}

            {/* ── Activity & participation ── */}
            <ActivitySection
              members={statsData?.profiles}
              prompts={statsData?.compatibilityPrompts}
              answers={statsData?.compatibilityAnswers}
              conversations={statsData?.conversations}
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
