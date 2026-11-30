import {HeartIcon} from '@heroicons/react/24/solid'
import {formatUsdCents} from 'common/financials'
import Link from 'next/link'
import {Avatar} from 'web/components/widgets/avatar'
import {linkClass} from 'web/components/widgets/site-link'
import {useFinancials} from 'web/hooks/use-financials'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/** How many faces the short row on `/donate` shows. The full list is on `/financials`. */
const RECENT_ROW_LENGTH = 6

/**
 * The members who gave and chose to show it (`get-financials`, its `donors`). In full on `/financials`, in its own
 * section after Funding, at `#supporters`; as a short row of the most recent on `/donate`.
 *
 * Fetched in the browser: the pages are static (the apps are a static export), and a member who
 * switches it off in settings is off the list within the endpoint's cache window, not at the next
 * build. It shares the one request of the page (`useFinancials`). The anchor is a fixed id rather than the slug of a translated heading, so
 * `/financials#supporters` works in every language.
 *
 * Each name links to the profile; the amount is the all-time total (see `PublicDonor`). A gift made
 * without an account, or by a member who hid it, is not a name here, and the list says so in its
 * closing line without a count: a count of the hidden would tell something about them.
 */
export function SupporterList({variant}: {variant: 'full' | 'recent'}) {
  return variant === 'full' ? <FullList /> : <RecentRow />
}

function useDonors() {
  const {data} = useFinancials()
  return {donors: data?.donors}
}

/**
 * The list in full. Its heading and its first sentence are the "Supporters" section of the page's
 * markdown (a section of its own since 2026-11-30, not a sub-heading of Funding), and `GuidePage`
 * gives that section the fixed id `supporters`. This draws what follows: what the heart means, the
 * names, and the closing line.
 */
function FullList() {
  const t = useT()
  const {locale} = useLocale()
  const {donors} = useDonors()

  return (
    // The width of the tables above, so the totals line up with the other amounts of the page. It was
    // held to the 36rem of the prose for a round, which left its amounts 120px short of the ledgers'.
    <div className="mt-4">
      {/* The heart had only a hover title, so on a phone nothing said what it meant. Shown only
          when one is drawn. */}
      {donors?.some((d) => d.badgeCurrent) && (
        <p className="m-0 flex items-center gap-2 text-small text-fg-muted">
          <HeartIcon className="size-icon-xs shrink-0 text-accent-fg" aria-hidden />
          {t('supporters.heart_legend', 'A heart marks a gift in the past year.')}
        </p>
      )}

      {donors && donors.length > 0 && (
        <ul className="mb-0 mt-4 list-none pl-0">
          {donors.map((d) => (
            <li
              key={d.username}
              className="flex items-center gap-3 border-b border-line py-3 first:border-t"
            >
              <Link
                href={`/${d.username}`}
                className={cn('flex min-w-0 items-center gap-3 text-fg', linkClass)}
              >
                <Avatar username={d.username} avatarUrl={d.avatarUrl} size="sm" noLink />
                <span className="truncate font-medium">{d.name}</span>
              </Link>
              {d.badgeCurrent && (
                // The heart of the profile badge, for a member whose badge shows right now.
                <span className="shrink-0" title={t('supporters.current', 'Gave in the past year')}>
                  <HeartIcon className="size-icon-xs text-accent-fg" aria-hidden />
                  <span className="sr-only">
                    {t('supporters.current', 'Gave in the past year')}
                  </span>
                </span>
              )}
              <span className="ml-auto shrink-0 text-right text-small">
                <span className="block tabular-nums text-fg">
                  {formatUsdCents(d.totalCents, locale, {wholeDollars: true})}
                </span>
                <span className="block text-fg-muted">
                  {t('supporters.since', 'since {year}', {year: d.firstYear})}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Only once the list has arrived: on a failed request "everyone gave without an account"
          would be a claim, not a fallback. The page says the figures could not be read. */}
      {donors && (
        <p className="mb-0 mt-4 text-body text-fg-muted">
          {donors.length > 0
            ? t('supporters.others', 'And those who gave without an account, or privately.')
            : t(
                'supporters.others_only',
                'So far, everyone who gave did so without an account, or privately.',
              )}
        </p>
      )}
    </div>
  )
}

/**
 * The short row on `/donate`: the faces of the most recent supporters and the number of gifts so far
 * (`summary.giftCount`, the figure `/financials` states), as one link to the full list. In the
 * margin beside the button on a wide screen, under it on a phone. It was a section with names, which
 * wrapped four and one at the bottom of the page.
 *
 * The count is of gifts, every gift the accounts hold. It is not a count of the people who gave
 * without an account or privately, which would tell something about them.
 */
function RecentRow() {
  const t = useT()
  const {data} = useFinancials()
  const donors = data?.donors
  const giftCount = data?.summary.giftCount ?? 0
  if (!donors || !giftCount) return null
  const recent = donors.slice(0, RECENT_ROW_LENGTH)

  return (
    <Link
      href="/financials#supporters"
      className="group flex w-fit items-center gap-3 rounded-detail text-small"
    >
      {recent.length > 0 && (
        <span className="flex shrink-0 -space-x-2">
          {recent.map((d) => (
            // A ring of the page colour parts the overlapping faces.
            <span key={d.username} className="rounded-full ring-2 ring-page" title={d.name}>
              <Avatar username={d.username} avatarUrl={d.avatarUrl} size="sm" noLink />
            </span>
          ))}
        </span>
      )}
      {/* Drawn as `MarkdownBody` draws a link, so it reads as the other links of the page. */}
      <span className="font-medium text-accent-fg underline decoration-accent/35 underline-offset-2 transition-colors group-hover:decoration-accent">
        {giftCount === 1
          ? t('supporters.gift_count_one', 'One gift so far')
          : t('supporters.gift_count', '{count} gifts so far', {count: giftCount})}
      </span>
    </Link>
  )
}
