/**
 * What a lookup of the address a member signed up from says, for the admin who is deciding whether
 * an account is a scam ("Private info" in the "…" menu of a profile, `get-private-user-admin`).
 *
 * The two questions it answers are the ones that used to be answered by pasting the address into a
 * lookup site: does the place roughly match the one on the profile, and did they come through a VPN
 * or a proxy. Filled by `backend/shared/src/moderation/ip-lookup.ts`.
 */
export type IpLookup = {
  city: string | null
  region: string | null
  country: string | null
  latitude: number | null
  longitude: number | null
  /** As the registry writes it: `AS7922`. */
  asn: string | null
  /** The network the address belongs to: "Comcast Cable Communications, LLC". */
  provider: string | null
  /** What kind of network it is: Residential, Wireless, Business, Hosting. */
  networkType: string | null
  /** The ways of hiding where one is that were detected on this address. Empty when none were. */
  services: IpService[]
  /** The VPN or proxy company behind the address, when it is known: "NordVPN". */
  operator: string | null
  /** The provider's own verdict, 0 (nothing against it) to 100. See {@link IP_RISK_HIGH}. */
  risk: number | null
}

/** In the order they are shown, the most telling first. */
export const IP_SERVICES = ['vpn', 'proxy', 'tor', 'compromised', 'scraper', 'hosting'] as const
export type IpService = (typeof IP_SERVICES)[number]

export const IP_SERVICE_LABELS: Record<IpService, string> = {
  vpn: 'VPN',
  proxy: 'proxy',
  tor: 'Tor',
  compromised: 'compromised',
  scraper: 'scraper',
  hosting: 'hosting',
}

/** The place the member wrote on their profile, and how far the signup address is from it. */
export type StatedLocation = {
  city: string | null
  regionCode: string | null
  country: string | null
  /** Null when either end has no coordinates. */
  distanceKm: number | null
}

/**
 * Where the risk number changes colour in the panel, after the bands the provider gives for it
 * (proxycheck.io: up to 25 let through, 26 to 50 look twice, above that refuse). A hosting network
 * alone scores 33 and a VPN 50, so "moderate" is where an ordinary VPN user lands.
 */
export const IP_RISK_MODERATE = 26
export const IP_RISK_HIGH = 51

/**
 * Past this the distance to the stated city is tinted. Deliberately wide: a phone network often
 * places its subscribers in a hub city a few hundred kilometres from where they are, and the lookup
 * is of the address used on the day of signup, which may have been a trip.
 */
export const IP_FAR_FROM_STATED_KM = 500
