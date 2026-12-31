# web

Next.js 16 + React 19 + Tailwind frontend. Runs on http://localhost:3000 (`yarn dev` from root).
Deployed to Vercel.

See [README.md](README.md) for setup, env vars, and Vercel deployment. Cross-package context lives in the
[root CLAUDE.md](../CLAUDE.md).

## Layout

```
web/
├── pages/        Next.js pages (file-based routing). API routes in pages/api/
├── components/   Grouped by feature (profile/, chat/, filters/, ...); generic ones in widgets/
├── hooks/        Custom React hooks (use-*.ts)
├── lib/
│   ├── api.ts            Typed API client (calls backend/api)
│   ├── firebase/         Firebase auth + storage SDK config
│   ├── supabase/db.ts    Supabase JS client (PostgREST wrapper)
│   ├── locale/           useT() + locale loading
│   └── service/          Analytics, push notifications
├── styles/       Global CSS; everything else is Tailwind utility classes
└── types/        web-only ambient types
```

## Conventions

- **Components**: many small components over a few large ones. Name the component the same as the file
  (`profile-card.tsx` → `ProfileCard`); export it at the top.
- **Data fetching**:
  - Server: `api('endpoint', props)` inside `getStaticProps` / `getServerSideProps`.
  - Client: `useAPIGetter('endpoint', props)` → `{data, refresh}`, in-memory cached.
    The read made as the component is drawn takes the answer of the same call from less than a minute
    ago, unless the member changed something since; `refresh()` always reads. Outside the hook,
    `apiRecent` does the same for a read made on draw, `api` for everything else
    ([`docs/rate-limiting.md`](../docs/rate-limiting.md), "What the web app does to stay under it").
  - Live updates: `useApiSubscription({topics, onBroadcast})`. Topics come from
    `backend/shared/src/websockets/helpers.ts`.
- **State that should survive navigation**: use `usePersistentInMemoryState` /
  `usePersistentLocalState` instead of `useState`. localStorage stores strings — convert back to `Date` on
  load.
- **Before Firebase answers** (`useUser() === undefined`, which is always the case in the served HTML): a page
  built for a visitor must not show a member the visitor's version. A script in `<head>` puts `maybe-member` on
  `<html>` when a member was signed in at the device's last visit, until Firebase answers, and
  `AuthProvider` puts it back at a sign-in until the account has loaded; style against it
  (`in-[.maybe-member]:hidden`) rather than wait for React. See `lib/member-hint.ts` and `pages/index.tsx`.
- **Styling**: Tailwind utilities. Tokens live in `styles/tokens.css` (no `tailwind.config.js`). Use the role
  tokens (`bg-surface`, `text-fg`, `border-line`, ...); palette steps (`bg-red-500`, `text-ink-900`) no longer exist
  and fail lint — don't hardcode colors. Merge a `className` prop into a component's own classes with `cn()` from `lib/util/cn`, not `clsx()`. Read [`../docs/ui-guidelines.md`](../docs/ui-guidelines.md) before building or restyling UI: it lists the
  roles, the shared components and recipes to build from, and the "looks AI-generated" anti-patterns.
- **Check visual changes in the browser**: after any change to how something looks (a component, page, style or
  token), run the `ui-check` skill before calling it done. It screenshots the real signed-in page with
  headless Playwright and has the `ui-reviewer` agent judge the result against the UI guidelines.
  Admin screens too: they open only for an administrator, locally as well (there is no `IS_LOCAL` bypass),
  so the check signs in as the test administrator next to the member, with `scripts/two-accounts.mjs`
  ([`../docs/testing.md`](../docs/testing.md), "Checking an admin feature"), and looks at the member's side
  of whatever the admin did.
- **Public pages have roles**: before reviewing or editing home, about, how-it-works, a space page or an info
  page (FAQ, help, stats, ...), read [`../docs/page-roles.md`](../docs/page-roles.md). It says what each page is
  for, what belongs on another page instead, and which facts several pages state and must change together.
- **i18n**: `const t = useT()` from `web/lib/locale`, then `t('key', 'English fallback')`. Translation JSON
  lives in `common/messages/` (`fr.json`). English is the inline fallback.
- **Lodash over hand-rolled loops/Sets** (`keyBy`, `uniq`, `uniqBy`, ...).
- **Logging**: `debug()` from `common/logger`, never `console.log`. For API failures use `logApiError`.
- **Accessibility primitives** already in the codebase: `ErrorBoundary`, `useLiveRegion` (`announce(...)`),
  `SkipLink` / `MainContent`. Use them rather than rolling your own.

## Adding things

- **Page**: create `pages/<route>.tsx`, wrap content in `<Page>` from `components/page-base`. List it in
  `APP_ROUTES` (`common/src/app-routes.ts`) with the version in the root `package.json`, so older installed
  apps know to update for it; `tests/unit/app-routes.test.ts` fails until it is there. The same list keeps
  the page's name from being taken as a username.
- **Component**: place under the feature folder (`components/profile/`) or `components/widgets/` if generic.
- **Hook**: `hooks/use-<thing>.ts`. Reuse existing hooks before adding new ones.
- **Translation key**: add to `common/messages/{de,fr}.json` — see
  [`../docs/internationalization.md`](../docs/internationalization.md).
- **API endpoint**: see cross-package recipe in the [root CLAUDE.md](../CLAUDE.md).

## Build / test

```bash
yarn --cwd=web serve         # next dev on :3000 (yarn dev from root runs this + API)
yarn --cwd=web build         # next build
yarn --cwd=web typecheck
yarn --cwd=web lint[-fix]
yarn --cwd=web test [-t "name"]
```

E2E (Playwright) runs from the root: `yarn test:e2e`. See [`../docs/testing.md`](../docs/testing.md).

## Related docs

- [`../docs/product-principles.md`](../docs/product-principles.md) — what to build and what to refuse (no feed, no
  hidden ranking, nothing to buy), read before proposing a feature
- [`../docs/ui-guidelines.md`](../docs/ui-guidelines.md) — design tokens, palette, typography, motion, anti-patterns
- [`../docs/page-roles.md`](../docs/page-roles.md) — what each public page is for, and the facts they must agree on
- [`../docs/next-js.md`](../docs/next-js.md) — Next.js patterns we use
- [`../docs/react.md`](../docs/react.md) — React/TS fundamentals
- [`../docs/filters.md`](../docs/filters.md) — search/filter UI
- [`../docs/performance-optimization.md`](../docs/performance-optimization.md)
- [`../docs/troubleshooting.md`](../docs/troubleshooting.md)
