# Showcase data and captures

How the pictures of Compass are made: the made-up people the dev database is seeded with, the store listing
screenshots captured from them, the images the web build fetches, and the reasons behind three blocks that
show live numbers.

This file started in July 2026 as the plan for adding visuals to the logged-out home page and the about page.
Both pages were rebuilt since (phase 6 of [`ui-redesign-plan.md`](ui-redesign-plan.md)) and most of that plan
no longer describes the site, so it was cut on 2026-12-08. What each page holds today is in
[`page-roles.md`](page-roles.md). The file keeps its name and its section IDs (H1, A1, W0b…) because code
comments cite them. The full earlier text, with the capture notes for the two removed clips, is in git:
`git show 4ea10742:docs/marketing-visuals.md`.

## Principles

- **Captured, not mocked.** Everything that _can_ be a screenshot of the live app should be, so it can be
  regenerated when the UI changes instead of rotting.
- **Never fabricate social proof.** The home page once showed four invented avatars next to "900+ **real**
  people" (H3). Where a page says its people are real, they are members who agreed to be shown
  (`profile_spotlights`), never showcase-seed photos. Where the people are made up (the home page's story),
  the page says so.
- **No stock people.** A visual is the product or the real object (the accounts, the members, the
  repository's activity), never an illustration of a lifestyle.

## Where each ID stands

| ID  | Item                           | Status                                                                       |
| --- | ------------------------------ | ---------------------------------------------------------------------------- |
| W0  | Showcase seed profiles         | live, [below](#showcase-profiles-w0)                                         |
| W0b | Showcase portrait photos       | live, [below](#photos-w0b--done)                                             |
| H1  | Hero search demo clip          | removed from the site, code kept ([below](#removed-from-the-site-code-kept)) |
| H2  | Feature-card micro-screenshots | dropped, never built                                                         |
| H3  | Fabricated avatars             | removed; the home page now shows real members, with their consent            |
| A1  | Vote-tally card                | removed from the site, code kept ([below](#removed-from-the-site-code-kept)) |
| A2  | Community photo                | never done; About shows Martin's portrait and the repository's activity      |
| A3  | Growth chart (`MemberGrowth`)  | shown nowhere, code kept ([below](#removed-from-the-site-code-kept))         |
| A4  | Search-alert demo clip         | removed from the site, code kept ([below](#removed-from-the-site-code-kept)) |
| A5  | Country spread                 | shown nowhere, code kept ([below](#removed-from-the-site-code-kept))         |
| A6  | Repo activity                  | live, [below](#a6--repo-activity)                                            |
| S1  | Store listing screenshots      | live, [below](#store-listing-screenshots-s1--done)                           |

## Removed from the site, code kept

Nothing on the site uses these any more, and `web/scripts/fetch-media.mjs` no longer fetches their output.
The code is still in the repo, on purpose, and is not maintained: expect a capture script to need fixing
before it runs against today's interface.

| ID  | What it was                                                                                 | What is left                                                                                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1  | A looping phone clip in the home hero: filter, search "meditation", open a profile, write   | `media-creator/scripts/capture-search.mjs`, `media-creator/src/scenes/SearchDemo.tsx`, the `capture:search`, `render:search` and `still:search` scripts (and their `:dark` twins), four objects in R2                                                                                                    |
| A1  | A screenshot of a real, shipped proposal from `/vote` on the about page (11 for, 1 against) | `media-creator/scripts/capture-vote.mjs` (`capture:vote`, shoots **production**), `web/components/about/vote-evidence.tsx` (imported nowhere since 2026-11-28; "Who decides" links to the proposals)                                                                                                     |
| A4  | A phone clip of a saved search and the alert email it sends, on the about page              | `media-creator/scripts/capture-alert.mjs`, `media-creator/src/scenes/SearchAlert.tsx`, `backend/email/emails/functions/render-search-alert.tsx`, the `capture:alert`, `render:alert` and `still:alert` scripts, the alert persona and the two-pass seed option in `tests/e2e/utils/`, four objects in R2 |

What replaced them: the home page's search, read, write and reply steps are a coded scroll animation built
from the real components (`web/components/home/how-it-goes.tsx`), and the alert is shown as the email it
sends, drawn in the site's own tokens, on `/how-it-works` (`web/components/how-it-works/alert-email.tsx`).
A recorded clip could follow neither the theme nor the language, weighed megabytes, and went stale with every
change to the interface.

The notes on how the clips were captured (the tap markers, the loop seam, the scroll step size, the capture
traps) are in the earlier version of this file, see the top.

Two components are in the same state: they exist, and no page renders them.

- **A3, `MemberGrowth`** in `web/components/widgets/charts.tsx`: a single cumulative line of the member
  count, with no axes and no tooltip, made for the about page. It rolls the curve up in the browser from one
  row per profile (`getProfilesCreations`), which is fine at a few hundred members; past a few thousand it
  would want an endpoint returning daily totals.
- **A5, `CountrySpread`** in `web/components/widgets/country-spread.tsx`: members by country as ranked
  bars. `/stats` draws the countries as a map now (`web/components/widgets/world-heatmap.tsx`). The file is
  still imported for `MIN_COUNTRIES`, the number of countries below which `/stats` and the home page say
  nothing about countries.

## The home page's made-up people

The portraits of the three made-up people in the animation (Nora, Inès, Maud) come from
`scripts/generate-showcase-portraits.ts --only nora` (then `ines`, `maud`), are written to `web/public/images/home/`,
are uploaded to R2 by `media-creator/scripts/upload-media.sh` and fetched by `fetch-media.mjs`, and are switched on
with `STORY_PORTRAITS_READY` in `web/components/home/how-it-goes-story.ts` (off, the cards show the monogram a member
without a photo gets). Nora's three shots use a rougher phone-snapshot style (`SNAPSHOT_STYLE` in the script) and
per-shot framing, because the shared style read as AI-generated. All three are shown: the first beside her
name, the other two under her bio.

`nora-3` is the exception to "comes from the script": since 2026-11-29 it shows her at a clinic in Burkina
Faso, and the file was finished by hand (edit passes with the same model, then a grain and colour pass in
ImageMagick), as the comment on her third scene in the script records. **A `--force` run would replace it
with a raw take.**

## Live numbers on the pages

Two rules for any block that shows a measurement:

- **Queried live, never hardcoded.** A member count that quietly goes stale on a page arguing for
  transparency is the failure mode worth engineering against.
- **Nothing rather than zero.** When the query comes back empty the block renders _nothing_: not a zero, a
  spinner, or an empty chart frame, which claims more than it shows. For the same reason a heading sits
  inside the component that decides whether to render, since a heading with nothing beneath it is worse than
  no section.

### A6 — Repo activity

"Community owned, no investors" evidenced without anyone's photo: contributor count, commits, stars, last
commit (`web/components/about/repo-activity.tsx`). The `repo-stats` endpoint feeds it, rendered in **our own
components** — not a screenshot of GitHub's contributor wall, which is stale on capture and not Compass
pixels. Client-side calls to `api.github.com` are out: 60/hr per IP unauthenticated is not viable on a
public page, so `repo-stats` proxies it with a 6-hour server-side cache.

Each field is independently nullable and independently omitted, and the section renders nothing at all
when every call fails — a zeroed contributor count would undercut the exact claim being made. A wholly
empty result is never cached either, or one GitHub outage would pin the page to "nothing" for six hours.

The figures are honest but modest (a handful of contributors). That reads as a real early open-source
project, which is what it is. Inflating it is not an option; dropping the block if it reads as weak is.

## Hosting

Images the site needs but git does not hold (the home portraits, Martin's portrait on About, the social
preview cards) live in **Cloudflare R2** and are **pulled into `web/public/` at build time** rather than
served from R2 at runtime. The list is `ASSETS` in `web/scripts/fetch-media.mjs`.

```
render  ->  npm run upload:media  ->  R2  ->  web build downloads  ->  Vercel CDN  ->  visitor
```

Why not point the page straight at R2:

- Delivery stays same-origin on Vercel's CDN — no extra DNS lookup or TLS handshake in the request path, and
  no third party a visitor depends on.
- R2 is read roughly once per deploy instead of once per visitor, so the plain **r2.dev** public URL
  is sufficient. Its rate limit only matters for per-visitor serving.
- **No R2 custom domain is required.** One would need the domain to be a zone in the same Cloudflare
  account, and `compassmeet.com` is on Vercel DNS — so a custom domain would mean migrating the whole
  zone to Cloudflare (partial/CNAME setup is a Business-plan feature).

```bash
npm run upload:media          # media-creator/ -> pushes to R2 (AWS CLI; R2 is S3-compatible)
```

It uploads only what the site uses: the social preview cards and the home portraits
(`media-creator/README.md`).

| Variable                     | Where          | Purpose                                                      |
| ---------------------------- | -------------- | ------------------------------------------------------------ |
| `R2_*` (4 keys)              | repo-root .env | Upload credentials. Never needed by the app or the build.    |
| `MEDIA_SOURCE_BASE_URL`      | Vercel project | Public bucket base the **build** downloads from. Not public. |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | unset          | Escape hatch to serve at runtime from a CDN instead.         |

`web/scripts/fetch-media.mjs` runs as part of `web`'s `build` script — chained into `build` rather
than a `prebuild` hook, since a build-command override would silently skip the hook.

**Any failure to obtain the assets fails the build**, verified for each path:

| Situation                                    | Result                             |
| -------------------------------------------- | ---------------------------------- |
| `MEDIA_SOURCE_BASE_URL` set, download OK     | files land in `public/`            |
| set but unreachable / 40x                    | exit 1                             |
| unset, but a local render is already present | proceeds, using the local files    |
| unset and files missing                      | exit 1, listing exactly which ones |

None of these files is committed, so a build that "succeeds" without them ships pages with holes in them.
Failing loudly is the point. The base URL is public, not a secret, so a contributor who hits the last case
can just set it.

Uploads use `Cache-Control: public, max-age=86400` rather than `immutable`, since filenames are
stable across re-renders and a long TTL would strand the build on an old file.

> The root `.gitignore` blanket-ignores `*.jpg` / `*.mp4` / `*.webp`, and **nothing here is un-ignored**.
> Every one of these files reaches `public/` through `fetch-media.mjs` at build time, which is why that
> script failing has to fail the build. The showcase portraits are likewise **not** un-ignored: they are
> dev-only seed data, see [Photos](#photos-w0b--done).

## Cross-cutting constraints

- **Dark mode doubles the assets.** The site is fully tokenised (`bg-canvas-*`, `text-ink-*`); a light-mode
  screenshot on a dark page looks broken. Capture scripts shoot both themes. This is real ongoing
  maintenance, and the main reason the site now draws from components instead of showing captures.
- **i18n.** Text baked into a screenshot does not translate. Keep visible copy inside captures minimal, or
  accept English-only visuals.
- **Privacy.** Nothing captured from the shared dev DB may contain real member data. Capture only against
  showcase-seed profiles (W0), which are fictional by construction.
- **Photo licensing.** Showcase portraits must be licensed for this use — AI-generated, CC0, or explicitly
  consented. Never scraped.

---

## Showcase profiles (W0)

Hand-authored personas seeded into the dev database, designed so that any screenshot of search, filters, or
a profile page looks like a real product with real people in it. They replaced a faker seed that was
unusable for capture: lorem-ipsum bios, ages uniform in 18–100, the default avatar on every profile, no
location, interests, causes or work.

### Design

- Data lives in `tests/e2e/utils/showcase-profiles.ts` — plain data, no faker.
- Seeded by `seedShowcaseUsers()` in `tests/e2e/utils/seed-showcase.ts`, called from `seed-test-data.ts`
  by the seed (the personas are the only people seeded now; `SHOWCASE=1` is no longer needed and is ignored).
- **No Firebase auth accounts.** `seedUser()` creates them because e2e tests sign in as those users; nobody
  signs in as a showcase persona. `SPEC_CONFIG` hardcodes the Firebase emulator at `localhost:9099`, so
  requiring auth would make this fail with ECONNREFUSED whenever it runs against the remote dev DB without
  the local stack up. User ids are instead derived deterministically from the slug
  (`showcase<sha256(slug)[:20]>`, 28 chars like a real uid).
- Usernames are the persona slug, so capture scripts can hard-code profile URLs
  (`/mayaokonkwo`, `/rafaelmendes`, …). Re-seeding is idempotent: ids are stable and the insert
  short-circuits if that user already exists.
- **One administrator account** (`SHOWCASE_ADMIN`, `admin@compass.showcase`, username `testadmin`) is
  seeded the same way, for checking admin features next to the viewer. It is not a face and appears in
  no capture. Its password and what it is for are in [`testing.md`](testing.md#test-accounts).
- **One viewer account** (`SHOWCASE_VIEWER`, `viewer@compass.showcase` / `showcase-viewer-pass`, username
  `alexmorel`) is seeded separately and _does_ get a Firebase login. It is created through the Auth
  emulator's **admin** endpoint (`Bearer owner`) rather than the public sign-up API, because that is the
  only way to choose the uid — and it sets `emailVerified` in the same call.

  That matters: the emulator's auth store is in-memory and does **not** survive a restart, while Postgres
  does. With a server-assigned uid, restarting the emulator left the DB row orphaned under an id no
  Firebase account had, login failed with `EMAIL_NOT_FOUND`, and the next seed tried to insert a second
  row with the same username — a unique-constraint failure. A uid derived from the slug is stable across
  restarts, so re-seeding always converges. The viewer row is rebuilt every run (`users` cascades), so
  edits to the persona actually take effect instead of being skipped as "already exists". Search, filters and the
  profile grid
  only render for a signed-in user — `pages/index.tsx` shows `LoggedOutHome` otherwise — so signed-in
  captures need a session. Doing that by hand (the `.auth-profile` route `capture-profile.mjs` uses) goes
  stale on every reseed and can't run unattended. Its DB id is the Firebase uid, not the slug hash, because
  auth only works when the two match. Needs the emulator up; non-fatal if it isn't.

- Personas cover the filter surface deliberately: a spread of ages (24–61), genders, orientations,
  relationship intents (collaboration / friendship / relationship), countries, religions, politics, and MBTI —
  so a screenshot of the filter panel has something to match on whatever facet is demoed.
- Bios are 3-paragraph tiptap docs in a real human register, each seeded with the niche keywords the marketing
  copy promises ("stoicism", "sustainable living", "neuroscience", "hiking", "meditation").
- Interests / causes / work rows are upserted into the lookup tables by name, then linked.

### Capturing the message composer

Messaging is gated on a verified email, so against an unverified viewer a shot of the composer would be the
"You must verify your email" error state. Two independent fixes, both in place:

- `seedShowcaseViewer()` verifies the viewer's email (above).
- `NEXT_PUBLIC_SKIP_EMAIL_VERIFICATION=1` renders the composer for an unverified account, via
  `web/lib/dev-flags.ts`. **Double-gated**: it needs the env var _and_ a non-production build, and
  `next build` sets `NODE_ENV=production` everywhere that deploys, including Vercel previews — so it is
  dead code in anything that ships. It only changes which UI is drawn; the real enforcement in
  `backend/api/src/create-private-user-message-channel.ts` still 403s unverified senders, so it cannot be
  used to message anyone. Set it in `web/.env` (gitignored, so it is per-developer).

A capture only ever _opens_ the composer. Nothing is sent, and the recipient is a fictional persona.

### Photos (W0b — done)

Portraits in `web/public/images/showcase/`, named `<slug>-1.jpg` … `<slug>-N.jpg` where `N` is the
persona's `photoCount`. `-1` becomes `pinned_url` and the **rest** become `photo_urls` — the two are
disjoint, because `ProfileCarousel` renders `buildArray(pinned_url, photo_urls)` without deduping and a
shared entry would show twice. Missing files degrade gracefully — the seed falls back to
`default-avatar.png` and warns.

They are gitignored (`*.jpg`), so they are in no build and a fresh clone has none. The canonical copies are
in the [`CompassConnections/assets`](https://github.com/CompassConnections/assets) repository, and
`tests/e2e/utils/fetch-showcase-portraits.ts` downloads the missing ones before `yarn dev` starts and at the
top of the seed, leaving files already on disk alone.

Generated by `scripts/generate-showcase-portraits.ts` against the Gemini image API
(`gemini-3-pro-image`, `GEMINI_API_KEY` from the repo-root `.env`):

```bash
npx tsx scripts/generate-showcase-portraits.ts             # fill in anything missing
npx tsx scripts/generate-showcase-portraits.ts --only priyaraman --force
npx tsx scripts/generate-showcase-portraits.ts --dry-run   # print prompts, call nothing
```

- **Licensing**: fully synthetic. No real person to consent, no license to track, nothing scraped. This is
  the only sourcing route that is unambiguously safe for fictional profiles — a CC0 portrait of a real
  person attached to an invented biography is a different and worse problem.
- **Output**: 896×1200 JPEG, re-compressed at q82 to 100–250 KB each.
- **Cost**: ~5 EUR of Gemini API credit for the 35 image generations behind the first set of 29 portraits
  (the kept ones plus regenerations). Budget for that before a `--force` re-run of everything.
- **Identity consistency** is the hard part. Shot 1 is generated from text; shots 2..N pass shot 1 back as a
  reference image with an explicit "same person" instruction. Text alone drifts — identical descriptions
  produce different faces.
- **Prompt lessons**, encoded in the script as constants:
  - The "candid / shot on film" register drags in a white film border and an orange date stamp. `STYLE`
    rules them out by name.
  - Left alone the model backs the camera off and the subject becomes a small figure in a room. `FRAMING`
    forces a waist-up medium shot for shot 1, which is the avatar.
  - Sun-weathered cues ("tanned", "sun-bleached", "freckles") age a subject up ~10 years. The 24-year-old
    persona needed her youth asserted explicitly to stop reading as mid-thirties.

### Running it

Scripts that mutate backend state are run by the human:

```bash
./scripts/dev_db_seed.sh          # remote dev DB
./scripts/seed.sh                 # local supabase stack
```

## Store listing screenshots (S1) — done

Eight frames for Google Play and the App Store, plus the Play feature graphic. Same rule as everything else
on this page — **captured, not mocked**: every phone screen is a real Playwright shot of the running app,
and the surround is composited on afterwards.

```bash
cd media-creator
npm run capture:store:login   # ONCE — headed, sign in, close the window
npm run capture:store         # light-theme screens -> public/store/raw/light/
npm run capture:store:dark    # dark-theme screens  -> public/store/raw/dark/
npm run render:store          # -> out/store/{play,ios,ipad}/ + play/feature-graphic.png
```

Needs `yarn dev` up and the seed applied (`./scripts/dev_db_seed.sh`).

### Canvases

| Target               | Size      | Notes                                                       |
| -------------------- | --------- | ----------------------------------------------------------- |
| Google Play phone    | 1080×1920 | 9:16; the listing takes 2–8, each side 320–3840px           |
| App Store phone      | 1290×2796 | 6.9" iPhone, the one size Apple still requires; up to 10    |
| App Store tablet     | 2064×2752 | 13" iPad — required too, because the build is universal     |
| Play feature graphic | 1024×500  | landscape, cropped and overlaid by Google in several places |

One design across all three. **Type is sized off the canvas width and layout off its height** — the only
split that survives aspect ratios this far apart (0.56, 0.46, 0.75). Sizing everything off height blows the
App Store headline up relative to its narrower column; sizing off width leaves the Play device nowhere to
go.

**The iPad canvas is not optional.** `TARGETED_DEVICE_FAMILY = "1,2"` makes the binary universal, so App
Store Connect blocks "Add for Review" until the 13" iPad slot is filled, and it accepts only 2064×2752,
2752×2064, 2048×2732 or 2732×2048 — the 6.9" iPhone artwork comes back as "the dimensions of one or more
screenshots are wrong". A 13" set is auto-scaled to the smaller iPads, so this one canvas covers the lot.

The device inside the iPad frame is still the **390×844 phone capture** — there is no tablet capture pass,
so the frames show the app's phone layout blown up rather than its `lg:` tablet layout. The geometry cannot
give it the 76% of frame width it gets on the phone canvases (a 4:3 canvas tops out near 55% for a 19.5:9
device), so the `ipad` target carries a larger `bleed` (0.18) and a lower `minDeviceRatio` alarm threshold.
Showing the real tablet layout would be a capture-side change: shoot at 1032×1376 CSS px @2× into
`raw/ipad/` and point the target at it.

The header is **measured, not budgeted**. Headlines run two to five words and wrap differently at each
width, so any fixed fraction of the canvas either clips the brand row off the longest or strands the
shortest over a gap. The page lays the type out, `render-store.mjs` reads the height back, fits the device
into the remainder, then stretches the header to whatever the width cap left over and re-centres the type
inside it. The device bleeds 10% off the bottom edge — applied as a negative margin against a
bottom-aligned stage, not baked into the height, so the crop is guaranteed even when the cap bites.

`--target play|ios|ipad` renders one canvas; the default is all of them. `--target both` still works and
now means the same as `all`, so an older command line does not silently skip the iPad set.

### Things that bit

- **The dark frames need dark captures.** A light screenshot inside an espresso surround is a white slab in
  the middle of the composition and the single most obvious tell that the artwork was assembled. Hence
  `--theme`, and `raw/<theme>/` — each frame in `FRAMES` names a theme and reads its screen from the
  matching directory.
- **The bezel has to be lighter on dark frames.** The near-black rail that reads as a device against cream
  vanishes against espresso: the screen looks like a hole cut in the background rather than a phone in
  front of it.
- **No per-frame vertical crop.** The capture and the screen cutout share one aspect ratio, so any zoom
  that trims the top trims the sides by the same factor — on the composer shot it ate the first letter of
  every line. Cropping vertically alone would mean a shorter device for that one frame, and a stubby phone
  in the middle of the set is a worse artefact than the sliver of dimmed backdrop above a modal sheet,
  which is what the app actually looks like there.
- **The watermark is drawn from `favicon.svg`'s outline path, not from `icons/icon-512x512.png`.** That PNG
  has an opaque cream ground; at 5% over the gradient it is not a faint compass, it is a faint _square_
  with a compass in it. It also has to be big enough to read as a compass — an early pass cropped it to a
  corner sliver, which at that opacity was a smudge, and a smudge is worse than a clean gradient.
- **Fonts and the icon go in as data URIs.** The page is opened over `file://`, where Chromium treats every
  local file as its own opaque origin — a woff2 from a sibling directory is a cross-origin font request and
  is refused _silently_, leaving the headline in a system serif close enough to Newsreader to ship.
- **Consent is a cookie, not a click.** `analytics-consent` (`web/lib/consent.ts`) is set on the context, so
  the banner never renders, on either origin. Clicking "No thanks" works but has to happen on every route
  that mounts it and each click is a frame's worth of race. `denied`, because counting these runs as
  feature usage would put noise in the numbers /stats publishes.
- **Playwright's `.first()` is DOM order, not visibility,** so anything mounted more than once can hand back
  an offscreen copy that then times out. And the pointer stays wherever it last clicked, so whatever sits
  under that point stays hovered (a tooltip hanging over every later frame): park it in a corner before a
  shot. Both were found while capturing the H1 clip and hold for any capture of the app.

### `/stats` comes from production

Every other screen is a _layout_, and the dev DB is a fine stand-in for one. `/stats` is a set of published
figures, and against dev those figures are wrong: a few dozen members, ten countries with one member each.
Shipping that would put invented numbers about a real community on a public store listing. The page needs no
session, so this one shot points at `https://www.compassmeet.com` (`--stats-base` overrides). It renders a
skeleton first, so the capture waits on a figure that only exists once the data lands rather than on a
duration.

### Showcase profiles only

`assertShowcaseOnly` reads the names actually on screen after each list shot and fails the run against
`SHOWCASE_NAMES`. The seed now creates only the personas, but a dev database can still hold other accounts
(older faker rows with lorem-ipsum bios and no photo, or someone's test sign-up), and the ordering is not
trusted: "newest first" is one sort change away from putting a default avatar in a store listing.

### Two frames that needed the app to be in a particular state

- **Filters.** The sheet opens with all nine sections collapsed, which is a screenshot of a table of
  contents: it names the categories and shows not one actual filter, beside a caption claiming twenty of
  them. The capture expands _Values & Beliefs_ and then the _Politics_ leaf under it, which is where the
  selectable values live. Values & Beliefs specifically — the sheet is an accordion, so a second expansion
  just closes the first, and Lifestyle puts Tobacco, Psychedelics and Cannabis at display size in a store
  listing, which is a review conversation nobody needs to have over a filter category.
- **Saved searches.** On an account that has never saved one, the Saved Searches modal is an empty state
  telling you to press a button that is not on screen. Saving a real one first would leave a live
  daily-email subscription behind on someone's account as a side effect of taking a picture. The capture
  instead searches a term nobody has (`--empty-query`, default `astrophotography`) and shoots the
  no-results state, which carries the same feature — the chips saying what was searched for, the CTA, the
  promise under it — and is the honest moment for it besides. Nobody saves a search that already works.
