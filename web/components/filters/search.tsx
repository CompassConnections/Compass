import {UserIcon} from '@heroicons/react/24/outline'
import {XMarkIcon} from '@heroicons/react/24/solid'
import {DisplayUser} from 'common/api/user-types'
import {FilterFields, OriginLocation} from 'common/filters'
import {Profile} from 'common/profiles/profile'
import {DisplayOptions} from 'common/profiles-rendering'
import {debounce as debounceFn} from 'lodash'
import {forwardRef, ReactElement, useEffect, useRef, useState} from 'react'
import {IoFilterSharp} from 'react-icons/io5'
import {Button} from 'web/components/buttons/button'
import {DisplayOptionsButton} from 'web/components/filters/display-options-button'
import {RightModal} from 'web/components/layout/right-modal'
import {Row} from 'web/components/layout/row'
import {
  BookmarkSearchButton,
  BookmarkStarButton,
  SavedMenuButton,
} from 'web/components/searches/button'
import {Input} from 'web/components/widgets/input'
import {Select} from 'web/components/widgets/select'
import {Tooltip} from 'web/components/widgets/tooltip'
import {BookmarkedSearchesType} from 'web/hooks/use-bookmarked-searches'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

function isOrderBy(input: string): input is FilterFields['orderBy'] {
  return ['last_online_time', 'created_time', 'compatibility_score'].includes(input)
}

export const Search = forwardRef<
  HTMLInputElement,
  {
    youProfile: Profile | undefined | null
    starredUsers: DisplayUser[]
    refreshStars: () => void
    // filter props
    filters: Partial<FilterFields>
    updateFilter: (newState: Partial<FilterFields>) => void
    bookmarkedSearches: BookmarkedSearchesType[]
    refreshBookmarkedSearches: () => void
    applySavedSearch: (
      filters: Partial<FilterFields>,
      location: {location?: OriginLocation | null; radius?: number} | null,
    ) => void
    editSavedSearch: (
      id: number,
      filters: Partial<FilterFields>,
      location: {location?: OriginLocation | null; radius?: number} | null,
    ) => void
    profileCount: number | undefined
    activeFilterCount?: number
    openFilters?: () => void
    openFiltersModal?: boolean
    highlightFilters?: boolean
    highlightSort?: boolean
    setOpenFiltersModal?: (open: boolean) => void
    // True when the parent renders filtersElement as a docked column instead (desktop),
    // so this component's own slide-over shouldn't also open.
    suppressFiltersModal?: boolean
    filtersElement: ReactElement
    // display props
    displayOptions: Partial<DisplayOptions>
    updateDisplayOptions: (newState: Partial<DisplayOptions>) => void
  }
>((props, ref) => {
  const {
    youProfile,
    updateFilter,
    filters,
    bookmarkedSearches,
    refreshBookmarkedSearches,
    applySavedSearch,
    editSavedSearch,
    starredUsers,
    refreshStars,
    profileCount,
    activeFilterCount = 0,
    openFilters,
    openFiltersModal: parentOpenFiltersModal,
    setOpenFiltersModal: parentSetOpenFiltersModal,
    suppressFiltersModal,
    highlightFilters,
    highlightSort,
    filtersElement,
    displayOptions,
    updateDisplayOptions,
  } = props

  const [internalOpenFiltersModal, setInternalOpenFiltersModal] = useState(false)

  const openFiltersModal = parentOpenFiltersModal ?? internalOpenFiltersModal
  const setOpenFiltersModal = parentSetOpenFiltersModal ?? setInternalOpenFiltersModal

  const sortSelectRef = useRef<HTMLButtonElement>(null)

  const t = useT()

  const handleOpenFilters = () => {
    if (openFilters) {
      openFilters()
    } else {
      setOpenFiltersModal(true)
    }
  }

  useEffect(() => {
    if (highlightSort && sortSelectRef.current) {
      setTimeout(() => {
        if (sortSelectRef.current) {
          sortSelectRef.current.focus()
          // A click on the button opens the list. (A native select needed three different events
          // tried in turn, and still did not open in every browser.)
          sortSelectRef.current.click()
        }
      }, 1000)
    }
  }, [highlightSort])

  const placeholder = t('search.placeholder', 'Search anything...')

  const peopleLabel = (count: number) =>
    count === 1 ? t('common.person', 'person') : t('common.people', 'people')

  // const [textToType, setTextToType] = useState(getRandomPair())
  // const [_, setCharIndex] = useState(0)
  // const [isHolding, setIsHolding] = useState(false)
  const [openBookmarks, setOpenBookmarks] = useState(false)
  const [openStarBookmarks, setOpenStarBookmarks] = useState(false)
  // const choices = useChoicesContext()

  const [keywordInput, setKeywordInput] = useState(filters.name ?? '')

  const debouncedUpdateFilter = useRef(
    debounceFn((value: string) => {
      updateFilter({name: value || undefined})
    }, 500),
  ).current

  useEffect(() => {
    debouncedUpdateFilter(keywordInput)
  }, [keywordInput, debouncedUpdateFilter])

  useEffect(() => {
    setKeywordInput(filters.name ?? '')
  }, [filters.name])

  // const TYPING_SPEED = 100 // ms per character
  // const HOLD_TIME = 2000 // ms to hold the full word before deleting or switching
  // useEffect(() => {
  //   if (isHolding) return
  //
  //   const interval = setInterval(() => {
  //     setCharIndex((prev) => {
  //       if (prev < textToType.length) {
  //         setPlaceholder(textToType.slice(0, prev + 1))
  //         return prev + 1
  //       } else {
  //         setIsHolding(true)
  //         clearInterval(interval)
  //         setTimeout(() => {
  //           setPlaceholder('')
  //           setCharIndex(0)
  //           setTextToType(getRandomPair(Object.values(choices?.['interests']))) // pick new pair
  //           setIsHolding(false)
  //         }, HOLD_TIME)
  //         return prev
  //       }
  //     })
  //   }, TYPING_SPEED)
  //
  //   return () => clearInterval(interval)
  // }, [textToType, isHolding])

  return (
    // On a phone this is a two-row grid: search and Filters, then one status line (count, sort,
    // display, saved). It used to be four rows (search, three centred buttons, two "Saved" buttons,
    // the count), about 330px before the first profile. From `sm` up it is the two flex rows it
    // always was: the wrappers below are `contents` on a phone, so their children are placed
    // straight on the grid, and become rows again at `sm`.
    <div
      className={cn(
        'text-fg-muted main-font w-full py-2 text-small',
        'grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-x-1.5 gap-y-2',
        'sm:flex sm:flex-col sm:items-stretch sm:gap-2',
      )}
    >
      <div className="contents sm:mb-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-1.5">
        <Input
          ref={ref}
          value={keywordInput}
          placeholder={placeholder}
          // From `sm` up it may shrink from 28rem towards 18rem before the buttons wrap under it: at
          // 1280px with the filter rail open the row was within 2px of wrapping.
          className="col-span-2 row-start-1 w-full sm:w-auto sm:max-w-md sm:flex-1 sm:basis-72"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            setKeywordInput(e.target.value)
          }}
          searchIcon
        />

        <div className="contents sm:flex sm:shrink-0 sm:flex-row sm:items-center sm:gap-1.5">
          <Button
            // `quiet`, like every other control in this row: same hairline, same label colour.
            color="quiet"
            size="sm"
            className={cn(
              // The whole toolbar is one height (48px), the search field included.
              // Spans the two icon columns of the status line below, so its right edge and theirs agree.
              'col-span-2 col-start-3 row-start-1 min-h-12',
              highlightFilters && 'border-accent ring-2 ring-focus bg-accent-soft text-accent-fg',
            )}
            onClick={handleOpenFilters}
            data-testid="open-filters-button"
            aria-label={
              activeFilterCount > 0
                ? `${t('search.filters', 'Filters')} (${activeFilterCount})`
                : t('search.filters', 'Filters')
            }
          >
            <IoFilterSharp className="size-icon-sm sm:mr-1.5" />
            <span className="hidden sm:inline">{t('search.filters', 'Filters')}</span>
            {activeFilterCount > 0 && (
              <span
                className="ml-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent-soft px-1 text-caption font-medium text-accent-fg"
                data-testid="active-filter-count"
              >
                {activeFilterCount}
              </span>
            )}
          </Button>
          <DisplayOptionsButton
            displayOptions={displayOptions}
            updateDisplayOptions={updateDisplayOptions}
            className="col-start-3 row-start-2"
          />
          <Select
            buttonRef={sortSelectRef}
            size="toolbar-compact"
            onChange={(value) => {
              if (isOrderBy(value)) {
                updateFilter({
                  orderBy: value,
                })
              }
            }}
            // Without a profile the server orders by recency whatever is asked, so the control says so.
            value={
              youProfile || filters.orderBy !== 'compatibility_score'
                ? filters.orderBy || 'created_time'
                : 'created_time'
            }
            className={cn(
              // On a phone the status line is the 36px step, one below the search row (the
              // `toolbar-compact` size).
              'col-start-2 row-start-2',
              // text-sm, not text-xs: this sits in a row of `sm`-size buttons, and being the lone
              // smaller control made it read as secondary to them.
              highlightSort && 'border-accent ring-2 ring-focus',
            )}
            options={[
              {value: 'created_time', label: t('common.new', 'New')},
              ...(youProfile
                ? [{value: 'compatibility_score', label: t('common.compatible', 'Compatible')}]
                : []),
              {value: 'last_online_time', label: t('common.active', 'Active')},
            ]}
          />
        </div>
      </div>
      <RightModal
        className="bg-surface w-full sm:w-96 text-small h-full max-h-screen overflow-y-auto"
        open={openFiltersModal && !suppressFiltersModal}
        setOpen={setOpenFiltersModal}
      >
        <Row className="sticky top-0 z-10 items-center justify-between gap-2 bg-surface px-6 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))]">
          <span className="font-medium text-fg">{t('search.filters', 'Filters')}</span>
          <Row className="items-center gap-2">
            {profileCount !== undefined && (
              <span className="text-small text-fg-subtle" data-testid="filters-profile-count">
                {profileCount} {peopleLabel(profileCount)}
              </span>
            )}
            <Button
              size="2xs"
              color="ghost"
              onClick={() => setOpenFiltersModal(false)}
              aria-label={t('common.close', 'Close')}
            >
              <XMarkIcon className="size-icon" />
            </Button>
          </Row>
        </Row>
        {filtersElement}
      </RightModal>
      <div className="contents sm:flex sm:w-full sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2">
        <div className="contents sm:mb-2 sm:flex sm:flex-row sm:gap-2">
          {/* One bookmark button on a phone; the two labelled buttons from `sm` up. */}
          <SavedMenuButton
            className="col-start-4 row-start-2 justify-self-end sm:hidden"
            openSearches={() => setOpenBookmarks(true)}
            openPeople={() => {
              setOpenStarBookmarks(true)
              refreshStars()
            }}
          />
          <BookmarkSearchButton
            refreshBookmarkedSearches={refreshBookmarkedSearches}
            bookmarkedSearches={bookmarkedSearches}
            open={openBookmarks}
            setOpen={setOpenBookmarks}
            applySavedSearch={applySavedSearch}
            editSavedSearch={editSavedSearch}
            className="max-sm:hidden"
          />

          <BookmarkStarButton
            refreshStars={refreshStars}
            starredUsers={starredUsers}
            open={openStarBookmarks}
            setOpen={(checked) => {
              setOpenStarBookmarks(checked)
              refreshStars()
            }}
            className="max-sm:hidden"
          />
        </div>
        {(profileCount ?? 0) > 0 && (
          <Row className="text-small text-fg-subtle col-start-1 row-start-2 min-w-0 items-center gap-2">
            {/* A person icon in place of the word: the count sits on a line of icon controls. The
                word stays for screen readers (and for tests that read the text). */}
            {/* The icon alone does not say what is counted, and "12" beside the help mark could be
                anything: the tooltip says it is the people this search finds. */}
            <Tooltip
              text={t('search.profile_count_tooltip', 'People matching your search and filters')}
              className="flex"
            >
              <p data-testid="people-profile-count" className="flex items-center gap-1">
                {profileCount} <span className="sr-only">{peopleLabel(profileCount ?? 0)}</span>
                <UserIcon className="size-icon-sm" aria-hidden />
              </p>
            </Tooltip>
            {/* Only with no filter set (the count on the Filters button, which includes the keyword
                search). With filters on, a short list is explained by the filters, and pointing at
                incomplete profiles there was advice for a different problem. */}
            {/*{!filters.shortBio && activeFilterCount === 0 && (*/}
            {/*  <Tooltip*/}
            {/*    text={t(*/}
            {/*      'search.include_short_bios_tooltip',*/}
            {/*      'To list incomplete profiles, go to Filters > Advanced > Include incomplete profiles',*/}
            {/*    )}*/}
            {/*  >*/}
            {/*    <QuestionMarkCircleIcon className="size-icon" />*/}
            {/*  </Tooltip>*/}
            {/*)}*/}
          </Row>
        )}
      </div>
    </div>
  )
})
