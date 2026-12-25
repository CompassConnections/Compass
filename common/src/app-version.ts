/**
 * Which versions of the Android and iOS apps may still be used, and the pure logic that decides
 * whether an installed app must update, should update, or is simply behind. See docs/app-updates.md.
 *
 * The apps bundle a static export of the web build, so a change to the web code reaches app users
 * only through a store update. These thresholds therefore cannot live in the web bundle: the API
 * serves them (`app-versions` in `common/src/api/schema.ts`), and raising one is a merge to `main`
 * that redeploys the API, without shipping a binary.
 *
 * Versions are the shared product version (root `package.json` `version`, Android `versionName`, iOS
 * `MARKETING_VERSION`), not the per-store build counters. They are compared numerically, segment by
 * segment, so "2.10.0" is above "2.9.0".
 */

export const APP_PLATFORMS = ['android', 'ios'] as const
export type AppPlatform = (typeof APP_PLATFORMS)[number]

export type AppVersionPolicy = {
  /** Below this, the app shows a blocking "update to continue" screen. */
  minimum: string
  /** Below this, the app shows a dismissible nudge to update. */
  recommended: string
  /**
   * The newest version members can install from the store. An app below it tells a member who
   * opens a page it does not have to update, rather than calling the page missing, when a version
   * up to this one has that page (`APP_ROUTES` in `common/src/app-routes.ts`).
   */
  latest: string
}

export type AppVersions = Record<AppPlatform, AppVersionPolicy>

/**
 * The thresholds the API serves. Raise `minimum` to force an update, `recommended` to nudge one, and
 * `latest` as soon as a release is submitted for review (docs/releases.md, "The cycle"): it only
 * changes wording, so it does not wait for the stores. Per platform, because the stores do not
 * publish at the same moment, which matters for `minimum`: raise it only once that platform's store
 * actually offers the version, or members are blocked with nothing to install.
 *
 * Set on 2026-12-02 so that no released version is blocked or nudged: `0.0.0` lets every build
 * through. `latest` went from 2.0.0 to 2.2.0 on 2026-12-13, with the 2.2.0 release; it was not
 * raised for 2.1.0. It went to 2.3.0 on 2026-12-15, when that release was submitted for review.
 * It went to 2.4.0 on 2026-12-25, with the 2.4.0 release.
 */
export const APP_VERSIONS: AppVersions = {
  android: {minimum: '0.0.0', recommended: '0.0.0', latest: '2.4.0'},
  ios: {minimum: '0.0.0', recommended: '0.0.0', latest: '2.4.0'},
}

/**
 * The environment variable that overrides one threshold on a running API, without editing
 * `APP_VERSIONS`: `APP_MINIMUM_VERSION_ANDROID`, `APP_RECOMMENDED_VERSION_IOS`,
 * `APP_LATEST_VERSION_ANDROID`, and so on. Meant for driving a debug build against a local API into
 * the nudge or the block and back (docs/app-updates.md, "Testing it"). On a deployed API a variable
 * that is set is simply the threshold, so leave them unset there.
 */
export const appVersionEnvName = (platform: AppPlatform, field: keyof AppVersionPolicy) =>
  `APP_${field.toUpperCase()}_VERSION_${platform.toUpperCase()}`

/**
 * `versions` with each threshold replaced by its environment variable when that holds a version.
 * Anything else in the variable (empty, a typo) is ignored, so a bad value never moves a threshold.
 */
export const withAppVersionOverrides = (
  versions: AppVersions,
  env: Record<string, string | undefined>,
): AppVersions => {
  const result = {} as AppVersions
  for (const platform of APP_PLATFORMS) {
    const policy = {...versions[platform]}
    for (const field of ['minimum', 'recommended', 'latest'] as const) {
      const value = env[appVersionEnvName(platform, field)]?.trim()
      if (parseVersion(value)) policy[field] = value as string
    }
    result[platform] = policy
  }
  return result
}

export const isAppPlatform = (value: unknown): value is AppPlatform =>
  typeof value === 'string' && (APP_PLATFORMS as readonly string[]).includes(value)

const VERSION_PATTERN = /^v?(\d+(?:\.\d+)*)(?:[-+][0-9A-Za-z.-]*)?$/

/**
 * "2.1.0" -> [2, 1, 0]. Tolerates a leading "v" and a pre-release or build suffix ("2.1.0-beta",
 * "2.1.0+5"), which it ignores. Anything else, including an empty string, is undefined: the caller
 * then knows nothing, and must not block on it.
 */
export const parseVersion = (version: unknown): number[] | undefined => {
  if (typeof version !== 'string') return undefined
  const match = VERSION_PATTERN.exec(version.trim())
  if (!match) return undefined
  const parts = match[1].split('.').map(Number)
  return parts.every(Number.isSafeInteger) ? parts : undefined
}

/**
 * -1, 0 or 1 as `a` is below, equal to or above `b`, comparing each segment as a number and reading
 * a missing segment as 0 ("2.1" equals "2.1.0"). Undefined when either is not a version.
 */
export const compareVersions = (a: unknown, b: unknown): -1 | 0 | 1 | undefined => {
  const left = parseVersion(a)
  const right = parseVersion(b)
  if (!left || !right) return undefined
  const length = Math.max(left.length, right.length)
  for (let i = 0; i < length; i++) {
    const x = left[i] ?? 0
    const y = right[i] ?? 0
    if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

/** True only when both are versions and `a` is strictly below `b`. */
const isBelow = (a: unknown, b: unknown) => compareVersions(a, b) === -1

export type AppUpdateGate = 'required' | 'recommended' | 'none'

export type AppUpdateStatus = {
  gate: AppUpdateGate
  /**
   * Below the latest released version: a page this app lacks may exist in a newer one. Whether it
   * does is read off the pages the API lists (`isRouteFromNewerRelease`, web/lib/util/known-routes.ts).
   */
  behindLatest: boolean
}

export const NO_APP_UPDATE: AppUpdateStatus = {gate: 'none', behindLatest: false}

/**
 * Reads one platform's policy out of an `app-versions` response, or undefined when the response is
 * not what this code expects. A field that is missing or not a version is left out rather than
 * failing the whole policy, so a future response that drops or renames one threshold still applies
 * the others.
 */
export const readAppVersionPolicy = (
  response: unknown,
  platform: unknown,
): Partial<AppVersionPolicy> | undefined => {
  if (!isAppPlatform(platform)) return undefined
  if (!response || typeof response !== 'object') return undefined
  const entry = (response as Record<string, unknown>)[platform]
  if (!entry || typeof entry !== 'object') return undefined
  const policy: Partial<AppVersionPolicy> = {}
  for (const key of ['minimum', 'recommended', 'latest'] as const) {
    const value = (entry as Record<string, unknown>)[key]
    if (parseVersion(value)) policy[key] = value as string
  }
  return policy
}

/**
 * The gating decision for an installed app. Fails open: an unknown current version, a missing
 * policy or a threshold that is not a version never blocks or nudges.
 */
export const appUpdateStatus = (
  currentVersion: unknown,
  policy: Partial<AppVersionPolicy> | undefined,
): AppUpdateStatus => {
  if (!policy || !parseVersion(currentVersion)) return NO_APP_UPDATE
  const gate: AppUpdateGate = isBelow(currentVersion, policy.minimum)
    ? 'required'
    : isBelow(currentVersion, policy.recommended)
      ? 'recommended'
      : 'none'
  return {gate, behindLatest: isBelow(currentVersion, policy.latest)}
}
