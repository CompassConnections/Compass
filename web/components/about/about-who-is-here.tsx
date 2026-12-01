import {type PublicSpotlight} from 'common/profiles/spotlights'
import {isReplyRatePublished} from 'common/stats'
import {sumBy} from 'lodash'
import {
  AboutBlock,
  AboutFigure,
  AboutPart,
  AboutText,
  AboutWide,
} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {MemberRow} from 'web/components/home/home-blocks'
import {DistRow} from 'web/components/widgets/stat-distribution'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useLiveMemberRow} from 'web/hooks/use-live-member-row'
import {useLocale, useT} from 'web/lib/locale'
import {CORE_AGE_BUCKETS, groupShareOf, profileWordsShown, shareOf} from 'web/lib/marketing-stats'
import {cn} from 'web/lib/util/cn'
import {localizeCountryName} from 'web/lib/util/location'

/** How many countries the margin lists. The whole list is on /stats. */
const TOP_COUNTRIES = 3

type Bar = {label: string; pct: number}

/**
 * A few bars in the margin. `title` is optional: the members' bars go without one, since each bar's
 * own label says what it counts. The rule above the figure is the title's when there is one, and
 * the bars' own otherwise, so the figure starts the same way either way.
 */
function Bars(props: {title?: string; bars: Bar[]; caption?: string}) {
  const {title, bars, caption} = props
  if (!bars.length) return null
  return (
    <AboutFigure caption={caption}>
      {title && (
        <p className="mb-3 mt-0 border-t border-line pt-3 text-small font-semibold text-fg">
          {title}
        </p>
      )}
      <div className={cn('flex flex-col gap-3', !title && 'border-t border-line pt-3')}>
        {bars.map((b) => (
          <DistRow key={b.label} label={b.label} pct={b.pct} widthPct={b.pct} stacked />
        ))}
      </div>
    </AboutFigure>
  )
}

/**
 * Where members live: the countries with the most members, as shares of those who gave one. Set in
 * the margin of "What Compass is not good at yet", beside the line on how thinly members are spread,
 * which is the sentence it illustrates. It sat in this part beside a paragraph on the spread; that
 * paragraph is gone, and the figure went with what it shows.
 */
export function WhereMembersLive() {
  const t = useT()
  const {locale} = useLocale()
  const {data} = useAPIGetter('stats', {})
  // Shares of the members who gave a country, so the bars add up with the rest of the list on /stats.
  const located = sumBy(data?.countries ?? [], 'count')
  const countries: Bar[] = located
    ? (data?.countries ?? []).slice(0, TOP_COUNTRIES).map((c) => ({
        label: localizeCountryName(c.country, locale),
        pct: Math.round((c.count / located) * 100),
      }))
    : []
  return (
    <Bars
      title={t('about.who.countries_title', 'Where members live')}
      bars={countries}
      // No link here: the members' bars in "Who is here" carry the one to every distribution, and
      // the line about men and women, just under this figure's own, links the same page.
      // caption={t('about.who.countries_caption', 'Read live.')}
    />
  )
}

/**
 * Part 4: who is on Compass. How small it is, who it has drawn, how often a first message is
 * answered, with the members' figures in the margin, and a row of members who agreed to be shown. What does not flatter it (the split between
 * men and women, how thinly members are spread) is stated once on the page, in the list of what
 * Compass is not good at yet, with what a member can do about it; it used to be said here as well.
 *
 * Every figure is read live from `/stats`, never written into the copy. Each sentence that names a
 * figure has a second wording without it, used while the numbers load and when the API cannot be
 * reached, so the paragraph reads complete either way and no sentence is left with a hole in it.
 *
 * The row is the home page's: the same component, the same members on a given day, picked on the
 * server when the page is built (`getMemberRow`) and dropped in the browser if one of them has
 * withdrawn since (`useLiveMemberRow`). Below the home page's floor there is no row, and no line
 * about it.
 */
export function AboutWhoIsHere(props: {row: PublicSpotlight[]}) {
  const t = useT()
  const {locale} = useLocale()
  const part = useAboutPart('who')
  const {data} = useAPIGetter('stats', {})
  const row = useLiveMemberRow(props.row)
  const n = (value: number) => value.toLocaleString(locale)

  const reply = data?.firstMessageReplies
  // Left out under `MIN_REPLY_RATE_PUBLISHED`, as on the home page: the API drops it from the
  // payload, and the check here covers a payload cached from before.
  const replyPct =
    reply && isReplyRatePublished(reply)
      ? Math.round((reply.replied / reply.base) * 100)
      : undefined
  // Under the same floor as the home page's figure (`profileWordsShown`): a short average is left out.
  const words = profileWordsShown(data?.averageFreeTextChars)

  const age = shareOf(data, 'age', CORE_AGE_BUCKETS)
  // const secular = groupShareOf(data, 'secular')
  const plantBased = groupShareOf(data, 'plantBased')
  const relationship = groupShareOf(data, 'seekingRelationship')

  const members: Bar[] = []
  if (age) members.push({label: t('about.who.bar_age', 'Aged 25 to 44'), pct: age.pct})
  // if (secular)
  //   members.push({label: t('about.who.bar_secular', 'Atheist or agnostic'), pct: secular.pct})
  if (relationship)
    members.push({
      label: t('about.who.bar_relationship', 'Looking for a relationship'),
      pct: relationship.pct,
    })
  if (plantBased)
    members.push({label: t('about.who.bar_plant', 'Vegetarian or vegan'), pct: plantBased.pct})

  return (
    <AboutPart {...part}>
      <AboutBlock
        aside={
          <Bars
            // title={t('about.who.bars_title', 'Of the members who answered')}
            bars={members}
            caption={t('about.who.bars_caption', '[Explore all the statistics](/stats).')}
          />
        }
      >
        <AboutText>
          {data?.profiles && data.activeMembers
            ? t(
                'about.who.size',
                'Our community is small but we are growing rapidly. {members} people have a profile today, and {active} of them were active in the past month.',
                {members: n(data.profiles), active: n(data.activeMembers)},
              )
            : t(
                'about.who.size_plain',
                'Our community is small but we are growing rapidly. The [statistics page](/stats) has the member count.',
              )}
        </AboutText>
        {/* One paragraph: who has come, how much they write and that they answer. Each figure is
            left out on its own when missing (words under the floor, no conversation old enough to
            count yet), and the first half stands alone when both are. */}
        <AboutText>
          {words !== undefined && replyPct !== undefined
            ? t(
                'about.who.kind_words_replies',
                'So far we have drawn many effective altruists, vegans and non-profit workers. Members reply to {pct}% of first messages.',
                {words: n(words), pct: replyPct},
              )
            : words !== undefined
              ? t(
                  'about.who.kind_words',
                  'So far we have drawn many effective altruists, vegans and non-profit workers. Members write {words} words on average on their profile.',
                  {words: n(words)},
                )
              : replyPct !== undefined
                ? t(
                    'about.who.kind_replies',
                    'So far we have drawn many effective altruists, vegans and non-profit workers. Members reply to {pct}% of first messages.',
                    {pct: replyPct},
                  )
                : t(
                    'about.who.kind',
                    'So far we have drawn many effective altruists, vegans and non-profit workers.',
                  )}
        </AboutText>
      </AboutBlock>

      {!!row.length && (
        <AboutWide>
          <AboutFigure
            caption={t(
              'home.whos_here.row_note',
              'Members of Compass, shown with their permission.',
            )}
          >
            <MemberRow row={row} className="mt-0" />
          </AboutFigure>
        </AboutWide>
      )}
    </AboutPart>
  )
}
