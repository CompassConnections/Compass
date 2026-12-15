import {isNativeApp, nativePlatform} from 'web/lib/util/webview'

const PLATFORM_NAMES: Record<string, string> = {ios: 'iOS', android: 'Android'}

/**
 * Which build is running, in a few characters a member can screenshot: "Compass 2.2.0 · iOS" in the
 * app, "Web · 32c14bc" on the website.
 *
 * The app's version is the one its bundle was built at (`NEXT_PUBLIC_APP_VERSION`, web/next.config.ts),
 * which is the question when an installed app misbehaves: an app keeps the code of its release, and
 * "I updated" does not say which code is on screen. The website has no version of its own (the root
 * `package.json` carries the next, unreleased one between releases, docs/releases.md), so it is named
 * by the commit it was deployed from.
 */
export function formatBuildLabel(build: {
  native: boolean
  platform?: string
  version?: string
  sha?: string
}): string {
  if (build.native) {
    const platform = build.platform && PLATFORM_NAMES[build.platform]
    return ['Compass' + (build.version ? ` ${build.version}` : ''), platform]
      .filter(Boolean)
      .join(' · ')
  }
  return ['Web', build.sha?.slice(0, 7)].filter(Boolean).join(' · ')
}

/** The label of the build this code is running in. Reads the platform, so not during a server render. */
export function buildLabel(): string {
  return formatBuildLabel({
    native: isNativeApp(),
    platform: nativePlatform(),
    version: process.env.NEXT_PUBLIC_APP_VERSION,
    sha: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
  })
}
