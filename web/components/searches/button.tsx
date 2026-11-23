import {BookmarkIcon, MagnifyingGlassIcon, PencilIcon, XMarkIcon} from '@heroicons/react/24/outline'
import {DisplayUser} from 'common/api/user-types'
import {FilterFields, OriginLocation} from 'common/filters'
import {formatFilters, locationType} from 'common/filters-format'
import {collectOptionIds} from 'common/profiles/options'
import {User} from 'common/user'
import {Users} from 'lucide-react'
import Link from 'next/link'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button, buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS, SCROLLABLE_MODAL_CLASS} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {Avatar} from 'web/components/widgets/avatar'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {CustomizeableDropdown} from 'web/components/widgets/customizeable-dropdown'
import {BookmarkedSearchesType} from 'web/hooks/use-bookmarked-searches'
import {useChoicesContext, useEnsureChoiceLabels} from 'web/hooks/use-choices'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {deleteBookmarkedSearch} from 'web/lib/supabase/searches'
import {cn} from 'web/lib/util/cn'

export function BookmarkSearchButton(props: {
  bookmarkedSearches: BookmarkedSearchesType[]
  refreshBookmarkedSearches: () => void
  open: boolean
  setOpen: (checked: boolean) => void
  applySavedSearch?: (
    filters: Partial<FilterFields>,
    location: {location?: OriginLocation | null; radius?: number} | null,
  ) => void
  editSavedSearch?: (
    id: number,
    filters: Partial<FilterFields>,
    location: {location?: OriginLocation | null; radius?: number} | null,
  ) => void
  /** For the trigger button only; the dialog is unaffected (it can still be opened from outside). */
  className?: string
}) {
  const {
    bookmarkedSearches,
    refreshBookmarkedSearches,
    open,
    setOpen,
    applySavedSearch,
    editSavedSearch,
    className,
  } = props
  const user = useUser()

  const t = useT()
  if (!user) return null
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        // color="gray-outline"
        // size={'xs'}
        className={cn(buttonClass('sm', 'quiet'), className)}
      >
        <BookmarkIcon className="size-icon-sm mr-1 hidden sm:flex" />{' '}
        {t('saved_searches.button', 'Saved searches')}
      </button>
      <ButtonModal
        open={open}
        setOpen={setOpen}
        user={user}
        bookmarkedSearches={bookmarkedSearches}
        refreshBookmarkedSearches={refreshBookmarkedSearches}
        applySavedSearch={applySavedSearch}
        editSavedSearch={editSavedSearch}
      />
    </>
  )
}

export function ResetFiltersButton(props: {clearFilters: () => void}) {
  const {clearFilters} = props
  const t = useT()
  return (
    <>
      <Button
        onClick={clearFilters}
        color="secondary"
        size={'xs'}
        className="shrink-0 whitespace-nowrap"
      >
        {t('filter.reset', 'Reset filters')}
      </Button>
    </>
  )
}

function ButtonModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  user: User
  bookmarkedSearches: BookmarkedSearchesType[]
  refreshBookmarkedSearches: () => void
  applySavedSearch?: (
    filters: Partial<FilterFields>,
    location: {location?: OriginLocation | null; radius?: number} | null,
  ) => void
  editSavedSearch?: (
    id: number,
    filters: Partial<FilterFields>,
    location: {location?: OriginLocation | null; radius?: number} | null,
  ) => void
}) {
  const {
    open,
    setOpen,
    bookmarkedSearches,
    refreshBookmarkedSearches,
    applySavedSearch,
    editSavedSearch,
  } = props
  const t = useT()
  const choicesIdsToLabels = useChoicesContext()
  const {measurementSystem} = useMeasurementSystem()
  // A search bookmarked around a rare interest still has to be able to describe itself.
  useEnsureChoiceLabels(collectOptionIds((bookmarkedSearches ?? []).map((s) => s.search_filters)))
  return (
    <Modal
      open={open}
      setOpen={setOpen}
      onClose={() => {
        refreshBookmarkedSearches()
      }}
      size={'lg'}
      // As tall as the list, not a fixed near-full-height sheet: with two saved searches the panel
      // was mostly empty. A long list scrolls inside it past 85% of the viewport.
      compact
    >
      {/* `pb-6`: the sheet's 8px bottom padding left the last row touching the panel's edge once the
          panel ends where the list does. */}
      <Col className={cn(MODAL_CLASS, 'pb-6')}>
        <h3 className="font-heading text-title font-medium text-fg mb-4">
          {t('saved_searches.title', 'Saved searches')}
        </h3>
        {bookmarkedSearches?.length ? (
          <>
            <p className="text-fg-subtle text-small mb-4">
              {t(
                'saved_searches.notification_note',
                "We'll notify you daily when new people match your searches below.",
              )}
            </p>
            <Col className={cn('w-full gap-2 pr-1', SCROLLABLE_MODAL_CLASS)}>
              {(bookmarkedSearches || []).map((search) => (
                <SavedSearchRow
                  key={search.id}
                  criteria={
                    formatFilters(
                      search.search_filters as Partial<FilterFields>,
                      search.location as locationType,
                      choicesIdsToLabels,
                      measurementSystem,
                      t,
                    ) ?? []
                  }
                  onApply={
                    applySavedSearch &&
                    (() => {
                      applySavedSearch(
                        (search.search_filters ?? {}) as Partial<FilterFields>,
                        search.location as {
                          location?: OriginLocation | null
                          radius?: number
                        } | null,
                      )
                      track('bookmarked_searches apply', {id: search.id})
                      setOpen(false)
                    })
                  }
                  onEdit={
                    editSavedSearch &&
                    (() => {
                      editSavedSearch(
                        search.id,
                        (search.search_filters ?? {}) as Partial<FilterFields>,
                        search.location as {
                          location?: OriginLocation | null
                          radius?: number
                        } | null,
                      )
                      track('bookmarked_searches edit', {id: search.id})
                      setOpen(false)
                    })
                  }
                  onDelete={async () => {
                    await deleteBookmarkedSearch(search.id)
                    refreshBookmarkedSearches()
                  }}
                />
              ))}
            </Col>
          </>
        ) : (
          <div className="text-center py-8">
            <div className="text-fg-subtle text-small mb-2">You haven't saved any search.</div>
            <div className="text-fg-subtle text-caption">
              {t(
                'saved_searches.empty_state',
                "To save one, click on Get Notified and we'll notify you daily when new people match it.",
              )}
            </div>
          </div>
        )}
        {/*<BookmarkSearchContent*/}
        {/*  total={bookmarkedSearches.length}*/}
        {/*  compatibilityQuestion={bookmarkedSearches[questionIndex]}*/}
        {/*  user={user}*/}
        {/*  onSubmit={() => {*/}
        {/*    setOpen(false)*/}
        {/*  }}*/}
        {/*  isLastQuestion={questionIndex === bookmarkedSearches.length - 1}*/}
        {/*  onNext={() => {*/}
        {/*    if (questionIndex === bookmarkedSearches.length - 1) {*/}
        {/*      setOpen(false)*/}
        {/*    } else {*/}
        {/*      setQuestionIndex(questionIndex + 1)*/}
        {/*    }*/}
        {/*  }}*/}
        {/*/>*/}
      </Col>
    </Modal>
  )
}

// A saved search can carry 30+ criteria. Rendered as one bullet-joined sentence beside the buttons it
// wrapped into a tall narrow column on mobile and left a dead column of whitespace next to the buttons
// on desktop, so the criteria get the full width as wrapping chips and the actions sit in a footer row.
// Long searches show every chip for now; collapsing them behind a "+N more" toggle is commented out
// below in case the longest searches make the list unwieldy.
// const COLLAPSED_CRITERIA_COUNT = 6

function SavedSearchRow(props: {
  criteria: string[]
  onApply?: () => void
  onEdit?: () => void
  onDelete: () => void
}) {
  const {criteria, onApply, onEdit, onDelete} = props
  const t = useT()
  // One click on the X used to drop the search and its daily alert on the spot, with no undo. The
  // confirmation stands in for the undo. Native `confirm`, like the rest of the app's deletes.
  // (Now the app's own dialog, `ConfirmModal`, not the browser's.)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  // const [expanded, setExpanded] = useState(false)

  // const hiddenCount = criteria.length - COLLAPSED_CRITERIA_COUNT
  // const shownCriteria = expanded ? criteria : criteria.slice(0, COLLAPSED_CRITERIA_COUNT)
  const shownCriteria = criteria

  return (
    <Col
      className="gap-2.5 rounded-card border border-line bg-surface p-3 transition-all hover:border-accent "
      data-testid="saved-search"
    >
      <Row className="flex-wrap gap-1.5">
        {shownCriteria.map((criterion, i) => (
          <span
            key={`${i}-${criterion}`}
            className="rounded-full bg-page px-2 py-1 text-caption text-fg-muted"
          >
            {criterion}
          </span>
        ))}
        {/*{hiddenCount > 0 && (*/}
        {/*  <button*/}
        {/*    onClick={() => setExpanded(!expanded)}*/}
        {/*    className="rounded-full px-2 py-1 text-xs font-medium text-primary-600 hover:text-primary-700"*/}
        {/*  >*/}
        {/*    {expanded*/}
        {/*      ? t('saved_searches.show_less', 'Show less')*/}
        {/*      : `+${hiddenCount} ${t('saved_searches.more', 'more')}`}*/}
        {/*  </button>*/}
        {/*)}*/}
      </Row>
      <Row className="items-center gap-2 sm:justify-end">
        {onApply && (
          <button
            data-testid="apply-saved-search"
            onClick={onApply}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-field border border-line bg-surface px-3 text-caption font-medium text-fg-muted transition-all hover:border-accent hover:bg-accent-soft hover:text-accent-fg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1 sm:h-8 sm:flex-none"
            aria-label={t('saved_searches.apply', 'Apply this search')}
          >
            <MagnifyingGlassIcon className="size-icon-sm" />
            {t('saved_searches.apply_short', 'Apply')}
          </button>
        )}
        {onEdit && (
          <button
            data-testid="edit-saved-search"
            onClick={onEdit}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-field border border-line bg-surface text-fg-subtle transition-all hover:border-accent hover:bg-accent-soft hover:text-accent-fg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1 sm:size-8"
            aria-label={t('saved_searches.edit', 'Edit this search')}
            title={t('saved_searches.edit', 'Edit this search')}
          >
            <PencilIcon className="size-icon-sm" />
          </button>
        )}
        <button
          onClick={() => setConfirmingDelete(true)}
          aria-label={t('saved_searches.delete', 'Delete this search')}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-field border border-line bg-surface text-fg-subtle transition-all hover:border-danger/30 hover:bg-danger-soft hover:text-danger-fg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-1 sm:size-8"
        >
          <XMarkIcon className="size-icon-sm" />
        </button>
      </Row>
      <ConfirmModal
        open={confirmingDelete}
        setOpen={setConfirmingDelete}
        title={t('saved_searches.delete.title', 'Delete this saved search?')}
        confirmLabel={t('saved_searches.delete.confirm', 'Delete')}
        tone="danger"
        onConfirm={onDelete}
      >
        {t(
          'saved_searches.delete.description',
          "You'll stop getting alerts when new people match it.",
        )}
      </ConfirmModal>
    </Col>
  )
}

export function BookmarkStarButton(props: {
  starredUsers: DisplayUser[]
  refreshStars: () => void
  open: boolean
  setOpen: (checked: boolean) => void
  /** For the trigger button only; the dialog is unaffected (it can still be opened from outside). */
  className?: string
}) {
  const {starredUsers, refreshStars, open, setOpen, className} = props
  const user = useUser()

  const t = useT()
  if (!user) return null
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        color="gray-outline"
        // size={'xs'}
        className={cn(buttonClass('sm', 'quiet'), className)}
      >
        <Users className="size-icon-sm mr-1 hidden sm:flex" />{' '}
        {t('saved_people.button', 'Saved people')}
      </button>
      <StarModal
        open={open}
        setOpen={setOpen}
        user={user}
        starredUsers={starredUsers}
        refreshStars={refreshStars}
      />
    </>
  )
}

function StarModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  user: User
  starredUsers: DisplayUser[]
  refreshStars: () => void
}) {
  const {open, setOpen, starredUsers, refreshStars} = props
  // Track items being optimistically removed so we can hide them immediately
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set())

  const t = useT()
  const visibleUsers = (starredUsers || []).filter((u) => !removingIds.has(u.id))

  return (
    <Modal
      open={open}
      setOpen={setOpen}
      // onClose={() => {
      //   refreshBookmarkedSearches()
      // }}
      // As tall as the list (see the saved searches dialog above).
      compact
    >
      {/* `pb-6`: the sheet's 8px bottom padding left the last row touching the panel's edge once the
          panel ends where the list does. */}
      <Col className={cn(MODAL_CLASS, 'pb-6')}>
        <h3 className="font-heading text-title font-medium text-fg mb-4">
          {t('saved_people.title', 'Saved people')}
        </h3>
        {visibleUsers?.length ? (
          <>
            <p className="text-fg-subtle text-small mb-4">
              {t('saved_people.list_header', 'Here are the people you saved:')}
            </p>
            <Col className={cn('divide-y divide-line w-full pr-2', SCROLLABLE_MODAL_CLASS)}>
              {visibleUsers.map((u) => (
                <div key={u.id} className="py-3 first:pt-0 last:pb-0" data-testid="saved-person">
                  <div className="bg-surface border border-line rounded-card p-3 transition-all hover:border-accent ">
                    <Row className="items-center justify-between gap-3">
                      <Link className="flex-1 group" href={'/' + u.username}>
                        <Row className="items-center gap-3">
                          <div className="relative">
                            <Avatar
                              size="md"
                              username={u.username}
                              avatarUrl={u.avatarUrl ?? undefined}
                            />
                          </div>
                          <Col className="flex-1">
                            <div
                              className="font-medium text-fg group-hover:text-accent-fg transition-colors"
                              data-testid="saved-person-display-name"
                            >
                              {u.name}
                            </div>
                            <div className="text-fg-subtle text-small">@{u.username}</div>
                          </Col>
                        </Row>
                      </Link>
                      <button
                        data-testid="remove-saved-person"
                        onClick={() => {
                          // Optimistically remove the user from the list
                          setRemovingIds((prev) => new Set(prev).add(u.id))
                          // Fire the API call without blocking UI
                          api('star-profile', {
                            targetUserId: u.id,
                            remove: true,
                          })
                            .then(() => {
                              // Sync with server state
                              refreshStars()
                            })
                            .catch(() => {
                              toast.error("Couldn't remove saved profile. Please try again.")
                              // Revert optimistic removal on failure
                              setRemovingIds((prev) => {
                                const next = new Set(prev)
                                next.delete(u.id)
                                return next
                              })
                            })
                        }}
                        className="inline-flex items-center justify-center size-8 rounded-field border border-line bg-surface text-fg-subtle hover:border-danger/30 hover:bg-danger-soft hover:text-danger-fg transition-all focus:outline-hidden focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-1"
                      >
                        <XMarkIcon className="size-icon-sm" />
                      </button>
                    </Row>
                  </div>
                </div>
              ))}
            </Col>
          </>
        ) : (
          <div className="text-center py-8">
            <div className="text-fg-subtle text-small mb-2">You haven't saved any profile.</div>
            <div className="text-fg-subtle text-caption">
              To save one, click on the bookmark on their profile page.
            </div>
          </div>
        )}
        {/*<BookmarkSearchContent*/}
        {/*  total={bookmarkedSearches.length}*/}
        {/*  compatibilityQuestion={bookmarkedSearches[questionIndex]}*/}
        {/*  user={user}*/}
        {/*  onSubmit={() => {*/}
        {/*    setOpen(false)*/}
        {/*  }}*/}
        {/*  isLastQuestion={questionIndex === bookmarkedSearches.length - 1}*/}
        {/*  onNext={() => {*/}
        {/*    if (questionIndex === bookmarkedSearches.length - 1) {*/}
        {/*      setOpen(false)*/}
        {/*    } else {*/}
        {/*      setQuestionIndex(questionIndex + 1)*/}
        {/*    }*/}
        {/*  }}*/}
        {/*/>*/}
      </Col>
    </Modal>
  )
}

/**
 * Both saved lists behind one bookmark button, for the phone toolbar. They open stored lists rather
 * than act on the one on screen, and as two labelled buttons on their own row they outweighed
 * Filters and pushed the first profile down. The dialogs themselves stay where they are (rendered by
 * `BookmarkSearchButton` and `BookmarkStarButton`); this only opens them.
 */
export function SavedMenuButton(props: {
  openSearches: () => void
  openPeople: () => void
  className?: string
}) {
  const {openSearches, openPeople, className} = props
  const user = useUser()
  const t = useT()
  if (!user) return null
  const item =
    'text-fg hover:bg-surface-sunken flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-small transition-colors'
  return (
    <CustomizeableDropdown
      className={className}
      menuWidth="w-48"
      popoverClassName="p-1.5!"
      buttonClass={cn(buttonClass('sm', 'quiet'), 'px-2.5')}
      buttonContent={() => (
        <>
          <BookmarkIcon className="size-icon-sm" />
          <span className="sr-only">{t('saved.button', 'Saved')}</span>
        </>
      )}
      dropdownMenuContent={(close) => (
        <Col>
          <button
            type="button"
            className={item}
            onClick={() => {
              close()
              openSearches()
            }}
          >
            <BookmarkIcon className="size-icon-sm text-fg-muted" />
            {t('saved_searches.button', 'Saved searches')}
          </button>
          <button
            type="button"
            className={item}
            onClick={() => {
              close()
              openPeople()
            }}
          >
            <Users className="size-icon-sm text-fg-muted" />
            {t('saved_people.button', 'Saved people')}
          </button>
        </Col>
      )}
    />
  )
}
