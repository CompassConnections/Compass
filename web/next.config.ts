import {withSentryConfig} from '@sentry/nextjs'
import {EXTERNAL_REDIRECTS} from 'common/external-redirects'
import {IS_LOCAL} from 'common/hosting/constants'
import {readFileSync} from 'fs'
import type {NextConfig} from 'next'
import path from 'path'

const isAppBuild = !!process.env.NEXT_PUBLIC_WEBVIEW
console.log({isAppBuild})

// The newest released version, for the unread dot on "What's new" in the sidebar. Read from the first
// `## <version>` entry of CHANGELOG.md rather than from package.json, which carries the next, unreleased
// version between releases (docs/releases.md). Landing that entry on main is what releases the version
// and redeploys the web, so the two change together. Undefined (no dot) if the file cannot be read.
function latestReleasedVersion(): string | undefined {
  try {
    const changelog = readFileSync(path.join(__dirname, '..', 'CHANGELOG.md'), 'utf8')
    return changelog.match(/^## (\d+\.\d+\.\d+)\b/m)?.[1]
  } catch {
    return undefined
  }
}

// The version this bundle is built at: `version` in the root package.json, which Android and iOS share
// (docs/releases.md). An app build ships inside the app of that version, so this is what tags its
// Sentry events before the native shell has reported its own (web/instrumentation-client.ts).
// Undefined if the file cannot be read.
function buildVersion(): string | undefined {
  try {
    return JSON.parse(readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version
  } catch {
    return undefined
  }
}

const nextConfig: NextConfig = {
  output: isAppBuild ? 'export' : undefined,
  // A build id of its own for each deployment. On Vercel, Next otherwise gives every deployment the
  // same one ('build-TfctsWXpff2fKS'), since it tells deployments apart by a header of the page data
  // (`x-nextjs-deployment-id`) instead. But a page's data then keeps its address from one deployment to
  // the next, the browser keeps its copy, and the 304 that says "unchanged" does not carry the header:
  // the copy keeps the header of the deployment it came from. Next reads that as "from an outdated
  // deployment" and loads the page whole, at every opening of that profile until the profile changes.
  // Seen in production on 2026-12-25: the profile opened from the grid arrived as a full page load, and
  // going back reloaded the grid from the top. `null` (not on Vercel) leaves Next's random id.
  generateBuildId: async () =>
    process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? null,
  // productionBrowserSourceMaps: !isAppBuild, // no source maps in Android build
  reactStrictMode: true,
  modularizeImports: {
    // heroicons v1 transforms removed — v2 has tree-shaking built in
    lodash: {
      transform: 'lodash/{{member}}',
    },
  },
  transpilePackages: ['common'],
  experimental: {
    serverSourceMaps: true,
    scrollRestoration: true,
    turbopackFileSystemCacheForDev: true, // filesystem cache for faster dev rebuilds
  },
  env: {
    NEXT_PUBLIC_VERCEL_DEPLOYMENT_ID: process.env.VERCEL_DEPLOYMENT_ID,
    NEXT_PUBLIC_LATEST_RELEASE: latestReleasedVersion(),
    NEXT_PUBLIC_APP_VERSION: buildVersion(),
  },
  // Remove once confirmed that posthog.init works without it
  // rewrites: async () => {
  //     if (isAppBuild) {
  //         return []
  //     }
  //     return [
  //         {
  //             source: '/ingest/static/:path*',
  //             destination: 'https://us-assets.i.posthog.com/static/:path*',
  //         },
  //         {
  //             source: '/ingest/:path*',
  //             destination: 'https://us.i.posthog.com/:path*',
  //         },
  //         {
  //             source: '/ingest/decide',
  //             destination: 'https://us.i.posthog.com/decide',
  //         },
  //     ]
  // },
  skipTrailingSlashRedirect: true,
  images: {
    unoptimized: IS_LOCAL,
    // The static export has no optimiser of its own, so it borrows the deployed one over HTTP rather
    // than falling back to `unoptimized` and shipping full-size originals into the app. Only the app
    // build: on Vercel the built-in loader is already the right thing.
    //
    // `loader: 'custom'` is not optional here. `loaderFile` alone is merely *tolerated* alongside the
    // default loader (next/dist/server/config.js), so the export still sees `loader === 'default'`
    // and fails with "Image Optimization using the default loader is not compatible with export".
    ...(isAppBuild ? {loader: 'custom' as const, loaderFile: './lib/webview-image-loader.ts'} : {}),
    dangerouslyAllowSVG: true,
    remotePatterns: [
      {hostname: 'martinbraquet.com'},
      {hostname: 'compassmeet.com'},
      {hostname: 'www.compassmeet.com'},
      {hostname: 'lh3.googleusercontent.com'},
      {hostname: 'i.imgur.com'},
      {hostname: 'firebasestorage.googleapis.com'},
      {hostname: 'storage.googleapis.com'},
      {hostname: 'picsum.photos'},
      {hostname: '*.giphy.com'},
      {hostname: 'ui-avatars.com'},
      {hostname: 'localhost'},
      {hostname: '127.0.0.1'},
    ],
    // Allow private IPs for local OG image generation
    minimumCacheTTL: 0,
  },
  webpack: (config, {dev}) => {
    // console.log({dev})
    if (dev) {
      config.cache = {type: 'filesystem'}
      config.infrastructureLogging = {level: 'warn'}
      config.stats = 'minimal'
    }
    config.module.rules.push({
      test: /\.svg$/,
      use: [
        {
          loader: '@svgr/webpack',
          options: {
            svgoConfig: {
              plugins: [{name: 'removeViewBox', active: false}],
              floatPrecision: 2,
            },
          },
        },
      ],
    })
    if (!dev) {
      // Find and disable source maps in CSS plugins
      config.plugins.forEach((plugin: any) => {
        if (plugin.constructor.name === 'MiniCssExtractPlugin') {
          plugin.options = {...plugin.options, ignoreOrder: true}
        }
      })

      config.module.rules.forEach((rule: any) => {
        if (rule.oneOf) {
          rule.oneOf.forEach((r: any) => {
            if (r.use) {
              const uses = Array.isArray(r.use) ? r.use : [r.use]
              uses.forEach((u: any) => {
                if (u.loader?.includes('css-loader') && u.options) {
                  u.options.sourceMap = false
                }
              })
            }
          })
        }
      })
    }
    return config
  },
  async rewrites() {
    // The static-export build (the Android shell) has no server to run the handler, and rewrites are
    // ignored there anyway — the feed is a web-only surface.
    if (isAppBuild) {
      return []
    }
    // `/feed.xml` is the URL feed readers and RSS→ActivityPub bridges expect. The handler itself has to
    // sit under /api to be a real request handler rather than a prerendered page.
    return [{source: '/feed.xml', destination: '/api/feed.xml'}]
  },
  async headers() {
    // Static export: no server to set headers, and the app doesn't serve this file anyway.
    if (isAppBuild) {
      return []
    }
    return [
      {
        source: '/(.*)',
        headers: [
          {key: 'X-Frame-Options', value: 'DENY'},
          // Microphone is for voice messages. `payment` is left out so the Open Collective iframe on
          // /donate keeps access to it.
          {
            key: 'Permissions-Policy',
            value: 'camera=(), geolocation=(), microphone=(self), usb=()',
          },
        ],
      },
      {
        // Universal Links: iOS refuses to associate the app with the domain unless this file comes
        // back as JSON, and it has no extension for the static handler to infer that from. It must
        // also be served with no redirect — a 301 from apex to www, or the other way, breaks the
        // association silently.
        source: '/.well-known/apple-app-site-association',
        headers: [{key: 'Content-Type', value: 'application/json'}],
      },
    ]
  },
  async redirects() {
    return [
      // The off-domain short links (/discord, /paypal, ...) live in `common` because the Android
      // shell needs the same map: a static export runs none of these redirects, so it recognises
      // the paths itself and hands them to the system browser.
      ...Object.entries(EXTERNAL_REDIRECTS).map(([source, destination]) => ({
        source,
        destination,
        permanent: false,
      })),
      {source: '/charts', destination: '/stats', permanent: true},
      // The socials page was folded into the contact page.
      {source: '/social', destination: '/contact#elsewhere', permanent: true},
      // The page on giving money or work moved: `/support` reads as a help centre. The apps, where
      // this does not run, have `web/pages/support.tsx`.
      {source: '/support', destination: '/contribute', permanent: true},
    ]
  },
}

export default withSentryConfig(nextConfig, {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: 'compass-0l',

  project: 'compass',

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  authToken: process.env.SENTRY_AUTH_TOKEN,

  // hideSourceMaps: true,
  // disableLogger: true,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  tunnelRoute: isAppBuild ? undefined : '/monitoring',

  sourcemaps: {
    disable: false, // ✅ enable uploading to Sentry
    deleteSourcemapsAfterUpload: true, // ✅ removes them from the server after upload so they're not publicly served
  },

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
})
