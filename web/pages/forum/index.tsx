import {FORUM_THREADS_PAGE_SIZE, type ForumCategory, isForumCategory} from 'common/forum'
import {ChevronRight, Plus} from 'lucide-react'
import {useRouter} from 'next/router'
import {ReactNode, useEffect, useRef, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {forumCategoryName} from 'web/components/forum/forum-labels'
import {ForumMembersOnly} from 'web/components/forum/forum-members-only'
import {ForumNewThreadForm} from 'web/components/forum/forum-new-thread-form'
import {ForumCategoryGuide, ForumRules} from 'web/components/forum/forum-rules'
import {ForumGuideSkeleton, ForumThreadRowsSkeleton} from 'web/components/forum/forum-skeletons'
import {ForumThreadRow} from 'web/components/forum/forum-thread-row'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {NoSEO} from 'web/components/NoSEO'
import {PageBase} from 'web/components/page-base'
import {screenTitle} from 'web/components/widgets/headings'
import {Select} from 'web/components/widgets/select'
import {surface} from 'web/components/widgets/surface'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useForumLiveUpdates} from 'web/hooks/use-forum-live-updates'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The forum's list (docs/forum.md). Members only, reading included: a signed-out visitor gets the
 * sign-in prompt and nothing else, and nothing of the forum is fetched or rendered for them. No
 * `getStaticProps`: the page is the same empty shell for everyone until the browser, signed in, asks
 * the authed API. `noindex`, out of the sitemap, and the generic link preview.
 */
export default function ForumPage() {
  const t = useT()
  const user = useUser()
  const router = useRouter()

  return (
    <PageBase trackPageView={'forum page'} className={'relative p-2 sm:pt-0'}>
      <NoSEO title={t('forum.title', 'Forum')} />
      {/* `router.isReady`: the list reads its first category from the address (`ForumHome`), which
          is empty for one render on a page without server props. */}
      {user === undefined || !router.isReady ? (
        // The outline of the list, not a spinner: the same one stays while the threads load, so the
        // page fills in once instead of going from a spinner to an outline to the list.
        <ForumHomeOutline />
      ) : user === null ? (
        <ForumMembersOnly />
      ) : (
        <ForumHome />
      )}
    </PageBase>
  )
}

/**
 * The top of the list page, which needs nothing from the server: the title, with the page's action
 * beside it, and the line under it. Drawn before the account is known too (`ForumHomeOutline`), so
 * it does not move when the list arrives.
 */
function ForumHead(props: {children?: ReactNode}) {
  const t = useT()
  return (
    <>
      <Row className="mb-1 items-center justify-between gap-3">
        <h1 className={screenTitle}>{t('forum.title', 'Forum')}</h1>
        {props.children}
      </Row>

      <p className="mt-3 text-small text-fg-muted">
        {t('forum.intro', 'Members talking to each other in the open.')}{' '}
        {/* docs/forum.md §3: the page says posts are in English, as /vote does, for the posts only:
            the page itself is translated. */}
        {/*{t('forum.english', 'Posts are in English, so that every member can read them.')}*/}
      </p>
    </>
  )
}

/**
 * The height of the guide to the categories at this member's last visit, in pixels, kept in the
 * browser: the guide comes with the threads, a member of a space has more lines than another and
 * the lines wrap on a phone, and its outline has to be as tall as the guide for the list under it
 * to arrive in place. `null` before a first visit.
 */
const useForumGuideHeight = () => usePersistentLocalState<number | null>(null, 'forum-guide-height')

/**
 * The list page before the account is known: its own top, then the outline of what waits for the
 * server (the guide to the categories, the folded rules, the filter, the threads), each where
 * `ForumHome` puts it.
 */
function ForumHomeOutline() {
  const [guideHeight] = useForumGuideHeight()
  return (
    <Col className="mx-auto w-full max-w-3xl px-2 pb-10">
      <ForumHead />
      <ForumGuideSkeleton height={guideHeight ?? undefined} className="mt-4" />
      <ForumThreadRowsSkeleton rulesLine filterRow className="mt-6" />
    </Col>
  )
}

type CategoryFilter = ForumCategory | 'all'

function ForumHome() {
  const t = useT()
  // A link can open the list on one category, with the form for a new thread open:
  // `/forum?category=ideas&new=1`, from the form for a new proposal (docs/forum.md §8). Read once,
  // when the page opens; the address does not follow the filter afterwards.
  const router = useRouter()
  const openedOnForm = router.query.new === '1'
  const [showForm, setShowForm] = useState(openedOnForm)
  const [filter, setFilter] = useState<CategoryFilter>(
    isForumCategory(router.query.category) ? router.query.category : 'all',
  )
  const [limit, setLimit] = useState(FORUM_THREADS_PAGE_SIZE)

  const {data, error, refresh} = useAPIGetter('get-forum-threads', {
    ...(filter !== 'all' ? {category: filter} : {}),
    limit,
  })
  useForumLiveUpdates(refresh, true)

  // "Load more" asks with a larger limit, which is a new request: the list on screen stays until it
  // answers, so the page neither blanks nor jumps.
  const [kept, setKept] = useState(data)
  useEffect(() => {
    if (data) setKept(data)
  }, [data])
  const view = data ?? kept

  const categories = view?.categories ?? []
  const postable = view?.postableCategories ?? []
  const threads = view?.threads

  const [guideHeight, setGuideHeight] = useForumGuideHeight()
  const guideRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const height = guideRef.current?.offsetHeight
    if (height && height !== guideHeight) setGuideHeight(height)
  }, [view?.memberCategories.length])

  // A category from the address that this member cannot read (a space they are not in) lists
  // nothing and is not among the filter's choices: fall back to every category.
  useEffect(() => {
    if (view && filter !== 'all' && !view.categories.includes(filter)) setFilter('all')
  }, [view, filter])

  return (
    <Col className="mx-auto w-full max-w-3xl px-2 pb-10">
      <ForumHead>
        {/* The page's one primary action, top right; it turns into "Cancel" and the form stays
            mounted, so a draft survives closing it (docs/ui-guidelines.md §3). */}
        {postable.length > 0 && (
          <Button
            size="sm"
            color={showForm ? 'secondary' : 'primary'}
            className="shrink-0 gap-1.5"
            aria-expanded={showForm}
            onClick={() => setShowForm(!showForm)}
          >
            {!showForm && <Plus className="size-icon-sm" aria-hidden />}
            {showForm ? t('forum.form.cancel', 'Cancel') : t('forum.form.new', 'New thread')}
          </Button>
        )}
      </ForumHead>

      {/* Always shown, above the form, so it is in view when writing too (Martin, 2026-12-05). A
          space's line only for a member of that space, an admin included (`memberCategories`). */}
      {view ? (
        // The wrapper is what is measured for the outline's height (`useForumGuideHeight`).
        <div ref={guideRef} className={cn(view.memberCategories.length > 0 && 'mt-4')}>
          <ForumCategoryGuide categories={view.memberCategories} />
        </div>
      ) : (
        // Its outline until the categories are known, so the list under it does not start high
        // and drop when they arrive.
        !error && <ForumGuideSkeleton height={guideHeight ?? undefined} className="mt-4" />
      )}

      {postable.length > 0 && (
        <ForumNewThreadForm
          categories={postable}
          defaultCategory={filter !== 'all' ? filter : undefined}
          startAtFields={openedOnForm}
          className={cn('mt-4', !showForm && 'hidden')}
        />
      )}

      {/* What not to post: in the form when it is open; on the page otherwise, folded, so it is one
          tap away without pushing the list down. */}
      {!showForm && (
        <details className="group mt-6">
          <summary className="-mx-1 flex w-fit cursor-pointer list-none items-center gap-1 rounded-detail px-1 text-small font-medium text-fg hover:text-accent-fg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
            <ChevronRight
              className="size-icon-sm shrink-0 transition-transform duration-(--duration-fast) group-open:rotate-90 motion-reduce:transition-none"
              aria-hidden
            />
            {t('forum.rules.title', 'Rules of the forum')}
          </summary>
          <ForumRules className="mt-2" />
        </details>
      )}

      {categories.length > 0 && (
        <Row className="mt-4 flex-wrap items-center justify-between gap-2">
          {threads && (
            <span className="text-caption tabular-nums text-fg-muted">
              {t('forum.list.count', '{shown} of {total}', {
                shown: threads.length,
                total: view?.matching ?? threads.length,
              })}
            </span>
          )}
          <Row className="ml-auto items-center gap-2 text-small">
            <span id="forum-filter-label" className="text-fg-muted">
              {t('forum.filter.label', 'Category:')}
            </span>
            <Select<CategoryFilter>
              aria-labelledby="forum-filter-label"
              size="sm"
              value={filter}
              onChange={(value) => {
                setKept(undefined)
                setFilter(value)
                setLimit(FORUM_THREADS_PAGE_SIZE)
              }}
              options={[
                {value: 'all', label: t('forum.filter.all', 'All')},
                ...categories.map((c) => ({value: c, label: forumCategoryName(c, t)})),
              ]}
            />
          </Row>
        </Row>
      )}

      {error && !view ? (
        <p className="mt-6 text-small text-danger-fg">
          {error.code === 403
            ? error.message
            : t('forum.list.error', 'Could not load the forum. Reload the page to try again.')}
        </p>
      ) : !threads ? (
        // With the outline of the filter while the page has none: it comes with the categories,
        // which arrive with the threads, and the rows would otherwise stand where it will be.
        <ForumThreadRowsSkeleton filterRow={categories.length === 0} className="mt-4" />
      ) : threads.length === 0 ? (
        <Col className={cn(surface, 'mt-6 items-start gap-1 px-6 py-10')}>
          <p className="font-heading text-lead text-fg">
            {filter === 'all'
              ? t('forum.empty.title', 'No threads yet')
              : t('forum.empty.filtered_title', 'No threads in this category yet')}
          </p>
          <p className="max-w-sm text-small text-fg-muted">
            {t('forum.empty.subtitle', 'Start the first one with "New thread" above.')}
          </p>
        </Col>
      ) : (
        <Col className="mt-4">
          {threads.map((thread) => (
            <ForumThreadRow key={thread.id} thread={thread} showCategory={filter === 'all'} />
          ))}
          {view && view.matching > threads.length && (
            <Button
              size="sm"
              color="secondary"
              className="mt-4 self-start"
              onClick={() => setLimit(limit + FORUM_THREADS_PAGE_SIZE)}
            >
              {t('forum.list.load_more', 'Load more')}
            </Button>
          )}
        </Col>
      )}
    </Col>
  )
}
