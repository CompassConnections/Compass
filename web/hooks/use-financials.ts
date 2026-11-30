import {useAPIGetter} from 'web/hooks/use-api-getter'

/**
 * The public accounts (`get-financials`), read in the browser like the live member numbers on
 * About: the money pages are static, and so are the apps. One request, shared by every component
 * on the page through `useAPIGetter`'s cache.
 *
 * `data` is undefined while the request is in flight and when it fails. No figure has a fallback
 * in code: a component that names one uses a wording without it, or leaves its block out. `failed`
 * tells the two apart, for the one line on `/financials` that says the figures could not be read.
 */
export function useFinancials() {
  const {data, error} = useAPIGetter('get-financials', {})
  return {data, failed: !data && !!error}
}
