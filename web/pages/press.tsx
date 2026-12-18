import {
  ArrowUpRightIcon,
  CheckIcon,
  ClipboardDocumentIcon,
  MicrophoneIcon,
  NewspaperIcon,
  PlayCircleIcon,
} from '@heroicons/react/24/outline'
import {defaultLocale, githubRepo, supportEmail, xLink} from 'common/constants'
import Link from 'next/link'
import {ComponentType, ReactNode, SVGProps, useMemo, useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {PageBase} from 'web/components/page-base'
import {OutletId, OutletLogo, OUTLETS} from 'web/components/press/press-logos'
import {SEO} from 'web/components/SEO'
import {itemTitle, pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {Section} from 'web/components/widgets/surface'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useIsClient} from 'web/hooks/use-is-client'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {copyToClipboard} from 'web/lib/util/copy'

type IconType = ComponentType<SVGProps<SVGSVGElement>>

/**
 * What kind of coverage an item is.
 *
 * Not decoration: a reader scanning this page wants to know whether a link costs them thirty seconds or
 * half an hour, and "RCF" alone does not say "this is a radio interview". It also picks the verb on the
 * call to action — "Listen", "Watch", "Read" — which was previously a bare underlined title for all five.
 */
type Medium = 'article' | 'radio' | 'video'

type PressItem = {
  id: number
  title: string
  outlet: OutletId
  medium: Medium
  date: string
  url: string
  summary?: string
  language: 'en' | 'fr' | 'de'
}

const pressItems: PressItem[] = [
  {
    id: 5,
    title: 'Compass, une application de rencontre belge',
    outlet: 'rcf',
    medium: 'radio',
    date: '2026-02-09',
    url: 'https://www.rcf.fr/culture/le-temps-dun-cafe?episode=657722',
    summary:
      'Radio interview with Martin; he explains his background, his philosophy of learning through practice, and the creation of a meeting app designed differently. The discussion covers the pitfalls of traditional apps (addiction, swiping, data exploitation), the emphasis on interests and values over physical appearance, and the goal of fostering deeper friendships, professional connections, or romantic relationships. Martin also details the choice of an open-source, free, and transparent model, its international development, and the audience-related challenges to make the tool genuinely useful for users.',
    language: 'fr',
  },
  {
    id: 4,
    title:
      'Un Havelangeois lance Compass, une appli de rencontre qui mise avant tout sur la personnalité : "Les recherches se font via des mots-clés spécifiques"',
    outlet: 'dh',
    medium: 'article',
    date: '2026-01-21',
    url: 'https://www.dhnet.be/regions/namur/2026/01/21/un-havelangeois-lance-compass-une-appli-de-rencontre-qui-mise-avant-tout-sur-la-personnalite-les-recherches-se-font-via-des-mots-cles-specifiques-6ZBEE4GNVZHHZBWH5PFXNLD4WI/',
    summary:
      'Belgian and local article about the beginnings of Compass. Developed in just eight weeks and offered for free, Compass stands out from mainstream apps by eliminating hidden algorithms and swiping mechanisms, favoring instead a keyword-based search focused on values, interests, and personality, with photos being secondary. As an open-source project, Compass embraces a non-profit, community-driven approach. Four months after launch, it counts just over 400 users, with ambitions to reach a critical local mass.',
    language: 'fr',
  },
  {
    id: 3,
    title:
      'Un Havelangeois lance Compass, une appli de rencontre qui mise avant tout sur la personnalité : "Les recherches se font via des mots-clés spécifiques"',
    outlet: 'lavenir',
    medium: 'article',
    date: '2026-01-21',
    url: 'https://www.lavenir.net/regions/namur/2026/01/21/un-havelangeois-lance-compass-une-appli-de-rencontre-qui-mise-avant-tout-sur-la-personnalite-les-recherches-se-font-via-des-mots-cles-specifiques-LPAHVUX5VFAOFGZ4X3UJDXZD2Q/',
    language: 'fr',
  },
  {
    id: 2,
    title: 'Martin Braquet, un jeune ingénieur havelangeois, sort son appli de rencontre éthique.',
    outlet: 'matele',
    medium: 'video',
    date: '2026-01-17',
    url: 'https://www.facebook.com/reel/757129776892904',
    summary:
      'Short video (Facebook Reel) showcasing Compass in a fun and dynamic way. Martin Braquet, a young engineer from Havelange, introduces his ethical dating app. This is a different approach. Compass is non-profit, designed to create connections. The platform is open, collaborative, with no opaque algorithms. And without the pressure of profile photos.',
    language: 'fr',
  },
  {
    id: 1,
    title: 'Une application qui réinvente les rencontres en ligne développée par un Havelangeois',
    outlet: 'matele',
    medium: 'video',
    date: '2026-01-15',
    url: 'https://www.matele.be/une-application-qui-reinvente-les-rencontres-en-ligne-developpee-par-un-havelangeois',
    summary:
      'Belgian and local video report describing Compass as an open-source platform that sits between a dating app and a social network, breaking with conventional approaches by eliminating hidden algorithms and the emphasis on photos. Created by engineer Martin Braquet from Havelange, it allows users to search profiles based on values and interests for friendly, professional, or romantic relationships. Designed as a sort of "library" of profiles with filtering capabilities, Compass aims to recreate social connections. Free, ad-free, and already with over 400 users.',
    language: 'fr',
  },
]

/**
 * Public posts about Compass that are not journalism: members and other people, on their own accounts.
 *
 * Kept apart from `pressItems` on purpose. The band under the header counts stories and outlets, and a
 * Reddit thread is neither; listing it among the coverage would let the page claim more press than it
 * has. The section that shows these has its own heading, and its first line says who wrote them.
 *
 * `place` is a proper name and is not translated. `text` is ours, a description and never the post's
 * own words, and is translated under `press.posts.text.<id>`. Nobody is named: the link shows the
 * author as they chose to appear there, and a member is named on this site only if they agreed
 * (docs/user-acquisition.md).
 */
type CommunityPost = {
  id: string
  place: string
  url: string
  text: string
  /** A feed of many posts rather than one: changes the call to action from "Read the post". */
  feed?: boolean
}

const communityPosts: CommunityPost[] = [
  {
    id: 'x',
    place: 'X',
    url: `${xLink}/reposts`,
    text: 'Reposted from our account: why a site that is cheap to host can serve its members rather than revenue, searchable profiles like the early OkCupid, and a keyword search that gives unusually good matches.',
    feed: true,
  },
  {
    id: 'reddit-vegandating',
    place: 'Reddit, r/VeganDating',
    url: 'https://www.reddit.com/r/VeganDating/comments/1ycxf9r/vegan_beans_the_universe_finally_stopped_trolling/',
    text: 'A vegan member tells the story of their dating life on the apps, and what changed for them on Compass.',
  },
  {
    id: 'reddit-covidlonghaulers',
    place: 'Reddit, r/covidlonghaulers',
    url: 'https://www.reddit.com/r/covidlonghaulers/comments/1yo23ye/new_covidconscious_space_is_live_on_a_different/',
    text: 'A member who suggested a Covid-conscious space after Refresh Connections closed tells people living with long covid that it has opened on Compass, with filters, compatibility questions and profile sections about chronic illness, disability and COVID precautions.',
  },
  {
    id: 'facebook-recommendation',
    place: 'Facebook',
    url: 'https://www.facebook.com/rob.buser.104/posts/pfbid02j5rdh5J7FJFjujeWzcTrCjVBBXHogCmS1poUiywSUBebZu85D3j1CE4rwsQrxGXpl',
    text: 'A public post recommending Compass to single friends as a free, non-profit alternative to the dating apps.',
  },
]

// ─── Item chrome ──────────────────────────────────────────────────────────────

const MEDIUM_ICON: Record<Medium, IconType> = {
  article: NewspaperIcon,
  radio: MicrophoneIcon,
  video: PlayCircleIcon,
}

function useMediumLabels() {
  const t = useT()

  const label: Record<Medium, string> = {
    article: t('press.medium.article', 'Article'),
    radio: t('press.medium.radio', 'Radio'),
    video: t('press.medium.video', 'Video'),
  }
  // The verb has to match the medium or the page promises the wrong thing: "Read the coverage" on a
  // fifty-minute radio episode is a small lie about what the click costs.
  const action: Record<Medium, string> = {
    article: t('press.action.article', 'Read the article'),
    radio: t('press.action.radio', 'Listen to the interview'),
    video: t('press.action.video', 'Watch the report'),
  }

  return {label, action}
}

/**
 * The locale to format dates in — the default one until the client has mounted.
 *
 * This is what makes locale-formatted dates safe on this page, and it is not optional. `useT` loads its
 * message bundle in an effect, so every translated string is English on the server *and* on the first
 * client render, and only swaps afterwards. `Intl` is synchronous and would not wait: formatting straight
 * off the context locale renders "9 février 2026" into a tree the server rendered as "February 9, 2026",
 * which is a hydration mismatch — and is why the previous version of this page had its locale-formatted
 * date commented out beside a raw ISO string. Deferring by one render puts the date on exactly the same
 * schedule as the text around it.
 */
function useDateLocale(): Intl.LocalesArgument {
  const {locale} = useLocale()
  const isClient = useIsClient()
  return isClient ? locale : defaultLocale
}

/**
 * The date, formatted in the reader's own locale.
 *
 * Pinned to UTC, which is the other half of what makes it safe: these are plain calendar dates with no
 * time, so without a fixed zone a reader west of Greenwich gets yesterday.
 */
function PressDate({date}: {date: string}) {
  const locale = useDateLocale()

  const formatted = useMemo(() => {
    try {
      return new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      })
    } catch {
      return date
    }
  }, [date, locale])

  return (
    <time dateTime={date} className="text-small text-fg-subtle tabular-nums">
      {formatted}
    </time>
  )
}

/**
 * Medium, date and language, as one quiet line of metadata.
 *
 * Plain text set apart by space. The medium was a tinted pill in bold capitals and the three were
 * joined by middle dots; both are on the guidelines' list (docs/ui-guidelines.md §2, §3, §7), and a
 * pill is the shape of a control, which this is not. The icon stays: it is what tells a radio
 * interview from an article before the word is read.
 */
function ItemMeta({item, className}: {item: PressItem; className?: string}) {
  const t = useT()
  const {label} = useMediumLabels()
  const Icon = MEDIUM_ICON[item.medium]

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-fg-subtle',
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5 font-medium text-fg-muted">
        <Icon className="size-icon-xs" strokeWidth={2} aria-hidden />
        {label[item.medium]}
      </span>
      <PressDate date={item.date} />
      <span>{t(`languages.${item.language}`, item.language.toUpperCase())}</span>
    </div>
  )
}

/**
 * The editorial summary.
 *
 * Still labelled as ours — these are not the outlets' own standfirsts and the page should not let anyone
 * think they are. The label is a line above the text rather than a bolded run-in, so the summary reads
 * as prose instead of as a field with a caption glued to its front. It is in sentence case: it was an
 * uppercase eyebrow, which the guidelines rule out (docs/ui-guidelines.md §2).
 */
function Summary({item, clamp}: {item: PressItem; clamp?: boolean}) {
  const t = useT()
  if (!item.summary) return null

  return (
    <div className="mt-3 max-w-3xl">
      <p className="mt-0 mb-1 text-small font-medium text-fg-muted">
        {t('press.summary', 'Summary (Compass editorial)')}
      </p>
      <p
        className={cn(
          'm-0 text-body leading-relaxed text-fg-muted',
          // The rows below the lead item are a scan, not a read: three lines is enough to tell whether
          // the piece is worth opening, and un-clamped these summaries run to a full paragraph each and
          // the list stops being scannable at all.
          clamp && 'line-clamp-3',
        )}
      >
        {t(`press.summary.${item.id}`, item.summary)}
      </p>
    </div>
  )
}

/** The call to action at the base of a row. Not a real link — the whole row is the link. */
function ItemCTA({medium, className}: {medium: Medium; className?: string}) {
  const {action} = useMediumLabels()

  return <ActionLabel className={className}>{action[medium]}</ActionLabel>
}

/**
 * The words and arrow of a call to action, for a row that is itself the link.
 *
 * Split out of `ItemCTA` when the posts list arrived: its rows need the same mark with a label that
 * does not come from a press medium.
 */
function ActionLabel({children, className}: {children: ReactNode; className?: string}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-small font-semibold text-accent-fg',
        className,
      )}
    >
      {children}
      <ArrowUpRightIcon
        className="size-icon-sm transition-transform duration-(--duration-fast) ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        strokeWidth={2}
      />
    </span>
  )
}

/**
 * One piece of coverage: logo rail, then the piece. A row between hairlines.
 *
 * Every item was a card (the newest a large one with its own headline size, the rest a stack of
 * smaller ones), each with a gold edge on hover. A list is rows, and a card is for one object standing
 * alone (docs/ui-guidelines.md §3, §7). The newest still leads: it is first, and `lead` gives it its
 * summary in full where the others stop at three lines. On hover the title takes the accent and the
 * arrow moves, and that is all.
 *
 * The logo is the left rail rather than a byline in the text because it is what the eye actually uses to
 * navigate this list — four outlets, five items, and two of those items are the same syndicated article
 * carried by two different papers. The mark distinguishes them instantly; the identical headlines do not.
 */
function CoverageRow({item, lead}: {item: PressItem; lead?: boolean}) {
  const {name} = OUTLETS[item.outlet]

  return (
    <li className="border-b border-line">
      <Link
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group -mx-3 flex flex-col gap-4 rounded-detail px-3 py-7 sm:flex-row sm:gap-8"
      >
        <div className="flex items-center gap-4 sm:block sm:w-24 sm:shrink-0">
          <OutletLogo outlet={item.outlet} size="sm" />
          {/* The outlet's name in text as well as in the mark: the logos are images, and a name that only
              exists inside a PNG is a name a screen reader user gets once, as alt text, with no emphasis. */}
          <span className="text-small font-semibold text-fg-muted sm:mt-2 sm:block sm:text-center">
            {name}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <ItemMeta item={item} />
          <h3
            className={cn(
              itemTitle,
              'mt-2 mb-0 max-w-3xl text-balance transition-colors group-hover:text-accent-fg',
            )}
          >
            {item.title}
          </h3>
          <Summary item={item} clamp={!lead} />
          <ItemCTA medium={item.medium} className="mt-4" />
        </div>
      </Link>
    </li>
  )
}

// ─── Posts elsewhere ──────────────────────────────────────────────────────────

/**
 * The posts by members and other people, as rows between hairlines.
 *
 * Rows and not cards (docs/ui-guidelines.md §3, "a list is rows"), and smaller than the coverage above
 * on purpose: an outlet's report and a post on someone's own account are not the same weight of
 * evidence, and the page should not draw them as if they were. No logo, no date, no summary label.
 */
function CommunityPosts({posts}: {posts: CommunityPost[]}) {
  const t = useT()

  return (
    <ul className="m-0 list-none border-t border-line p-0">
      {posts.map((post) => (
        <li key={post.id} className="border-b border-line">
          <Link
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group -mx-3 flex flex-col gap-2 rounded-detail px-3 py-5 sm:flex-row sm:items-baseline sm:gap-8"
          >
            <span className="text-small font-semibold text-fg transition-colors group-hover:text-accent-fg sm:w-52 sm:shrink-0">
              {post.place}
            </span>
            {/* The call to action under the description, as in the coverage rows, not in a third
                column: beside the place and the action the description was left a column some 340px
                wide on a laptop, and the longest one ran to five lines. */}
            <span className="flex min-w-0 flex-1 flex-col items-start gap-2">
              <span className="max-w-3xl text-body leading-relaxed text-fg-muted">
                {t(`press.posts.text.${post.id}`, post.text)}
              </span>
              <ActionLabel>
                {post.feed
                  ? t('press.posts.action.feed', 'See the posts')
                  : t('press.posts.action.post', 'Read the post')}
              </ActionLabel>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

// ─── Header count ─────────────────────────────────────────────────────────────

/**
 * The coverage counted in one sentence, under the page's intro.
 *
 * It sat under a strip of the four outlets' logos, in a band between two rules. The strip went when the
 * coverage became rows: each row opens with its outlet's logo, so the same four marks stood twice in
 * one screen, and at that size the tiles read as four buttons. `/about` keeps the strip (`PressLogos`),
 * where there is no list under it.
 *
 * The three numbers are derived from `pressItems`, never typed in, so adding a sixth item can't leave the
 * page claiming five. They are one sentence: they were three fragments joined by middle dots
 * (docs/ui-guidelines.md §3).
 */
function CoverageCount({items}: {items: PressItem[]}) {
  const t = useT()
  const locale = useDateLocale()

  const outlets = new Set(items.map((i) => i.outlet)).size
  const since = useMemo(() => {
    const earliest = items.map((i) => i.date).sort()[0]
    if (!earliest) return null
    try {
      return new Date(`${earliest}T00:00:00Z`).toLocaleDateString(locale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    } catch {
      return earliest
    }
  }, [items, locale])

  return (
    <p className="mt-3 mb-0 text-small text-fg-subtle">
      {t('press.band.sentence', '{stories} stories in {outlets} outlets since {since}', {
        stories: items.length,
        outlets,
        since,
      })}
    </p>
  )
}

// ─── Media kit ────────────────────────────────────────────────────────────────

/**
 * The paragraph a journalist can paste without having to write one themselves — with the button that
 * puts it on their clipboard.
 *
 * Every claim in it is one this site already makes and can back up (free, open source, donation-funded,
 * member-governed, started in Belgium by Martin), which is the only reason it can be handed out
 * pre-written. Its second and third sentences say why Compass is needed beside the other apps: what
 * an app is paid for (docs/user-acquisition.md §10.1), stated about the way of earning money and
 * about no app by name. Deliberately no member count: a boilerplate is copied once and quoted for months, and a
 * headcount is the one figure here that would be wrong by the time it ran.
 *
 * Text on the page, with no card around it. It used to be a card holding the facts panel as a second
 * card (docs/ui-guidelines.md §7, "cards nested in cards"); the facts are now the column beside it.
 */
function Boilerplate() {
  const t = useT()
  const [copied, setCopied] = useState(false)

  const text = t(
    'press.boilerplate.text.v2',
    'Compass (compassmeet.com) is a free, open-source directory for people looking for a life partner and friends who share their values. Most dating apps are paid by subscription or by advertising, so they earn for as long as their users keep looking. Compass has no ads, no subscriptions and no venture capital, so it earns nothing from the time its members spend on it. There is no feed and no swiping. Members write a long profile in their own words and search the others with tens of filters and keywords. A first message has to be several sentences long and say something about the profile it answers. Volunteers build it and donations pay for it. Martin Braquet, an engineer, started it in Belgium.',
  )

  const onCopy = () => {
    copyToClipboard(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="min-w-0">
      {/* No eyebrow over it: "Boilerplate" is newsroom jargon, and a label above a heading is on
          the guidelines' list (docs/ui-guidelines.md §2, §7). The heading is the shared
          `itemTitle`, one level under the section's "Media kit". */}
      <h3 className={cn(itemTitle, 'mt-0 mb-3 text-balance')}>
        {t('press.boilerplate.title', 'Copy as it is')}
      </h3>
      {/* `max-w-xl`, not `2xl`: a slightly narrower measure both reads better and makes the copy
          column roughly as tall as the facts beside it. */}
      <p className="m-0 max-w-xl text-body leading-relaxed text-fg-muted">{text}</p>
      <button
        type="button"
        onClick={onCopy}
        className={cn(buttonClass('md', 'secondary'), 'mt-5 gap-2')}
      >
        {copied ? (
          <CheckIcon className="size-icon-sm" strokeWidth={2.5} aria-hidden />
        ) : (
          <ClipboardDocumentIcon className="size-icon-sm" strokeWidth={2} aria-hidden />
        )}
        {copied
          ? t('press.boilerplate.copied', 'Copied!')
          : t('press.boilerplate.copy', 'Copy text')}
      </button>
    </div>
  )
}

/**
 * The facts a journalist checks before filing, in the order they get asked for.
 *
 * The member count is queried rather than written down — same rule as `StatBand` and `MemberGrowth` — and
 * its row simply doesn't render if the call comes back empty, because a press page quoting a stale or
 * zeroed figure is worse than one that doesn't quote it at all. Everything else here is policy or fact,
 * not measurement, so it is static.
 *
 * Labels and values with no box and no rules between them: the fixed label column lines the rows up
 * (docs/ui-guidelines.md §3, "label-and-value pairs get no rules between them").
 */
function FastFacts() {
  const t = useT()
  const {data} = useAPIGetter('stats', {})

  // No "what is it" row: the boilerplate immediately to the left is that answer at full length, and
  // repeating it in four words beside itself is the sort of duplication that makes a panel look padded.
  const facts: {label: string; value: ReactNode}[] = [
    {label: t('press.facts.founder', 'Founder'), value: 'Martin Braquet'},
    {label: t('press.facts.based', 'Based'), value: t('press.facts.based_value', 'Belgium')},
    {
      label: t('press.facts.price', 'Price'),
      value: t('press.facts.price_value', 'Free'),
    },
    {
      label: t('press.facts.platforms', 'Platforms'),
      value: t('press.facts.platforms_value', 'Web, Android, iPhone'),
    },
    {
      label: t('press.facts.languages', 'Interface'),
      value: t('press.facts.languages_value', 'English, French, German'),
    },
    {
      label: t('press.facts.source', 'Source'),
      value: (
        <Link
          href={githubRepo}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-accent-fg underline-offset-4 hover:underline"
        >
          GitHub
        </Link>
      ),
    },
  ]

  // Leads the panel when it's there: it's the first thing anyone writing about a young platform asks.
  if (data?.profiles) {
    facts.unshift({
      label: t('press.facts.members', 'Members'),
      value: (
        <span className="tabular-nums">
          {data.profiles.toLocaleString('en-US')}{' '}
          <span className="text-fg-subtle">{t('press.facts.members_live', '(live)')}</span>
        </span>
      ),
    })
  }

  return (
    <div>
      {/* A heading in sentence case, not an uppercase eyebrow (docs/ui-guidelines.md §2). */}
      <h3 className={cn(itemTitle, 'mt-0 mb-2')}>{t('press.facts.title', 'Fast facts')}</h3>
      <dl className="m-0">
        {facts.map((f) => (
          <div key={f.label} className="flex items-baseline gap-4 py-1.5">
            <dt className="w-28 shrink-0 text-small text-fg-muted">{f.label}</dt>
            <dd className="m-0 min-w-0 flex-1 text-small leading-snug text-fg">{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/**
 * One of the two actions of the media kit: assets to download, a person to email.
 *
 * A heading, a line and a button on the page itself. Each was a card with an icon in a tinted tile and
 * a gold edge on hover, which is the generated look the guidelines list (docs/ui-guidelines.md §7:
 * every item its own card, an icon tile over every heading), and the hover promised a click the card
 * did not take: only the button is a link. The button is the one thing here that responds.
 */
function KitAction({
  title,
  text,
  buttonLabel,
  buttonUrl,
  primary,
}: {
  title: string
  text: string
  buttonLabel: string
  buttonUrl: string
  primary?: boolean
}) {
  return (
    // A column with the button pushed to its foot: in French one of the two lines wraps and the
    // other does not, and the two buttons of the row stood 26px apart in height.
    <div className="flex h-full flex-col">
      <h3 className={cn(itemTitle, 'mt-0 mb-2')}>{title}</h3>
      <p className="mt-0 mb-5 max-w-md text-body leading-relaxed text-fg-muted">{text}</p>
      {/* Same hierarchy as the about page: one filled CTA per group, everything else outlined, so the
          two actions don't shout at each other. */}
      <Link
        href={buttonUrl}
        target={buttonUrl.startsWith('http') ? '_blank' : undefined}
        rel={buttonUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
        className={cn(buttonClass('md', primary ? 'primary' : 'secondary'), 'mt-auto w-fit')}
      >
        {buttonLabel}
      </Link>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PressPage() {
  const t = useT()

  // Newest first, and sorted rather than assumed: the array is maintained by hand and the ordering is
  // load-bearing now that the first item is the lead and shows its summary in full.
  const items = useMemo(() => [...pressItems].sort((a, b) => b.date.localeCompare(a.date)), [])

  return (
    <PageBase trackPageView={'press'}>
      <SEO
        title={t('press.seo.title', 'Press - Compass')}
        description={t(
          'press.seo.description',
          'Latest press coverage and media mentions of Compass',
        )}
        url={'/press'}
      />

      {/* `max-w-6xl` and left-aligned, matching `/about`: a centred `max-w-4xl` column left roughly half
          the screen empty at desktop widths, and this page has a logo rail beside each piece and a
          two-column media kit that both want the room.

          No card on this page, and no `Reveal`: a list is rows between hairlines, a card is for one
          object standing alone, and a fade on every block as it scrolls in is on the same list
          (docs/ui-guidelines.md §3, §4, §7). What separates the parts is space, a heading and a
          hairline. */}
      <div className="mx-auto max-w-6xl px-5 pb-24 pt-12 sm:px-8">
        {/* ── Page header ── */}
        <div className="mb-10">
          <h1 className={cn(pageTitle, 'mb-5 max-w-3xl')}>
            {t('press.headline', 'Compass in the press')}
          </h1>
          <p className="m-0 max-w-2xl text-lead leading-relaxed text-fg-muted sm:text-lead/7">
            {t('press.subtitle', 'Latest news and media coverage about Compass')}
          </p>
          {items.length > 0 && <CoverageCount items={items} />}
        </div>

        {/* ── Coverage ──
            The language grouping is gone. It put every item under an "FR" heading — one group, every
            time — which cost a heading's worth of vertical space to tell the reader nothing. Each item
            now carries its own language in its metadata line, which is where it does work: next to the
            medium, where a reader is deciding whether to click. */}
        {items.length > 0 && (
          // Less space above than the other sections: it follows the page header directly, with no
          // band between them any more.
          <Section className="pt-2 sm:pt-4">
            {/* A plain `sectionTitle`, as on the help and legal pages. It was the about page's
                `SectionLabel`, an uppercase eyebrow with a trailing rule (docs/ui-guidelines.md §2, §7). */}
            <h2 className={cn(sectionTitle, 'mt-0 mb-5')}>
              {t('press.coverage.label', 'Coverage')}
            </h2>

            <ul className="m-0 list-none border-t border-line p-0">
              {items.map((item, i) => (
                <CoverageRow key={item.id} item={item} lead={i === 0} />
              ))}
            </ul>
          </Section>
        )}

        {items.length === 0 && (
          <p className="mt-10 mb-0 text-body text-fg-muted">
            {t(
              'press.no_articles',
              'No press articles available at the moment. Please check back later.',
            )}
          </p>
        )}

        {/* ── Posts elsewhere ──
            Under the coverage and above the media kit: the reader who came for what is said about
            Compass gets all of it before the downloads. Its own heading keeps these apart from the
            coverage, and the intro says who wrote them. */}
        <Section>
          <h2 className={cn(sectionTitle, 'mt-0 mb-3')}>
            {t('press.posts.title', 'Posts about Compass')}
          </h2>
          <p className="mt-0 mb-6 max-w-2xl text-body leading-relaxed text-fg-muted">
            {t('press.posts.intro', 'Written by members and other people on their own accounts.')}
          </p>

          <CommunityPosts posts={communityPosts} />
        </Section>

        {/* ── Media kit ──
            Moved below the coverage. It used to open the page, which meant a reader who arrived from an
            article — the overwhelming majority here — met a logo download before a single story. The
            people who want a media kit are a small, motivated minority and will scroll for it.

            One grid for its four parts, so the two actions sit under the text and the facts on the
            same two column edges. */}
        <Section>
          <h2 className={cn(sectionTitle, 'mt-0 mb-6')}>{t('press.media_kit', 'Media kit')}</h2>

          <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <Boilerplate />
            <FastFacts />
            <KitAction
              title={t('press.brand_assets', 'Brand assets')}
              text={t('press.brand_assets_description', 'Download our logo and brand guidelines.')}
              buttonLabel={t('press.download_assets', 'Download assets')}
              buttonUrl="https://github.com/CompassConnections/assets/archive/refs/heads/main.zip"
              primary
            />
            <KitAction
              title={t('press.contact', 'Press contact')}
              text={t('press.contact_description', 'For press inquiries, please contact our team.')}
              buttonLabel={t('press.contact_us', 'Contact us')}
              buttonUrl={`mailto:${supportEmail}`}
            />
          </div>
        </Section>
      </div>
    </PageBase>
  )
}
