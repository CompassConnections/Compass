import {HeartIcon} from '@heroicons/react/24/solid'
import {defaultLocale} from 'common/constants'
import {ModTestimonial, PublicTestimonial} from 'common/testimonials/testimonials'
import {typedAPICall} from 'common/util/api'
import {keyBy} from 'lodash'
import {useMemo, useState} from 'react'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {TestimonialCard} from 'web/components/testimonials/testimonial-card'
import {
  TestimonialModControls,
  TestimonialPatch,
} from 'web/components/testimonials/testimonial-mod-controls'
import {WriteTestimonialButton} from 'web/components/testimonials/write-testimonial-modal'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {pillBase, pillSelectedWhenChecked, pillUnselected} from 'web/components/widgets/pill'
import {useAdminOrMod} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useIsClient} from 'web/hooks/use-is-client'
import {api} from 'web/lib/api'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {isNativeMobile} from 'web/lib/util/webview'

type Filter = 'all' | 'found_someone'

type Props = {
  /** Approved testimonials as of the last build; absent in the Android export. */
  initialTestimonials?: PublicTestimonial[]
}

// ─── Header ───────────────────────────────────────────────────────────────────

/**
 * Title and intro on the page, left-aligned, with the page's one primary action beside them
 * (docs/ui-guidelines.md §3). The title used to sit inside the dark band, which made the band a
 * centred header card in all but alignment.
 */
function Header({
  count,
  averageRating,
  foundSomeoneCount,
}: {
  count: number
  averageRating: number | null
  foundSomeoneCount: number
}) {
  const t = useT()
  return (
    <Row className="mb-12 flex-wrap items-start justify-between gap-x-10 gap-y-6 md:flex-nowrap">
      <div className="min-w-0 max-w-2xl">
        <h1 className={cn(pageTitle, 'mb-4')}>{t('testimonials.title', 'What members say')}</h1>
        <p className="text-lead leading-relaxed text-fg-muted">
          {t('testimonials.intro', 'Published unedited.')}
        </p>
        <HeaderStats count={count} averageRating={averageRating} />
        {/* A key to the heart, not part of the intro: it shows the mark itself rather than describing
            it, and only when there is a hearted testimonial on the wall to explain. */}
        {foundSomeoneCount > 0 && (
          <p className="mt-4 flex items-start gap-1.5 text-small text-fg-muted">
            <HeartIcon className="mt-0.5 size-icon-xs shrink-0 text-accent-fg" aria-hidden />
            {t('testimonials.heart_note', 'Written by people who found their person')}
          </p>
        )}
      </div>
      <WriteTestimonialButton size="md" className="shrink-0" />
    </Row>
  )
}

/**
 * The numbers are the part that is not a claim: a count and an average. How many were written by
 * someone on their way out because it worked is on the heart pill, so it is not said twice.
 *
 * One line under the intro. They used to fill a dark band of their own, the stats page's device,
 * which for two or three small figures took more room than the first quotes did.
 */
function HeaderStats({count, averageRating}: {count: number; averageRating: number | null}) {
  const t = useT()
  // The reader's decimal separator ("4,5" in German and French), but only once mounted: the page is
  // built statically in the default locale, and formatting in another on the first client render is
  // a hydration mismatch. Same guard as the card's date.
  const {locale: userLocale} = useLocale()
  const locale = useIsClient() ? userLocale : defaultLocale

  const stats = [
    {
      value: count > 0 ? count.toLocaleString(locale) : null,
      label: t('testimonials.hero.stat_stories', 'Testimonials'),
    },
    {
      value:
        averageRating === null
          ? null
          : averageRating.toLocaleString(locale, {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }),
      label: t('testimonials.hero.stat_rating', 'Average rating'),
    },
  ].filter((s) => s.value !== null)

  if (!stats.length) return null

  return (
    <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2">
      {stats.map((s) => (
        <div key={s.label} className="flex items-baseline gap-2">
          <dd className="order-first font-heading text-title font-semibold leading-none tabular-nums text-fg">
            {s.value}
          </dd>
          <dt className="text-small text-fg-muted">{s.label}</dt>
        </div>
      ))}
    </dl>
  )
}

// ─── States ───────────────────────────────────────────────────────────────────

/** The wall's own columns and hairlines, so nothing moves when the quotes arrive. */
function WallSkeleton() {
  return (
    <div className={wallColumns} aria-hidden>
      {[5, 8, 4, 6, 5, 7].map((lines, i) => (
        <div key={i} className={cn(wallItem, 'animate-pulse')}>
          <div className="h-3 w-24 rounded-detail bg-surface-sunken" />
          <div className="mt-5 space-y-2.5">
            {Array.from({length: lines}).map((_, j) => (
              <div
                key={j}
                className={cn(
                  'h-3 rounded-detail bg-surface-sunken',
                  j === lines - 1 ? 'w-3/5' : 'w-full',
                )}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/** An invitation, not a blank space: what is missing and the one thing that fills it. */
function EmptyWall() {
  const t = useT()
  return (
    <Col className="max-w-xl items-start gap-3 border-t border-line pt-8">
      <h2 className={sectionTitle}>
        {t('testimonials.empty.title', 'No stories on the wall yet')}
      </h2>
      <p className="text-body leading-relaxed text-fg-muted">
        {t(
          'testimonials.empty.body',
          'Someone has to go first. If Compass has been worth your time, a few sentences from you are worth more than anything we could write about ourselves.',
        )}
      </p>
      <WriteTestimonialButton
        color="secondary"
        size="md"
        className="mt-2"
        label={t('testimonials.empty.cta', 'Write the first one')}
      />
    </Col>
  )
}

// ─── Filter ───────────────────────────────────────────────────────────────────

/**
 * A one-of-two choice, so a row of pills (`pill.ts`), the same object as every other choice in the
 * app. It used to be a segmented track, a second selection language (docs/ui-guidelines.md §3).
 */
function FilterPills({
  value,
  onChange,
  counts,
}: {
  value: Filter
  onChange: (f: Filter) => void
  counts: Record<Filter, number>
}) {
  const t = useT()
  // The second pill is the heart itself, the mark the header's one line explains, not a third
  // wording of "found someone". Its name stays for screen readers.
  const options: {key: Filter; label: string; icon?: boolean}[] = [
    {key: 'all', label: t('testimonials.filter.all', 'All stories')},
    {key: 'found_someone', label: t('testimonials.filter.found', 'Found someone here'), icon: true},
  ]

  return (
    <Row
      className="flex-wrap gap-2"
      role="radiogroup"
      aria-label={t('testimonials.filter.label', 'Show')}
    >
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          role="radio"
          aria-checked={value === option.key}
          onClick={() => onChange(option.key)}
          aria-label={`${option.label} (${counts[option.key]})`}
          className={cn(pillBase, pillUnselected, pillSelectedWhenChecked)}
        >
          {option.icon ? <HeartIcon className="size-icon-sm" aria-hidden /> : option.label}
          {/* No dimming: the count is a label in its own right and needs the label's contrast. */}
          <span className="tabular-nums">{counts[option.key]}</span>
        </button>
      ))}
    </Row>
  )
}

/**
 * The wall is a list, so its quotes sit between hairlines rather than each in its own box
 * (docs/ui-guidelines.md §3). CSS columns keep it a masonry: quotes differ a lot in length, and a grid
 * would leave a hole under every short one. The hairline is on the card itself (`TestimonialCard`).
 */
const wallColumns = 'columns-1 gap-x-10 sm:columns-2 lg:columns-3'
const wallItem = 'mb-10 break-inside-avoid'

// ─── Page ─────────────────────────────────────────────────────────────────────

/**
 * Fetched at build and refreshed on the client.
 *
 * The wall used to be fetched only after hydration, which meant the served HTML was a hero and six
 * grey skeleton boxes — a page whose entire value is member-written prose, invisible to the first
 * crawl and to anything that does not run JavaScript. Building it in puts the text in the first byte.
 *
 * The client fetch below is deliberately kept: a testimonial approved after the last deploy would
 * otherwise not appear until the next one. So the prop is the seed and `useAPIGetter` is the
 * refresh — whichever is fresher wins, and there is no skeleton flash in between.
 *
 * `revalidate` regenerates the static copy in the background at most once a minute, which matches
 * the `cache: 'public, max-age=60'` already on the `get-testimonials` endpoint. The
 * `isNativeMobile()` early return is the `output: 'export'` guard the news page uses: the Android
 * build has no server to revalidate against, and there the client fetch is the only path anyway.
 */
export async function getStaticProps() {
  if (isNativeMobile()) return {props: {}}

  try {
    const {testimonials} = await typedAPICall('get-testimonials', {}, null)
    return {props: {initialTestimonials: testimonials}, revalidate: 60}
  } catch (e) {
    // Never fail the build over the wall. An API that is down at deploy time would otherwise take
    // the whole site with it, to save one page a round trip.
    console.error('Failed to prefetch testimonials', e)
    return {props: {}, revalidate: 60}
  }
}

export default function TestimonialsPage({initialTestimonials}: Props) {
  const t = useT()
  const isMod = useAdminOrMod()

  const {data: publicData} = useAPIGetter('get-testimonials', {})
  // Passing `undefined` props keeps `useAPIGetter` from firing at all, so a signed-out visitor never
  // requests the moderator endpoint and never sees a 403 in their console.
  const {data: modData, refresh: refreshMod} = useAPIGetter(
    'get-testimonials-mod',
    isMod ? {} : undefined,
  )

  // Written-through so an approve moves the card immediately instead of after a refetch — and the
  // public endpoint is CDN-cached for a minute, so waiting is not a real option here.
  const [edits, setEdits] = useState<Record<number, TestimonialPatch>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [filter, setFilter] = useState<Filter>('all')

  const modRows: ModTestimonial[] = useMemo(
    () => (modData?.testimonials ?? []).map((row) => ({...row, ...edits[row.id]})),
    [modData, edits],
  )
  const modById = useMemo(() => keyBy(modRows, 'id'), [modRows])

  // A moderator reads the wall out of the moderation payload so their own takedown disappears at once.
  // Everyone else reads the cached public one.
  const approved: PublicTestimonial[] = modData
    ? modRows.filter((row) => row.status === 'approved')
    : (publicData?.testimonials ?? initialTestimonials ?? [])

  const pending = modRows.filter((row) => row.status === 'pending')

  // The build-time copy counts as loaded: showing skeletons over content we already have would be a
  // regression from the very thing this page was changed to fix.
  const loading = !publicData && !modData && !initialTestimonials

  const foundSomeone = approved.filter((row) => row.source === 'deletion_survey')
  const shown = filter === 'found_someone' ? foundSomeone : approved

  const rated = approved.filter((row) => row.rating !== null)
  const averageRating = rated.length
    ? rated.reduce((sum, row) => sum + (row.rating ?? 0), 0) / rated.length
    : null

  const moderate = async (id: number, patch: TestimonialPatch) => {
    setBusyId(id)
    setEdits((prev) => ({...prev, [id]: {...prev[id], ...patch}}))
    try {
      await api('update-testimonial-status', {id, ...patch})
      await refreshMod()
    } finally {
      setBusyId(null)
    }
  }

  return (
    <PageBase trackPageView={'testimonials'}>
      <SEO
        title={t('testimonials.seo.title', 'Testimonials')}
        description={t(
          'testimonials.seo.description',
          'What Compass members say, in their own words, including people who left because they found who they were looking for.',
        )}
        url="/testimonials"
      />
      <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-12 sm:px-8">
        <Header
          count={approved.length}
          averageRating={averageRating}
          foundSomeoneCount={foundSomeone.length}
        />

        {isMod && pending.length > 0 && (
          <ModerationQueue pending={pending} busyId={busyId} onUpdate={moderate} />
        )}

        <Col id="wall" className="scroll-mt-8 gap-8">
          {loading ? (
            <WallSkeleton />
          ) : approved.length === 0 ? (
            <EmptyWall />
          ) : (
            <>
              {foundSomeone.length > 0 && (
                <FilterPills
                  value={filter}
                  onChange={setFilter}
                  counts={{all: approved.length, found_someone: foundSomeone.length}}
                />
              )}

              {/* No staggered fade-in per card: a reveal on every item of a list is on the
                  guidelines' list of generated-looking motion (§4), and these are read, not shown. */}
              <div className={wallColumns}>
                {shown.map((testimonial) => (
                  <div key={testimonial.id} className={wallItem}>
                    <TestimonialCard testimonial={testimonial}>
                      {modById[testimonial.id] && (
                        <TestimonialModControls
                          testimonial={modById[testimonial.id]}
                          onUpdate={moderate}
                          busy={busyId === testimonial.id}
                        />
                      )}
                    </TestimonialCard>
                  </div>
                ))}
              </div>
            </>
          )}
        </Col>

        {approved.length > 0 && <ClosingCta />}
      </div>
    </PageBase>
  )
}

// ─── Moderation queue ─────────────────────────────────────────────────────────

/**
 * Pending testimonials, at the top of the page, for moderators only.
 *
 * Deliberately on the public page rather than only in `/admin`: reviewing one is a ten-second judgment
 * that should happen where the moderator already is, and a queue that lives somewhere else is a queue
 * that grows.
 *
 * Marked off by a warning-coloured left rule rather than a tinted, dashed box: it is a section of the
 * page with a different audience, not a card (docs/ui-guidelines.md §3).
 */
function ModerationQueue({
  pending,
  busyId,
  onUpdate,
}: {
  pending: ModTestimonial[]
  busyId: number | null
  onUpdate: (id: number, patch: TestimonialPatch) => void
}) {
  const t = useT()

  return (
    <section className="mb-14 border-l-2 border-warning pl-5 sm:pl-8">
      <Row className="flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className={sectionTitle}>{t('testimonials.mod.queue_title', 'Waiting for review')}</h2>
        <span className="text-small tabular-nums text-fg-muted">{pending.length}</span>
      </Row>
      <p className="mt-1 text-small text-fg-muted">
        {t('testimonials.mod.queue_note', 'Only moderators can see this.')}
      </p>

      <div className={cn(wallColumns, 'mt-6')}>
        {pending.map((testimonial) => (
          <div key={testimonial.id} className={wallItem}>
            <TestimonialCard testimonial={testimonial}>
              <TestimonialModControls
                testimonial={testimonial}
                onUpdate={onUpdate}
                busy={busyId === testimonial.id}
                showFeature={false}
              />
            </TestimonialCard>
          </div>
        ))}
      </div>
    </section>
  )
}

// ─── Closing CTA ──────────────────────────────────────────────────────────────

/**
 * The ask again, for whoever read to the end. Left-aligned under a hairline, and `secondary`: the
 * page's one primary button is beside the title.
 */
function ClosingCta() {
  const t = useT()
  return (
    <Row className="mt-6 flex-wrap items-end justify-between gap-x-10 gap-y-5 border-t border-line pt-10">
      <div className="max-w-xl">
        <h2 className={cn(sectionTitle, 'mb-3')}>
          {t('testimonials.cta.title', 'Has Compass been worth your time?')}
        </h2>
        <p className="text-body leading-relaxed text-fg-muted">
          {t(
            'testimonials.cta.body',
            'Write your honest opinion and help others decide whether to join.',
          )}
        </p>
      </div>
      <WriteTestimonialButton color="secondary" size="md" />
    </Row>
  )
}
