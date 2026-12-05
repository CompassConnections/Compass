import {APP_ROUTES} from 'common/app-routes'
import {APP_VERSIONS, withAppVersionOverrides} from 'common/app-version'

import {APIHandler} from './helpers/endpoint'

/**
 * The versions of the Android and iOS apps that may still be used, should be updated, and are
 * current. Read by the apps at start and on resume (web/hooks/use-app-update.ts). Constants rather
 * than a table: raising a threshold is a reviewed merge to `main`, which redeploys this API, and no
 * binary has to ship for it. See docs/app-updates.md.
 *
 * With them, `routes`: every page of the web build and the version it first shipped in
 * (common/src/app-routes.ts), so an app sent to an address it has no page for can tell a page from a
 * newer release apart from a dead address.
 *
 * `APP_MINIMUM_VERSION_ANDROID` and its siblings (`appVersionEnvName`) override a threshold on this
 * process, for testing against a local API. Read on each request, so restarting the API with a new
 * value is enough.
 */
export const getAppVersions: APIHandler<'app-versions'> = async () => ({
  ...withAppVersionOverrides(APP_VERSIONS, process.env),
  routes: APP_ROUTES,
})
