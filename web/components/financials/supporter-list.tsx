import {HeartIcon} from '@heroicons/react/24/solid'
import {formatUsdCents} from 'common/financials'
import Link from 'next/link'
import {Avatar} from 'web/components/widgets/avatar'
import {itemTitle, sectionTitle} from 'web/components/widgets/headings'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {linkClass} from 'web/components/widgets/site-link'
import {useFinancials} from 'web/hooks/use-financials'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/** How many names the short row on `/donate` shows. The full list is on `/financials`. */
const RECENT_ROW_LENGTH = 6

/**
 * The members who gave and chose to show it (`get-financials`, its `donors`). In full on `/financials`, under the
 * funding figures, at `#supporters`; as a short row of the most recent on `/donate`.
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

function FullList() {
  const t = useT()
  const {locale} = useLocale()
  const {donors} = useDonors()

  return (
    <div id="supporters" className="mt-10 scroll-mt-24">
      <h3 className={cn(itemTitle, 'mb-2 mt-0')}>{t('supporters.title', 'Supporters')}</h3>
      <p className="mb-0 mt-0 text-body text-fg-muted">
        {t(
          'supporters.intro',
          'Members who gave and chose to show it, with what each has given in total, most recent gift first.',
        )}
      </p>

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

function RecentRow() {
  const t = useT()
  const {donors} = useDonors()
  if (!donors?.length) return null
  const recent = donors.slice(0, RECENT_ROW_LENGTH)

  return (
    <section className="mt-12">
      <h2 className={cn(sectionTitle, 'mb-4 mt-0')}>
        {t('supporters.recent_title', 'Recent supporters')}
      </h2>
      <ul className="mb-0 mt-0 flex list-none flex-wrap gap-x-6 gap-y-3 pl-0">
        {recent.map((d) => (
          <li key={d.username}>
            <Link
              href={`/${d.username}`}
              className={cn('flex items-center gap-2 text-small text-fg', linkClass)}
            >
              <Avatar username={d.username} avatarUrl={d.avatarUrl} size="sm" noLink />
              <span className="max-w-40 truncate">{d.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <MarkdownBody className="mt-4 text-fg">
        {`[${t('supporters.see_all', 'Every supporter, with their total')}](/financials#supporters)`}
      </MarkdownBody>
    </section>
  )
}
