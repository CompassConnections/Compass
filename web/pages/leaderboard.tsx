import {ArrowRightIcon} from '@heroicons/react/24/outline'
import {TrophyIcon} from '@heroicons/react/24/solid'
import {ReferralLeaderboardEntry} from 'common/referrals'
import {countBy, range, uniq, uniqBy} from 'lodash'
import Link from 'next/link'
import {ReactNode} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {Avatar} from 'web/components/widgets/avatar'
import {pageTitle} from 'web/components/widgets/headings'
import {Reveal} from 'web/components/widgets/reveal'
import {Skeleton, SkeletonBar, SkeletonDisc} from 'web/components/widgets/skeleton'
import {eyebrow} from 'web/components/widgets/surface'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Who has brought the most people to Compass.
 *
 * **Direct referrals, not constellations.** `/constellation` already shows the recursive picture, and
 * it is the right shape for *your own* sky because extent is the interesting thing there. It is the
 * wrong shape for a ranking: a recursive total is mostly a function of when you joined and what the
 * people you invited did afterwards, so a board built on it would rank seniority and call it effort.
 * The number here is the one a member can actually move this week.
 *
 * **The reader's own row is never off the page.** A board you cannot find yourself on is a page you
 * read once. So the caller's row is fetched regardless of rank and either highlighted in place or
 * pinned to the bottom of the list, and the empty case — nobody invited yet — gets the invite CTA
 * rather than a blank slot, because for that reader the board is an advert, not a scoreboard.
 *
 * **Podium, then list.** The top three get avatars at size and a bar of their own; everyone below is a
 * row. Splitting them is not decoration: fifty identical rows have no shape, and the three positions
 * anyone is actually competing for should be legible before you scroll.
 */
export default function LeaderboardPage() {
  const t = useT()
  const user = useUser()

  const {data} = useAPIGetter('get-referral-leaderboard', {})

  // `undefined` while auth is still resolving, `null` once it has resolved to nobody. The difference
  // matters here: rendering the signed-out copy during the undefined window would flash "you are not
  // on the board" at a member who is on it, so anything that depends on who is reading waits.
  const signedOut = user === null
  const authResolved = user !== undefined

  const title = t('leaderboard.title', 'Who has brought the most people')

  const podium = data?.entries.slice(0, 3) ?? []
  const rest = data?.entries.slice(3) ?? []

  // Every bar is measured against the leader, so the first bar is always full and the rest are honest
  // fractions of it. Guarded because a board whose leader has brought zero people cannot exist — you
  // are only on it at all if you brought someone — but a division by zero would take the page with it.
  const topCount = data?.entries[0]?.direct ?? 0

  // In the list, or only in `you`? Decides between highlighting a row that is already there and
  // pinning a second one below the fold — never both, which would read as two different people.
  const youInList = !!data?.you && data.entries.some((e) => e.userId === data.you?.userId)

  const tied = tiedRanks([...(data?.entries ?? []), ...(data?.you ? [data.you] : [])])

  return (
    <PageBase trackPageView={'referral leaderboard'} className="col-span-10">
      <SEO
        title={t('leaderboard.seo_title', 'Referral leaderboard')}
        description={t(
          'leaderboard.seo',
          'The members who have personally invited the most people to Compass.',
        )}
      />

      <Col className="mx-auto w-full max-w-4xl px-4 pb-24 sm:px-6">
        <header className="relative pt-8">
          <h1 className={cn(pageTitle, 'mt-3 max-w-3xl')}>{title}</h1>
          {/*<p className="text-ink-600 mt-4 max-w-xl text-base leading-relaxed">*/}
          {/*  {t('leaderboard.subtitle', 'Counted on the people each member invited themselves.')}*/}
          {/*</p>*/}

          {!!data?.totalReferrers && (
            <p className="text-fg-subtle mt-3 text-small">
              {t('leaderboard.total_referrers', '{count} members welcomed people on board.', {
                count: data.totalReferrers.toLocaleString(),
              })}
            </p>
          )}
        </header>

        {!data ? (
          // The outline of the board: the podium, then the rows under it.
          <BoardSkeleton />
        ) : !data.entries.length ? (
          authResolved && <EmptyBoard signedOut={signedOut} />
        ) : (
          <>
            <Podium entries={podium} youId={user?.id} tied={tied} />

            {!!rest.length && (
              <ol className="border-line/70 mt-10 list-none border-t pl-0">
                {rest.map((entry) => (
                  <BoardRow
                    key={entry.userId}
                    entry={entry}
                    topCount={topCount}
                    isYou={entry.userId === user?.id}
                    tied={tied}
                  />
                ))}
              </ol>
            )}

            {/* Out of the top fifty, but still on the board somewhere. Pinned rather than left
                unreachable: the gap between the last listed rank and this one is the whole message. */}
            {data.you && !youInList && (
              <div className="mt-8">
                <p className={cn(eyebrow, 'text-fg-muted')}>
                  {t('leaderboard.your_place', 'Your place')}
                </p>
                <ol className="border-line/70 mt-2 list-none border-t pl-0">
                  <BoardRow entry={data.you} topCount={topCount} isYou tied={tied} />
                </ol>
              </div>
            )}

            {/* No `you` row means one of two quite different things — a member who has invited
                nobody, or a visitor who is not signed in — and the same sentence cannot serve both. */}
            {!data.you && authResolved && <EmptyBoard signedOut={signedOut} />}
          </>
        )}

        {authResolved && (
          <div className="mt-10 flex flex-wrap items-center gap-4">
            {/* A signed-out reader has no invite link to get — sending them to `/referrals` would
                hand them the logged-out share URL, which credits nobody. Signing up is the step that
                actually puts them on this board. */}
            <Link
              href={signedOut ? '/signup' : '/referrals'}
              className={cn(buttonClass('xl', 'primary'), 'group gap-2')}
            >
              {signedOut
                ? t('leaderboard.cta_join', 'Join Compass')
                : t('leaderboard.cta', 'Get your invite link')}
              <ArrowRightIcon className="size-icon-sm transition-transform duration-(--duration-fast) ease-out group-hover:translate-x-1" />
            </Link>
            {!signedOut && (
              <Link
                href="/constellation"
                className="text-fg-subtle hover:text-fg text-small underline underline-offset-4"
              >
                {t('leaderboard.constellation_link', "See who you've brought")}
              </Link>
            )}
          </div>
        )}
      </Col>
    </PageBase>
  )
}

/**
 * The leader's accent. Only first place gets one.
 *
 * There used to be gold, silver and bronze, but the board ranks with ties (`rank()`), so "the second
 * card" and "second place" are not the same thing: two members on 2 are both silver and nobody is
 * bronze. A medal per position paints that wrong, and a medal per rank leaves gaps. One accent for
 * whoever is at the top — tied or not — is always true.
 */
const LEADER = {
  ring: 'ring-accent',
  badge: 'bg-accent text-fg-on-accent',
}

/**
 * Ranks shared by more than one entry, so a tie can be shown as one (`=2`) rather than left for the
 * reader to work out from two equal counts. Taken over the whole board including the reader's own
 * pinned row, which can tie with someone listed.
 */
function tiedRanks(entries: ReferralLeaderboardEntry[]) {
  const counts = countBy(uniqBy(entries, 'userId'), 'rank')
  return new Set(
    Object.entries(counts)
      .filter(([, n]) => n > 1)
      .map(([rank]) => Number(rank)),
  )
}

function rankLabel(rank: number, tied: Set<number>) {
  return tied.has(rank) ? `=${rank}` : `${rank}`
}

/**
 * The top three, tallest in the middle.
 *
 * Source order is 1, 2, 3 — which is the right reading order on a phone, where the three stack — and
 * CSS `order` moves the leader to the centre only once there is a row to centre them in. Doing it the
 * other way round (silver first in the DOM) would hand a screen reader the board out of rank order to
 * satisfy a layout that does not exist at that width.
 *
 * Lift follows rank, not position, so two members tied on 2 stand at the same height.
 */
function Podium(props: {entries: ReferralLeaderboardEntry[]; youId?: string; tied: Set<number>}) {
  const {entries, youId, tied} = props
  const orders = ['sm:order-2', 'sm:order-1', 'sm:order-3']

  // The month of the latest referral is the one thing the count cannot say — still bringing people,
  // or a standing record? — but only when the cards differ on it. Three identical dates are noise.
  const month = (e: ReferralLeaderboardEntry) =>
    new Date(e.latestReferralTime).toLocaleDateString(undefined, {month: 'short', year: 'numeric'})
  const showDates = uniq(entries.map(month)).length > 1

  return (
    <ol className="mt-10 flex list-none flex-col gap-4 pl-0 sm:flex-row sm:items-end sm:gap-5">
      {entries.map((entry, i) => (
        <li key={entry.userId} className={cn('min-w-0 flex-1', orders[i])}>
          <Reveal delay={i * 60}>
            <PodiumCard
              entry={entry}
              label={rankLabel(entry.rank, tied)}
              latest={showDates ? month(entry) : undefined}
              isYou={entry.userId === youId}
            />
          </Reveal>
        </li>
      ))}
    </ol>
  )
}

/**
 * The board while it loads, shaped as the board is: the line that counts the members, the three
 * cards of the podium (side by side from `sm`, the first one in the middle and taller; stacked on a
 * phone, the first one on top), then a few rows. The classes are those of `Podium`, `PodiumCard`
 * and the list, so the cards and the rows arrive where their outlines stood.
 */
function BoardSkeleton() {
  const orders = ['sm:order-2', 'sm:order-1', 'sm:order-3']
  return (
    <Skeleton>
      {/* `mt-1`: the line is in the header, where its margin merges with the one under the title. */}
      <div className="mt-1 flex h-5 items-center">
        <SkeletonBar className="w-64 max-w-full" />
      </div>
      <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
        {orders.map((order, i) => (
          <div
            key={order}
            className={cn(
              'ring-line/80 bg-surface flex min-w-0 flex-1 flex-col items-center gap-3 rounded-card px-4 ring-1',
              i === 0 ? 'py-7' : 'py-5',
              order,
            )}
          >
            <SkeletonDisc className={i === 0 ? 'size-24' : 'size-12'} />
            <div className="flex h-11 w-full flex-col items-center justify-center gap-2.5">
              <SkeletonBar className="h-4 w-32" />
              <SkeletonBar className="w-24" />
            </div>
            <div className="flex h-13 flex-col items-center justify-center gap-2.5">
              <SkeletonBar className="h-4 w-20" />
              <SkeletonBar className="w-24" />
            </div>
          </div>
        ))}
      </div>
      <div className="border-line/70 mt-10 border-t">
        {range(4).map((i) => (
          // The padding, the gap and the rank's column of `BoardRow`.
          <div
            key={i}
            className="border-line/70 flex items-center gap-3 border-b px-2 py-3 sm:gap-4 sm:px-3"
          >
            <div className="flex w-8 shrink-0 justify-end sm:w-10">
              <SkeletonBar className="w-5" />
            </div>
            <SkeletonDisc className="size-8" />
            <div className="flex h-11 min-w-0 flex-1 flex-col justify-center gap-2.5">
              <SkeletonBar className="h-4 w-32" />
              <SkeletonBar className="w-72 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </Skeleton>
  )
}

function PodiumCard(props: {
  entry: ReferralLeaderboardEntry
  label: string
  latest?: string
  isYou: boolean
}) {
  const {entry, label, latest, isYou} = props
  const t = useT()
  const first = entry.rank === 1

  return (
    <Link
      href={`/${entry.username}`}
      className={cn(
        'relative flex flex-col items-center gap-3 rounded-card px-4 text-center ring-1',
        first ? 'py-7' : 'py-5',
        first ? LEADER.ring : 'ring-line/80',
        // The reader's card is tinted, the same treatment as their row in the list below, so "you"
        // reads the same wherever you are on the board.
        isYou ? 'bg-accent-soft/70' : 'bg-surface',
      )}
    >
      {/* The halo is a shadow cast by the avatar, not a blob placed behind it.
          It used to be a fixed 160px radial-gradient div positioned over the card, which is wrong at
          both sizes it has to serve: against a 96px avatar it read as a lit square with the corners
          showing, and against a 48px one it was a smear the avatar sat off-centre inside. A shadow on
          a `rounded-full` wrapper is by construction concentric with the circle it belongs to and
          scales with it, so #1 and #3 get the same halo at their own sizes. */}
      <div className="relative inline-block rounded-full">
        <Avatar
          username={entry.username}
          avatarUrl={entry.avatarUrl}
          size={first ? 'xl' : 'lg'}
          noLink
          className={cn(
            // Transparent, not the card's colour: the reader's card is a translucent tint, and a tinted
            // offset laid over it would show as a darker band around the avatar.
            'ring-2 ring-offset-2 ring-offset-transparent',
            first ? LEADER.ring : 'ring-line/80',
          )}
        />
        <span
          className={cn(
            'absolute -bottom-1 -right-1 flex h-icon-lg min-w-icon-lg items-center justify-center rounded-full px-1 text-small font-semibold tabular-nums',
            first ? LEADER.badge : 'bg-surface-sunken text-fg',
          )}
        >
          {first && !label.startsWith('=') ? <TrophyIcon className="size-icon-sm" /> : label}
        </span>
      </div>

      <div className="min-w-0 w-full">
        <Row className="min-w-0 items-baseline justify-center gap-2">
          <span className="text-fg truncate font-medium">{entry.name}</span>
          {isYou && (
            <span className="text-accent-fg shrink-0 text-caption font-semibold">
              {t('leaderboard.you', 'You')}
            </span>
          )}
        </Row>
        <p className="text-fg-muted truncate text-caption">@{entry.username}</p>
      </div>

      <div>
        <p className="text-fg-muted text-small">
          <span className="font-heading text-fg mr-1.5 text-title tabular-nums leading-none">
            {entry.direct.toLocaleString()}
          </span>
          {t('leaderboard.invited', 'invited')}
        </p>
        {latest && (
          <p className="text-fg-muted mt-1 text-caption">
            {t('leaderboard.latest', 'latest {date}', {date: latest})}
          </p>
        )}
      </div>
    </Link>
  )
}

/**
 * One row below the podium: rank, person, a bar for the shape of it, and the count.
 *
 * The bar is the only thing here that is not already in the number beside it, and that is the point —
 * a column of integers tells you the order but not the distance, and on a referral board the distance
 * between first and twentieth is most of the story.
 *
 * The count sits at the end of the bar rather than at the far edge of the row: on a wide screen that
 * put several hundred pixels between a name and its number. The bar is capped for the same reason.
 */
function BoardRow(props: {
  entry: ReferralLeaderboardEntry
  topCount: number
  isYou: boolean
  tied: Set<number>
}) {
  const {entry, topCount, isYou, tied} = props
  const t = useT()
  const pct = topCount > 0 ? Math.max(4, Math.round((entry.direct / topCount) * 100)) : 0

  return (
    <li
      className={cn(
        'border-line/70 border-b transition-colors last:border-b-0',
        isYou ? 'bg-accent-soft/70' : 'hover:bg-surface',
      )}
    >
      <Link
        href={`/${entry.username}`}
        className="flex items-center gap-3 px-2 py-3 sm:gap-4 sm:px-3"
      >
        <span
          className={cn(
            'w-8 shrink-0 text-right text-small tabular-nums sm:w-10',
            isYou ? 'text-accent-fg font-semibold' : 'text-fg-subtle',
          )}
        >
          {rankLabel(entry.rank, tied)}
        </span>

        <Avatar username={entry.username} avatarUrl={entry.avatarUrl} size="sm" noLink />

        <div className="min-w-0 flex-1">
          <Row className="items-baseline gap-2">
            <span className="text-fg truncate text-small font-medium">{entry.name}</span>
            {isYou && (
              <span className="text-accent-fg shrink-0 text-caption font-semibold">
                {t('leaderboard.you', 'You')}
              </span>
            )}
          </Row>
          {/* The bar lives under the name rather than in its own column so it can have the full width
              of the row on a phone, where a fourth column would be about twelve pixels wide. */}
          <Row className="mt-1 max-w-72 items-center gap-2.5">
            <div className="bg-surface-sunken h-1.5 flex-1 overflow-hidden rounded-full">
              <div className="bg-fg-subtle h-full rounded-full" style={{width: `${pct}%`}} />
            </div>
            <span className="text-fg shrink-0 text-small font-semibold tabular-nums">
              {entry.direct.toLocaleString()}
            </span>
          </Row>
        </div>
      </Link>
    </li>
  )
}

/** The board as seen by someone who is not on it — an invitation, not an empty table. */
function EmptyBoard({signedOut}: {signedOut: boolean}) {
  const t = useT()
  return (
    <Panel>
      <p className="text-fg font-medium">
        {signedOut
          ? t('leaderboard.signed_out.title', 'Anyone here can be on this board')
          : t('leaderboard.empty.title', 'You are not on the board yet')}
      </p>
      <p className="text-fg-muted mt-2 max-w-lg text-small leading-relaxed">
        {signedOut
          ? t(
              'leaderboard.signed_out.body',
              'Every name above is a member who invited someone. Join, share your link, and the first person you bring puts you here.',
            )
          : t(
              'leaderboard.empty.body',
              'One person is enough to appear here, and the people you bring tend to bring the people you would never have met on your own.',
            )}
      </p>
    </Panel>
  )
}

function Panel({children}: {children: ReactNode}) {
  return (
    <div className="border-line/70 bg-surface/60 mt-10 rounded-card border border-dashed px-5 py-6">
      {children}
    </div>
  )
}
