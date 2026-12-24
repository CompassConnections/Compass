import {APIError} from 'common/api/utils'
import {OriginLocation} from 'common/filters'
import {ProfileRow} from 'common/profiles/profile'
import {useEffect, useRef, useState} from 'react'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'
import {countryCodeToFlag} from 'web/lib/util/location'

function isDigitString(value: string): boolean {
  return /^\d+$/.test(value)
}

export type City = {
  geodb_city_id: string
  city: string | null
  region_code: string
  country: string
  country_code: string
  latitude: number
  longitude: number
}

/**
 * The id a profile's city goes by in a search. The city's own (`geodb_city_id`) where the profile has
 * one; otherwise one made from its coordinates, which is all a search by distance needs. Not every
 * profile with a city has the id: it is written when a city is picked from the search box of the
 * profile form, and a city that reached the profile another way (an import, the seed, an older
 * form) has its name and coordinates only.
 */
export const profileCityId = (
  profile: Pick<ProfileRow, 'geodb_city_id' | 'city_latitude' | 'city_longitude'>,
) => profile.geodb_city_id ?? `profile-city:${profile.city_latitude},${profile.city_longitude}`

export function profileToCity(profile: ProfileRow): City {
  return {
    geodb_city_id: profile.geodb_city_id!,
    city: profile.city,
    region_code: profile.region_code!,
    country: profile.country!,
    country_code: '',
    latitude: profile.city_latitude!,
    longitude: profile.city_longitude!,
  }
}

export function originToCity(origin: OriginLocation): City {
  return {
    geodb_city_id: origin.id,
    city: origin.name,
    region_code: '',
    country: '',
    country_code: '',
    latitude: 0,
    longitude: 0,
  }
}

export function CityRow(props: {city: City; onSelect: (city: City) => void; className?: string}) {
  const {city, onSelect, className} = props
  return (
    <button
      key={city.geodb_city_id}
      onClick={() => onSelect(city)}
      className={cn(
        'group flex cursor-pointer flex-row flex-wrap justify-between gap-x-4',
        className,
      )}
    >
      <div className="group-hover:text-fg font-semibold transition-colors">
        {city.city}
        {city.region_code && !isDigitString(city.region_code) ? `, ${city.region_code}` : ''}
      </div>
      <div className="text-fg-subtle group-hover:text-fg-muted transition-colors">
        {countryCodeToFlag(city.country_code) || city.country}
      </div>
    </button>
  )
}

/**
 * What the box says when a search was refused for coming too often, from the wait the API gave
 * (`retryAfterSeconds`, in seconds). A search over the minute's limit waits a minute, but one over
 * the day's quota waits until the quota gives a search again, which can be most of an hour: "try
 * again in a minute" would then be wrong a minute later. No wait given reads as a minute.
 */
export const citySearchLimitMessage = (
  retryAfterSeconds: number | undefined,
  t: (key: string, fallback: string, values?: Record<string, unknown>) => string,
) => {
  const minutes = Math.ceil((retryAfterSeconds ?? 0) / 60)
  if (minutes <= 1) {
    return t('profile.optional.search_city_limited', 'Too many searches, try again in a minute.')
  }
  if (minutes < 60) {
    return t(
      'profile.optional.search_city_limited_minutes',
      'Too many searches, try again in about {count} minutes.',
      {count: minutes},
    )
  }
  const hours = Math.ceil(minutes / 60)
  return hours === 1
    ? t(
        'profile.optional.search_city_limited_hour',
        'Too many searches, try again in about an hour.',
      )
    : t(
        'profile.optional.search_city_limited_hours',
        'Too many searches, try again in about {count} hours.',
        {count: hours},
      )
}

/** The wait a refused search announces, in seconds, when the API gave one (a paid quota does). */
const retryAfterOf = (error: APIError) => {
  const details = [error.details ?? []].flat()
  const seconds = details.map((d) => (d as {retryAfterSeconds?: unknown})?.retryAfterSeconds)
  return seconds.find((s): s is number => typeof s === 'number')
}

export const useCitySearch = () => {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [cities, setCities] = useState<City[]>([])
  // The last search was refused for coming too often (a 429, docs/rate-limiting.md): the box says
  // so, where an empty list would read as "no such city".
  const [limited, setLimited] = useState(false)
  // How long the refusal said to wait, in seconds, when it said (`citySearchLimitMessage`).
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<number>()

  const searchCountRef = useRef(0)

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        searchCountRef.current++
        const thisSearchCount = searchCountRef.current
        const response = await api('search-location', {term: query, limit: 8})
        if (response.status !== 'success') {
          throw new Error(response.data)
        }
        if (thisSearchCount == searchCountRef.current) {
          setLimited(false)
          setCities(
            response.data.data.map((city: any) => ({
              geodb_city_id: city.id.toString(),
              city: city.name,
              region_code: city.regionCode,
              country: city.country,
              country_code: city.countryCode,
              latitude: city.latitude,
              longitude: city.longitude,
            })),
          )
        }
      } catch (error) {
        console.error('Error fetching cities', error)
        const refused = error instanceof APIError && error.code === 429
        setLimited(refused)
        setRetryAfterSeconds(refused ? retryAfterOf(error) : undefined)
      } finally {
        setLoading(false)
      }
    }

    const debounce = setTimeout(() => {
      if (query.length < 2) {
        setCities([])
        setLimited(false)
        return
      } else {
        fetchData()
      }
    }, 1000)

    return () => {
      clearTimeout(debounce)
    }
  }, [query])

  return {query, setQuery, loading, cities, limited, retryAfterSeconds}
}
