import {ChevronDownIcon} from '@heroicons/react/24/outline'
import {FilterFields} from 'common/filters'
import {formatFilters, SKIPPED_FORMAT_FILTERS_KEYS} from 'common/filters-format'
import {Gender} from 'common/gender'
import {Profile, ProfileRow} from 'common/profiles/profile'
import {SPACES} from 'common/spaces'
import {nullifyDictValues, removeNullOrUndefinedProps, sampleDictByPrefix} from 'common/util/object'
import {ReactNode, useState} from 'react'
import {
  Big5Filters,
  Big5FilterText,
  countBig5Filters,
  hasAnyBig5Filter,
} from 'web/components/filters/big5-filter'
import {DietFilter, DietFilterText} from 'web/components/filters/diet-filter'
import {EducationFilter, EducationFilterText} from 'web/components/filters/education-filter'
import {ExerciseFilter, ExerciseFilterText} from 'web/components/filters/exercise-filter'
import {FilterChip} from 'web/components/filters/filter-chip'
import {HasPhotoFilter} from 'web/components/filters/has-photo-filter'
import {IncludeCovidOpenToggle} from 'web/components/filters/include-covid-open-toggle'
import {IncompleteProfilesToggle} from 'web/components/filters/incomplete-profiles-toggle'
import {InterestFilter, InterestFilterText} from 'web/components/filters/interest-filter'
import {LanguageFilter, LanguageFilterText} from 'web/components/filters/language-filter'
import {MbtiFilter, MbtiFilterText} from 'web/components/filters/mbti-filter'
import {NeurotypeFilter, NeurotypeFilterText} from 'web/components/filters/neurotype-filter'
import {OrientationFilter, OrientationFilterText} from 'web/components/filters/orientation-filter'
import {PoliticalFilter, PoliticalFilterText} from 'web/components/filters/political-filter'
import {
  RelationshipStatusFilter,
  RelationshipStatusFilterText,
} from 'web/components/filters/relationship-status-filter'
import {ReligionFilter, ReligionFilterText} from 'web/components/filters/religion-filter'
import {RomanticFilter, RomanticFilterText} from 'web/components/filters/romantic-filter'
import {SearchAsMemberFilter} from 'web/components/filters/search-as-member-filter'
import {VerifiedOnlyToggle} from 'web/components/filters/verified-only-toggle'
import {VerifiedPhotoFilter} from 'web/components/filters/verified-photo-filter'
import {
  getNoMinMaxWantsKids,
  WantsKidsFilter,
  WantsKidsFilterText,
} from 'web/components/filters/wants-kids-filter'
import {FilterGuide} from 'web/components/guidance'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {NewBadge} from 'web/components/new-badge'
import {ResetFiltersButton} from 'web/components/searches/button'
import {GetNotifiedButton} from 'web/components/searches/get-notified-button'
import {useDirectorySpace} from 'web/components/spaces/space-context'
import {useAdmin} from 'web/hooks/use-admin'
import {BookmarkedSearchesType} from 'web/hooks/use-bookmarked-searches'
import {useChoicesContext, useEnsureChoiceLabels} from 'web/hooks/use-choices'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useT} from 'web/lib/locale'
import {spaceName} from 'web/lib/spaces/labels'
import {cn} from 'web/lib/util/cn'
import {DietType, RelationshipType, RomanticType} from 'web/lib/util/convert-types'

import {AgeFilter, AgeFilterText, getNoMinMaxAge} from './age-filter'
import {CannabisFilter, CannabisFilterText} from './cannabis-filter'
import {CompatibilityFilter, CompatibilityFilterText} from './compatibility-filter'
import {DrinksFilter, DrinksFilterText, getNoMinMaxDrinks} from './drinks-filter'
import {GenderFilter, GenderFilterText} from './gender-filter'
import {HasKidsFilter, HasKidsLabel} from './has-kids-filter'
import {LastActiveFilter, LastActiveFilterText} from './last-active-filter'
import {LocationFilter, LocationFilterProps, LocationFilterText} from './location-filter'
import {LookingForToggle} from './looking-for-toggle'
import {PsychedelicsFilter, PsychedelicsFilterText} from './psychedelics-filter'
import {RelationshipFilter, RelationshipFilterText} from './relationship-filter'
import {SmokerFilter, SmokerFilterText} from './smoker-filter'
import {TICK_FILTER_KEYS, TickFilter, TickFilterText, useTickFilterLabels} from './tick-filter'
import {TwoWayToggle} from './two-way-toggle'

// Same count the open panel shows in its summary, so the collapsed hint and the panel can never
// disagree about how narrowed the search is.
export function getActiveFilterCount(
  filters: Partial<FilterFields>,
  locationFilterProps: LocationFilterProps,
  raisedInLocationFilterProps: LocationFilterProps,
) {
  return countActiveFilters(
    removeNullOrUndefinedProps({...filters, orderBy: undefined}),
    locationFilterProps,
    raisedInLocationFilterProps,
  )
}

function countActiveFilters(
  filters: Partial<FilterFields>,
  locationFilterProps: LocationFilterProps,
  raisedInLocationFilterProps: LocationFilterProps,
) {
  const keys = Object.keys(filters).filter((key) => !key.startsWith('big5_'))
  let count = keys.length
  if (locationFilterProps.location) count = count - 2
  if (raisedInLocationFilterProps.location) count = count - 2
  if (filters.pref_age_min && filters.pref_age_max) count--
  // Always written as a pair, so the band is one filter and not two.
  if (filters.wants_kids_range_min !== undefined && filters.wants_kids_range_max !== undefined)
    count--
  const big5Count = countBig5Filters(filters)
  if (big5Count > 0) count++
  return count
}

function SelectedFiltersSummary(props: {
  filters: Partial<FilterFields>
  locationFilterProps: LocationFilterProps
  raisedInLocationFilterProps: LocationFilterProps
  updateFilter: (newState: Partial<FilterFields>) => void
  clearFilters: () => void
  editingSavedSearchId?: number
  stopEditingSavedSearch?: () => void
  bookmarkedSearches?: BookmarkedSearchesType[]
  refreshBookmarkedSearches?: () => void
}) {
  const {
    locationFilterProps,
    raisedInLocationFilterProps,
    updateFilter,
    clearFilters,
    editingSavedSearchId,
    stopEditingSavedSearch,
    bookmarkedSearches,
    refreshBookmarkedSearches,
  } = props
  const t = useT()
  const choicesIdsToLabels = useChoicesContext()
  const {measurementSystem} = useMeasurementSystem()

  const filters = removeNullOrUndefinedProps({...props.filters, orderBy: undefined})
  const filterCount = countActiveFilters(filters, locationFilterProps, raisedInLocationFilterProps)
  useEnsureChoiceLabels(props.filters)

  if (filterCount === 0) return null

  const selectedFilters: {label: string; onClear: () => void}[] = []

  function formatLabel(filters: any) {
    return String(
      formatFilters(
        filters,
        locationFilterProps.location as any,
        choicesIdsToLabels,
        measurementSystem,
        t,
      )?.join(' • ') || Object.values(filters)[0],
    )
  }

  Object.entries(filters).forEach(([key, value]) => {
    const typedKey = key as keyof FilterFields
    if (value === undefined || value === null) return
    if (SKIPPED_FORMAT_FILTERS_KEYS.includes(typedKey)) return
    selectedFilters.push({
      label: formatLabel({[key]: value}),
      onClear: () => updateFilter({[key]: undefined}),
    })
  })

  if (locationFilterProps.location) {
    selectedFilters.push({
      label: locationFilterProps.location.name || t('filter.location', 'Location'),
      onClear: () => {
        locationFilterProps.setLocation(null)
        updateFilter({geodbCityIds: undefined, lat: undefined, lon: undefined, radius: undefined})
      },
    })
  }

  if (raisedInLocationFilterProps.location) {
    let label = t('filter.raised_in', 'Grew up')
    if (raisedInLocationFilterProps.location.name)
      label = `${label}: ${raisedInLocationFilterProps.location.name}`
    selectedFilters.push({
      label: label,
      onClear: () => {
        raisedInLocationFilterProps.setLocation(null)
        updateFilter({
          raised_in_lat: undefined,
          raised_in_lon: undefined,
          raised_in_radius: undefined,
        })
      },
    })
  }

  function formatAggregatedFields(prefix: string) {
    const aggFilters = sampleDictByPrefix(filters, prefix)
    if (Object.keys(aggFilters).length > 0) {
      selectedFilters.push({
        label: formatLabel(aggFilters),
        onClear: () => updateFilter(nullifyDictValues(aggFilters)),
      })
    }
  }

  formatAggregatedFields('pref_age')
  formatAggregatedFields('big5')
  formatAggregatedFields('drink')
  formatAggregatedFields('wants_kids_range')

  if (filters.shortBio) {
    selectedFilters.push({
      label: t('filter.short_bio_toggle', 'Include incomplete profiles'),
      onClear: () => updateFilter({shortBio: undefined}),
    })
  }

  return (
    <Col className="px-4 py-2 gap-2">
      {/* Nothing else in the column says the next save overwrites a saved search rather than adding
          one, so it is said here, where the changes are being made. */}
      {editingSavedSearchId !== undefined && (
        <Row
          className="items-center justify-between gap-2 rounded-field border border-accent/30 bg-accent-soft px-3 py-2 text-small text-accent-fg"
          data-testid="editing-saved-search-banner"
        >
          <span>
            {t(
              'saved_searches.editing',
              'Editing a saved search. Press Update search when you are done.',
            )}
          </span>
          {stopEditingSavedSearch && (
            <button
              onClick={stopEditingSavedSearch}
              className="shrink-0 font-medium underline hover:text-accent-fg"
            >
              {t('common.cancel', 'Cancel')}
            </button>
          )}
        </Row>
      )}
      {/* Count and reset on one line that never wraps: the column is 24rem at most, and three
          controls abreast folded every one of them onto two lines. */}
      {/* It may wrap after all: at 1280px the rail is about 240px, not 24rem, and "Reset filters" was
          cut off by its right edge and gave the panel a sideways scrollbar. Each of the two stays on
          one line; the button drops under the count when they do not both fit. */}
      <Row className="flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="whitespace-nowrap text-small text-fg-muted">
          <span className="font-semibold text-fg">{filterCount}</span>{' '}
          {filterCount === 1
            ? t('filter.selected', 'filter selected')
            : t('filter.selected_plural', 'filters selected')}
        </span>
        <ResetFiltersButton clearFilters={clearFilters} />
      </Row>
      <Row className="flex-wrap gap-2">
        {selectedFilters.map((filter, idx) => (
          <FilterChip key={idx} label={filter.label} onClear={filter.onClear} />
        ))}
      </Row>
      {/* The save-this-search button lives with the filters it saves, rather than as a bell in the
          search bar where it read as a notification toggle. Full width, on its own line: it is the
          one action here that does something with the whole search, so it gets the whole width. */}
      {bookmarkedSearches && refreshBookmarkedSearches && (
        <GetNotifiedButton
          filters={props.filters}
          locationFilterProps={locationFilterProps}
          bookmarkedSearches={bookmarkedSearches}
          refreshBookmarkedSearches={refreshBookmarkedSearches}
          editingSavedSearchId={editingSavedSearchId}
          onSaved={stopEditingSavedSearch}
          size="sm"
          color={'primary'}
          className="mt-1 w-full"
        />
      )}
    </Col>
  )
}

function Filters(props: {
  youProfile: Profile | undefined | null
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
  clearFilters: () => void
  setLookingForFilters: (checked: boolean) => void
  applyLookingForFilters: (profile: ProfileRow | undefined | null) => void
  isLookingForFilters: boolean
  locationFilterProps: LocationFilterProps
  raisedInLocationFilterProps: LocationFilterProps
  includeRelationshipFilters: boolean | undefined
  editingSavedSearchId?: number
  stopEditingSavedSearch?: () => void
  bookmarkedSearches?: BookmarkedSearchesType[]
  refreshBookmarkedSearches?: () => void
}) {
  const t = useT()
  const directorySpace = useDirectorySpace()
  const tickLabels = useTickFilterLabels()
  const {
    filters,
    youProfile,
    updateFilter,
    clearFilters,
    setLookingForFilters,
    applyLookingForFilters,
    isLookingForFilters,
    locationFilterProps,
    raisedInLocationFilterProps,
    includeRelationshipFilters,
    editingSavedSearchId,
    stopEditingSavedSearch,
    bookmarkedSearches,
    refreshBookmarkedSearches,
  } = props

  const isAdmin = useAdmin()
  const [openFilter, setOpenFilter] = useState<string | undefined>(undefined)
  const [openGroup, setOpenGroup] = useState<string | undefined>(undefined)

  function hasAny(filterArray: any[] | undefined | null): boolean {
    return !!filterArray && filterArray.length > 0
  }

  const [noMinAge, noMaxAge] = getNoMinMaxAge(filters.pref_age_min, filters.pref_age_max)
  const [noMinWantsKids, noMaxWantsKids] = getNoMinMaxWantsKids(
    filters.wants_kids_range_min,
    filters.wants_kids_range_max,
  )

  return (
    <Col
      // gap-1 + px-2: sections are cards now, so they need to breathe apart instead of butting
      // together as one undifferentiated list.
      // No safe-area-inset-top here: whatever renders this (the mobile filters modal's sticky
      // header, the desktop docked column) already clears the status bar itself, so adding it
      // again double-counts the inset and leaves a large gap under the header on Android.
      className="mb-[calc(var(--filter-offset)+env(safe-area-inset-bottom))] gap-1 px-2 pt-3 pb-1"
      data-testid="people-filters"
    >
      <SelectedFiltersSummary
        filters={filters}
        locationFilterProps={locationFilterProps}
        raisedInLocationFilterProps={raisedInLocationFilterProps}
        updateFilter={updateFilter}
        clearFilters={clearFilters}
        editingSavedSearchId={editingSavedSearchId}
        stopEditingSavedSearch={stopEditingSavedSearch}
        bookmarkedSearches={bookmarkedSearches}
        refreshBookmarkedSearches={refreshBookmarkedSearches}
      />
      <FilterGuide className={'justify-between px-4 py-2'} />

      <Row className="justify-between px-4">
        <LookingForToggle
          setLookingForFilters={setLookingForFilters}
          youProfile={youProfile}
          checked={isLookingForFilters}
          hidden={!youProfile}
        />
      </Row>

      {/* Directly under the looking-for bundle: both answer "who should be in this grid at all?",
          and this one is only meaningful once the member has a profile of their own to be matched
          against. */}
      <Row className="justify-between px-4 pt-1">
        <TwoWayToggle filters={filters} updateFilter={updateFilter} hidden={!youProfile} />
      </Row>
      {/* In the Covid-conscious space, who else to list: the people outside it who are open to
          precautions. Not offered to a member who chose "only my spaces": they are not shown
          anyone outside their spaces, and nobody outside can find them, so it would add no one. */}
      {directorySpace === 'covid-conscious' &&
        youProfile?.discoverable_outside_spaces !== false && (
          <Row className="justify-between px-4 pt-1">
            <IncludeCovidOpenToggle filters={filters} updateFilter={updateFilter} />
          </Row>
        )}
      {/* In a space that verifies its members, next to the other mode of the search. */}
      {/* Moved below Location on 2026-11-28, as one row under the space's name: see
          `VerifiedOnlyToggle`. */}

      {/* ALWAYS VISIBLE FILTERS */}

      {/* CONNECTION - Always visible */}
      <FilterSection
        title={t('profile.seeking', 'Seeking')}
        label={t('filter.relationship.any_connection', 'Connection')}
        openFilter={openFilter}
        setOpenFilter={setOpenFilter}
        isActive={hasAny(filters.pref_relation_styles)}
        // icon={<FaUserGroup className="h-4 w-4" />}
        selection={
          <RelationshipFilterText
            relationship={filters.pref_relation_styles as RelationshipType[]}
            // highlightedClass={
            //   hasAny(filters.pref_relation_styles) ? 'text-primary-700' : 'text-ink-900'
            // }
          />
        }
      >
        <RelationshipFilter filters={filters} updateFilter={updateFilter} />
      </FilterSection>

      {/* AGE RANGE - Always visible */}
      <FilterSection
        title={t('profile.optional.age', 'Age')}
        label={t('filter.age.any', 'Age')}
        openFilter={openFilter}
        setOpenFilter={setOpenFilter}
        childrenClassName={'pb-6'}
        isActive={!noMinAge || !noMaxAge}
        selection={
          <AgeFilterText
            pref_age_min={filters.pref_age_min}
            pref_age_max={filters.pref_age_max}
            // highlightedClass={noMinAge && noMaxAge ? 'text-ink-900' : 'text-primary-700'}
          />
        }
      >
        <AgeFilter filters={filters} updateFilter={updateFilter} />
      </FilterSection>

      {/* GENDER - Always visible */}
      <FilterSection
        title={t('profile.optional.gender', 'Gender')}
        label={t('filter.gender.any', 'Gender')}
        openFilter={openFilter}
        setOpenFilter={setOpenFilter}
        // An active section used to show its selection in place of its title, and gender's selection
        // was icons only — so there was no text to target once anything was picked. (The name now
        // stays in every state; the test id is kept for the capture script.) The marketing capture
        // (media-creator/scripts/capture-search.mjs) opens this section by test id for that reason.
        testId="gender"
        isActive={hasAny(filters.genders)}
        selection={
          <GenderFilterText
            gender={filters.genders as Gender[]}
            // highlightedClass={hasAny(filters.genders) ? 'text-primary-700' : 'text-ink-900'}
          />
        }
      >
        <GenderFilter filters={filters} updateFilter={updateFilter} />
      </FilterSection>

      {/* LOCATION - Always visible */}
      <FilterSection
        title={t('profile.optional.location', 'Living')}
        label={t('filter.location', 'Location')}
        openFilter={openFilter}
        setOpenFilter={setOpenFilter}
        isActive={!!locationFilterProps.location || !!filters.country}
        selection={
          <LocationFilterText
            valueOnly
            location={locationFilterProps.location}
            radius={locationFilterProps.radius}
            country={filters.country}
            youProfile={youProfile}
            // highlightedClass={!locationFilterProps.location ? 'text-ink-900' : 'text-primary-700'}
          />
        }
      >
        <LocationFilter
          youProfile={youProfile}
          locationFilterProps={locationFilterProps}
          countryFilterProps={{
            country: filters.country,
            setCountry: (country) => updateFilter({country}),
          }}
        />
      </FilterSection>

      {/* The space's own filters, under its name. One today, in a space that verifies its members;
          the paths and the cause area go here when they become filters (docs/spaces.md). */}
      {directorySpace && SPACES[directorySpace].verifiable && (
        <>
          <p className="px-3.5 pt-4 pb-1 text-small text-fg-subtle">
            {spaceName(directorySpace, t)}
          </p>
          <VerifiedOnlyToggle filters={filters} updateFilter={updateFilter} />
        </>
      )}

      {/* Relationship criteria - shown whenever the member is looking for a relationship. Orientation
          and Has kids sit under Background instead: refinements, rarely dealbreakers on their own, and
          offered to everyone, as the profile form offers those two answers to everyone. */}
      {includeRelationshipFilters && (
        <>
          {/* Relationship Status */}
          <FilterSection
            title={t('profile.optional.relationship_status', 'Status')}
            label={t('filter.any', 'Status')}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            isActive={hasAny(filters.relationship_status || undefined)}
            selection={
              <RelationshipStatusFilterText
                options={filters.relationship_status as string[]}
                defaultLabel={t('filter.relationship_status.any', 'Status')}
                // highlightedClass={
                //   hasAny(filters.relationship_status || undefined)
                //     ? 'text-primary-700'
                //     : 'text-ink-900'
                // }
              />
            }
          >
            <RelationshipStatusFilter filters={filters} updateFilter={updateFilter} />
          </FilterSection>

          {/* Romantic Style */}
          <FilterSection
            title={t('profile.romantic.style', 'Style')}
            label={t('filter.any_relationship', 'Relationship style')}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            isActive={hasAny(filters.pref_romantic_styles || undefined)}
            selection={
              <RomanticFilterText
                relationship={filters.pref_romantic_styles as RomanticType[]}
                // highlightedClass={
                //   hasAny(filters.pref_romantic_styles || undefined)
                //     ? 'text-primary-700'
                //     : 'text-ink-900'
                // }
              />
            }
          >
            <RomanticFilter filters={filters} updateFilter={updateFilter} />
          </FilterSection>

          {/* Wants Kids */}
          <FilterSection
            title={t('filter.wants_kids.wants_kids', 'Wants kids')}
            label={t('filter.label.wants_kids_range', 'Desire for kids')}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            childrenClassName={'pb-6'}
            isActive={!noMinWantsKids || !noMaxWantsKids}
            selection={
              <WantsKidsFilterText
                wants_kids_range_min={filters.wants_kids_range_min}
                wants_kids_range_max={filters.wants_kids_range_max}
              />
            }
          >
            <WantsKidsFilter filters={filters} updateFilter={updateFilter} />
          </FilterSection>
        </>
      )}

      {/* SECONDARY FILTERS - nice to have, so each group stays collapsed until opened. Primary = the
          same dealbreakers the empty state keeps when it suggests what to relax (CORE_FILTER_KEYS in
          profile-grid.tsx), except languages and orientation, which stay refinements here. */}
      <p className="px-3.5 pt-4 pb-1 text-small text-fg-subtle">
        {t('filter.group.more', 'More filters')}
      </p>

      {/* ACCORDION GROUPS */}

      {/* Background Group */}
      <FilterGroup
        title={t('filter.group.background', 'Background')}
        openGroup={openGroup}
        setOpenGroup={setOpenGroup}
        // icon={<BsPersonHeart className="h-4 w-4" />}
      >
        <FilterSection
          title={t('profile.optional.education_level', 'Education')}
          label={t('filter.any_education', 'Education')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.education_levels)}
          selection={
            <EducationFilterText
              options={filters.education_levels as string[]}
              // highlightedClass={
              //   hasAny(filters.education_levels) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <EducationFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.work', 'Work')}
          label={t('filter.any_work', 'Work')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.work || undefined)}
          selection={
            <InterestFilterText
              options={filters.work as string[] | undefined}
              label={'work'}
              // highlightedClass={
              //   hasAny(filters.work || undefined) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <InterestFilter filters={filters} updateFilter={updateFilter} label="work" />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.raised_in', 'Grew up')}
          label={t('filter.raised_in', 'Grew up')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={!!raisedInLocationFilterProps.location}
          selection={
            <LocationFilterText
              valueOnly
              location={raisedInLocationFilterProps.location}
              radius={raisedInLocationFilterProps.radius}
              labelPrefix={t('filter.raised_in', 'Grew up')}
              youProfile={youProfile}
              // highlightedClass={
              //   !raisedInLocationFilterProps.location ? 'text-ink-900' : 'text-primary-700'
              // }
            />
          }
        >
          <LocationFilter
            youProfile={youProfile}
            locationFilterProps={raisedInLocationFilterProps}
          />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.languages', 'Languages')}
          label={t('filter.any_language', 'Language')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.languages || undefined)}
          selection={
            <LanguageFilterText
              options={filters.languages as string[] | undefined}
              // highlightedClass={
              //   hasAny(filters.languages || undefined) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <LanguageFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        {/* Orientation - gender already narrows who shows up, so this is a refinement on top. Not
            only for members looking for a relationship: someone after friends may look for people
            of their own orientation. */}
        <FilterSection
          title={t('profile.optional.orientation', 'Orientation')}
          label={t('filter.any_orientation', 'Orientation')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny((filters as any).orientation || undefined)}
          selection={
            <OrientationFilterText options={(filters as any).orientation as string[] | undefined} />
          }
        >
          <OrientationFilter
            filters={filters}
            updateFilter={updateFilter}
            profile={youProfile}
            className={''}
          />
        </FilterSection>

        {/* Has Kids - for everyone too: a parent looking for other parents as friends. */}
        <FilterSection
          title={t('profile.optional.has_kids', 'Has kids')}
          label={t('filter.label.has_kids', 'Kids')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={filters.has_kids != null && filters.has_kids !== -1}
          selection={
            <HasKidsLabel
              has_kids={filters.has_kids ?? -1}
              // highlightedClass={
              //   filters.has_kids != null && filters.has_kids !== -1
              //     ? 'text-primary-700'
              //     : 'text-ink-900'
              // }
            />
          }
        >
          <HasKidsFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>
      </FilterGroup>

      {/* Lifestyle Group */}
      <FilterGroup
        title={t('filter.group.lifestyle', 'Lifestyle')}
        openGroup={openGroup}
        setOpenGroup={setOpenGroup}
        // icon={<GiFruitBowl className="h-4 w-4" />}
      >
        <FilterSection
          title={t('profile.optional.interests', 'Interests')}
          label={t('filter.any_interests', 'Interests')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.interests || undefined)}
          selection={
            <InterestFilterText
              options={filters.interests as string[] | undefined}
              label={'interests'}
              // highlightedClass={
              //   hasAny(filters.interests || undefined) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <InterestFilter filters={filters} updateFilter={updateFilter} label="interests" />
        </FilterSection>

        {/* Not inside the Vegan space, where the diet is the entry rule (docs/spaces.md §8). */}
        {directorySpace !== 'vegan' && (
          <FilterSection
            title={t('profile.optional.diet', 'Diet')}
            label={t('filter.any_diet', 'Diet')}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            isActive={hasAny(filters.diet || undefined)}
            selection={
              <DietFilterText
                options={filters.diet as DietType[] | undefined}
                // highlightedClass={
                //   hasAny(filters.diet || undefined) ? 'text-primary-700' : 'text-ink-900'
                // }
              />
            }
          >
            <DietFilter filters={filters} updateFilter={updateFilter} />
          </FilterSection>
        )}

        <FilterSection
          title={t('profile.optional.exercise', 'Exercise')}
          label={t('filter.any_exercise', 'Exercise')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.exercise || undefined)}
          selection={<ExerciseFilterText options={filters.exercise as string[] | undefined} />}
        >
          <ExerciseFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.drinks_per_month', 'Drinks')}
          label={t('filter.any_drinks', 'Drinks')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={(() => {
            const [noMinDrinks, noMaxDrinks] = getNoMinMaxDrinks(
              filters.drinks_min,
              filters.drinks_max,
            )
            return !noMinDrinks || !noMaxDrinks
          })()}
          selection={
            <DrinksFilterText
              drinks_min={filters.drinks_min}
              drinks_max={filters.drinks_max}
              //   highlightedClass={(() => {
              //     const [noMinDrinks, noMaxDrinks] = getNoMinMaxDrinks(
              //       filters.drinks_min,
              //       filters.drinks_max,
              //     )
              //     return noMinDrinks && noMaxDrinks ? 'text-ink-900' : 'text-primary-700'
              //   })()}
            />
          }
        >
          <DrinksFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        <FilterSection
          testId="lifestyle-smoker"
          title={t('profile.optional.is_smoker', 'Smoker')}
          label={t('filter.tobacco', 'Tobacco')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={filters.is_smoker != null}
          selection={
            <SmokerFilterText
              is_smoker={filters.is_smoker}
              // highlightedClass={filters.is_smoker == null ? 'text-ink-900' : 'text-primary-700'}
            />
          }
        >
          <SmokerFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.psychedelics', 'Psychedelics')}
          label={t('filter.any_psychedelics', 'Psychedelics')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.psychedelics || undefined)}
          selection={
            <PsychedelicsFilterText
              options={filters.psychedelics as string[] | undefined}
              // highlightedClass={
              //   hasAny(filters.psychedelics || undefined) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <PsychedelicsFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.cannabis', 'Cannabis')}
          label={t('filter.any_cannabis', 'Cannabis')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.cannabis || undefined)}
          selection={
            <CannabisFilterText
              options={filters.cannabis as string[] | undefined}
              // highlightedClass={
              //   hasAny(filters.cannabis || undefined) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <CannabisFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>
      </FilterGroup>

      {/* The three ticks of the profile's "Health and accessibility" section, each yes, no or either
        (docs/covid-conscious-space.md §5). After Lifestyle, where that section sits in the form. */}
      <FilterGroup
        title={t('filter.group.health', 'Health')}
        openGroup={openGroup}
        setOpenGroup={setOpenGroup}
      >
        {TICK_FILTER_KEYS.filter(
          // Not inside the Covid-conscious space, where the tick is the entry rule, as the diet is
          // in the Vegan space.
          (key) => !(key === 'covid_conscious' && directorySpace === 'covid-conscious'),
        ).map((key) => (
          <FilterSection
            key={key}
            testId={`health-${key}`}
            title={tickLabels[key].title}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            isActive={filters[key] != null}
            selection={<TickFilterText value={filters[key]} />}
          >
            <TickFilter filterKey={key} filters={filters} updateFilter={updateFilter} />
          </FilterSection>
        ))}
      </FilterGroup>

      {/* Values & Beliefs Group */}
      <FilterGroup
        title={t('filter.group.values', 'Values & beliefs')}
        openGroup={openGroup}
        setOpenGroup={setOpenGroup}
        // icon={<RiScales3Line className="h-4 w-4" />}
      >
        <FilterSection
          title={t('profile.optional.politics', 'Politics')}
          label={t('filter.any_politics', 'Politics')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.political_beliefs || undefined)}
          selection={
            <PoliticalFilterText
              options={filters.political_beliefs as string[] | undefined}
              // highlightedClass={
              //   hasAny(filters.political_beliefs || undefined) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <PoliticalFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.religion', 'Religion')}
          label={t('filter.any_religion', 'Religion')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.religion || undefined)}
          selection={
            <ReligionFilterText
              options={filters.religion as string[] | undefined}
              // highlightedClass={
              //   hasAny(filters.religion || undefined) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <ReligionFilter filters={filters} updateFilter={updateFilter} className={''} />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.causes', 'Causes')}
          label={t('filter.any_causes', 'Causes')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.causes || undefined)}
          selection={
            <InterestFilterText
              options={filters.causes as string[] | undefined}
              label={'causes'}
              // highlightedClass={
              //   hasAny(filters.causes || undefined) ? 'text-primary-700' : 'text-ink-900'
              // }
            />
          }
        >
          <InterestFilter filters={filters} updateFilter={updateFilter} label="causes" />
        </FilterSection>
      </FilterGroup>

      {/* Personality Group */}
      <FilterGroup
        title={t('filter.group.personality', 'Personality')}
        openGroup={openGroup}
        setOpenGroup={setOpenGroup}
        // icon={<BsPersonVcard className="h-4 w-4" />}
      >
        {/* Grouped with MBTI/Big Five rather than under Relationship — it describes how someone's mind
            works, and matters just as much for friendship and collaboration as for dating. */}
        <FilterSection
          title={t('profile.optional.neurotype', 'Neurotype')}
          label={t('filter.any_neurotype', 'Neurotype')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny((filters as any).neurotype || undefined)}
          selection={
            <NeurotypeFilterText options={(filters as any).neurotype as string[] | undefined} />
          }
        >
          <NeurotypeFilter
            filters={filters}
            updateFilter={updateFilter}
            profile={youProfile}
            className={''}
          />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.mbti', 'MBTI')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAny(filters.mbti)}
          selection={
            <MbtiFilterText
              options={filters.mbti as string[] | undefined}
              defaultLabel={t('filter.any_mbti', 'MBTI')}
              // highlightedClass={hasAny(filters.mbti) ? 'text-primary-700' : 'text-ink-900'}
            />
          }
        >
          <MbtiFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        <FilterSection
          title={t('profile.optional.big5', 'Big Five')}
          label={t('filter.big5.any', 'Big 5')}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={hasAnyBig5Filter(filters)}
          selection={
            <Big5FilterText
              filters={filters}
              // highlightedClass={hasAnyBig5Filter(filters) ? 'text-primary-700' : 'text-ink-900'}
            />
          }
        >
          <Big5Filters filters={filters} updateFilter={updateFilter} />
        </FilterSection>
      </FilterGroup>

      {/* Advanced */}
      <FilterGroup
        title={t('filter.group.advanced', 'Advanced')}
        openGroup={openGroup}
        setOpenGroup={setOpenGroup}
      >
        {/* COMPATIBILITY — the only filter that reads the score rather than the profile. Needs the
            member's own profile to compare against. Its point is the saved search: an alert that
            fires on "at least 70%" rather than on every new member who merely clears the
            dealbreakers. */}
        {youProfile && (
          <FilterSection
            testId="advanced-compatibility"
            title={t('filter.compatibility.title', 'Compatibility')}
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            isActive={!!filters.compatibility_min}
            selection={<CompatibilityFilterText compatibility_min={filters.compatibility_min} />}
          >
            <CompatibilityFilter
              filters={filters}
              updateFilter={updateFilter}
              close={() => setOpenFilter(undefined)}
            />
          </FilterSection>
        )}

        {/* LAST ACTIVE */}
        <FilterSection
          title={t('filter.last_active.title', 'Last active')}
          label={t('filter.last_active.label', 'Last active')}
          testId="advanced-active"
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          isActive={!!filters.last_active}
          selection={
            <LastActiveFilterText
              last_active={filters.last_active}
              // highlightedClass={!filters.last_active ? 'text-ink-900' : 'text-primary-700'}
            />
          }
        >
          <LastActiveFilter filters={filters} updateFilter={updateFilter} />
        </FilterSection>

        {/* HAS PHOTO */}
        {/* A switch row, not a section: the section opened onto one checkbox with the section's own
            name, and showed "Yes" as its value. */}
        <HasPhotoFilter filters={filters} updateFilter={updateFilter} />

        {/* MAIN PHOTO VERIFIED — beside the other question about photos. */}
        <VerifiedPhotoFilter filters={filters} updateFilter={updateFilter} />

        {/* INCOMPLETE PROFILES — lives here rather than pinned above the list: it is a rarely-changed
            escape hatch, not something to weigh on every search. */}
        {/* Directly under "Has photos", the other yes/no filter, and above the admin-only section so
            the two switches sit together. It was in a padded column of its own at the very end. */}
        <IncompleteProfilesToggle updateFilter={updateFilter} filters={filters} hidden={false} />

        {/* SEARCH AS MEMBER — admin only */}
        {isAdmin && (
          <FilterSection
            title="Search as member"
            testId="advanced-search-as-member"
            openFilter={openFilter}
            setOpenFilter={setOpenFilter}
            selection={<span>Search as member</span>}
          >
            <SearchAsMemberFilter applyLookingForFilters={applyLookingForFilters} />
          </FilterSection>
        )}
      </FilterGroup>
      {/* Display options are deliberately NOT here: they change how the grid renders, not who is in
          it. They live in the toolbar (`display-options-button.tsx`) so they stay reachable whether
          or not this panel is open. */}
    </Col>
  )
}

// A section's `title` is its identity (which one is open); its `label` is the short name shown in the
// header. The labels are the `filter.*` strings, written for this narrow rail: the profile form's
// names for the same fields run long in German ("Ort, an dem ich aufgewachsen bin").
export function FilterSection(props: {
  /** Identifies the section (which one is open). Also its visible name, unless `label` is given. */
  title: string
  /** The name shown in the header, when it differs from `title`. */
  label?: string
  children: ReactNode
  openFilter: string | undefined
  setOpenFilter: (openFilter: string | undefined) => void
  isActive?: boolean
  className?: string
  childrenClassName?: string
  icon?: ReactNode
  /** What is currently chosen. Shown beside the name while the section is active. */
  selection?: ReactNode
  showNewBadge?: boolean
  newBadgeClassName?: string
  testId?: string
}) {
  const {
    title,
    label,
    children,
    openFilter,
    setOpenFilter,
    isActive,
    className,
    childrenClassName,
    icon,
    selection,
    showNewBadge,
    newBadgeClassName,
    testId,
  } = props
  const isOpen = openFilter == title
  // Sections read as cards rather than rows in a flat list: an open or active one gets a surface,
  // a border and a primary accent, so the rail shows at a glance where the user has actually
  // narrowed something. Previously every row was the same weight and colour, which is what made
  // the panel look washed out.
  //
  // Since then: the name stays put and the value sits beside it. The header used to show the value
  // *instead of* the name once a filter was set, so the relationship section read "Multiple" and
  // gender three symbols, with nothing saying what they were. And "active" is now the ink colour (a
  // bold name with its value next to it), not a gold edge, gold tint and gold label: gold on three
  // stacked sections was the accent used as a tint, and a third look for "on" in one panel.
  return (
    <Col
      className={cn(
        'rounded-card border transition-colors duration-(--duration-fast)',
        isOpen ? 'border-line bg-surface' : 'border-transparent hover:bg-surface-sunken/60',
        className,
      )}
      data-testid={testId}
    >
      <button
        className={cn(
          'relative flex w-full flex-row items-center justify-between gap-3 rounded-card px-3.5 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-focus',
          isOpen || isActive ? 'text-fg' : 'text-fg-muted hover:text-fg',
          isOpen ? 'pt-3 pb-1.5' : 'py-3',
        )}
        aria-expanded={isOpen}
        onClick={() => (isOpen ? setOpenFilter(undefined) : setOpenFilter(title))}
      >
        {showNewBadge && <NewBadge classes={newBadgeClassName} />}
        {/* The name never shrinks: when name and value do not both fit (the 240px desktop rail, a
            German label), only the value is cut. */}
        <Row
          className={cn(
            'shrink-0 items-center gap-2 whitespace-nowrap',
            (isActive || isOpen) && 'font-semibold',
          )}
        >
          {icon}
          <span>{label ?? title}</span>
        </Row>
        <Row className="min-w-0 items-center gap-2">
          {isActive && (
            // One line, quieter than the name, and never bold whatever the value component asks for.
            <span
              className="text-fg-muted min-w-0 truncate text-right font-normal [&_*]:font-normal!"
              data-testid="filter-section-value"
            >
              {selection}
            </span>
          )}
          <ChevronDownIcon
            className={cn(
              'size-icon-sm shrink-0 transition-transform duration-(--duration-fast)',
              isOpen ? 'rotate-180 text-fg' : 'text-fg-subtle',
            )}
          />
        </Row>
      </button>
      {isOpen && <div className={cn('px-3.5 pb-3 pt-1', childrenClassName)}>{children}</div>}
    </Col>
  )
}

function FilterGroup(props: {
  title: string
  children: ReactNode
  openGroup: string | undefined
  setOpenGroup: (openGroup: string | undefined) => void
  icon?: ReactNode
}) {
  const {title, children, openGroup, setOpenGroup, icon} = props
  const isOpen = openGroup === title
  // A group is a container for sections, and nothing about the old layout said so: an open "Background"
  // and its "Education" / "Work" children sat at identical indent, weight and colour, so the
  // children read as siblings. The header now takes a filled pill when open and the children hang off
  // an indented accent rail, which is what actually communicates "these belong to that".
  return (
    <Col>
      <button
        className={cn(
          'flex w-full flex-row items-center justify-between rounded-card px-3.5 py-3 outline-hidden transition-all duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-focus',
          isOpen
            ? // Ink, like an open section: the group's name in bold on the sunken grey. It was a gold
              // tint with a gold label.
              'bg-surface-sunken text-fg font-semibold'
            : 'text-fg-muted hover:bg-surface-sunken/60 hover:text-fg',
        )}
        onClick={() => (isOpen ? setOpenGroup(undefined) : setOpenGroup(title))}
      >
        <Row className="items-center gap-2">
          {icon}
          {title}
        </Row>
        <ChevronDownIcon
          className={cn(
            'size-icon-sm shrink-0 transition-transform duration-(--duration-fast)',
            isOpen ? 'rotate-180 text-fg' : 'text-fg-subtle',
          )}
        />
      </button>
      {isOpen && (
        <div className="mt-1 ml-3.5 flex flex-col gap-1 border-l-2 border-line pl-2.5">
          {children}
        </div>
      )}
    </Col>
  )
}

export function FiltersElement(props: {
  filters: Partial<FilterFields>
  youProfile: Profile | undefined | null
  updateFilter: (newState: Partial<FilterFields>) => void
  clearFilters: () => void
  setLookingForFilters: (checked: boolean) => void
  applyLookingForFilters: (profile: ProfileRow | undefined | null) => void
  isLookingForFilters: boolean
  locationFilterProps: LocationFilterProps
  raisedInLocationFilterProps: LocationFilterProps
  editingSavedSearchId?: number
  stopEditingSavedSearch?: () => void
  bookmarkedSearches?: BookmarkedSearchesType[]
  refreshBookmarkedSearches?: () => void
}) {
  const {
    filters,
    youProfile,
    updateFilter,
    clearFilters,
    setLookingForFilters,
    applyLookingForFilters,
    isLookingForFilters,
    locationFilterProps,
    raisedInLocationFilterProps,
    editingSavedSearchId,
    stopEditingSavedSearch,
    bookmarkedSearches,
    refreshBookmarkedSearches,
  } = props
  const youSeekingRelationship = youProfile?.pref_relation_styles?.includes('relationship')
  return (
    <Filters
      filters={filters}
      youProfile={youProfile}
      updateFilter={updateFilter}
      clearFilters={clearFilters}
      setLookingForFilters={setLookingForFilters}
      applyLookingForFilters={applyLookingForFilters}
      isLookingForFilters={isLookingForFilters}
      locationFilterProps={locationFilterProps}
      raisedInLocationFilterProps={raisedInLocationFilterProps}
      includeRelationshipFilters={youSeekingRelationship}
      editingSavedSearchId={editingSavedSearchId}
      stopEditingSavedSearch={stopEditingSavedSearch}
      bookmarkedSearches={bookmarkedSearches}
      refreshBookmarkedSearches={refreshBookmarkedSearches}
    />
  )
}
