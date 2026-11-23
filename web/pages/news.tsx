import {ChevronDownIcon, ChevronUpIcon} from '@heroicons/react/24/solid'
import {githubRepoSlug} from 'common/constants'
import {useEffect, useState} from 'react'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {CustomLink} from 'web/components/links'
import {CustomMarkdown} from 'web/components/markdown'
import {EnglishOnlyWarning} from 'web/components/news/english-only-warning'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {useT} from 'web/lib/locale'
import {getPageData} from 'web/lib/util/page-data'
import {resolveReleaseLink} from 'web/lib/util/release-links'
import {stripHtmlComments} from 'web/lib/util/release-notes'
import {isNativeMobile} from 'web/lib/util/webview'

// Release notes are written with a user-facing summary followed by a technical section, separated by this
// marker on its own line (see CHANGELOG.md). Only the summary renders by default; the technical section is
// tucked behind a toggle. Releases predating this convention have no marker, so they render as-is.
const TECHNICAL_SECTION_MARKER = '<!--tech-->'

function splitReleaseNotes(body: string): {summary: string; technical: string | null} {
  const markerIndex = body.indexOf(TECHNICAL_SECTION_MARKER)
  // Comments are stripped only after splitting, since the marker is itself a comment.
  if (markerIndex === -1) {
    return {summary: stripHtmlComments(body), technical: null}
  }
  return {
    summary: stripHtmlComments(body.slice(0, markerIndex)),
    technical: stripHtmlComments(body.slice(markerIndex + TECHNICAL_SECTION_MARKER.length)) || null,
  }
}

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
    <PageBase trackPageView={'news'} className={'mx-auto'}>
      <SEO
        title={t('news.title', "What's New")}
        description={
          releases.length
            ? `${t('news.seo.description', 'See the latest updates and features')}: ${releases[0].name}`
            : t('news.seo.description_general', 'All news and code updates for Compass')
        }
        url={`/news`}
      />
      <div className="bg-surface border border-line rounded-card p-8 mb-10 text-center">
        <h1 className="font-heading text-display font-medium text-fg mb-4">
          {t('news.title', "What's New")}
        </h1>
        <p className="text-fg-subtle text-body max-w-xl mx-auto leading-relaxed">
          {t(
            'news.description',
            'Stay up to date with the latest features, improvements, and changes to Compass.',
          )}
        </p>
        {releases.length > 0 && (
          <div className="mt-4 inline-flex items-center gap-2 text-caption text-fg-subtle bg-page border border-line rounded-full px-3 py-1">
            <span className="size-2 rounded-full bg-success inline-block" />
            {t('news.latest_version', 'Latest: {version}', {version: releases[0].tag_name})}
          </div>
        )}
      </div>
      {loading && <CompassLoadingIndicator />}
      {!loading && !releases.length ? (
        <p className="text-fg-subtle text-center py-8">
          {t('news.failed', 'Failed to fetch releases.')}
        </p>
      ) : (
        <Col className="max-w-3xl mx-auto py-8 px-4 custom-link gap-6">
          <EnglishOnlyWarning />
          {releases.map((release: Release) => (
            <ReleaseCard key={release.id} release={release} />
          ))}
        </Col>
      )}
    </PageBase>
  )
}

function ReleaseCard(props: {release: Release}) {
  const {release} = props
  const t = useT()
  const [showTechnical, setShowTechnical] = useState(false)
  const resolveLink = (href: string) => resolveReleaseLink(href, release.tag_name)

  const {summary, technical} = splitReleaseNotes(
    formatPullLinks(release.body || t('news.no_release_notes', '_No release notes provided._')),
  )

  return (
    <div className="bg-surface border border-line rounded-card p-6 transition-all hover:border-accent hover:shadow-xs">
      <div className="flex justify-between items-start mb-4">
        <h2 className="font-heading text-title font-medium text-fg leading-tight">
          {release.name || release.tag_name}
        </h2>
        <span className="text-small text-fg-subtle font-mono whitespace-nowrap ml-4">
          {new Date(release.published_at).toISOString().split('T')[0]}
        </span>
      </div>
      <div className="mb-5 prose prose-neutral dark:prose-invert text-fg">
        <CustomMarkdown resolveLink={resolveLink}>{summary}</CustomMarkdown>
      </div>
      {technical && (
        <div className="mb-5">
          <button
            onClick={() => setShowTechnical(!showTechnical)}
            className="text-accent-fg hover:text-accent-fg z-10 select-none text-small"
          >
            <Row className="items-center gap-0.5">
              {showTechnical ? (
                <ChevronUpIcon className="size-icon-sm" />
              ) : (
                <ChevronDownIcon className="size-icon-sm" />
              )}
              {showTechnical
                ? t('news.hide_technical_details', 'Hide technical details')
                : t('news.show_technical_details', 'Show technical details')}
            </Row>
          </button>
          {showTechnical && (
            <div className="mt-3 prose prose-neutral dark:prose-invert text-fg">
              <CustomMarkdown resolveLink={resolveLink}>{technical}</CustomMarkdown>
            </div>
          )}
        </div>
      )}
      <CustomLink
        href={release.html_url}
        className="inline-flex items-center gap-2 text-accent-fg hover:text-accent-fg text-small font-medium transition-colors"
      >
        {t('news.view_on_github', 'View on GitHub')}
      </CustomLink>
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
