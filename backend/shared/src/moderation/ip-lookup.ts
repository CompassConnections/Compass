import {IP_SERVICES, type IpLookup} from 'common/ip-lookup'
import {log} from 'shared/monitoring/log'

import {parseIp} from './ip'

/**
 * proxycheck.io, v3: one request answers both things an admin checks on a suspicious account, where
 * the signup address is and whether it is a VPN or a proxy.
 *
 * This is the only place a member's address leaves our own systems for a lookup, and it does so only
 * when an admin opens "Private info" on that member (`get-private-user-admin`), never at signup and
 * never in bulk. The signup check (`vpn-check.ts`) stays offline on purpose. The privacy page names
 * the provider; keep the two in step.
 *
 * The key is optional. Without one the provider allows 100 lookups a day per calling address, with a
 * free key 1,000. On Cloud Run the calling address is shared with other Google customers, so the
 * keyless allowance can be spent by strangers: set `PROXYCHECK_API_KEY` in prod.
 */
const PROXYCHECK_URL = 'https://proxycheck.io/v3/'
const LOOKUP_TIMEOUT_MS = 5_000

/**
 * An address keeps its answer for a day, so reopening the panel, or opening it on several accounts
 * made from one address, costs one lookup. Per instance and lost with it, which is fine for a cache.
 */
const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const CACHE_MAX_ENTRIES = 500
const cache = new Map<string, {at: number; lookup: IpLookup}>()

/** For tests. */
export const clearIpLookupCache = () => cache.clear()

const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null
const number = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

/** One address's entry of a v3 answer, in our own words. Every field the provider leaves out is null. */
export function toIpLookup(entry: unknown): IpLookup {
  const {network, location, detections, operator} = record(entry)
  const net = record(network)
  const place = record(location)
  const detected = record(detections)
  return {
    city: text(place.city_name),
    region: text(place.region_name),
    country: text(place.country_name),
    latitude: number(place.latitude),
    longitude: number(place.longitude),
    asn: text(net.asn),
    provider: text(net.provider) ?? text(net.organisation),
    networkType: text(net.type),
    services: IP_SERVICES.filter((service) => detected[service] === true),
    operator: text(record(operator).name),
    risk: number(detected.risk),
  }
}

/**
 * Looks an address up. Null for no address, for text that is not an address, and for every way the
 * lookup can fail (timeout, quota spent, provider down): the caller is filling one line of an admin
 * panel, and a missing line must never cost the admin the rest of it.
 */
export async function lookupIp(ip: string | undefined | null): Promise<IpLookup | null> {
  // Zone id dropped as `parseIp` does. Checked before it goes anywhere near a URL: what is stored
  // came from a request header.
  const address = ip?.trim().replace(/%.*$/, '')
  if (!address || !parseIp(address)) return null

  const cached = cache.get(address)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.lookup

  try {
    const key = process.env.PROXYCHECK_API_KEY
    const url = PROXYCHECK_URL + address + (key ? `?key=${encodeURIComponent(key)}` : '')
    const res = await fetch(url, {signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS)})
    const body = record(await res.json())
    // "warning" is still an answer: the provider uses it for "close to today's allowance".
    if (body.status !== 'ok' && body.status !== 'warning') {
      // The message never contains the address, and neither does this line.
      log.warn('IP lookup refused', {status: body.status, message: body.message, http: res.status})
      return null
    }
    if (body.status === 'warning') log.warn('IP lookup warning', {message: body.message})
    // Keyed by the address as the provider writes it, which for IPv6 may not be how we wrote it.
    const entry =
      body[address] ?? Object.values(body).find((value) => !!value && typeof value === 'object')
    if (!entry) return null

    const lookup = toIpLookup(entry)
    if (cache.size >= CACHE_MAX_ENTRIES) cache.clear()
    cache.set(address, {at: Date.now(), lookup})
    return lookup
  } catch (e) {
    log.warn('IP lookup failed', {error: String(e)})
    return null
  }
}

const EARTH_RADIUS_KM = 6371

/**
 * Great-circle distance. Not `flatEarthMiles` (common/src/profiles/compatibility-factors.ts): that
 * approximation is for the distances the search radius offers, and the case that matters here is
 * the account whose address is a continent away from its stated city.
 */
export function greatCircleKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const dLat = rad(lat2 - lat1)
  const dLon = rad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}
