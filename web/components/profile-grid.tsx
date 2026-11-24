import {JSONContent} from '@tiptap/core'
import {INVERTED_DIET_CHOICES, INVERTED_LANGUAGE_CHOICES} from 'common/choices'
import {drinksFrequency} from 'common/drinks'
import {FilterFields} from 'common/filters'
import {formatFilters, locationType} from 'common/filters-format'
import {Gender} from 'common/gender'
import {formatDistance} from 'common/measurement-utils'
import {isFullyBanned} from 'common/moderation/ban'
import {CompatibilityScore} from 'common/profiles/compatibility-score'
import {Profile} from 'common/profiles/profile'
import {CardSize, DisplayOptions, GridLayout} from 'common/profiles-rendering'
import {parseJsonContentToText} from 'common/util/parse'
import {clamp, difference, pick} from 'lodash'
import {
  Brain,
  Briefcase,
  CheckCircle2,
  Cigarette,
  HandHeart,
  Languages,
  Salad,
  SearchX,
  Sparkles,
  Wine,
} from 'lucide-react'
import Link from 'next/link'
import React, {useMemo, useRef, useState} from 'react'
import {PiMagnifyingGlassBold} from 'react-icons/pi'
import {Button, compactIconButton} from 'web/components/buttons/button'
import {LocationFilterProps} from 'web/components/filters/location-filter'
import GenderIcon from 'web/components/gender-icon'
import {IconWithInfo} from 'web/components/icons'
import {Row} from 'web/components/layout/row'
import {SendMessageButton} from 'web/components/messaging/send-message-button'
import {AccountOnHoldNotice} from 'web/components/moderation/account-on-hold'
import {ProfileAvatar} from 'web/components/profile/profile-avatar'
import {ProfileLocation} from 'web/components/profile/profile-location'
import {getSeekingText} from 'web/components/profile-about'
import {GetNotifiedButton} from 'web/components/searches/get-notified-button'
import {CompatibilityRing} from 'web/components/widgets/compatible-badge'
import {DonorBadge} from 'web/components/widgets/donor-badge'
import HideProfileButton from 'web/components/widgets/hide-profile-button'
import {StarButton} from 'web/components/widgets/star-button'
import {LoadMoreUntilNotVisible} from 'web/components/widgets/visibility-observer'
import {BookmarkedSearchesType} from 'web/hooks/use-bookmarked-searches'
import {useChoicesContext} from 'web/hooks/use-choices'
import {ColumnCountOptions, useColumnCount} from 'web/hooks/use-column-count'
import {useLongPressReveal} from 'web/hooks/use-long-press-reveal'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {capitalizePure} from 'web/lib/util/time'

import {Col} from './layout/col'

/**
 * Per-card-size tuning. Cards are text-first: the photo is a round avatar rather than a panel, so
 * the headline and bio get the width and the visual weight.
 *
 * `headlineCharsPerLine` is a rough average for the rendered column width at that size — it only feeds
 * the line budget below, so being a few characters off just shifts a clamp by one line.
 */
type CardSizeConfig = {
  /** Feeds the masonry column count — see `useColumnCount`. */
  columns: ColumnCountOptions
  avatarPx: number
  ringPx: number
  padding: string
  gap: string
  nameClass: string
  metaClass: string
  headlineClass: string
  bioClass: string
  keywordClass: string
  /** Caps the reading measure on wide cards — full-width lines get unreadable past ~90 chars. */
  textWidthClass: string
  /**
   * Wide cards would otherwise be medium's content with a void beside it. Instead they get a rail
   * of the detail fields the compact sizes leave to the profile page — that's the reason to pick
   * this size: depth per person rather than people per screen.
   */
  detailRail: boolean
  /** Rough characters per rendered line for the headline, used to size the line budget. */
  headlineCharsPerLine: number
  /** Headline + bio lines a card aims for, so cards with a long headline show less bio. */
  totalTextLines: number
  maxHeadlineLines: number
  maxBioLines: number
  maxKeywords: number
}

const MIN_BIO_LINES = 2

/**
 * Below this search radius, the empty state singles out distance as the thing to widen first. The
 * community is still spread thin, so a city-sized radius is the most common reason for zero results.
 */
const NARROW_RADIUS_MILES = 250

/**
 * The filters that define who someone is looking for at all: age, place, gender, the kind of
 * relationship, a shared language, and whether the match has to go both ways. Everything else (interests, lifestyle, personality, keywords...) is a refinement,
 * and those are what the empty state suggests dropping first — they narrow the pool fast and rarely
 * decide whether two people would actually click.
 */
const CORE_FILTER_KEYS: (keyof FilterFields)[] = [
  'pref_age_min',
  'pref_age_max',
  'geodbCityIds',
  'lat',
  'lon',
  'radius',
  'country',
  'genders',
  'pref_gender',
  'orientation',
  'pref_relation_styles',
  'pref_romantic_styles',
  'relationship_status',
  'wants_kids_range_min',
  'wants_kids_range_max',
  'languages',
  'twoWay',
  'orderBy',
]

const CARD_SIZE_CONFIG: Record<CardSize, CardSizeConfig> = {
  small: {
    columns: {minCardWidth: 300, maxColumns: 4},
    avatarPx: 44,
    ringPx: 30,
    padding: 'px-3.5 py-3',
    gap: 'gap-2',
    nameClass: 'text-body',
    metaClass: 'text-caption',
    headlineClass: 'text-small',
    bioClass: 'text-small',
    keywordClass: 'text-caption px-2 py-0.5',
    textWidthClass: '',
    detailRail: false,
    headlineCharsPerLine: 52,
    totalTextLines: 6,
    maxHeadlineLines: 3,
    maxBioLines: 5,
    maxKeywords: 4,
  },
  medium: {
    columns: {minCardWidth: 380, maxColumns: 3},
    avatarPx: 52,
    ringPx: 34,
    padding: 'px-4 py-3.5',
    gap: 'gap-2.5',
    nameClass: 'text-lead',
    metaClass: 'text-small',
    headlineClass: 'text-body',
    bioClass: 'text-small',
    keywordClass: 'text-caption px-2.5 py-0.5',
    textWidthClass: '',
    detailRail: false,
    headlineCharsPerLine: 66,
    totalTextLines: 6,
    maxHeadlineLines: 3,
    maxBioLines: 5,
    maxKeywords: 5,
  },
  large: {
    columns: {maxColumns: 1, minCardWidth: 0},
    avatarPx: 80,
    ringPx: 42,
    padding: 'px-5 py-4',
    gap: 'gap-3',
    nameClass: 'text-lead',
    metaClass: 'text-small',
    headlineClass: 'text-lead',
    bioClass: 'text-body',
    keywordClass: 'text-small px-3 py-1',
    textWidthClass: 'max-w-3xl',
    detailRail: true,
    headlineCharsPerLine: 78,
    totalTextLines: 6,
    maxHeadlineLines: 3,
    maxBioLines: 5,
    maxKeywords: 8,
  },
}

// Tailwind needs the full class name in the source, so the clamp can't be interpolated.
const LINE_CLAMP_CLASS: Record<number, string> = {
  1: 'line-clamp-1',
  2: 'line-clamp-2',
  3: 'line-clamp-3',
  4: 'line-clamp-4',
  5: 'line-clamp-5',
  6: 'line-clamp-6',
}

export function ProfileGridSkeleton(props: {
  count?: number
  className?: string
  cardSize?: CardSize
  gridLayout?: GridLayout
}) {
  const {count = 24, className, cardSize, gridLayout} = props
  const config = CARD_SIZE_CONFIG[cardSize ?? 'medium']
  const isUniform = gridLayout === 'uniform'

  // Same measured-width layout as the real grid, so it doesn't reflow when profiles land.
  const gridRef = useRef<HTMLDivElement>(null)
  const columnCount = useColumnCount(gridRef, config.columns)

  // Varied heights so the skeleton previews the masonry. Uniform tiles are all the same height,
  // so there's nothing to vary there.
  const bioLines = isUniform ? [3] : [3, 2, 4, 2, 3, 3]

  const card = (i: number) => (
    <div
      key={i}
      className={cn(
        'rounded-card border border-line bg-surface animate-pulse space-y-3',
        config.padding,
      )}
    >
      <div className="flex flex-row items-center gap-3">
        <div
          className="shrink-0 rounded-full bg-surface-sunken"
          style={{height: config.avatarPx, width: config.avatarPx}}
        />
        <div className="flex-1 space-y-2">
          {/* name */}
          <div className="h-4 bg-surface-sunken rounded-detail w-2/5" />
          {/* location */}
          <div className="h-3 bg-surface-sunken rounded-detail w-1/3" />
        </div>
        {/* compatibility ring */}
        <div
          className="shrink-0 rounded-full bg-surface-sunken"
          style={{height: config.ringPx, width: config.ringPx}}
        />
      </div>
      {/* headline */}
      <div className="h-4 bg-surface-sunken rounded-detail w-4/5" />
      {/* bio lines */}
      <div className="space-y-1.5">
        {Array.from({length: bioLines[i % bioLines.length]}).map((_, j) => (
          <div
            key={j}
            className="h-3 bg-surface-sunken rounded-detail"
            style={{width: `${95 - j * 12}%`}}
          />
        ))}
      </div>
      {/* keyword pills */}
      <div className="flex gap-2 pt-1">
        <div className="h-6 bg-surface-sunken rounded-full w-16" />
        <div className="h-6 bg-surface-sunken rounded-full w-20" />
        <div className="h-6 bg-surface-sunken rounded-full w-14" />
      </div>
    </div>
  )

  if (isUniform) {
    return (
      <div
        ref={gridRef}
        className={cn('grid items-stretch gap-4 py-4', className)}
        style={{gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`}}
      >
        {Array.from({length: count}).map((_, i) => card(i))}
      </div>
    )
  }

  return (
    <div ref={gridRef} className={cn('flex items-start gap-4 py-4', className)}>
      {Array.from({length: columnCount}).map((_, columnIndex) => (
        <Col key={columnIndex} className="min-w-0 flex-1 gap-4">
          {Array.from({length: count})
            .map((_, i) => i)
            .filter((i) => i % columnCount === columnIndex)
            .map((i) => card(i))}
        </Col>
      ))}
    </div>
  )
}

export const ProfileGrid = (props: {
  profiles: Profile[]
  loadMore: () => Promise<boolean>
  isLoadingMore: boolean
  isReloading: boolean
  /** Every profile matching the search is loaded; shows the end-of-list marker. */
  reachedEnd?: boolean
  compatibilityScores: Record<string, CompatibilityScore> | undefined
  starredUserIds: string[] | undefined
  refreshStars: () => Promise<void>
  onHide?: (userId: string) => void
  hiddenUserIds?: string[]
  onUndoHidden?: (userId: string) => void
  displayOptions?: Partial<DisplayOptions>
  filters: Partial<FilterFields>
  locationFilterProps: LocationFilterProps
  bookmarkedSearches: BookmarkedSearchesType[]
  refreshBookmarkedSearches: () => void
  editingSavedSearchId?: number
  onSavedSearch?: () => void
}) => {
  const {
    profiles,
    loadMore,
    isLoadingMore,
    isReloading,
    reachedEnd,
    compatibilityScores,
    starredUserIds,
    refreshStars,
    onHide,
    hiddenUserIds,
    onUndoHidden,
    displayOptions,
    filters,
    locationFilterProps,
    bookmarkedSearches,
    refreshBookmarkedSearches,
    editingSavedSearchId,
    onSavedSearch,
  } = props

  const {cardSize, gridLayout, autoScroll} = displayOptions ?? {}
  const config = CARD_SIZE_CONFIG[cardSize ?? 'medium']
  const isUniform = (gridLayout ?? 'masonry') === 'uniform'

  const user = useUser()
  const t = useT()
  const choicesIdsToLabels = useChoicesContext()
  const {measurementSystem} = useMeasurementSystem()

  // Same summary the Saved Searches modal shows, so the empty state spells out what was searched.
  const searchSummary = useMemo(
    () =>
      formatFilters(
        filters,
        locationFilterProps?.location ? (locationFilterProps as unknown as locationType) : null,
        choicesIdsToLabels,
        measurementSystem,
        t,
      ) ?? [],
    [filters, locationFilterProps, choicesIdsToLabels, measurementSystem, t],
  )

  // The part of the search that's a refinement rather than a core criterion, phrased the same way as
  // the summary so the chips match. Formatting the core subset and diffing keeps the multi-key
  // entries (Big Five, drinks, ...) on the right side without re-implementing the formatter.
  const relaxableSummary = useMemo(() => {
    const coreSummary =
      formatFilters(
        pick(filters, CORE_FILTER_KEYS),
        locationFilterProps?.location ? (locationFilterProps as unknown as locationType) : null,
        choicesIdsToLabels,
        measurementSystem,
        t,
      ) ?? []
    return difference(searchSummary, coreSummary)
  }, [searchSummary, filters, locationFilterProps, choicesIdsToLabels, measurementSystem, t])
  const coreSummary = difference(searchSummary, relaxableSummary)
  const isRadiusNarrow =
    !!locationFilterProps?.location && locationFilterProps.radius < NARROW_RADIUS_MILES
  // Shown both when nothing matched and at the end of the results.
  const relaxRadiusHint =
    isRadiusNarrow &&
    t(
      'profile_grid.relax_radius',
      "Members are still spread out, and you're only searching within {distance}. Try widening it to {suggested} or more.",
      {
        distance: formatDistance(locationFilterProps.radius, measurementSystem, 10),
        suggested: formatDistance(NARROW_RADIUS_MILES, measurementSystem, 10),
      },
    )

  const other_profiles = profiles.filter((profile) => profile.user_id !== user?.id)

  // Masonry: cards are only as tall as their content, so a sparse profile stays short instead of
  // padding itself out with empty space. Round-robin (rather than CSS `columns`, which fills the
  // first column top to bottom) keeps the sort order reading left to right across each row.
  const gridRef = useRef<HTMLDivElement>(null)
  const columnCount = useColumnCount(gridRef, config.columns)
  const columns = useMemo(() => {
    const cols: Profile[][] = Array.from({length: columnCount}, () => [])
    other_profiles.forEach((profile, i) => cols[i % columnCount].push(profile))
    return cols
  }, [other_profiles, columnCount])

  const renderCard = (profile: Profile) => (
    <ProfilePreview
      key={profile.id}
      profile={profile}
      compatibilityScore={compatibilityScores?.[profile.user_id]}
      hasStar={starredUserIds?.includes(profile.user_id) ?? false}
      refreshStars={refreshStars}
      onHide={onHide}
      isHidden={hiddenUserIds?.includes(profile.user_id) ?? false}
      onUndoHidden={onUndoHidden}
      displayOptions={displayOptions}
      fillHeight={isUniform}
    />
  )

  return (
    <div className="relative" data-testid="people-profile-grid">
      {/* A provisional hold still browses, so it needs saying somewhere they'll see it — otherwise
          the first they learn of it is a message that won't send. Compact: it sits above the grid on
          every visit until a moderator lifts the hold. */}
      {user?.isBannedFromPosting && !isFullyBanned(user) && (
        <AccountOnHoldNotice reason={user.banReason} className="mb-4" compact />
      )}
      {isUniform ? (
        // Every tile the same size: `auto-rows-fr` makes each row as tall as its tallest card, so
        // the shorter ones end in empty space. Tidier than masonry, at that cost.
        <div
          ref={gridRef}
          className={cn(
            'grid auto-rows-fr items-stretch gap-4 py-4',
            isReloading && 'animate-pulse opacity-80',
          )}
          style={{gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`}}
        >
          {other_profiles.map(renderCard)}
        </div>
      ) : (
        <div
          ref={gridRef}
          className={cn('flex items-start gap-4 py-4', isReloading && 'animate-pulse opacity-80')}
        >
          {columns.map((column, columnIndex) => (
            <Col key={columnIndex} className="min-w-0 flex-1 gap-4">
              {column.map(renderCard)}
            </Col>
          ))}
        </div>
      )}

      {/* Infinite scroll is opt-in (Display → "Load more as I scroll"); the default is a button, so
          paging is a deliberate choice rather than something that happens by itself. */}
      {autoScroll && <LoadMoreUntilNotVisible loadMore={loadMore} />}

      {isLoadingMore && (
        <ProfileGridSkeleton count={columnCount} cardSize={cardSize} gridLayout={gridLayout} />
      )}

      {!autoScroll &&
        !reachedEnd &&
        !isLoadingMore &&
        !isReloading &&
        other_profiles.length > 0 && (
          <Row className="justify-center py-6">
            <Button
              color="secondary"
              size="lg"
              className="rounded-full! px-8"
              onClick={() => loadMore()}
              data-testid="people-grid-load-more"
            >
              {t('profile_grid.load_more', 'Load more')}
            </Button>
          </Row>
        )}

      {reachedEnd && !isLoadingMore && !isReloading && other_profiles.length > 0 && (
        <Col
          className="items-center gap-2 border-t border-line px-4 pb-12 pt-8 text-center"
          data-testid="people-grid-end"
        >
          <CheckCircle2 className="size-icon-lg text-fg-subtle" />
          <p className="font-medium text-fg">
            {t('profile_grid.end_title', "You've seen everyone matching this search")}
          </p>
          {isRadiusNarrow && <p className="max-w-sm text-small text-fg-muted">{relaxRadiusHint}</p>}
          <p className="max-w-sm text-small text-fg-subtle">
            {t(
              'profile_grid.end_hint',
              'Loosen a filter to see more people, or get notified when someone new matches.',
            )}
          </p>
          <GetNotifiedButton
            filters={filters}
            locationFilterProps={locationFilterProps}
            bookmarkedSearches={bookmarkedSearches}
            refreshBookmarkedSearches={refreshBookmarkedSearches}
            editingSavedSearchId={editingSavedSearchId}
            onSaved={onSavedSearch}
            color="secondary"
            size="sm"
            className="mt-1"
          />
        </Col>
      )}

      {user && isFullyBanned(user) ? (
        <Col className="items-center py-8">
          <AccountOnHoldNotice reason={user.banReason} className="max-w-xl" />
        </Col>
      ) : (
        !isLoadingMore &&
        !isReloading &&
        other_profiles.length === 0 && (
          <Col className="items-center gap-3 py-16 px-4 text-center">
            <div className="rounded-full bg-surface-sunken p-4">
              <SearchX className="size-icon-lg text-fg-subtle" />
            </div>
            <p className="text-lead font-medium text-fg">
              {t('profile_grid.no_profiles', 'No profiles found')}
            </p>
            <p className="max-w-md text-fg-muted">
              {relaxableSummary.length > 0
                ? t(
                    'profile_grid.relax_refinements',
                    'Your search may be too narrow. Try removing some of the extra filters below. They rule out many people who could still be a great match.',
                  )
                : t(
                    'profile_grid.relax_core',
                    'Your search may be too narrow. Try a wider age range or a larger area.',
                  )}
            </p>
            {isRadiusNarrow && <p className="max-w-md text-fg-muted">{relaxRadiusHint}</p>}
            {relaxableSummary.length > 0 && (
              <Col className="mt-1 max-w-md gap-2 items-center">
                <div className="text-caption uppercase tracking-wide text-fg-subtle">
                  {t('profile_grid.try_removing', 'Try removing')}
                </div>
                <Row className="flex-wrap justify-center gap-1.5">
                  {relaxableSummary.map((entry) => (
                    <span
                      key={entry}
                      className="rounded-full border border-dashed border-accent bg-accent-soft px-2.5 py-1 text-caption text-accent-fg"
                    >
                      {entry}
                    </span>
                  ))}
                </Row>
              </Col>
            )}
            {coreSummary.length > 0 && (
              <Col className="mt-1 max-w-md gap-2 items-center">
                <div className="text-caption uppercase tracking-wide text-fg-subtle">
                  {relaxableSummary.length > 0
                    ? t('profile_grid.rest_of_search', 'Rest of your search')
                    : t('profile_grid.searched_for', 'Your search')}
                </div>
                <Row className="flex-wrap justify-center gap-1.5">
                  {coreSummary.map((entry) => (
                    <span
                      key={entry}
                      className="rounded-full border border-line bg-surface px-2.5 py-1 text-caption text-fg-muted"
                    >
                      {entry}
                    </span>
                  ))}
                </Row>
              </Col>
            )}
            <GetNotifiedButton
              filters={filters}
              locationFilterProps={locationFilterProps}
              bookmarkedSearches={bookmarkedSearches}
              refreshBookmarkedSearches={refreshBookmarkedSearches}
              editingSavedSearchId={editingSavedSearchId}
              onSaved={onSavedSearch}
              color="primary"
              size="lg"
              className="mt-1"
            />
            <p className="max-w-sm text-fg-subtle">
              {t(
                'profile_grid.notification_cta',
                "We'll notify you as soon as someone new matches your search.",
              )}
            </p>
          </Col>
        )
      )}
    </div>
  )
}

/**
 * The detail fields the compact card sizes leave to the profile page. Deliberately not gated on
 * the `show*` display toggles: those toggles only cover the compact card, and picking the wide
 * size *is* the request to see this.
 */
function ProfileDetailRail(props: {profile: Profile; className?: string}) {
  const {profile, className} = props
  const choicesIdsToLabels = useChoicesContext()
  const t = useT()

  const seekingText = profile.pref_relation_styles?.length ? getSeekingText(profile, t, true) : null
  const drinks = drinksFrequency(profile.drinks_per_month)

  const rows = [
    seekingText && {
      key: 'seeking',
      testid: 'people-profile-seeking',
      icon: <PiMagnifyingGlassBold className="size-icon-sm" />,
      text: seekingText,
    },
    profile.occupation_title && {
      key: 'occupation',
      icon: <Briefcase className="size-icon-sm" />,
      text: profile.occupation_title,
    },
    // `interests_names` travels with the profile and is aligned index-for-index with `interests`;
    // the label map is only a fallback for profiles from a code path that has not caught up yet.
    // Either way an unresolvable id is dropped rather than printed as a bare number.
    !!profile.interests?.length && {
      key: 'interests',
      icon: <Sparkles className="size-icon-sm" />,
      text: profile.interests
        .slice(0, 5)
        .map((id, i) => profile.interests_names?.[i] ?? choicesIdsToLabels['interests'][id])
        .filter(Boolean)
        .join(' • '),
    },
    !!profile.causes?.length && {
      key: 'causes',
      icon: <HandHeart className="size-icon-sm" />,
      text: profile.causes
        .slice(0, 5)
        .map((id, i) => profile.causes_names?.[i] ?? choicesIdsToLabels['causes'][id])
        .filter(Boolean)
        .join(' • '),
    },
    !!profile.diet?.length && {
      key: 'diet',
      icon: <Salad className="size-icon-sm" />,
      text: profile.diet.map((e) => t(`profile.diet.${e}`, INVERTED_DIET_CHOICES[e])).join(' • '),
    },
    profile.is_smoker && {
      key: 'smoking',
      icon: <Cigarette className="size-icon-sm" />,
      text: t('profile.optional.smoking', 'Smokes'),
    },
    drinks && {
      key: 'drinks',
      icon: <Wine className="size-icon-sm" />,
      // A sentence, not the bare word: beside an icon alone, "Never" or "Weekly" needs its verb.
      text: t(`profile.drinks_frequency_sentence.${drinks.key}`, drinks.sentence),
    },
    profile.mbti && {
      key: 'mbti',
      icon: <Brain className="size-icon-sm" />,
      text: profile.mbti.toUpperCase(),
    },
    !!profile.languages?.length && {
      key: 'languages',
      icon: <Languages className="size-icon-sm" />,
      text: profile.languages
        .map((v) => t(`profile.language.${v}`, INVERTED_LANGUAGE_CHOICES[v]))
        .join(' • '),
    },
  ].filter(Boolean) as Array<{key: string; testid?: string; icon: React.ReactNode; text: string}>

  // A profile with none of these would otherwise leave a bordered empty column.
  if (!rows.length) return null

  return (
    <Col
      className={cn('gap-1.5 border-l border-line pl-5 text-fg-subtle', className)}
      data-testid="profile-detail-rail"
    >
      {rows.map((row) => (
        <IconWithInfo key={row.key} testid={row.testid} icon={row.icon} text={row.text} />
      ))}
    </Col>
  )
}

// Exported so a page that already knows exactly which profiles to show (the search-alert page) can
// render the same card without the grid's loading, filtering and saved-search machinery.
export function ProfilePreview(props: {
  profile: Profile
  compatibilityScore: CompatibilityScore | undefined
  hasStar: boolean
  refreshStars: () => Promise<void>
  onHide?: (userId: string) => void
  isHidden?: boolean
  onUndoHidden?: (userId: string) => void
  displayOptions?: Partial<DisplayOptions>
  /** Stretch the card to its grid row — the uniform layout's equal tiles. */
  fillHeight?: boolean
}) {
  const {
    profile,
    compatibilityScore,
    onHide,
    isHidden,
    onUndoHidden,
    displayOptions,
    hasStar,
    refreshStars,
    fillHeight,
  } = props

  const {
    showPhotos,
    showAge,
    showGender,
    showHeadline,
    showKeywords,
    showCity,
    showBio,
    cardSize,
    // Fields no longer shown on the card — they live on the profile page. Toggles are still in
    // `DisplayOptions` (and commented out in `field-toggles.tsx`) in case we bring them back.
    // showLanguages,
    // showOccupation,
    // showSeeking,
    // showInterests,
    // showCauses,
    // showDiet,
    // showSmoking,
    // showDrinks,
    // showMBTI,
  } = displayOptions ?? {}
  const {user} = profile
  // const choicesIdsToLabels = useChoicesContext()
  const t = useT()

  const config = CARD_SIZE_CONFIG[cardSize ?? 'medium']

  const [isLoading, setIsLoading] = useState(false)
  const [showRing, setShowRing] = useState(false)
  const ringTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const pointerStartRef = useRef<{x: number; y: number} | null>(null)

  // Touch has no hover, so the actions can't hide behind one — a press and hold reveals them.
  const {
    containerRef: cardRef,
    revealed: showActions,
    longPressedRef,
    start: startLongPress,
    move: moveLongPress,
    cancel: clearLongPress,
    handlers: longPressHandlers,
  } = useLongPressReveal<HTMLDivElement>()

  const headline = showHeadline !== false ? profile.headline?.trim() : undefined
  const bioText = useMemo(() => {
    if (showBio === false) return ''
    // The `card` projection sends a pre-truncated snippet instead of the rich-text document.
    if (profile.bio_snippet !== undefined) return profile.bio_snippet
    return parseJsonContentToText(profile.bio as JSONContent)
      .replace(/\s+/g, ' ')
      .trim()
  }, [profile.bio, profile.bio_snippet, showBio])

  // Keep the total amount of text roughly constant per card: the longer the headline, the fewer
  // bio lines we show. A card with no headline gives the whole budget to the bio, and vice versa.
  const estimatedHeadlineLines = headline
    ? Math.ceil(headline.length / config.headlineCharsPerLine)
    : 0
  const headlineLines = clamp(
    estimatedHeadlineLines,
    headline ? 1 : 0,
    bioText ? config.maxHeadlineLines : config.maxHeadlineLines + 1,
  )
  const bioLines = bioText
    ? clamp(config.totalTextLines - headlineLines, MIN_BIO_LINES, config.maxBioLines)
    : 0

  const handlePointerDown = (e: React.PointerEvent) => {
    // Only a press on the card itself arms the press feedback. Two things to keep out:
    // the card's own controls (message, star, hide), and anything in a modal one of them opens —
    // Headless UI renders those in a portal, so React still bubbles their events up to this card
    // even though the DOM node lives outside it.
    const card = e.currentTarget as HTMLElement
    const target = e.target as HTMLElement | null
    if (!target || !card.contains(target) || target.closest('button, [role="button"]')) {
      pointerStartRef.current = null
      return
    }
    pointerStartRef.current = {x: e.clientX, y: e.clientY}

    startLongPress(e)
  }

  // A press that turns into a scroll is not a hold.
  const handlePointerMove = (e: React.PointerEvent) => {
    moveLongPress(e)
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    clearLongPress()

    // The hold already did something — don't also navigate or run the press feedback.
    if (longPressedRef.current) {
      pointerStartRef.current = null
      return
    }

    if (pointerStartRef.current) {
      const dx = Math.abs(e.clientX - pointerStartRef.current.x)
      const dy = Math.abs(e.clientY - pointerStartRef.current.y)

      // Check if opening in new tab
      const isNewTab = e.button === 1 || e.ctrlKey || e.metaKey || e.shiftKey

      // If moved more than 10px, treat as drag/scroll - cancel loading
      // Also cancel if opening in new tab
      if (dx > 10 || dy > 10 || isNewTab) {
        setIsLoading(false)
        setShowRing(false)
        if (ringTimeoutRef.current) {
          clearTimeout(ringTimeoutRef.current)
          ringTimeoutRef.current = null
        }
      } else {
        setIsLoading(true)
        ringTimeoutRef.current = setTimeout(() => {
          setShowRing(true)
        }, 500)
      }
    }
    pointerStartRef.current = null
  }

  // Browsers still fire a click after the hold, which would navigate away from the actions we just
  // revealed; the hold would likewise pop the browser's own link menu on top of them.
  const {onClick: handleClick, onContextMenu: handleContextMenu} = longPressHandlers

  // If this profile was just hidden, render a compact placeholder with Undo action.
  if (isHidden) {
    return (
      <div
        className={cn(
          'block rounded-card border border-line bg-surface dark:bg-surface-inverse/50 p-3 text-small',
          fillHeight && 'h-full',
        )}
      >
        <Row className="items-center justify-between gap-2">
          <span className="text-fg-muted dark:text-fg-subtle">
            {t(
              'profile_grid.profile_hidden_short',
              "You won't see {name} in your search results anymore.",
              {name: user?.name},
            )}
          </span>
          <button
            className="text-accent-fg hover:text-accent-fg underline"
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
              e.preventDefault()
              e.stopPropagation()
              onUndoHidden?.(profile.user_id)
            }}
          >
            {t('profile_grid.undo', 'Undo')}
          </button>
        </Row>
      </div>
    )
  }

  // const seekingText = profile.pref_relation_styles?.length
  //   ? cardSize === 'large'
  //     ? getSeekingText(profile, t, true)
  //     : getSeekingConnectionText(profile, t, true)
  //   : null

  // if (!profile.work?.length && !profile.occupation_title && !profile.interests?.length && (profile.bio_length || 0) < 100) {
  //   return null
  // }

  const keywords = showKeywords !== false ? (profile.keywords ?? []) : []
  const visibleKeywords = keywords.slice(0, config.maxKeywords)
  const hiddenKeywordCount = keywords.length - visibleKeywords.length

  const textBlock = (
    <>
      {headline && (
        <p
          className={cn(
            'main-font my-0 italic text-fg',
            config.headlineClass,
            config.textWidthClass,
            LINE_CLAMP_CLASS[headlineLines],
          )}
          data-testid="people-profile-headline"
        >
          “{headline}”
        </p>
      )}

      {!!bioLines && (
        <p
          className={cn(
            'my-0',
            // Without a headline the bio *is* the card's voice, so give it more contrast.
            headline ? 'text-fg-subtle' : 'text-fg-muted',
            config.bioClass,
            config.textWidthClass,
            LINE_CLAMP_CLASS[bioLines],
          )}
          data-testid="people-profile-bio"
        >
          {bioText}
        </p>
      )}

      {!!visibleKeywords.length && (
        <Row className="flex-wrap gap-1.5 pt-0.5" data-testid="profile-keywords">
          {visibleKeywords.map(capitalizePure).map((tag, i) => (
            <span
              key={i}
              className={cn(
                'rounded-full border border-line bg-page text-fg-muted transition-colors',
                config.keywordClass,
              )}
            >
              {tag.trim()}
            </span>
          ))}
          {hiddenKeywordCount > 0 && (
            <span className={cn('rounded-full text-fg-subtle', config.keywordClass)}>
              +{hiddenKeywordCount}
            </span>
          )}
        </Row>
      )}
    </>
  )

  return (
    <div
      ref={cardRef}
      className={cn(
        'relative overflow-hidden rounded-card bg-surface',
        fillHeight && 'h-full',
        isLoading && 'scale-[0.94] transition-transform duration-80 ease-out',
        !isLoading && 'transition-transform duration-120 ease-in',
      )}
      data-testid="people-profile-results"
    >
      <Link
        href={`/${user.username}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={clearLongPress}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        className={cn(
          'relative overflow-hidden rounded-card bg-surface person-card',
          // Stops the hold from turning into a text selection / iOS link callout.
          'select-none [-webkit-touch-callout:none]',
          !showRing && 'border border-line',
          'transition-all duration-120 ease-in',
          'hover:border-line ',
          'relative z-10 cursor-pointer group block rounded-card overflow-hidden bg-transparent h-full',
          'text-fg-muted',
        )}
      >
        {/* Phase 1: Dim overlay */}
        {isLoading && (
          <div className="absolute inset-0 bg-page/32 rounded-card z-20 pointer-events-none" />
        )}
        <Col
          className={cn(
            'relative w-full rounded-card transition-opacity duration-75',
            config.padding,
            config.gap,
            isLoading && 'opacity-50',
          )}
        >
          <Row className="items-start gap-3">
            <ProfileAvatar
              profile={profile}
              sizePx={config.avatarPx}
              hidePhoto={showPhotos === false}
            />
            {/* Stretch to the avatar's height and center: without a location, the name would
                otherwise sit at the top with a void beneath it. */}
            <Col className="min-w-0 flex-1 justify-center gap-0.5 self-stretch">
              <Row className="min-w-0 items-baseline gap-2">
                <h3
                  className={cn(
                    'main-font my-0 truncate font-medium text-fg dark:text-fg-inverse',
                    config.nameClass,
                  )}
                  data-testid="people-profile-name"
                >
                  {user.name}
                </h3>
                <Row
                  className={cn('shrink-0 items-center gap-1 text-fg-subtle', config.metaClass)}
                  data-testid="people-profile-age-gender"
                >
                  {showAge !== false && !!profile.age && <span>{profile.age}</span>}
                  {showGender !== false && profile.gender && (
                    <GenderIcon gender={profile.gender as Gender} className="size-icon-xs" />
                  )}
                </Row>
                {/* Compact on a card: the amount is the information, and the word "Supporter" is
                    on the tooltip and the profile page. Comes with the list response, so no
                    request per card. */}
                {(profile.donor_past_year_cents ?? 0) > 0 && (
                  <DonorBadge amountCents={profile.donor_past_year_cents!} compact />
                )}
              </Row>
              {showCity !== false && (
                <ProfileLocation
                  profile={profile}
                  hideIcon
                  noLink
                  className={cn('text-fg-subtle', config.metaClass)}
                />
              )}
            </Col>
            {/* The score owns the top-right corner; the actions slot in to its left (with a wider
                gap than sits between the actions themselves). With no score the actions take the
                corner themselves. */}
            <Row className="relative shrink-0 items-center gap-2.5">
              {/* Hidden until asked for: hover on desktop, a press and hold on touch. They stay
                  clickable while invisible on desktop only — hovering is what uncovers them there,
                  whereas on touch an invisible button is just a trap in the corner of the card. */}
              <Row
                className={cn(
                  'items-center gap-1 transition-opacity',
                  // From `lg` the row floats over the end of the name instead of sitting beside it:
                  // invisible but still in the flow, it reserved its 90px on every card at rest, and
                  // names were cut ("Marcus Ade…") beside an empty gap. The card-coloured backing
                  // covers the name's tail while the buttons are shown.
                  'lg:absolute lg:top-1/2 lg:-translate-y-1/2 lg:bg-surface lg:pl-2',
                  compatibilityScore ? 'lg:right-full lg:mr-2.5' : 'lg:right-0',
                  showActions
                    ? 'opacity-100'
                    : [
                        // Out of the flow below `lg`, not only invisible: the three buttons kept
                        // their 90px while hidden, and on a phone the name beside them was cut to
                        // one word next to an empty gap.
                        'max-lg:hidden',
                        'opacity-0 pointer-events-none lg:pointer-events-auto',
                        'lg:group-hover:opacity-100 lg:group-focus-within:opacity-100',
                      ],
                )}
              >
                {onHide && (
                  <HideProfileButton
                    hiddenUserId={profile.user_id}
                    onHidden={onHide}
                    stopPropagation
                    eyeOff
                  />
                )}
                {hasStar !== undefined && (
                  <StarButton
                    targetProfile={profile}
                    isStarred={hasStar}
                    refresh={refreshStars}
                    size={'size-icon-sm'}
                    className={cn(compactIconButton, 'hover:border-accent hover:bg-accent-soft')}
                  />
                )}
                {user && (
                  <div data-testid="message-profile-button">
                    <SendMessageButton
                      toUser={user}
                      profile={profile}
                      size={'size-icon-sm'}
                      className={compactIconButton}
                      accentIfMessaged
                    />
                  </div>
                )}
              </Row>
              {compatibilityScore && (
                <CompatibilityRing compatibility={compatibilityScore} sizePx={config.ringPx} />
              )}
            </Row>
          </Row>

          {/* 2:1 split rather than a fixed-width rail: the text column is capped at its reading
              measure, so a rail pinned to the card's right edge would leave all the slack as a
              gutter down the middle. */}
          {config.detailRail ? (
            <Row className="gap-6">
              <Col className={cn('min-w-0 flex-2', config.gap)}>{textBlock}</Col>
              {/* Below lg the card is too narrow to split — the rail would squeeze both columns. */}
              <ProfileDetailRail profile={profile} className="hidden min-w-0 flex-1 lg:flex" />
            </Row>
          ) : (
            textBlock
          )}
        </Col>
      </Link>

      {/* Phase 2: Animated ring - appears after 200ms */}
      {isLoading && showRing && (
        <div
          className="absolute inset-0 z-20 pointer-events-none rounded-card overflow-hidden"
          style={{
            padding: '4px',
            WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        >
          <div
            className="absolute inset-[-200%] animate-spin"
            style={{
              background:
                'conic-gradient(from 0deg, var(--color-surface), var(--color-surface), var(--color-accent))',
              animationDuration: '1s',
            }}
          />
        </div>
      )}
    </div>
  )
}
