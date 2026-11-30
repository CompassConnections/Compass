import {log} from 'shared/monitoring/log'

/**
 * The latest euro to dollar reference rate of the European Central Bank, through Frankfurter
 * (frankfurter.dev: free, no key, the ECB's own figures, published once a working day around 16:00
 * CET). The request carries nothing but the two currencies.
 *
 * Used by `create-expense` for a bill typed in euros. There is no fallback rate: a rate that cannot be
 * fetched, or does not look like one, is an error and the expense is not saved, since a stored dollar
 * figure from a stale or made-up rate would be a wrong line in the public accounts.
 */
export const EUR_USD_RATE_URL = 'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD'

const TIMEOUT_MS = 5_000

export type EurUsdRate = {
  /** Dollars for one euro, as the bank published it. */
  usdPerEur: number
  /** The day the bank published it, `YYYY-MM-DD`. */
  date: string
}

/**
 * The rate in a Frankfurter answer, or null when the answer is not the one asked for. The expected
 * shape is `{"amount":1.0,"base":"EUR","date":"2026-11-27","rates":{"USD":1.0957}}`.
 */
export const parseEurUsdRate = (body: unknown): EurUsdRate | null => {
  if (!body || typeof body !== 'object') return null
  const {base, date, rates, amount} = body as Record<string, any>
  if (base !== 'EUR') return null
  // A different `amount` would make the figure the price of that many euros, not of one.
  if (amount !== undefined && amount !== 1) return null
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const usdPerEur = rates?.USD
  if (typeof usdPerEur !== 'number' || !Number.isFinite(usdPerEur) || usdPerEur <= 0) return null
  return {usdPerEur, date}
}

/** Fetches the rate. Throws when it cannot be had; the caller turns that into its own error. */
export async function fetchEurUsdRate(): Promise<EurUsdRate> {
  let res: Response
  try {
    res = await fetch(EUR_USD_RATE_URL, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {accept: 'application/json'},
    })
  } catch (e) {
    log.error('Could not reach the EUR to USD rate', {error: String(e)})
    throw new Error('The exchange rate service did not answer')
  }
  if (!res.ok) {
    log.error('The EUR to USD rate request failed', {status: res.status})
    throw new Error(`The exchange rate service answered ${res.status}`)
  }
  let body: unknown
  try {
    body = await res.json()
  } catch (e) {
    log.error('The EUR to USD rate was not JSON', {error: String(e)})
    throw new Error('The exchange rate service sent an unreadable answer')
  }
  const rate = parseEurUsdRate(body)
  if (!rate) {
    log.error('The EUR to USD rate was not a rate', {body: JSON.stringify(body).slice(0, 300)})
    throw new Error('The exchange rate service sent no usable rate')
  }
  return rate
}
