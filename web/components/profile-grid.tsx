import {BookmarkIcon, EnvelopeIcon, EyeSlashIcon} from '@heroicons/react/24/outline'
import {JSONContent} from '@tiptap/core'
import {INVERTED_DIET_CHOICES, INVERTED_LANGUAGE_CHOICES} from 'common/choices'
import {drinksFrequency} from 'common/drinks'
import {FilterFields} from 'common/filters'
import {formatFilters, locationType} from 'common/filters-format'
import {Gender} from 'common/gender'
import {formatDistance} from 'common/measurement-utils'
import {isFullyBanned, isQuietHold} from 'common/moderation/ban'
import {hasVerifiedMainPhoto} from 'common/photo-verification'
import {CompatibilityScore} from 'common/profiles/compatibility-score'
import {Profile} from 'common/profiles/profile'
import {CardSize, DisplayOptions, GridLayout} from 'common/profiles-rendering'
import {type SpaceSlug} from 'common/spaces'
import {removeNullOrUndefinedProps} from 'common/util/object'
import {parseJsonContentToText} from 'common/util/parse'
import {difference, omit, pick} from 'lodash'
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
  X,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, {useEffect, useMemo, useRef, useState} from 'react'
import {PiMagnifyingGlassBold} from 'react-icons/pi'
import {Button, compactIconButton} from 'web/components/buttons/button'
import {DropdownItem} from 'web/components/comments/dropdown-menu'
import {ElsewhereLine} from 'web/components/elsewhere/elsewhere-line'
import {LocationFilterProps} from 'web/components/filters/location-filter'
import GenderIcon from 'web/components/gender-icon'
import {IconWithInfo} from 'web/components/icons'
import {Row} from 'web/components/layout/row'
import {SendMessageButton} from 'web/components/messaging/send-message-button'
import {AccountOnHoldNotice} from 'web/components/moderation/account-on-hold'
import {ProfileAvatar} from 'web/components/profile/profile-avatar'
import {ProfileLocation} from 'web/components/profile/profile-location'
import {VerifiedPhotoMark} from 'web/components/profile/verified-photo-mark'
import {getSeekingText} from 'web/components/profile-about'
import {GetNotifiedButton} from 'web/components/searches/get-notified-button'
import {ImpactPathMarks, spaceCardText, VerifiedBadge} from 'web/components/spaces/space-labels'
import {CompatibilityRing} from 'web/components/widgets/compatible-badge'
import {DonorBadge} from 'web/components/widgets/donor-badge'
import {DrawnNearScreen} from 'web/components/widgets/drawn-near-screen'
import HideProfileButton from 'web/components/widgets/hide-profile-button'
import {PressMenu} from 'web/components/widgets/press-menu'
import {StarButton} from 'web/components/widgets/star-button'
import {LoadMoreUntilNotVisible} from 'web/components/widgets/visibility-observer'
import {BookmarkedSearchesType} from 'web/hooks/use-bookmarked-searches'
import {useChoicesContext} from 'web/hooks/use-choices'
import {ColumnCountOptions, useColumnCount} from 'web/hooks/use-column-count'
import {useLongPressReveal} from 'web/hooks/use-long-press-reveal'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useRenderedLines} from 'web/hooks/use-rendered-lines'
import {useSpaces} from 'web/hooks/use-spaces'
import {usePrivateUser, useUser} from 'web/hooks/use-user'
import {useLocale, useT} from 'web/lib/locale'
import {showsOwnNavigationFeedback} from 'web/lib/navigation-pending'
import {openFromCard} from 'web/lib/profile-opening'
import {cn} from 'web/lib/util/cn'
import {capitalizePure} from 'web/lib/util/time'

import {Col} from './layout/col'

/**
 * Per-card-size tuning. Cards are text-first: the photo is a round avatar rather than a panel, so
 * the headline and bio get the width and the visual weight.
 *
 * `headlineCharsPerLine` is a rough average for the rendered column width at that size — it only feeds
 * the line budget below, so being a few characters off just shifts a clamp by one line. (Since
 * 2026-12-06 it is only the first guess: the headline's lines are counted once it is drawn.)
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
  /**
   * Rough characters per rendered line for the headline: the line budget's first guess, until the
   * headline is drawn and its lines are counted (`useRenderedLines`).
   */
  headlineCharsPerLine: number
  /**
   * Headline + space facts + bio lines a card aims for, so cards with a long headline show less
   * bio. The headline is never cut; the bio is what gives way.
   */
  totalTextLines: number
  maxBioLines: number
  maxKeywords: number
}

const MIN_BIO_LINES = 2

/**
 * How long a finger has to rest on a card before it sinks under it. A scroll moves or is taken by
 * the browser well within this, so the cards a scroll starts on stay still; a hold sinks the card
 * on its way to the press menu (`LONG_PRESS_MS`, 400ms).
 */
const TOUCH_PRESS_DELAY_MS = 300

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
  // Diet is one of them too: for someone who filters on it, it is a condition of the search, not a
  // nicety to drop, so the empty state does not suggest removing it.
  'diet',
  // And whether someone has children: like diet, a condition for the people who set it.
  'has_kids',
  'twoWay',
  // "Include people open to precautions" adds people: removing it can only shrink the results, so
  // it is never something to try removing.
  'include_covid_open',
  'orderBy',
]

/** Below this many results, the end-of-list message also offers the filters to remove. */
const FEW_RESULTS = 10

const BIG5_TRAITS = [
  'openness',
  'conscientiousness',
  'extraversion',
  'agreeableness',
  'neuroticism',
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
  /** Lets the empty state remove the filters it suggests dropping. Without it they are only listed. */
  updateFilter?: (newState: Partial<FilterFields>) => void
  /** The space whose directory this is, if any: passed to each card. */
  space?: SpaceSlug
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
    updateFilter,
    space,
  } = props

  const {cardSize, gridLayout, autoScroll} = displayOptions ?? {}
  const config = CARD_SIZE_CONFIG[cardSize ?? 'medium']
  const isUniform = (gridLayout ?? 'masonry') === 'uniform'

  const user = useUser()
  const privateUser = usePrivateUser()
  const t = useT()
  const choicesIdsToLabels = useChoicesContext()
  const {measurementSystem} = useMeasurementSystem()

  // Same summary the Saved Searches modal shows, so the empty state spells out what was searched.
  // Without the space: in a space's directory it is the page the member is on, not a filter they
  // set, and "Try removing: Impact space" offered to leave the space as a way to widen a search
  // (Martin, 2026-11-28). The line with the size of the space stays, and "Everyone on Compass" in
  // the header is the way out.
  const searchSummary = useMemo(
    () =>
      formatFilters(
        omit(filters, 'space'),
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

  // Which filter keys each of those entries stands for, so that pressing one removes it. The
  // summary is text; this formats each refinement on its own and matches the text back. The Big
  // Five traits and the drinks range are two keys (a min and a max) behind one entry each.
  const relaxableKeys = useMemo(() => {
    const known = removeNullOrUndefinedProps({...filters}) as Record<string, unknown>
    const groups: string[][] = [
      ...BIG5_TRAITS.map((trait) => [`big5_${trait}_min`, `big5_${trait}_max`]),
      ['drinks_min', 'drinks_max'],
    ]
    const grouped = new Set(groups.flat())
    for (const key of Object.keys(known)) {
      if (grouped.has(key) || CORE_FILTER_KEYS.includes(key as keyof FilterFields)) continue
      groups.push([key])
    }
    const byLabel: Record<string, string[]> = {}
    for (const keys of groups) {
      const subset = pick(known, keys)
      if (Object.keys(subset).length === 0) continue
      const labels =
        formatFilters(
          subset as Partial<FilterFields>,
          null,
          choicesIdsToLabels,
          measurementSystem,
          t,
        ) ?? []
      if (labels.length === 1) byLabel[labels[0]] = Object.keys(subset)
    }
    return byLabel
  }, [filters, choicesIdsToLabels, measurementSystem, t])
  const removeFilters = (keys: string[]) =>
    updateFilter?.(Object.fromEntries(keys.map((key) => [key, undefined])))
  const removableKeys = relaxableSummary.flatMap((entry) => relaxableKeys[entry] ?? [])
  // Every one of them is listed. Only the first eight were, with the rest behind "Show all": Martin
  // wanted the whole set in view, since each is something to press.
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

  // The filters worth dropping, as chips that drop them, with one button for all of them. Shown in
  // the empty state and, when a search found only a handful of people, under the last card.
  const relaxableFilters = (removeAllColor: 'primary' | 'secondary', removeAllSize: 'sm' | 'lg') =>
    relaxableSummary.length > 0 && (
      // `max-w-3xl`, wider than the sentences above (`max-w-md`): with every filter listed,
      // the narrow column stacked them one or two to a line, a dozen rows deep.
      <Col
        // `w-full` with the cap: sized by its content, the column grew past a 360px screen and a long
        // chip ("Psychedelics: Never, not interested, ...") ran off both edges. Now a chip is held
        // to the screen's width and its text is cut with an ellipsis.
        className="mt-2 w-full max-w-3xl items-center gap-2.5"
      >
        <div className="text-small text-fg-muted">
          {t('profile_grid.try_removing', 'Try removing')}
        </div>
        <Row className="w-full flex-wrap justify-center gap-2">
          {relaxableSummary.map((entry) => {
            const keys = relaxableKeys[entry]
            // The same pill as a chosen filter in the filters panel: hairline, ink label, X.
            const chip =
              'inline-flex min-h-9 max-w-full items-center gap-1 rounded-full border border-line bg-surface pl-3.5 text-small text-fg'
            return updateFilter && keys ? (
              <button
                key={entry}
                type="button"
                onClick={() => removeFilters(keys)}
                aria-label={t('filter.remove', 'Remove filter: {label}', {label: entry})}
                className={cn(
                  chip,
                  'hover:border-fg-subtle hover:bg-surface-sunken pr-2.5 transition-colors',
                )}
                data-testid="empty-state-remove-filter"
              >
                <span className="truncate">{entry}</span>
                <X className="size-icon-xs text-fg-muted shrink-0" aria-hidden />
              </button>
            ) : (
              <span key={entry} className={cn(chip, 'pr-3.5')}>
                <span className="truncate">{entry}</span>
              </span>
            )
          })}
        </Row>
        {updateFilter && removableKeys.length > 0 && relaxableSummary.length > 1 && (
          <Button
            color={removeAllColor}
            size={removeAllSize}
            className="mt-2"
            onClick={() => removeFilters(removableKeys)}
            data-testid="empty-state-remove-all"
          >
            {t('profile_grid.remove_all_extra', 'Remove all {count} extra filters', {
              count: relaxableSummary.length,
            })}
          </Button>
        )}
      </Col>
    )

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

  // Coming back to a directory with 72 cards loaded drew all 72 before showing the page, 2.5
  // seconds on a phone. A card that was on the page before is now an empty frame of the size it
  // had, until it is near the screen (`DrawnNearScreen`). A card shown for the first time is drawn
  // at once.
  // The cards the list opens on are drawn with the page, so its top never shows as frames first.
  const eagerIds = useMemo(
    () =>
      new Set(other_profiles.slice(0, Math.max(4, columnCount * 3)).map((profile) => profile.id)),
    [other_profiles, columnCount],
  )
  // What a card's size depends on, besides the member and the width it is drawn at: the same card
  // is not the same height in another size, another number of columns or a space's directory.
  const cardLayout = [cardSize ?? 'medium', columnCount, isUniform ? 'u' : 'm', space ?? ''].join(
    ':',
  )

  const renderCard = (profile: Profile) => (
    <DrawnNearScreen
      key={profile.id}
      heightKey={`${cardLayout}:${profile.id}`}
      eager={eagerIds.has(profile.id)}
      className={cn(isUniform && 'h-full')}
      frameClassName="rounded-card border border-line bg-surface"
    >
      <ProfilePreview
        profile={profile}
        compatibilityScore={compatibilityScores?.[profile.user_id]}
        hasStar={starredUserIds?.includes(profile.user_id) ?? false}
        refreshStars={refreshStars}
        onHide={onHide}
        isHidden={hiddenUserIds?.includes(profile.user_id) ?? false}
        onUndoHidden={onUndoHidden}
        displayOptions={displayOptions}
        fillHeight={isUniform}
        space={space}
      />
    </DrawnNearScreen>
  )

  return (
    <div className="relative" data-testid="people-profile-grid">
      {/* A provisional hold still browses, so it needs saying somewhere they'll see it — otherwise
          the first they learn of it is a message that won't send. Compact: it sits above the grid on
          every visit until a moderator lifts the hold. */}
      {/* Not a quiet hold (`isQuietHold`, a signup from a listed VPN): that one is said only when the
          member tries to write. The cause is on the private user, so the notice waits for it to
          load and a quiet hold never flashes it. */}
      {user?.isBannedFromPosting &&
        !isFullyBanned(user) &&
        privateUser &&
        !isQuietHold(privateUser.holdCause) && (
          <AccountOnHoldNotice reason={user.banReason} className="mb-4" compact />
        )}
      {isUniform ? (
        // Every tile the same size: `auto-rows-fr` makes each row as tall as its tallest card, so
        // the shorter ones end in empty space. Tidier than masonry, at that cost.
        <div
          ref={gridRef}
          className={cn(
            // `group/grid`: lets a card fade while another one's press menu is open (`ProfilePreview`).
            'group/grid grid auto-rows-fr items-stretch gap-4 py-4',
            isReloading && 'animate-pulse opacity-80',
          )}
          style={{gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`}}
        >
          {other_profiles.map(renderCard)}
        </div>
      ) : (
        <div
          ref={gridRef}
          className={cn(
            'group/grid flex items-start gap-4 py-4',
            isReloading && 'animate-pulse opacity-80',
          )}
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

      {/* Not hidden while the search reruns, for the same reason as the empty state below: pressing
          one of its chips reruns the search, and the block blinked out and back. */}
      {reachedEnd && !isLoadingMore && other_profiles.length > 0 && (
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
          {/* A search that found fewer than ten people is nearly the empty state, so it gets the same
              way out: the extra filters, each one press from being dropped. A longer list has
              shown plenty, and the sentence above is enough. */}
          {other_profiles.length < FEW_RESULTS && relaxableFilters('secondary', 'sm')}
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
          {/* Under a handful of results only, like the chips above: a member who has just read
              forty profiles has not run out of people (docs/elsewhere.md). */}
          {other_profiles.length < FEW_RESULTS && <ElsewhereLine space={space} className="mt-3" />}
        </Col>
      )}

      {user && isFullyBanned(user) ? (
        <Col className="items-center py-8">
          <AccountOnHoldNotice reason={user.banReason} className="max-w-xl" />
        </Col>
      ) : (
        // Not hidden while the search reruns (`isReloading`): pressing a chip below reruns it, and
        // taking the whole block away until the answer came back showed a blank page for a moment
        // and then the same block again, one chip shorter. It stays put; the chips come from the
        // filters, so the one pressed is gone at once, and cards replace the block if any are found.
        !isLoadingMore &&
        other_profiles.length === 0 && (
          // The empty state is something to act on, not a report. What changed:
          //  - the filters it suggests dropping are buttons that drop them, with one button for all of
          //    them. They were a wall of gold dashed chips that looked pressable and were not;
          //  - all of them are listed (a cap of eight with "Show all" was tried and dropped);
          //  - the labels are sentence case in the help colour, not tracked-out capitals;
          //  - the icon stands bare, without a tinted disc behind it;
          //  - the rest of the search is one quiet line of text, not a second set of chips.
          <Col
            // 8px above on a phone, 64px from `sm`: with 64px the block started a third of the way
            // down a small screen, under a toolbar that already separates it from the search.
            className="items-center gap-3 px-4 pb-6 pt-2 text-center sm:py-16"
            aria-busy={isReloading}
          >
            <SearchX className="size-icon-lg text-fg-subtle" aria-hidden />
            <p className="text-lead font-medium text-fg">
              {t('profile_grid.no_profiles', 'No profiles found')}
            </p>
            <p className="max-w-md text-fg-muted">
              {relaxableSummary.length > 0
                ? t(
                    'profile_grid.relax_refinements',
                    'Your search may be too narrow. It rules out many people who could still be a great match.',
                  )
                : t(
                    'profile_grid.relax_core',
                    'Your search may be too narrow. Try a wider age range or a larger area.',
                  )}
            </p>
            {/* In a space, the honest size of the place (docs/spaces.md §8): nobody matching this
                search is not the same as nobody here. The alert below does the rest. */}
            {space && <SpaceSizeLine space={space} />}
            {isRadiusNarrow && <p className="max-w-md text-fg-muted">{relaxRadiusHint}</p>}
            {relaxableFilters('primary', 'lg')}
            {coreSummary.length > 0 && (
              <p className="mt-2 max-w-md text-small text-fg-muted">
                {relaxableSummary.length > 0
                  ? t('profile_grid.rest_of_search', 'Rest of your search')
                  : t('profile_grid.searched_for', 'Your search')}
                {': '}
                <span className="text-fg">{coreSummary.join(', ')}</span>
              </p>
            )}
            <GetNotifiedButton
              filters={filters}
              locationFilterProps={locationFilterProps}
              bookmarkedSearches={bookmarkedSearches}
              refreshBookmarkedSearches={refreshBookmarkedSearches}
              editingSavedSearchId={editingSavedSearchId}
              onSaved={onSavedSearch}
              // One filled button per screen: when "Remove all extra filters" is above, that is the
              // step most likely to find someone, and this one is the outline beside it.
              color={
                updateFilter && removableKeys.length > 0 && relaxableSummary.length > 1
                  ? 'secondary'
                  : 'primary'
              }
              size="lg"
              className="mt-1"
            />
            <p className="max-w-sm text-fg-subtle">
              {t(
                'profile_grid.notification_cta',
                "We'll notify you as soon as someone new matches your search.",
              )}
            </p>
            {/* Last, once the ways to find someone on Compass have been offered: where else to look
                (docs/elsewhere.md). */}
            <ElsewhereLine space={space} className="mt-3" />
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

/** How many members the space has, where that is a number worth giving. */
function SpaceSizeLine({space}: {space: SpaceSlug}) {
  const t = useT()
  const count = useSpaces().statusOf(space)?.memberCount
  if (!count) return null
  return (
    <p className="max-w-md text-fg-muted" data-testid="space-size-line">
      {space === 'vegan'
        ? t('spaces.vegan.empty_count', 'The Vegan space has {count} members worldwide.', {count})
        : space === 'covid-conscious'
          ? t(
              'spaces.covid-conscious.empty_count',
              'The Covid-conscious space has {count} members worldwide.',
              {count},
            )
          : t('spaces.impact.empty_count', 'The Impact space has {count} members worldwide.', {
              count,
            })}
    </p>
  )
}

/** The card's frame: a link to the profile, or a plain box for an `inert` card. */
function CardFrame(
  props: React.ComponentProps<'div'> & {
    href?: string
    onNavigate?: React.ComponentProps<typeof Link>['onNavigate']
  },
) {
  const {href, ...rest} = props
  if (href)
    return <Link href={href} {...(rest as Omit<React.ComponentProps<typeof Link>, 'href'>)} />
  return <div {...rest} />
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
  /**
   * Inside a space's directory: the card leads with what the space is about, above the bio
   * excerpt, and carries the Verified badge (docs/spaces.md §8.1).
   */
  space?: SpaceSlug
  /**
   * A picture of a card, for the home page's example search, whose people are made up: it is not a
   * link (there is no profile behind it) and has no actions. Everything it draws is the same.
   */
  inert?: boolean
  /**
   * The photo as a panel down the card's left side, its full height, in place of the round avatar.
   * Only for the home page's example, where the faces carry the scene; search results stay
   * text-first.
   */
  photoPanel?: boolean
}) {
  const {
    profile,
    space,
    inert,
    compatibilityScore,
    onHide,
    isHidden,
    onUndoHidden,
    displayOptions,
    hasStar,
    refreshStars,
    fillHeight,
    photoPanel,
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
  // For the list in the vegan reasons ("the animals, the environment, and my health").
  const {locale} = useLocale()

  const config = CARD_SIZE_CONFIG[cardSize ?? 'medium']
  const panelPhoto = photoPanel && showPhotos !== false ? profile.pinned_url : null
  // Only where the photo itself is drawn: with photos off there is no photo for it to be about.
  const photoVerified = showPhotos !== false && hasVerifiedMainPhoto(profile)

  // Opening a profile, in three quiet steps instead of the old shrink to 94%, dimmed text and 4px
  // gold arc circling the border (three signals for one fact, and the arc half-drawn looked like a
  // broken border):
  //   `isPressed`  the finger or button is down: the card gives by a hair, and lets go on release.
  //                On touch only once the finger has stayed put for `TOUCH_PRESS_DELAY_MS`: a
  //                finger landing on a card is as often the start of a scroll as a press, and
  //                sinking every card the grid is scrolled by made them look pressed.
  //   `isLoading`  the tap has been taken and the profile is on its way: nothing changes yet.
  //   `showRing`   it is still on its way 300ms later: a thin line runs along the card's top edge
  //                and the other cards step back. A profile that opens at once shows none of it.
  // (`showRing` keeps its name from the ring it used to mean.)
  const [isPressed, setIsPressed] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [showRing, setShowRing] = useState(false)
  const ringTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const stopLoading = () => {
    setIsLoading(false)
    setShowRing(false)
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current)
      ringTimeoutRef.current = null
    }
  }
  const pointerStartRef = useRef<{x: number; y: number} | null>(null)
  /** Holds back the touch press feedback until the finger has stayed put (`isPressed` above). */
  const pressTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const releasePress = () => {
    if (pressTimeoutRef.current) {
      clearTimeout(pressTimeoutRef.current)
      pressTimeoutRef.current = null
    }
    setIsPressed(false)
  }
  useEffect(
    () => () => {
      if (pressTimeoutRef.current) clearTimeout(pressTimeoutRef.current)
    },
    [],
  )

  // Touch has no hover, so the actions can't hide behind one — a press and hold reveals them.
  // It opens a menu at the finger, as a hold on a chat message does (`PressMenu`). It used to show
  // the three buttons in the card's header, which on a phone cut the name down to "Rafae…".
  const {
    containerRef: cardRef,
    revealed: showActions,
    setRevealed: setShowActions,
    longPressedRef,
    start: startLongPress,
    move: moveLongPress,
    cancel: clearLongPress,
    handlers: longPressHandlers,
  } = useLongPressReveal<HTMLDivElement>()

  /** Where the pointer last went down, in viewport coordinates: the press menu opens there. */
  const pressPointRef = useRef({x: 0, y: 0})
  /** The row of hide, save and message buttons: the press menu's items act through them. */
  const actionsRef = useRef<HTMLDivElement>(null)
  // Each item clicks the card's own button, which stays mounted on a phone though it is not drawn.
  // The buttons own what these actions do (the save request and its rollback, the hide and its
  // undo, the whole message composer); a second copy of that here would drift from them.
  const clickAction = (testId: string) => () => {
    const el = actionsRef.current?.querySelector<HTMLElement>(`[data-testid="${testId}"]`)
    ;(el?.matches('button') ? el : el?.querySelector<HTMLElement>('button'))?.click()
  }
  const pressMenuItems: DropdownItem[] = [
    ...(onHide
      ? [
          {
            name: t('profile_grid.menu_hide', 'Hide from my search'),
            icon: <EyeSlashIcon className="size-icon-sm" aria-hidden />,
            onClick: clickAction('hide-profile-button'),
          },
        ]
      : []),
    ...(hasStar !== undefined
      ? [
          {
            name: hasStar
              ? t('star_button.unsave', 'Unsave profile')
              : t('star_button.save', 'Save profile'),
            icon: <BookmarkIcon className="size-icon-sm" aria-hidden />,
            onClick: clickAction('star-profile-button'),
          },
        ]
      : []),
    ...(user
      ? [
          {
            name: t('send_message.button_label', 'Message'),
            icon: <EnvelopeIcon className="size-icon-sm" aria-hidden />,
            onClick: clickAction('message-profile-button'),
          },
        ]
      : []),
  ]

  const headline = showHeadline !== false ? profile.headline?.trim() : undefined
  const bioText = useMemo(() => {
    if (showBio === false) return ''
    // The `card` projection sends a pre-truncated snippet instead of the rich-text document.
    if (profile.bio_snippet !== undefined) return profile.bio_snippet
    return parseJsonContentToText(profile.bio as JSONContent)
      .replace(/\s+/g, ' ')
      .trim()
  }, [profile.bio, profile.bio_snippet, showBio])
  // Inside a space the bio stays under the space's line of facts; the member's own words about the
  // space stand in only when there is no bio to show (2026-12-06). They used to take the bio's place
  // whenever they were set, and a one-line "It just makes sense!" hid a bio that said far more.
  const spaceText = space ? spaceCardText(profile, space, t, locale) : undefined
  const excerpt = bioText || (showBio !== false && spaceText?.words) || ''
  const isVerifiedHere = !!space && !!profile.spaces?.some((s) => s.space === space && s.verified)

  // Keep the total amount of text roughly constant per card: the longer the headline, the fewer
  // bio lines we show. A card with no headline gives the whole budget to the bio, and vice versa.
  //
  // The headline is shown whole (2026-12-06). It is the one sentence a member wrote to be read
  // first, at most 250 characters in the form, and it was cut at three lines, or at one when the
  // estimate below was a line short: "Collegiate runner, cyclist, and grad student in SE…" above
  // five lines of bio. So the headline takes the lines it needs, counted as drawn, and the excerpt
  // (the bio, or inside a space the member's words about it) gets what is left of the budget. With
  // fewer than `MIN_BIO_LINES` left there is no excerpt: the headline has said it.
  const headlineRef = useRef<HTMLParagraphElement>(null)
  const estimatedHeadlineLines = headline
    ? // + 2 for the quotation marks the card puts around it.
      Math.ceil((headline.length + 2) / config.headlineCharsPerLine)
    : 0
  const headlineLines = useRenderedLines(headlineRef, estimatedHeadlineLines, isHidden)
  // The space's line of facts is text on the card too, so it comes out of the same budget. Counted
  // as one line: it wraps to a second on a narrow card, and a card one line taller is fine.
  const hasSpaceFacts = space === 'impact' ? !!spaceText?.paths.length : !!spaceText?.facts
  const linesLeft = config.totalTextLines - headlineLines - (hasSpaceFacts ? 1 : 0)
  const bioLines =
    excerpt && linesLeft >= MIN_BIO_LINES ? Math.min(linesLeft, config.maxBioLines) : 0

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
    pressPointRef.current = {x: e.clientX, y: e.clientY}
    // A press on the card while its menu is open puts the menu away, like a press anywhere else
    // (the hook only handles presses outside the card). Holding again reopens it at the new spot.
    if (showActions) setShowActions(false)
    // A mouse button going down is a click on its way; a finger may be starting a scroll.
    if (e.pointerType === 'mouse') setIsPressed(true)
    else {
      if (pressTimeoutRef.current) clearTimeout(pressTimeoutRef.current)
      pressTimeoutRef.current = setTimeout(() => {
        pressTimeoutRef.current = null
        setIsPressed(true)
      }, TOUCH_PRESS_DELAY_MS)
    }

    startLongPress(e)
  }

  // A press that turns into a scroll is not a hold.
  const handlePointerMove = (e: React.PointerEvent) => {
    moveLongPress(e)
    // Nor a press: let the card go as soon as the finger is scrolling the page.
    const start = pointerStartRef.current
    if (
      (isPressed || pressTimeoutRef.current) &&
      start &&
      (Math.abs(e.clientX - start.x) > 10 || Math.abs(e.clientY - start.y) > 10)
    )
      releasePress()
  }

  const handlePointerCancel = () => {
    clearLongPress()
    releasePress()
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    clearLongPress()
    releasePress()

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
        stopLoading()
      } else {
        setIsLoading(true)
        // The card shows the wait itself, so the line at the top of the screen stays out of it.
        showsOwnNavigationFeedback()
        ringTimeoutRef.current = setTimeout(() => {
          setShowRing(true)
        }, 300)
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
              "Hidden from your results. {name} isn't told and still sees you. Undo now, or later in your settings, under Hidden profiles.",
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
          ref={headlineRef}
          className={cn(
            // No clamp: the headline is read in full. `wrap-anywhere` for a link or a word longer
            // than the card.
            'main-font my-0 italic text-fg wrap-anywhere',
            config.headlineClass,
            config.textWidthClass,
          )}
          data-testid="people-profile-headline"
        >
          “{headline}”
        </p>
      )}

      {/* What the space is about, as one line of facts: years vegan and why, or the paths. In the
          Covid-conscious space, the precautions (docs/covid-conscious-space.md §6). */}
      {/* The Impact paths are marks, each with its icon; the vegan facts stay a line of text. */}
      {space === 'impact' ? (
        <ImpactPathMarks
          paths={spaceText?.paths ?? []}
          since={spaceText?.facts}
          className={cn('text-fg-muted', config.bioClass, config.textWidthClass)}
        />
      ) : (
        !!spaceText?.facts && (
          <p
            className={cn('my-0 font-medium text-fg-muted', config.bioClass, config.textWidthClass)}
            data-testid="people-profile-space-facts"
          >
            {spaceText.facts}
          </p>
        )
      )}

      {!!bioLines && (
        <p
          className={cn(
            'my-0',
            // Without a headline the bio *is* the card's voice, so give it more contrast.
            // One step up each (2026-12-05): three or four lines of prose in `fg-subtle`, the role
            // for captions and placeholders, sat under the 7:1 body text needs.
            headline ? 'text-fg-muted' : 'text-fg',
            config.bioClass,
            config.textWidthClass,
            LINE_CLAMP_CLASS[bioLines],
          )}
          data-testid="people-profile-bio"
        >
          {excerpt}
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
        // The press: 98.5%, enough to feel like a button going down and too little to move the
        // text against its neighbours. It was 94%, held for as long as the profile took to load.
        isPressed &&
          !showActions &&
          'scale-[0.985] transition-transform duration-(--duration-instant) ease-out',
        !isPressed && 'transition-transform duration-(--duration-fast) ease-in',
        // While one card's press menu is open, the others step back: they fade to 40% and the held
        // card stays as it is, which puts it in front without moving it. (It first grew and took a
        // shadow instead; Martin preferred dimming the rest.) The fade eases over `--duration-fast`,
        // and with reduced motion it switches without easing.
        // The same when a profile is taking a moment to open (`showRing`): that card stays, the rest fade.
        'motion-safe:transition-[transform,opacity] motion-safe:duration-(--duration-fast)',
        !showActions && 'group-has-[[data-press-open]]/grid:opacity-40',
        !showRing && 'group-has-[[data-opening]]/grid:opacity-40',
      )}
      data-testid="people-profile-results"
      // Finds the card again when its profile shrinks back into it (`lib/profile-opening.ts`).
      data-profile-card={inert ? undefined : user.username}
      data-press-open={showActions || undefined}
      data-opening={(isLoading && showRing) || undefined}
    >
      <CardFrame
        {...(inert
          ? {}
          : {
              href: `/${user.username}`,
              onPointerDown: handlePointerDown,
              onPointerMove: handlePointerMove,
              onPointerUp: handlePointerUp,
              onPointerCancel: handlePointerCancel,
              onClick: handleClick,
              // In place of the link's own page change, when the card grows into the profile. Not
              // called for a click that opens a new tab.
              onNavigate: (e: {preventDefault: () => void}) => {
                if (openFromCard(`/${user.username}`, profile, cardRef.current)) e.preventDefault()
              },
              onContextMenu: handleContextMenu,
            })}
        className={cn(
          'relative overflow-hidden rounded-card bg-surface person-card',
          // Stops the hold from turning into a text selection / iOS link callout.
          'select-none [-webkit-touch-callout:none]',
          // Always: the border used to come off to make room for the ring that circled the card.
          'border border-line',
          'transition-all duration-(--duration-fast) ease-in',
          'hover:border-line ',
          'relative z-10 group block rounded-card overflow-hidden bg-transparent h-full',
          !inert && 'cursor-pointer',
          'text-fg-muted',
        )}
      >
        {/* Phase 1: Dim overlay */}
        {/* Gone, with the 50% opacity on the content below: washed out, the name and bio of the
            card just tapped read as disabled, which is the opposite of "this one is opening". */}
        {/* Without a panel the wrapper is `contents`: the card lays out exactly as it always has. */}
        <Row className={panelPhoto ? 'h-full' : 'contents'}>
          {panelPhoto && (
            <div className="bg-surface-sunken relative w-24 shrink-0 self-stretch sm:w-28">
              <Image src={panelPhoto} fill sizes="7rem" alt="" className="object-cover" />
              {photoVerified && <VerifiedPhotoMark className="left-1.5 top-1.5" />}
            </div>
          )}
          <Col
            className={cn(
              'relative w-full min-w-0 rounded-card transition-opacity duration-(--duration-instant)',
              config.padding,
              config.gap,
            )}
          >
            <Row className="items-start gap-3">
              {!panelPhoto && (
                // The mark stands on the avatar's lower right edge, outside the round crop.
                <div className="relative shrink-0" data-profile-card-photo>
                  <ProfileAvatar
                    profile={profile}
                    sizePx={config.avatarPx}
                    hidePhoto={showPhotos === false}
                  />
                  {photoVerified && (
                    <VerifiedPhotoMark className="-bottom-1 -right-1 left-auto top-auto" />
                  )}
                </div>
              )}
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
                    className={cn('shrink-0 items-center gap-1 text-fg-muted', config.metaClass)}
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
                  {isVerifiedHere && <VerifiedBadge compact />}
                </Row>
                {showCity !== false && (
                  <ProfileLocation
                    profile={profile}
                    hideIcon
                    noLink
                    className={cn('text-fg-muted', config.metaClass)}
                  />
                )}
              </Col>
              {/* The score owns the top-right corner; the actions slot in to its left (with a wider
                gap than sits between the actions themselves). With no score the actions take the
                corner themselves. */}
              {/* `self-stretch` with no score: the row then holds nothing in the flow, so it was a
                zero-height box at the top of the header and the actions, centred on it, hung from
                the card's top edge. Stretched, it is as tall as the avatar and they centre beside the
                name, as they do next to a score. */}
              <Row
                className={cn(
                  'relative shrink-0 items-center gap-2.5',
                  !compatibilityScore && 'self-stretch',
                )}
              >
                {/* Hidden until asked for: hover on desktop, a press and hold on touch. They stay
                  clickable while invisible on desktop only — hovering is what uncovers them there,
                  whereas on touch an invisible button is just a trap in the corner of the card. */}
                {/* On touch the hold no longer draws this row at all: it opens the press menu below,
                  whose items click these buttons. So the row is shown on hover from `lg` up and
                  nowhere else. */}
                <Row
                  ref={actionsRef}
                  className={cn(
                    'items-center gap-1 transition-opacity',
                    // From `lg` the row floats over the end of the name instead of sitting beside it:
                    // invisible but still in the flow, it reserved its 90px on every card at rest, and
                    // names were cut ("Marcus Ade…") beside an empty gap. The card-coloured backing
                    // covers the name's tail while the buttons are shown.
                    'lg:absolute lg:top-1/2 lg:-translate-y-1/2 lg:bg-surface lg:pl-2',
                    // The backing fades in over 24px instead of starting at a hard edge, which cut
                    // whatever it landed on in half: "Rafael Mendes 3" and a sliver of the 6.
                    'lg:before:absolute lg:before:inset-y-0 lg:before:right-full lg:before:w-6',
                    'lg:before:bg-linear-to-r lg:before:from-transparent lg:before:to-surface',
                    compatibilityScore ? 'lg:right-full lg:mr-2.5' : 'lg:right-0',
                    // Out of the flow below `lg`, not only invisible: the three buttons kept
                    // their 90px while hidden, and on a phone the name beside them was cut to
                    // one word next to an empty gap.
                    'max-lg:hidden',
                    'opacity-0 pointer-events-none lg:pointer-events-auto',
                    'lg:group-hover:opacity-100 lg:group-focus-within:opacity-100',
                  )}
                >
                  {!inert && onHide && (
                    <HideProfileButton
                      hiddenUserId={profile.user_id}
                      onHidden={onHide}
                      stopPropagation
                      eyeOff
                    />
                  )}
                  {!inert && hasStar !== undefined && (
                    <StarButton
                      targetProfile={profile}
                      isStarred={hasStar}
                      refresh={refreshStars}
                      size={'size-icon-sm'}
                      className={compactIconButton}
                    />
                  )}
                  {!inert && user && (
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
        </Row>
      </CardFrame>

      {/* Outside the link: its taps must not count as presses on the card. */}
      <PressMenu
        open={showActions && !inert}
        onClose={() => setShowActions(false)}
        point={pressPointRef.current}
        items={pressMenuItems}
        className="w-56"
        testId="profile-card-press-menu"
      />

      {/* Phase 2: Animated ring - appears after 200ms */}
      {/* Now a line, after 300ms: 2px along the card's top edge in the ink colour, a third of the
          width, sliding left to right (`card-opening` in globals.css). One moving element, as the
          guidelines ask of anything that waits. With reduced motion it is a still line. */}
      {isLoading && showRing && (
        <div
          // `inset-x-6`: clear of the rounded corners, where the line bent and looked thicker.
          // `bg-fg/15`: a faint track the whole width, so there is a line to see at every moment. The
          // bar alone spent the ends of each pass off the edge, and on a quick look (or in a
          // screenshot) the card showed nothing at all.
          className="bg-fg/15 pointer-events-none absolute inset-x-6 top-0 z-20 h-0.5 overflow-hidden"
          role="progressbar"
          aria-label={t('profile_grid.opening', 'Opening profile')}
        >
          <div className="card-opening-bar bg-fg h-full w-1/3" />
        </div>
      )}
    </div>
  )
}
