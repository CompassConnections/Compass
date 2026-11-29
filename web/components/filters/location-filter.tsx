import {XMarkIcon} from '@heroicons/react/24/solid'
import {OriginLocation} from 'common/filters'
import {UNITED_STATES} from 'common/geodb'
import {formatDistance, kmToMiles, MeasurementSystem, milesToKm} from 'common/measurement-utils'
import {Profile} from 'common/profiles/profile'
import {buildArray} from 'common/util/array'
import {uniqBy} from 'lodash'
import {Globe, MapPin, X} from 'lucide-react'
import {useEffect, useState} from 'react'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {fieldBox} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {pillBase, pillUnselected} from 'web/components/widgets/pill'
import {Slider} from 'web/components/widgets/slider'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {
  City,
  CityRow,
  originToCity,
  profileCityId,
  profileToCity,
  useCitySearch,
} from '../search-location'

export function LocationFilterText(props: {
  location: OriginLocation | undefined | null
  youProfile: Profile | undefined | null
  radius: number
  /** The country filter, when this section carries one (only "Living" does). */
  country?: string | null
  highlightedClass?: string
  labelPrefix?: string
  /** Leave the section's name out: the section header shows it beside this, in every state. */
  valueOnly?: boolean
}) {
  const {location, radius, country, highlightedClass, labelPrefix, valueOnly} = props
  const {measurementSystem} = useMeasurementSystem()

  const t = useT()
  const locationLabel = labelPrefix
    ? t('filter.raised_in', labelPrefix)
    : t('filter.location', 'Location')
  // A country on its own reads as "Location · USA"; combined with a city it trails the city.
  const countrySuffix = country ? (
    <>
      {' · '}
      <span className={highlightedClass}>{country}</span>
    </>
  ) : null

  if (valueOnly) {
    if (!location) return <span className={highlightedClass}>{country}</span>
    return (
      <span>
        <span className={cn(highlightedClass)}>
          {formatDistance(radius, measurementSystem, 10)}
        </span>{' '}
        {t('filter.near', 'near')} <span className={highlightedClass}>{location.name}</span>
        {country ? `, ${country}` : null}
      </span>
    )
  }

  if (!location) {
    return (
      <span className={cn('text-semibold', highlightedClass)}>
        {locationLabel}
        {countrySuffix}
      </span>
    )
  }

  // Nearest 10, like everywhere else a picked distance is shown: the radius comes off a fixed ladder
  // (`RADIUS_SNAP_VALUES`) or off a profile's stated maximum, and neither is measured to the mile —
  // so "3219 km" reports a precision that was never chosen.
  const formattedDistance = formatDistance(radius, measurementSystem, 10)

  return (
    <span className="font-semibold">
      <span className="">{locationLabel} </span>
      <span className="">
        <span className={cn(highlightedClass)}>{formattedDistance}</span>
      </span>{' '}
      <span className="sm:normal-case">{t('filter.near', 'near')}</span>{' '}
      <span className={highlightedClass}>{location.name}</span>
      {countrySuffix}
    </span>
  )
}

export type LocationFilterProps = {
  location: OriginLocation | undefined | null
  setLocation: (location: OriginLocation | undefined | null) => void
  radius: number
  setRadius: (radius: number) => void
}

export type CountryFilterProps = {
  country: string | null | undefined
  setCountry: (country: string | undefined) => void
}

const DEFAULT_LAST_CITY: City = {
  geodb_city_id: '172153',
  city: 'San Francisco County',
  region_code: 'CA',
  country: UNITED_STATES,
  country_code: 'US',
  latitude: 37.778333333,
  longitude: -122.4425,
}

export function LocationFilter(props: {
  youProfile: Profile | undefined | null
  locationFilterProps: LocationFilterProps
  /**
   * Adds a country dropdown above the city search. Only the "Living" section passes it: the country
   * filter matches `profiles.country`, and there is no raised-in equivalent wired up.
   */
  countryFilterProps?: CountryFilterProps
}) {
  const {youProfile, countryFilterProps} = props

  const {location, setLocation, radius, setRadius} = props.locationFilterProps

  // Under the id the "Who I'm looking for" search gives the member's city (`profileCityId`), so the
  // shortcut and that search are one city here, also for a profile whose city has no id of its own.
  const youCity =
    youProfile && youProfile.city_latitude != null && youProfile.city_longitude != null
      ? {...profileToCity(youProfile), geodb_city_id: profileCityId(youProfile)}
      : undefined

  const t = useT()

  const [lastCity, setLastCity] = usePersistentInMemoryState<City>(
    location ? originToCity(location) : youCity || DEFAULT_LAST_CITY,
    'last-used-city',
  )

  const setCity = (city: City | undefined) => {
    if (!city) {
      setLocation(undefined)
    } else {
      setLocation({
        id: city.geodb_city_id,
        name: city.city,
        lat: city.latitude,
        lon: city.longitude,
      })
      setLastCity(city)
      // City and country are two answers to the same question ("where?"), so the newer one replaces
      // the older rather than both narrowing the search at once.
      countryFilterProps?.setCountry(undefined)
    }
  }

  // search results
  const {cities, loading, query, setQuery} = useCitySearch()

  // One field for both answers to "where?". There used to be a country dropdown above the city
  // search, and they looked like two filters to combine when each in fact replaces the other: with
  // "France" chosen, searching for a city dropped it without a word.
  //
  // The countries are the ones members actually live in (see `get-countries`), so every one offered
  // is a value the `country` filter can match. A country widens the search to the whole country,
  // which a circle drawn round one city cannot express however wide it is.
  const {data: countryData} = useAPIGetter('get-countries', {})
  const country = countryFilterProps?.country ?? undefined
  const setCountry = (next: string | undefined) => {
    countryFilterProps?.setCountry(next)
    // Same either/or as in setCity: a country is a wider "where?" that supersedes the city.
    if (next) setLocation(undefined)
  }
  const typed = query.trim().toLowerCase()
  const matchingCountries =
    countryFilterProps && typed
      ? (countryData?.countries ?? [])
          .map((c) => c.country)
          .filter((name) => name.toLowerCase().includes(typed))
          .slice(0, MAX_COUNTRY_RESULTS)
      : []

  // What is chosen, as the field shows it: the city, or else the country.
  const selected = location?.name ?? country
  // The search box is open when nothing is chosen, or once the chosen value has been pressed to
  // change it. Choosing something closes it again.
  const [editing, setEditing] = useState(false)
  const showSearch = !selected || editing

  // Shortcuts under an empty search box: your own city, and the last one searched. They were rows of
  // the results list ("Grenoble, ARA" in bold with "France" at the far right), which read as a table
  // and not as something to press.
  const suggestedCities = uniqBy(
    buildArray(youCity, lastCity.geodb_city_id !== DEFAULT_LAST_CITY.geodb_city_id && lastCity),
    'geodb_city_id',
  ).filter((c) => !location || location.id !== c.geodb_city_id)

  const pickCity = (city: City | undefined) => {
    setCity(city)
    setQuery('')
    setEditing(false)
  }

  return (
    <Col className={cn('w-full gap-3')}>
      {showSearch ? (
        <Row className="items-center gap-1">
          <Input
            value={query}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
            placeholder={
              countryFilterProps
                ? t('filter.location.search_city_or_country', 'City or country')
                : t('filter.location.search_city', 'Search city...')
            }
            className="w-full"
            // Focused only when the chosen place was pressed to change it. It was focused whenever
            // the section opened, which on a phone raised the keyboard over the suggestions.
            autoFocus={editing}
            // onBlur // TODO
            searchIcon
          />
        </Row>
      ) : (
        // The chosen place, in the field's own shape and at its height (`h-12`, `rounded-control`,
        // as the search `Input`). Pressing the name reopens the search to change it; the X clears
        // it, which is what the "Set to Any City" row at the top of the results used to do.
        <Row
          // `pr-3.5` plus the button's own padding puts the X where the search field's clear X is.
          className={cn(fieldBox, 'h-12 items-center gap-2 rounded-control pl-5 pr-3.5')}
          data-testid="location-filter-selected"
        >
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-fg flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            {location ? (
              <MapPin className="size-icon-sm text-fg-subtle shrink-0" aria-hidden />
            ) : (
              <Globe className="size-icon-sm text-fg-subtle shrink-0" aria-hidden />
            )}
            <span className="truncate">{selected}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLocation(undefined)
              countryFilterProps?.setCountry(undefined)
              setQuery('')
            }}
            aria-label={t('filter.location.clear', 'Clear location')}
            className="text-fg-subtle hover:bg-surface-sunken hover:text-fg shrink-0 rounded-full p-1.5 transition-colors"
          >
            {/* The same glyph as the search field's clear button (`Input`), which this stands in for. */}
            <X className="size-icon-sm" aria-hidden />
          </button>
        </Row>
      )}

      {location && !editing && <DistanceSlider radius={radius} setRadius={setRadius} />}

      {showSearch && typed === '' && suggestedCities.length > 0 && (
        <Row className="flex-wrap gap-2">
          {suggestedCities.map((city) => (
            <button
              key={city.geodb_city_id}
              type="button"
              onClick={() => pickCity(city)}
              className={cn(pillBase, pillUnselected)}
            >
              {/* "Near me" only for your own city, and only where the question is where someone
                  lives: under "Grew up" it would be the wrong word. */}
              {countryFilterProps && city.geodb_city_id === youCity?.geodb_city_id
                ? t('filter.location.near_me', 'Near me: {city}', {city: city.city})
                : city.city}
            </button>
          ))}
        </Row>
      )}

      {showSearch && typed !== '' && (
        <Col className="-mx-4">
          {/* Countries first: there are few of them, and a country is the wider answer. */}
          {matchingCountries.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setCountry(name)
                setQuery('')
                setEditing(false)
              }}
              className="hover:bg-accent-soft group flex cursor-pointer flex-row items-center justify-between gap-x-4 px-4 py-2 text-left transition-colors"
            >
              <span className="group-hover:text-fg font-semibold transition-colors">{name}</span>
              <span className="text-fg-subtle group-hover:text-fg-muted text-small transition-colors">
                {t('filter.location.whole_country', 'Whole country')}
              </span>
            </button>
          ))}
          <LocationResults
            showAny={false}
            cities={cities.filter((c) => !location || location.id !== c.geodb_city_id)}
            onCitySelected={pickCity}
            loading={loading}
          />
        </Col>
      )}
    </Col>
  )
}

/** Countries offered above the cities for one query: a short list, since few names match a search. */
const MAX_COUNTRY_RESULTS = 4

/**
 * The stops the radius slider offers, in the unit being displayed — so both systems get round
 * numbers, and only the stored value is a mileage.
 *
 * The ladder runs to the same ceiling a profile's own `pref_max_distance` can state, because the
 * "Who I'm looking for" bundle seeds this search from exactly that: capping the slider lower would
 * leave the thumb pinned past the end of the track, showing a narrower search than the one running.
 */
const RADIUS_SNAP_VALUES: Record<MeasurementSystem, number[]> = {
  imperial: [10, 50, 100, 250, 500, 1000, 2000],
  metric: [20, 100, 200, 500, 1000, 2000, 3000],
}

function DistanceSlider(props: {radius: number; setRadius: (radius: number) => void}) {
  const {radius, setRadius} = props
  const {measurementSystem} = useMeasurementSystem()

  const snapValues = RADIUS_SNAP_VALUES[measurementSystem]

  // The slider runs over stop *indexes* rather than distances. Spacing the stops by value crowded
  // 10 / 50 / 100 into the left tenth of a track the top stop stretched across the rest, which only
  // gets worse the further the ladder reaches — and every stop is equally worth picking.
  const displayed = measurementSystem === 'metric' ? milesToKm(radius) : radius
  const closestIndex = snapValues.reduce(
    (best, value, i) =>
      Math.abs(value - displayed) < Math.abs(snapValues[best] - displayed) ? i : best,
    0,
  )

  return (
    <Slider
      min={0}
      max={snapValues.length - 1}
      step={1}
      amount={closestIndex}
      onChange={(index) => {
        const snapped = snapValues[index]
        // Convert back to miles if needed for internal storage
        setRadius(measurementSystem === 'metric' ? kmToMiles(snapped) : snapped)
      }}
      className="mb-4 w-full"
      marks={snapValues.map((value, i) => ({
        value: i,
        label: value.toString(),
      }))}
    />
  )
}

function LocationResults(props: {
  showAny: boolean
  cities: City[]
  onCitySelected: (city: City | undefined) => void
  loading: boolean
  className?: string
}) {
  const {showAny, cities, onCitySelected, loading, className} = props

  // delay loading animation by 150 ms
  const [debouncedLoading, setDebouncedLoading] = useState(loading)
  useEffect(() => {
    if (loading) {
      const timeoutId = setTimeout(() => setDebouncedLoading(true), 150)
      return () => clearTimeout(timeoutId)
    } else {
      setDebouncedLoading(false)
    }
  }, [loading])

  const t = useT()
  return (
    <Col className={className}>
      {showAny && (
        <button
          onClick={() => onCitySelected(undefined)}
          className="hover:bg-accent-soft hover:text-fg cursor-pointer px-4 py-2 transition-colors"
        >
          <Row className="items-center gap-2">
            <XMarkIcon
              className="size-icon-sm text-fg-subtle"
              aria-label={t('common.close', 'Close')}
            />
            <span>{t('filter.location.set_any_city', 'Set to Any City')}</span>
          </Row>
        </button>
      )}

      {cities.map((city) => {
        return (
          <CityRow
            key={city.geodb_city_id}
            city={city}
            onSelect={onCitySelected}
            className="hover:bg-accent-soft px-4 py-2 transition-colors"
          />
        )
      })}
      {debouncedLoading && (
        <div className="flex flex-col gap-2 px-4 py-2">
          <div className="bg-surface-inverse h-4 w-1/3 animate-pulse rounded-full" />
          <div className="bg-surface-sunken h-4 w-2/3 animate-pulse rounded-full" />
        </div>
      )}
    </Col>
  )
}
