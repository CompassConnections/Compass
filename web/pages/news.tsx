import {ChevronDownIcon} from '@heroicons/react/24/outline'
import {defaultLocale, githubRepoSlug} from 'common/constants'
import {ReactNode, useEffect, useId, useState} from 'react'
import {CustomLink} from 'web/components/links'
import {CustomMarkdown} from 'web/components/markdown'
import {EnglishOnlyWarning} from 'web/components/news/english-only-warning'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {itemTitle, pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {SkeletonRows} from 'web/components/widgets/skeleton'
import {useIsClient} from 'web/hooks/use-is-client'
import {useNewsUnread} from 'web/hooks/use-news-unread'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {getPageData} from 'web/lib/util/page-data'
import {resolveReleaseLink} from 'web/lib/util/release-links'
import {parseReleaseNotes} from 'web/lib/util/release-notes'
import {isNativeMobile} from 'web/lib/util/webview'

async function fetchReleases() {
  const releases = await fetch(`https://api.github.com/repos/${githubRepoSlug}/releases`)
    .then((r) => r.json())
    .catch((e) => {
      console.error('Failed to fetch releases', e)
      return []
    })
  return releases
}

// Use SSR for SEO and better performance / caching
export async function getStaticProps() {
  if (isNativeMobile()) {
    return {props: {}}
  }

  const releases = await fetchReleases()
  return {
    props: {releases},
    revalidate: 3600, // refresh every hour
  }
}

type Release = {
  id: number
  name: string
  tag_name: string
  body: string
  published_at: string
  html_url: string
}

export default function WhatsNew(props: {releases?: Release[]}) {
  const nativeMobile = isNativeMobile()
  const [fetchedProps, setFetchedProps] = useState(props)
  const [loading, setLoading] = useState(nativeMobile)
  const releases = fetchedProps.releases || []
  const t = useT()
  const {markRead} = useNewsUnread()

  useEffect(() => {
    markRead()
  }, [])

  useEffect(() => {
    if (nativeMobile) {
      // Mobile/WebView scenario: fetch data dynamically from the remote web server (to benefit from SSR and ISR)
      async function load() {
        setLoading(true)
        try {
          const _props = await getPageData('news')
          setFetchedProps(_props)
        } catch (e) {
          console.error('Failed to fetch data for native mobile', e)
          setFetchedProps({releases: []})
        }
        setLoading(false)
      }

      load()
    } else {
      setFetchedProps(props)
    }
    // On web, props from SSR/ISR is already loaded
  }, [nativeMobile])

  return (
    // `w-full` with the auto margins: on their own they shrink `main` to its content, which is the
    // title and the tagline while the releases load, so the page was narrower then and the title
    // moved outwards when the list came in.
    <PageBase trackPageView={'news'} className={'mx-auto w-full'}>
      <SEO
        title={t('news.title', "What's new")}
        description={
          releases.length
            ? `${t('news.seo.description', 'See the latest updates and features')}: ${releases[0].name}`
            : t('news.seo.description_general', 'All news and code updates for Compass')
        }
        url={`/news`}
      />
      <div className="mx-auto w-full max-w-4xl px-4 pt-2">
        <h1 className={cn(pageTitle, 'mb-3')}>{t('news.title', "What's new")}</h1>
        <p className="text-fg-muted text-body max-w-xl leading-relaxed">
          {t('news.description', 'What changed in Compass, newest first.')}
        </p>
        {/*{releases.length > 0 && (*/}
        {/*  <div className="mt-4 inline-flex items-center gap-2 text-caption text-fg-subtle bg-page border border-line rounded-full px-3 py-1">*/}
        {/*    <span className="size-2 rounded-full bg-success inline-block" />*/}
        {/*    {t('news.latest_version', 'Latest: {version}', {version: releases[0].tag_name})}*/}
        {/*  </div>*/}
        {/*)}*/}
      </div>
      {loading && <SkeletonRows className="mx-auto w-full max-w-4xl px-4 pt-4" />}
      {!loading && !releases.length ? (
        <p className="text-fg-subtle text-center py-8">
          {t('news.failed', 'Failed to fetch releases.')}
        </p>
      ) : (
        <div className="max-w-4xl mx-auto w-full pb-8 pt-4 px-4">
          <EnglishOnlyWarning />
          <ol className="m-0 list-none p-0">
            {releases.map((release: Release, i: number) => (
              <ReleaseRow key={release.id} release={release} featured={i === 0} />
            ))}
          </ol>
        </div>
      )}
    </PageBase>
  )
}

/**
 * One release, as a row between hairlines (docs/ui-guidelines.md §3: release notes are a list, not a
 * stack of cards).
 *
 * The newest release is featured: its title is a section heading and its highlights are always shown.
 * Older releases collapse to their title, so the page reads as a list of headlines rather than one long
 * scroll of bullets. Inside a release, "All changes" and then "Technical details" each sit one click
 * further away (see the header of CHANGELOG.md for how an entry is split).
 *
 * The date sits in a narrow column to the left on wide screens, above the title on a phone.
 */
function ReleaseRow(props: {release: Release; featured: boolean}) {
  const {release, featured} = props
  const t = useT()
  const [open, setOpen] = useState(featured)
  const panelId = useId()
  const resolveLink = (href: string) => resolveReleaseLink(href, release.tag_name)

  const {title, highlights, more, technical} = parseReleaseNotes(
    formatPullLinks(release.body || t('news.no_release_notes', '_No release notes provided._')),
  )
  const heading = title ?? release.name ?? release.tag_name

  const details = (
    <>
      {highlights && <Notes resolveLink={resolveLink}>{highlights}</Notes>}
      {more && (
        <Disclosure label={t('news.all_changes', 'All changes')} className="mt-5">
          <Notes resolveLink={resolveLink}>{more}</Notes>
        </Disclosure>
      )}
      {technical && (
        <Disclosure
          label={t('news.technical_details', 'Technical details')}
          className={more ? 'mt-2' : 'mt-5'}
        >
          <Notes resolveLink={resolveLink} muted>
            {technical}
          </Notes>
          <CustomLink
            href={release.html_url}
            className="text-fg-muted hover:text-fg mt-4 inline-block text-small"
          >
            {t('news.view_on_github', 'View on GitHub')}
          </CustomLink>
        </Disclosure>
      )}
    </>
  )

  return (
    <li className="border-line border-b py-8 last:border-b-0 md:flex md:gap-8">
      <div className="mb-2 flex items-baseline gap-3 md:mb-0 md:w-36 md:shrink-0 md:flex-col md:gap-1 md:pt-1">
        <ReleaseDate iso={release.published_at} />
        <span className="text-fg-muted font-mono text-caption">{release.tag_name}</span>
      </div>

      <div className="min-w-0 flex-1">
        {featured ? (
          <>
            <h2 className={cn(sectionTitle, 'm-0 mb-4')}>{heading}</h2>
            {details}
          </>
        ) : (
          <>
            <h2 className={cn(itemTitle, 'm-0')}>
              <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                aria-controls={panelId}
                className="group rounded-detail -mx-2 -my-1 flex w-full items-start gap-4 px-2 py-1 text-left"
              >
                <span className="flex-1">{heading}</span>
                <Chevron open={open} />
              </button>
            </h2>
            <Collapse id={panelId} open={open}>
              <div className="pt-4">{details}</div>
            </Collapse>
          </>
        )}
      </div>
    </li>
  )
}

function ReleaseDate(props: {iso: string}) {
  const {iso} = props
  const {locale: userLocale} = useLocale()
  // English until mounted: the page is built statically, and formatting in the reader's locale on the
  // first client render is a hydration mismatch (same fix as the testimonial cards). UTC so the day does
  // not shift with the reader's time zone between server and client.
  const locale = useIsClient() ? userLocale : defaultLocale
  return (
    <time dateTime={iso} className="text-fg-muted whitespace-nowrap text-small">
      {new Date(iso).toLocaleDateString(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })}
    </time>
  )
}

// `muted` is for the technical notes: one click further away, and one step quieter than what members read.
function Notes(props: {children: string; resolveLink: (href: string) => string; muted?: boolean}) {
  return (
    <div
      className={cn(
        'custom-link prose prose-neutral dark:prose-invert max-w-lg prose-h3:text-body',
        props.muted
          ? 'text-fg-muted prose-headings:text-fg-muted prose-strong:text-fg-muted prose-code:text-fg-muted prose-li:marker:text-fg-muted'
          : 'text-fg',
      )}
    >
      <CustomMarkdown resolveLink={props.resolveLink}>{props.children}</CustomMarkdown>
    </div>
  )
}

/** A quiet text toggle that reveals a nested part of a release ("All changes", "Technical details"). */
function Disclosure(props: {label: string; className?: string; children: ReactNode}) {
  const {label, className, children} = props
  const [open, setOpen] = useState(false)
  const panelId = useId()
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={panelId}
        className="group rounded-detail text-fg-muted hover:text-fg -mx-2 -my-1 inline-flex px-2 py-1 items-center gap-1 text-small font-medium transition-colors duration-(--duration-fast)"
      >
        {label}
        <Chevron open={open} small />
      </button>
      <Collapse id={panelId} open={open}>
        <div className="pt-3">{children}</div>
      </Collapse>
    </div>
  )
}

function Chevron(props: {open: boolean; small?: boolean}) {
  return (
    <ChevronDownIcon
      aria-hidden
      strokeWidth={2}
      className={cn(
        props.small ? 'size-icon-sm' : 'mt-1 size-icon',
        'text-fg-muted group-hover:text-fg shrink-0 transition-[color,rotate] duration-(--duration-fast) ease-out motion-reduce:transition-none',
        props.open && 'rotate-180',
      )}
    />
  )
}

/**
 * Height collapse by `grid-template-rows` (0fr to 1fr), as in the FAQ (web/components/faq/faq-item.tsx):
 * it animates to the content's own height, and the notes stay in the served HTML for search engines.
 * `inert` keeps the links of a closed panel out of the tab order.
 */
function Collapse(props: {id: string; open: boolean; children: ReactNode}) {
  const {id, open, children} = props
  return (
    <div
      id={id}
      className={cn(
        'grid transition-[grid-template-rows] duration-(--duration-base) ease-out motion-reduce:transition-none',
        open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
      )}
    >
      <div className="overflow-hidden" inert={!open}>
        {children}
      </div>
    </div>
  )
}

function formatPullLinks(text = '') {
  return text
    .replace('CompassMeet', 'CompassConnections')
    .replace(
      /https:\/\/github\.com\/CompassConnections\/Compass\/pull\/(\d+)/g,
      (_, num) => `[#${num}](https://github.com/CompassConnections/Compass/pull/${num})`,
    )
    .replace(
      /\**Full Changelog\**: https:\/\/github\.com\/CompassConnections\/Compass\/compare\/([\w.-]+\.\.\.[\w.-]+)/g,
      '',
    )
}
