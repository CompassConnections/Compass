import {XMarkIcon} from '@heroicons/react/24/solid'
import {debug} from 'common/logger'
import {isFullyBanned} from 'common/moderation/ban'
import {Profile} from 'common/profiles/profile'
import {SPACES, type SpaceSlug} from 'common/spaces'
import {removeNullOrUndefinedProps} from 'common/util/object'
import {DAY_MS} from 'common/util/time'
import {isEqual} from 'lodash'
import {Lightbulb} from 'lucide-react'
import {Compass as CompassIcon, TrendingUp} from 'lucide-react'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {ReactNode, useCallback, useEffect, useMemo, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {FiltersElement, getActiveFilterCount} from 'web/components/filters/filters'
import {Search} from 'web/components/filters/search'
import {useFilters} from 'web/components/filters/use-filters'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {ProfileGrid, ProfileGridSkeleton} from 'web/components/profile-grid'
import {SpaceGrowthText} from 'web/components/profiles/space-growth-text'
import {DirectorySpaceContext} from 'web/components/spaces/space-context'
import {
  PeopleDirectoryHeader,
  SpaceDirectoryHeader,
  SpaceJoinLine,
} from 'web/components/spaces/space-directory-header'
import {linkClass} from 'web/components/widgets/site-link'
import {useBookmarkedSearches} from 'web/hooks/use-bookmarked-searches'
import {useDisplayOptions} from 'web/hooks/use-display-options'
import {useGetter} from 'web/hooks/use-getter'
import {useHiddenProfiles} from 'web/hooks/use-hidden-profiles'
import {useIsClearedFilters} from 'web/hooks/use-is-cleared-filters'
import {useMembershipFigures} from 'web/hooks/use-membership-figures'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {useProfile} from 'web/hooks/use-profile'
import {
  PROFILE_COUNT_CACHE_KEY,
  PROFILES_ARGS_CACHE_KEY,
  PROFILES_CACHE_KEY,
  useCompatibleProfiles,
} from 'web/hooks/use-profiles'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useLocale, useT} from 'web/lib/locale'
import {getStars} from 'web/lib/supabase/stars'
import {cn} from 'web/lib/util/cn'

/**
 * Profiles fetched per page. 24 divides evenly into 2, 3 and 4 columns, so a page always ends on a
 * full row. `get-profiles` caps `limit` at the same number in common/src/api/schema.ts.
 */
const PROFILES_PAGE_SIZE = 24

function ProfileBanner(props: {
  icon: ReactNode
  onDismiss: () => void
  dismissLabel: string
  children: ReactNode
}) {
  const {icon, onDismiss, dismissLabel, children} = props
  // A plain surface with a hairline, like every other card, and the icon bare in the accent
  // colour. It was a gold-tinted box with a gold border and the icon in a tinted disc: the accent as
  // a wash over a whole block, on the first thing a member sees, which is the opposite of keeping
  // it rare (docs/ui-guidelines.md §7). A notice is told apart by its icon and its dismiss button,
  // not by being a different colour from the page.
  return (
    <div className="bg-surface ring-line relative mb-3 w-full rounded-card px-4 py-3.5 ring-1 sm:px-5">
      <button
        onClick={onDismiss}
        aria-label={dismissLabel}
        className="text-fg-subtle hover:bg-surface-sunken hover:text-fg absolute right-2 top-2 rounded-full p-1.5 transition-colors"
      >
        <XMarkIcon className="size-icon-sm" />
      </button>
      <Row className="items-start gap-3 pr-7">
        <div className="text-accent-fg mt-0.5 shrink-0">{icon}</div>
        <Col className="min-w-0 items-start gap-2.5 text-left">{children}</Col>
      </Row>
    </div>
  )
}

/**
 * One quiet line above the grid that can be closed for good: the sort explanation, the press-and-hold
 * hint.
 *
 * The X is part of the sentence, right after its last word, so it follows the text at any width. As
 * a separate box beside the paragraph it sat at the far right edge of a wide screen, and again on a
 * phone once the text wrapped and the paragraph filled the row.
 */
function DismissableGuidance(props: {
  onDismiss: () => void
  dismissLabel: string
  className?: string
  children: ReactNode
}) {
  const {onDismiss, dismissLabel, className, children} = props
  return (
    <p className={cn('guidance', className)}>
      {children}
      {/* `hover:bg-fg/10`, not the banner's `surface-sunken`: this X sits on the page, where
          that fill is one step from the background and the hover did not show. */}
      <button
        onClick={onDismiss}
        aria-label={dismissLabel}
        className="text-fg-subtle hover:bg-fg/10 hover:text-fg -my-1 ml-1 inline-flex rounded-full p-1.5 align-middle transition-colors"
      >
        <XMarkIcon className="size-icon-sm" />
      </button>
    </p>
  )
}

/**
 * The directory: the general one, or one space's when `space` is given (docs/spaces.md §8). The same
 * search, filters and grid either way; a space adds its header, scopes the request, and has its
 * cards lead with the space's own fields. Each has its own cached results, so moving between `/` and
 * `/vegan` never shows one grid's profiles in the other.
 */
export function ProfilesHome(props: {space?: SpaceSlug} = {}) {
  const {space} = props
  const cacheSuffix = space ? `-${space}` : ''
  const user = useUser()
  const you = useProfile()
  const router = useRouter()
  const {query} = router
  const fromSignup = query.fromSignup === 'true'

  const {
    filters,
    updateFilter,
    clearFilters,
    setLookingForFilters,
    applyLookingForFilters,
    applySavedSearch,
    editSavedSearch,
    editingSavedSearchId,
    stopEditingSavedSearch,
    isLookingForFilters,
    locationFilterProps,
    raisedInLocationFilterProps,
  } = useFilters(you ?? undefined)

  // What is searched here: the member's filters, inside this space when there is one. `space` is
  // added here and never kept in the member's own filter state, which is shared with the general
  // directory; it travels with a search saved from here, so that search's alerts stay in the space.
  const verifiable = !!space && SPACES[space].verifiable
  const scopedFilters = useMemo(
    () =>
      // Outside a space neither applies, whatever a saved search applied here may have carried.
      // space ? {...filters, space} : {...filters, space: undefined, verified_only: undefined},
      ({
        ...filters,
        space,
        verified_only: space ? filters.verified_only : undefined,
        include_covid_open: space === 'covid-conscious' ? filters.include_covid_open : undefined,
      }),
    [filters, space],
  )
  // "Verified only" means nothing outside a space that verifies: it is dropped rather than left
  // counted among the active filters with no control to remove it.
  useEffect(() => {
    if (!verifiable && filters.verified_only) updateFilter({verified_only: undefined})
  }, [verifiable, filters.verified_only])
  // The same for "Include people open to precautions", which only the Covid-conscious space has.
  useEffect(() => {
    if (space !== 'covid-conscious' && filters.include_covid_open) {
      updateFilter({include_covid_open: undefined})
    }
  }, [space, filters.include_covid_open])

  const {displayOptions, updateDisplayOptions} = useDisplayOptions()

  const [profiles, setProfiles] = usePersistentInMemoryState<Profile[] | undefined>(
    undefined,
    PROFILES_CACHE_KEY + cacheSuffix,
  )
  const [getProfilesArgs, setGetProfilesArgs] = usePersistentInMemoryState<any>(
    undefined,
    PROFILES_ARGS_CACHE_KEY + cacheSuffix,
  )
  const [profileCount, setProfileCount] = usePersistentInMemoryState<number | undefined>(
    undefined,
    PROFILE_COUNT_CACHE_KEY + cacheSuffix,
  )
  const {bookmarkedSearches, refreshBookmarkedSearches} = useBookmarkedSearches(user?.id)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [isReloading, setIsReloading] = useState(false)
  // Set once a page comes back empty, for when the total count isn't there to say so.
  const [isExhausted, setIsExhausted] = useState(false)
  const [showSignupBanner, setShowSignupBanner] = useState(fromSignup)
  // Closed per directory: a space's banner gives that space's own opening day and figures, so
  // closing the one of the People directory does not close it.
  const [showEarlyBanner, setShowEarlyBanner] = usePersistentLocalState<boolean>(
    true,
    'profiles-home-show-early-banner' + cacheSuffix,
    7 * DAY_MS,
  )
  // One banner at a time. In the People directory the search advice of a member who just signed up
  // comes first, and the early-growth banner once it is closed. In a space it is the other way
  // round: a new member who lands in a directory with few people in it first needs to read that the
  // space is new and that this is normal, and the search advice follows once that is closed.
  const earlyBannerShown = showEarlyBanner && (!!space || !showSignupBanner)
  const signupBannerShown = showSignupBanner && !!user && !(space && showEarlyBanner)
  // The banner's two figures, the ones of the README's badges; in a space, the ones of that space
  // (`spaceGrowthFigures`). Asked for only while the banner shows.
  const membership = useMembershipFigures(earlyBannerShown, space)
  // No expiry: the note explains one thing, and a member who has closed it has read it. `-v1` in the
  // key so it can be shown again if the ordering ever changes enough to need explaining afresh.
  const [sortNoteDismissed, setSortNoteDismissed] = usePersistentLocalState<boolean>(
    false,
    'profiles-home-sort-note-dismissed-v1',
  )
  // The press-and-hold hint, closed the same way and for as long.
  const [pressHintDismissed, setPressHintDismissed] = usePersistentLocalState<boolean>(
    false,
    'profiles-home-press-hint-dismissed-v1',
  )
  const [highlightFilters, setHighlightFilters] = useState(false)
  const [highlightSort, setHighlightSort] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const t = useT()
  const {locale} = useLocale()
  const isClearedFilters = useIsClearedFilters(filters)
  // Tracked separately from mobile (640px) since the docked filters column only replaces
  // the slide-over once there's room beside the grid, at the `lg` (1024px) breakpoint.
  const [isDesktop, setIsDesktop] = useState(false)
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 1024px)')
    const update = () => setIsDesktop(mql.matches)
    update()
    mql.addEventListener('change', update)
    return () => mql.removeEventListener('change', update)
  }, [])
  // Remembered across visits so people who browse with the filters open get them back.
  // Desktop only: on mobile the panel is a full-screen slide-over, and restoring that on
  // load would hide the grid behind a modal, so there it stays session state.
  const [openDockedFilters, setOpenDockedFilters] = usePersistentLocalState<boolean>(
    false,
    'profiles-filters-open',
  )
  const [openFiltersSlideOver, setOpenFiltersSlideOver] = useState(false)
  const openFiltersModal = isDesktop ? openDockedFilters : openFiltersSlideOver
  const setOpenFiltersModal = isDesktop ? setOpenDockedFilters : setOpenFiltersSlideOver
  const [sendScrollWarning, setSendScrollWarning] = useState(true)
  const [recentlyHiddenIds, setRecentlyHiddenIds] = useState<string[]>([])
  const {refreshHiddenProfiles} = useHiddenProfiles()

  // const [debouncedAgeRange, setRawAgeRange] = useState({
  //   min: filters.pref_age_min ?? PREF_AGE_MIN,
  //   max: filters.pref_age_max ?? PREF_AGE_MAX,
  // })
  //
  // const debouncedSetAge = useCallback(debounce((state) => setRawAgeRange(state), 50), [])
  //
  // useEffect(() => {
  //   if (!user) return
  //   debouncedSetAge({min: filters.pref_age_min ?? PREF_AGE_MIN, max: filters.pref_age_max ?? PREF_AGE_MAX})
  // }, [filters.pref_age_min, filters.pref_age_max])

  const id = useRef(0)
  useEffect(() => {
    if (!user) return
    if (isFullyBanned(user)) {
      setProfiles([])
      setProfileCount(0)
      return
    }
    const args = removeNullOrUndefinedProps({
      limit: PROFILES_PAGE_SIZE,
      compatibleWithUserId: user?.id,
      locale,
      // The grid only renders a card per profile; the full row is several times the size.
      projection: 'card',
      ...scopedFilters,
    })
    if (!!profiles?.length && isEqual(getProfilesArgs, args)) {
      return
    }
    setIsReloading(true)
    setIsExhausted(false)
    const current = ++id.current
    debug('Refreshing profiles. Filters:', args)
    api('get-profiles', args as any)
      .then(({profiles, count}) => {
        if (current === id.current) {
          setProfiles(profiles)
          setGetProfilesArgs(args)
          setProfileCount(count)
        }
      })
      .finally(() => {
        if (current === id.current) setIsReloading(false)
      })
  }, [scopedFilters])

  const {data: starredUsers, refresh: refreshStars} = useGetter('star', user?.id, getStars)
  const starredUserIds = starredUsers?.map((u) => u.id)

  const compatibleProfiles = useCompatibleProfiles(user?.id)
  // const displayProfiles = profiles && orderProfiles(profiles, starredUserIds)
  const displayProfiles = profiles

  const limit = PROFILES_PAGE_SIZE

  const loadMore = useCallback(async () => {
    if (!user) return false
    if (isFullyBanned(user)) {
      setProfiles([])
      setProfileCount(0)
      return false
    }
    if (!profiles || isLoadingMore || isExhausted) return false
    debug('Loading more profiles. Current:', profiles.length)
    if (fromSignup && isClearedFilters && sendScrollWarning) {
      setSendScrollWarning(false)
      toast(
        t(
          'profiles.search_tip',
          'Tip: Searching first helps you find better matches. Scrolling endlessly reduces relevance.',
        ),
        {
          // A line icon in the role colour, like every other toast; it was a "⚠️" emoji.
          icon: <Lightbulb className="text-accent-fg size-icon-sm shrink-0" aria-hidden />,
          style: {
            // background: 'rgba(128,128,128,0.15)', // light gray bg, adjust for dark mode
            // color: 'rgba(0,0,0,0.75)',           // dark text for light mode
            // padding: '8px 8px',
            // borderRadius: '8px',
            // fontFamily: 'Inter, sans-serif',
            // fontSize: '14px',
            // (Shape, padding and type size now come from `AppToaster`, so this toast matches the rest.)
          },
          duration: 10000,
        },
      )
    }
    try {
      setIsLoadingMore(true)
      const lastProfile = profiles[profiles.length - 1]
      const result = await api(
        'get-profiles',
        removeNullOrUndefinedProps({
          limit,
          compatibleWithUserId: user?.id,
          after: lastProfile?.id.toString(),
          locale,
          projection: 'card',
          ...scopedFilters,
        }) as any,
      )
      if (result.profiles.length === 0) {
        setIsExhausted(true)
        return false
      }
      setProfiles((prev) => (prev ? [...prev, ...result.profiles] : result.profiles))
      return true
    } catch (err) {
      console.error('Failed to load more profiles', err)
      return false
    } finally {
      setIsLoadingMore(false)
    }
  }, [profiles, scopedFilters, isLoadingMore, isExhausted, setProfiles])

  const reachedEnd =
    isExhausted || (profileCount !== undefined && (profiles?.length ?? 0) >= profileCount)

  const onHide = useCallback((userId: string) => {
    // Do not remove the profile from the list; mark as recently hidden to show placeholder with Undo.
    setRecentlyHiddenIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]))
  }, [])

  const onUndoHidden = useCallback(
    async (userId: string) => {
      try {
        await api('unhide-profile', {hiddenUserId: userId})
      } catch (e) {
        console.error('Failed to unhide profile', e)
      } finally {
        // Remove from local hidden ids regardless; server state is best-effort and will refresh.
        setRecentlyHiddenIds((prev) => prev.filter((id) => id !== userId))
        refreshHiddenProfiles()
      }
    },
    [refreshHiddenProfiles],
  )

  const filtersElement = (
    <FiltersElement
      filters={filters}
      youProfile={you}
      updateFilter={updateFilter}
      clearFilters={clearFilters}
      setLookingForFilters={setLookingForFilters}
      applyLookingForFilters={applyLookingForFilters}
      isLookingForFilters={isLookingForFilters}
      locationFilterProps={locationFilterProps}
      raisedInLocationFilterProps={raisedInLocationFilterProps}
      editingSavedSearchId={editingSavedSearchId}
      stopEditingSavedSearch={stopEditingSavedSearch}
      bookmarkedSearches={bookmarkedSearches}
      refreshBookmarkedSearches={refreshBookmarkedSearches}
    />
  )

  const showDockedFilters = isDesktop && openFiltersModal

  const activeFilterCount = getActiveFilterCount(
    filters,
    locationFilterProps,
    raisedInLocationFilterProps,
  )

  return (
    <DirectorySpaceContext.Provider value={space}>
      <div className={cn(showDockedFilters && 'lg:grid lg:grid-cols-12 lg:gap-4')}>
        <Col className={cn(showDockedFilters && 'lg:col-span-9')}>
          {signupBannerShown && (
            <ProfileBanner
              icon={<CompassIcon className="size-icon" />}
              onDismiss={() => setShowSignupBanner(false)}
              dismissLabel={t('profiles.dismiss', 'Dismiss')}
            >
              <p className="text-small text-fg">
                {t(
                  'profiles.search_intention',
                  'Compass works best when you search with intention. Try using keywords or filters instead of scrolling.',
                )}
              </p>
              <Row className="flex-wrap gap-2">
                <Button
                  size="sm"
                  color="quiet"
                  onClick={() => {
                    searchInputRef.current?.focus()
                  }}
                >
                  {t('profiles.try_keyword_search', 'Try a keyword search')}
                </Button>
                <Button
                  size="sm"
                  color="quiet"
                  onClick={() => {
                    setHighlightFilters(true)
                    setTimeout(() => {
                      setHighlightFilters(false)
                      setOpenFiltersModal(true)
                    }, 500)
                  }}
                >
                  {t('profiles.show_filters', 'Show me the filters')}
                </Button>
                <Button
                  size="sm"
                  color="quiet"
                  onClick={() => {
                    setHighlightSort(true)
                    setTimeout(() => {
                      setHighlightSort(false)
                    }, 500)
                  }}
                >
                  {t('profiles.sort_differently', 'Sort differently')}
                </Button>
              </Row>
              <p className="text-caption text-fg-subtle">
                {t(
                  'profiles.interactive_profiles',
                  'Profiles are interactive: click any card to learn more and reach out.',
                )}
              </p>
            </ProfileBanner>
          )}
          {/* Until 2026-12-16, not in a space's directory: the banner is about Compass as a whole,
            and a space page does not bring up the rest unprompted (docs/spaces.md §7). A member who
            signed up from a space's page lands in that directory and never saw it, so a space now
            has the banner in words of its own, about the space alone: its opening day and its own
            figures (`SpaceGrowthText`). */}
          {earlyBannerShown && space && (
            <ProfileBanner
              icon={<TrendingUp className="size-icon" />}
              onDismiss={() => setShowEarlyBanner(false)}
              dismissLabel={t('profiles.dismiss', 'Dismiss')}
            >
              <SpaceGrowthText space={space} figures={membership} />
            </ProfileBanner>
          )}
          {earlyBannerShown && !space && (
            <ProfileBanner
              icon={<TrendingUp className="size-icon" />}
              onDismiss={() => setShowEarlyBanner(false)}
              dismissLabel={t('profiles.dismiss', 'Dismiss')}
            >
              {/* The figures are read live and rounded down like the README's badges ("1100+", to
                  the hundred; "80+", the last 30 days, to the ten). Until they are in, or if `stats` fails, the
                  sentence stands without them. */}
              <p className="text-small text-fg">
                {membership?.members && membership.joining
                  ? t(
                      'profiles.early_growth_figures',
                      'Compass is in its early growth phase: {members} members and {joining} joining every month. Build a strong profile now and be visible as the community expands.',
                      {members: membership.members, joining: membership.joining},
                    )
                  : t(
                      'profiles.early_growth',
                      'Compass is in its early growth phase. Build a strong profile now and be visible as the community expands.',
                    )}
              </p>
            </ProfileBanner>
          )}
          {/* Everyone or one of the member's spaces: the same row a space's header opens with. */}
          {!space && <PeopleDirectoryHeader />}
          {space ? <SpaceDirectoryHeader space={space} /> : <SpaceJoinLine />}
          {/*{user && !profile && <Button className="mb-4 lg:hidden" onClick={() => Router.push('signup')}>Create a profile</Button>}*/}
          {/* No "People" heading: the sidebar's active item already says where you are, and the grid starts higher without it. */}
          {/* Except for a member who is also in a space: `PeopleDirectoryHeader` above gives them the
              title, with the row of scopes at its right. */}
          {/*<Title className="mb-2! text-3xl">{t('profiles.title', 'People')}</Title>*/}
          <Search
            ref={searchInputRef}
            openFilters={() => setOpenFiltersModal((open) => !open)}
            openFiltersModal={openFiltersModal}
            setOpenFiltersModal={setOpenFiltersModal}
            suppressFiltersModal={isDesktop}
            highlightFilters={highlightFilters}
            highlightSort={highlightSort}
            youProfile={you}
            starredUsers={starredUsers ?? []}
            refreshStars={refreshStars}
            filters={scopedFilters}
            updateFilter={updateFilter}
            displayOptions={displayOptions}
            updateDisplayOptions={updateDisplayOptions}
            bookmarkedSearches={bookmarkedSearches}
            refreshBookmarkedSearches={refreshBookmarkedSearches}
            applySavedSearch={applySavedSearch}
            editSavedSearch={(id, savedFilters, savedLocation) => {
              editSavedSearch(id, savedFilters, savedLocation)
              // Land them straight in the editor: the docked column on desktop, the slide-over on mobile.
              setOpenFiltersModal(true)
            }}
            profileCount={profileCount}
            activeFilterCount={activeFilterCount}
            filtersElement={filtersElement}
          />
          {displayProfiles === undefined || compatibleProfiles === undefined ? (
            <ProfileGridSkeleton cardSize={displayOptions.cardSize} />
          ) : (
            <>
              {fromSignup && isClearedFilters && (
                <p className={'guidance'}>
                  {t(
                    'profiles.seeing_all_profiles',
                    'You are seeing all profiles. Use search or filters to narrow it down.',
                  )}
                </p>
              )}
              {/* The order will sometimes put an 86 under a 75, and without a word about it that reads
                as broken. Only under the compatibility sort — nowhere else is the score the order. */}
              {filters.orderBy === 'compatibility_score' && !sortNoteDismissed && (
                <DismissableGuidance
                  onDismiss={() => setSortNoteDismissed(true)}
                  dismissLabel={t('profiles.dismiss', 'Dismiss')}
                >
                  {/* The short form on a phone, where the full sentence took three lines above the
                    first profile. The link beside it leads to the whole explanation. */}
                  <span className="sm:hidden">
                    {t(
                      'profiles.sorted_by_low_bound_short',
                      'Sorted by the low end of our estimate.',
                    )}
                  </span>
                  <span className="max-sm:hidden">
                    {t(
                      'profiles.sorted_by_low_bound',
                      'Sorted by the low end of our compatibility estimate, so fuller profiles rank higher at the same score.',
                    )}
                  </span>{' '}
                  <Link
                    href="/compatibility-score"
                    className={cn('text-accent-fg whitespace-nowrap', linkClass)}
                  >
                    {t('compatibility.how_it_works', 'How the score works')}
                  </Link>
                </DismissableGuidance>
              )}
              {/* On a touch screen the card's actions (hide, save, message) are behind a press and
                hold, which nothing on the card says. Shown only where the pointer is a finger
                (`pointer:coarse`): with a mouse the same actions appear on hover. Signed in only,
                since a visitor has no actions to reach. Closed for good, like the note above. */}
              {user && !pressHintDismissed && (
                <DismissableGuidance
                  onDismiss={() => setPressHintDismissed(true)}
                  dismissLabel={t('profiles.dismiss', 'Dismiss')}
                  className="hidden [@media(pointer:coarse)]:block"
                >
                  {t(
                    'profiles.press_and_hold_hint',
                    'Press and hold a card to hide, save or message.',
                  )}
                </DismissableGuidance>
              )}
              <ProfileGrid
                updateFilter={updateFilter}
                profiles={displayProfiles}
                loadMore={loadMore}
                isLoadingMore={isLoadingMore}
                isReloading={isReloading}
                reachedEnd={reachedEnd}
                compatibilityScores={compatibleProfiles?.profileCompatibilityScores}
                starredUserIds={starredUserIds}
                refreshStars={refreshStars}
                onHide={onHide}
                hiddenUserIds={recentlyHiddenIds}
                onUndoHidden={onUndoHidden}
                displayOptions={displayOptions}
                filters={scopedFilters}
                locationFilterProps={locationFilterProps}
                bookmarkedSearches={bookmarkedSearches}
                refreshBookmarkedSearches={refreshBookmarkedSearches}
                editingSavedSearchId={editingSavedSearchId}
                onSavedSearch={stopEditingSavedSearch}
                space={space}
              />
            </>
          )}
        </Col>
        {showDockedFilters && (
          <div className="hidden lg:flex lg:flex-col lg:col-span-3 lg:sticky lg:top-4 lg:h-fit text-small bg-surface rounded-card max-h-[calc(100vh-2rem)] overflow-y-auto">
            <Row className="items-center justify-between px-6 pt-3">
              <span className="font-medium text-fg">{t('search.filters', 'Filters')}</span>
              <Button
                size="2xs"
                color="ghost"
                onClick={() => setOpenFiltersModal(false)}
                aria-label={t('common.close', 'Close')}
              >
                <XMarkIcon className="size-icon" />
              </Button>
            </Row>
            {filtersElement}
          </div>
        )}
      </div>
    </DirectorySpaceContext.Provider>
  )
}
