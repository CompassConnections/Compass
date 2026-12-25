# App updates and forward compatibility

The Android and iOS apps bundle a static export of the web build (`webDir: 'web/out'` in
`capacitor.config.ts`), and live updates were removed in August 2026. A change to the web code
therefore reaches app members only when they install a new store build, and an installed app keeps
running the client of the release it was built from, for weeks or for good.

That is how the Spaces announcement went wrong: members on old builds tapped the push and landed on a
page their app did not have, and the in-app notice showed up as an empty row. This document covers the
two things built so that it cannot happen again with future releases:

1. **A forward-compatible client.** A notification of a kind the app does not know still shows, from
   words the server sends; an address the app has no page for says so, and asks for an update when a
   newer version has that page.
2. **A minimum-version check.** The API declares, per platform, a minimum version (below it the app
   blocks until updated), a recommended one (below it the app suggests updating) and the latest one in
   the store.

Neither can reach builds released before it (see [What it cannot do](#what-it-cannot-do)).

The same holds for a value the app does not know, such as a space opened after it was built
([Values a build does not know](#forward-compatibility-values-a-build-does-not-know)): the client leaves
it out, from 2.3.0.

## The thresholds

They live in `APP_VERSIONS` in [`common/src/app-version.ts`](../common/src/app-version.ts), one entry per
platform:

| Field         | Below it, the app...                                                      |
| ------------- | ------------------------------------------------------------------------- |
| `minimum`     | is replaced by a blocking "Update Compass to continue" screen             |
| `recommended` | shows a small "A newer version of Compass is available" card, dismissible |
| `latest`      | reads a page added since its own version as "Update Compass to see this"  |

Versions are the shared product version (root `package.json` `version`, Android `versionName`, iOS
`MARKETING_VERSION`; see [releases.md](releases.md)), not the store build counters. They are compared
numerically segment by segment, so `2.10.0` is above `2.9.0`, and a missing segment counts as 0.

They started at `minimum: '0.0.0'`, `recommended: '0.0.0'`, `latest: '2.0.0'` on both platforms, so no
released version is blocked or nudged. `latest` went to `2.2.0` on both with the 2.2.0 release
(2026-12-13); it was not raised for 2.1.0. It went to `2.3.0` on both on 2026-12-15, the day 2.3.0 was
submitted for review, and is `2.4.0` on both since 2026-12-25, the day of the 2.4.0 release.

### The endpoint

`GET /app-versions` (`'app-versions'` in `common/src/api/schema.ts`, handler
`backend/api/src/get-app-versions.ts`), public, rate-limited, `Cache-Control: public, max-age=60`:

```json
{
  "android": {"minimum": "0.0.0", "recommended": "0.0.0", "latest": "2.4.0"},
  "ios": {"minimum": "0.0.0", "recommended": "0.0.0", "latest": "2.4.0"},
  "routes": {"/": "1.1.0", "/[username]": "1.1.0", "/forum/[id]": "2.1.0"}
}
```

`routes` is every page of the web build with the app version it first shipped in (`APP_ROUTES`,
[below](#the-page-list)); the example shows three of them.

Clients read it leniently (`readAppVersionPolicy`): an unknown field is ignored, and a field that is
missing or not a version is dropped without blocking. Adding a field is therefore not a breaking change;
removing or renaming one only switches that threshold off in apps that read it. `routes` is read the
same way (`readAppRoutes`): without it an app tells nobody to update for a page, and says "not found".

### Raising them

Edit `APP_VERSIONS` and merge to `main`; `cd-backend.yml` redeploys the API (raise the API `version` as
for any change, [releases.md](releases.md#bumping-it)). No app build is needed: the apps ask on every
start and resume, so a raised threshold reaches an open app the next time it comes to the foreground,
within a minute of the deploy (the response cache).

- **`latest`**: raise it as soon as the release is submitted for review, that is after
  [promoting to production](releases.md#promoting-to-production-by-hand), without waiting for the
  stores to offer the version (Martin, 2026-12-13). It only changes wording, and review is usually
  quick: for the hours in between, an older app that opens a page new in that version reads "Update
  Compass to see this" a little before the store has the update, which is harmless. It is also what
  releases that version's pages to older apps: until it is raised, a link to a page new in that
  version reads as "not found" there, so being late costs more than being early. Both platforms can
  go in one change.
- **`recommended`**: raise it to the version members should move to, once that version is in the store.
- **`minimum`**: raise it only when older builds would really break, such as an API change that cannot
  be made backward compatible ([releases.md](releases.md#avoid-the-break-first)). This is the one
  threshold that waits for the stores: never above the version a platform's store offers at that
  moment, or members are blocked with nothing to install. `latest` no longer says what a store offers,
  since it is raised at submission, so look in both stores, which do not publish at the same moment.

A dismissed nudge is remembered for the `recommended` value it was shown for; raising `recommended`
shows it again.

## What the app does

All of it is in the web bundle, so it behaves the same in both shells.

- `AppUpdateProvider` (`web/components/app-update/`) wraps the app in `pages/_app.tsx`, outside the error
  boundary and every other provider. `useAppUpdateCheck` (`web/hooks/use-app-update.ts`) reads the
  installed version with `App.getInfo()`, asks `app-versions`, and decides with `appUpdateStatus`. It
  runs at start and again on Capacitor's `resume` event.
- **Fails open.** Nothing shows until the API has answered with thresholds the app can read. No network,
  an error, an unreadable response or a missing version from `App.getInfo()` never blocks: at start the
  answer is "no update needed", and a failed re-check keeps the previous answer.
- **Browsers are never checked.** The check starts only when `Capacitor.isNativePlatform()`.
- **Blocked**: `RequiredUpdateScreen` is rendered _instead of_ the whole page tree, signed in or not, so
  there is nothing behind it to navigate to or open a dialog over. The Android back button minimises the
  app while blocked (`handleBack` in `_app.tsx`). Backgrounding and resuming re-checks, and the screen
  stays until the API lowers the minimum or the member installs a newer build (which restarts the app).
- **Nudged**: `UpdateNudge`, a small card at the top of the screen (the consent card sits at the bottom),
  with "Update Compass" and "Not now".
- **The store button** is a plain link to `ANDROID_APP_URL` or `IOS_APP_URL` (`common/src/constants.ts`).
  A navigation off the app's origin is handed to the system by Capacitor (as `handleAppLink` already
  relies on), which opens Play or the App Store. It needs no native code. An Android app that a definite
  installer other than Play put on the phone (the APK from GitHub, IzzyOnDroid, Obtainium) gets
  `ANDROID_APK_URL` instead, once `IS_ANDROID_APK_PUBLISHED`; builds that cannot say keep Play. See
  `appStoreUrl` and [apk-distribution.md](apk-distribution.md#how-the-update-buttons-pick-a-target).

### Android

Two mechanisms now overlap, deliberately left as they are:

- `MainActivity.checkForUpdates()` (unchanged) asks Play on every cold start and starts Play's own
  _immediate_ update flow whenever any update is available (flexible if immediate is not allowed). The
  member can back out of it, and nothing asks again until the next cold start. It does not know about
  required versions.
- The version check above, which a member cannot back out of once the minimum is raised.

So a member on an old build may see Play's prompt first and, after dismissing it, the blocking screen.
`web/lib/app-update.ts` declares an `AppUpdate` Capacitor plugin (`checkForUpdate`, `startUpdate`), but
no native plugin of that name exists in `android/` and nothing calls it; the blocking screen does not
use it.

### iOS

No system update prompt exists; the version check is the only mechanism.

## Forward compatibility: notifications

A build draws the kinds of notification it knew about (`NotificationItem` in
`web/components/notification-items.tsx`); any other kind falls through to `BaseNotification`, which
shows `title`, `sourceText` and a link to `sourceSlug`, and nothing else. The space notices were written
with `sourceText: ''`, no title and no link, because the current client composes their words from
`reason` and `data`. In a build from before Spaces that was an empty row.

The rules now:

1. **Every reason the server writes is listed in `NOTIFICATION_REASONS`** (`common/src/notifications.ts`),
   and creators type their notification as `Notification`, whose `reason` must be one of them. What is
   read back (a stored row, an API response) is a `StoredNotification`, whose `reason` is any string.
   `insertNotificationToSupabase` and `bulkInsertNotifications` only accept that type.
2. **Every reason has a fallback** in `common/src/notification-fallback.ts`: a title, and a text and link
   where the notification has none. The map is a `Record<NotificationReason, ...>`, so adding a reason
   without a fallback does not compile. Fallback text goes through `t()`, with entries in
   `common/messages/{de,fr}.json`.
3. **The server fills them in whenever it sends a notification**, in the reader's language and only
   where the field is empty: `get-notifications` at read time (so rows written before a reason had a
   fallback get one too), and the websocket broadcast (with the member's stored locale). The stored row
   is unchanged. A notification that still has no title and no text is logged as a warning at insert.
4. **The generic row shows it decently** (`BaseNotification`): the title, or the text when there is no
   title, or "Something new on Compass" when there is neither; a bell instead of an avatar when no member
   is behind it; and a link to `sourceSlug`, or to `isSeenOnHref` when there is none.
5. A bulk announcement's broadcast carries only ids; the client now refetches the list on such a
   broadcast instead of drawing a blank row (`web/hooks/use-notifications.ts`).

Writing a new kind: add its reason to `NOTIFICATION_REASONS`, give it a fallback, and give it a renderer
in `NotificationItem` if the generic row is not enough.

## Forward compatibility: routes

Push taps and deep links go through `handleAppLink` in `_app.tsx`, which does `router.push(path)`. What
happens to a path the build does not have:

- **One segment** (`/vegan` before Spaces): Next resolves it to `/[username]`, which looks the member up,
  finds none, and shows the not-found page (`Custom404`, "profileNotFound").
- **Deeper** (`/impact/members`): Next finds no page, fails to load one, and does a hard navigation. The
  native shells have no 404 for a path the export lacks: Android's `WebViewLocalServer` answers every
  extension-less path with `index.html` (`html5mode`, on by default), and iOS's `NextExportRouter` does
  the same once it finds no file and no bracketed template. Next then renders the home page under the
  unknown address.

What the app does now:

- `handleAppLink` checks the address against the build's page list first. For an address no page
  serves, it renders the not-found page under that address (`router.push('/404', path)`) instead of
  letting Next fail and reload the WebView.
- A reload no longer replays the link the app was opened with: `getLaunchUrl` is followed once per
  WebView session (a `sessionStorage` key). On Android, Capacitor's `getLaunchUrl` returns
  `Bridge.intentUri`, set once from the intent that created the activity, so after any hard navigation
  the reloaded page used to be sent back to that link. Read in the source, not reproduced: the test
  phone's app was not opened from a link.
- `useUnknownNativeRoute` (`web/hooks/use-unknown-native-route.ts`) compares the address with the page
  shown, using the build's own page list (`__BUILD_MANIFEST.sortedPages`, `web/lib/util/known-routes.ts`).
  When no page of the build serves the address, `_app.tsx` shows `Custom404` instead of the page. When it
  cannot tell (no page list), it changes nothing. A known address the shell answered with the home page
  (a reload on Android) is left as it was.
- `Custom404Content` (`web/pages/404.tsx`) shows `UpdateToSeeThis` ("Update Compass to see this", with the
  store button and a way home) when updating would show the address, and the not-found wording
  otherwise (`useNeedsUpdateToSee`). The next section says how it knows.

### The page list

An installed app cannot know what was added after it was built, so "this build has no page for the
address" does not say whether a newer version has one or the address is dead. The API tells it:
`APP_ROUTES` in [`common/src/app-routes.ts`](../common/src/app-routes.ts) lists every page of the web
build with the app version it first shipped in, and `app-versions` serves it as `routes`.

The not-found page then asks one question (`isRouteFromNewerRelease`, `web/lib/util/known-routes.ts`):
of the pages that exist in the store's `latest` version, which one does Next show for this address
(`resolvePage`: a literal segment wins over `[x]`, which wins over a catch-all), and was it added after
the installed version? In an app at 2.0.0 with `latest` at 2.1.0:

| Address              | Page in 2.1.0             | Added in | The app says               |
| -------------------- | ------------------------- | -------- | -------------------------- |
| `/forum/12`          | `/forum/[id]`             | 2.1.0    | Update Compass to see this |
| `/forum/12/edit`     | none                      |          | Page not found             |
| `/someone-deleted`   | `/[username]`             | 1.1.0    | Page not found             |
| `/blog/no-such-post` | `/blog/[slug]`            | 1.44.0   | Page not found             |
| a page new in 2.2.0  | none (not in a store yet) |          | Page not found             |

The third and fourth rows are pages the app already has, which found nothing: updating would show the
same thing. In an app from before Spaces, `/vegan` is the first row, since the newest release shows the
page `/vegan` for it where the old app shows `/[username]`. The last row becomes the first once
`latest` reaches 2.2.0, per platform.

It says "Page not found" whenever it cannot tell: no `routes` in the response, an unreadable version,
an app that is not behind `latest`, the API not answered yet. A browser never asks.

**Keeping it right.** The list is typed by hand, and `web/tests/unit/app-routes.test.ts` fails when it
and `web/pages` disagree, naming the lines to add or remove. A new page takes the version in the root
`package.json`, which on `main` is the next, unreleased one ([releases.md](releases.md#the-cycle)). The
exception is a page added between a release and the `yarn bump` that opens the next version (steps 2 to
4 of the cycle): it ships in the version after, so type that. A version typed too low says "not found"
to apps that should update; one typed too high does the same until `latest` catches up. Neither tells
anyone to update for nothing.

**It also reserves usernames.** `RESERVED_PATHS` (`common/src/envs/constants.ts`) is the first segment
of every page in the list (`forum`, `settings`), plus a hand-kept `RESERVED_NAMES` for what no page has
(redirects, Next's own paths, names held back). A page added to the list is refused as a username from
then on. A member who already has that username keeps it and can still save their profile (`update-me`
only refuses a reserved name being taken), though the page has their address. When a page is removed,
move its name to `RESERVED_NAMES` unless members may take it.

Reserved names are refused in any casing: ask `isReservedUsername(name)`, not `RESERVED_PATHS.has(name)`.
Signup once compared with case, so "Twitch" got an account while `/Twitch` answered "Page not found".
The profile page therefore skips the lookup only for a reserved name as it is spelled (`/twitch`) and
looks up any other casing, which opens the profile of a member who holds one (`Twitch`, `Vegan`).

The versions up to 2.0.0 were read off the release tags (the first tag whose tree has the page; none
exists between 1.15.0 and 1.44.0, so pages from that stretch say 1.44.0). They only matter as "before
2.1.0", the first build that reads the list.

## Forward compatibility: values a build does not know

A build carries the lists it was built with: the spaces (`SPACES` in `common/src/spaces.ts`), the forum
categories (`FORUM_CATEGORY_INFO`), the choices of a profile field. The API sends every build the values
of today. Code that reads a list with a value the API sent, as in `SPACES[membership.space].href`, reads
`undefined` for a value added after the build was made.

**What happened (2026-12-13).** The Covid-conscious space went live on the website and the API on
2026-12-10, while the stores still had 2.1.0, which has two spaces. `get-spaces` returns every space to
everyone. The navigation (`useSpaceNav` in `page-base.tsx`) reads `SPACES[space].href` for each
membership on every page, so a member who joined the new space on the website got "Something went
wrong" (`undefined is not an object (evaluating 'w.D[e].href')`) on every page of the app, from a cold
start too. Reload and Go home drew the same page again, and reinstalling changed nothing, because the
cause was their account and not the device. For everyone else on 2.1.0, opening the profile of a member
of the new space crashed the same way (`SpaceLabels` links each label), and a card in the directory
said "Impact space" under those members (`spaceName` in 2.1.0 had two answers). The way out was the
website, or 2.2.0, which has the space.

**The rule: the client leaves out, or names generically, a value it does not have.** The API stays as
it is and sends everything. It is not told the client's version, and no response is cut down to a
version: that was written and removed the same day, since it put a filter in every endpoint that names a
space and a version typed by hand on every space, to save builds that an update fixes.

Where a value from the API meets a list of the build, from 2.3.0:

| Value            | Where it is read                                               | A value the build does not have                                                       |
| ---------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| A space          | `useSpaces` (`web/hooks/use-spaces.ts`)                        | is left out, with its membership: the app shows the spaces it has                     |
| A space          | `SpaceLabels`, the labels on a card and a profile              | has no label                                                                          |
| A forum category | `forumCategoryName`, `forumCategoryHolds`, `forumCategoryInfo` | is named from its key ("Covid-conscious"); the thread is listed and read as any other |
| A notification   | see [notifications](#forward-compatibility-notifications)      | is drawn from the words the server sends                                              |

Outside the admin pages, everything that reads a space goes through `useSpaces` or a profile's `spaces`, so those two cover the
navigation, the settings, `/spaces` and the directory. Who finds whom is decided on the server from the
real memberships: a member of a space their app does not have, who chose "only my spaces", is still
found only there, and the app shows them the people the server lets them find.

**Writing code that reads such a value.** A value from the API is a string until checked, whatever its
type says: the type is the list of this build, and the value comes from a newer one. Check it
(`isSpaceSlug`, `isForumCategory`) or read the list through a function that can answer `undefined`
(`forumCategoryInfo`) before indexing with it. Then decide what the build shows instead: nothing, or
something generic. `web/tests/unit/unknown-values.test.ts` holds the cases.

**Before opening a new space** (or adding a value old builds index a list with): the builds that leave
it out start at 2.3.0. 2.2.0 and older crash on it as 2.1.0 did on the Covid-conscious space, for the
members of the new space and for whoever opens their profile. So raise `minimum` to 2.3.0 on both
platforms first, once both stores have it ([Raising them](#raising-them)). The blocking screen is drawn
above the page, so it shows where the page itself would crash. It reaches 2.1.0 and 2.2.0; 2.0.0 and
older have no version check and stay broken for those members.

**Not built.** An old build does not _show_ a new space, it hides it. Showing it would take the API
sending the space's name and address with its key, as it sends a notification's words; worth doing
when a space has to be visible in builds from before it.

## What it cannot do

- **Builds released before this change** (2.0.0 and earlier) have no version check and no unknown-route
  handling. They cannot be blocked, nudged or told to update by any of this. The first build that can is
  the one carrying this code (2.1.0 at the time of writing).
- What does reach them is the server half: `get-notifications` and the broadcast now send titles, texts
  and links, which their generic row already draws. A space notice shows in a 1.48.0 app now, though the
  page it links to (`/vegan`) still does not exist there.
- The server does not know which version a member runs. It cannot hold back a push or a notification
  from apps that cannot open it; that is separate work.
- An app offline at start is never blocked. Neither is one whose API call fails.

## Testing it

The check compares the installed binary's version with the API's thresholds, so there are two knobs:
pretend to be another version (browser only), or move the thresholds (any API you run).

### Moving the thresholds on a local API

`getAppVersions` applies environment variables over `APP_VERSIONS` (`withAppVersionOverrides`):

```
APP_MINIMUM_VERSION_ANDROID   APP_RECOMMENDED_VERSION_ANDROID   APP_LATEST_VERSION_ANDROID
APP_MINIMUM_VERSION_IOS       APP_RECOMMENDED_VERSION_IOS       APP_LATEST_VERSION_IOS
```

A value that is not a version is ignored. Set them in `.env.local` (which `yarn dev` loads before
`.env`) or in the shell that runs `yarn dev`, and restart the API. They are read on every request. On a
deployed API a variable that is set is simply the threshold for that platform; none is set today, and
none should be except to force one on purpose.

The response is cached for 60 seconds, by the WebView too, so after a change wait a minute before
resuming the app.

### In a desktop browser (development only)

`web/lib/app-update-simulation.ts` lets a browser pretend to be an installed app, under `next dev` only.
`process.env.NODE_ENV` is inlined at build time, so in `next build` (Vercel, and the static export inside
the store apps, which also sets `NEXT_PUBLIC_WEBVIEW`) the code returns before reading anything and
cannot change the version the check sees.

1. `yarn dev`, then open `http://localhost:3000/?simulateApp=android@2.0.0` (or `ios@...`). The choice is
   kept in localStorage; `?simulateApp=off` ends it.
2. **Nudge**: restart with `APP_RECOMMENDED_VERSION_ANDROID=2.1.0`. The card shows at the top; "Not now"
   hides it on every page and after a reload; raising the variable to `2.2.0` (restart, reload) shows it
   again.
3. **Block**: restart with `APP_MINIMUM_VERSION_ANDROID=2.1.0`. The page is replaced by "Update Compass to
   continue", signed in or out, on any address. Remove the variable, restart, wait a minute, then switch
   to another tab and back (the Capacitor web shim fires `resume` on `visibilitychange`): the app comes
   back.
4. **Update to see this**: a dev server has every page, so the only addresses that reach the not-found
   page are ones no version serves, and names the profile page does not find. Use the second kind with
   a simulated version from before the profile page (`/[username]` is listed as 1.1.0): open
   `/no-such-member?simulateApp=android@1.0.0`, which shows "Update Compass to see this". With
   `?simulateApp=android@2.0.0` the same address shows "Page not found", and `/impact/no-such-page`
   shows it at any version. In a browser the dev server itself answers the unknown address with the
   404 page, so this checks the wording, not `useUnknownNativeRoute`. The decision for a real new page
   (`/forum/12` in a 2.0.0 app) is covered by `web/tests/unit/known-routes.test.ts`.

The browser cannot show the back button, the store app, or the shell answering an unknown address with
the home page.

### A real Android build against a local API

In dev mode the app loads its web code from a dev server (`android/CLAUDE.md`, "Two run modes"), and
that code calls a **local** API: `BACKEND_DOMAIN` is `LOCAL_BACKEND_DOMAIN`
(`common/src/envs/constants.ts`), which is `10.0.2.2:8088` with `NEXT_PUBLIC_LOCAL_ANDROID=1` (the
emulator's alias for the host), `$NEXT_PUBLIC_DEV_LAN_IP:8088` with `NEXT_PUBLIC_WEBVIEW_DEV_PHONE=1` (a
phone on the LAN; it used to be a hard-coded `192.168.1.3` whatever the variable said), and
`localhost:8088` otherwise. These are read when `next dev` compiles, so they belong in the shell that
runs the web server; the page's own URL comes from `capacitor.config.ts` at sync time.

The shortest route needs no LAN address: build the app against `localhost` and let `adb reverse`
carry the device's ports 3000 and 8088 over USB. `scripts/app_update_dev.sh` (`yarn app-update-dev`)
does that, for an emulator or a phone:

```bash
adb devices                                     # the serial, e.g. emulator-5554
yarn app-update-dev install <serial>            # dev-mode sync, ./gradlew assembleDebug, install, adb reverse
yarn app-update-dev web                         # terminal 1: next dev on :3000
yarn app-update-dev api minimum                 # terminal 2: the API on :8088, minimum raised to 99.0.0
```

Open Compass on the device: the blocking screen. Stop the API and start it again with
`api recommended` (the nudge), `api latest` ("Update Compass to see this" for an unknown address) or
`api off` (normal), wait a minute for the cached response to expire, and bring the app back to the
foreground. `web` and `api` refuse to start if 3000 or 8088 is taken, so stop your own `yarn dev`
first. `install` refuses to replace an existing Compass install unless given `--replace`: the debug
build is signed with the debug key, so it has to uninstall a store install first, which wipes its data
and sign-in.

What to check:

1. `api off`: the app opens normally, no card, no block.
2. `api recommended`: the card shows; "Not now" hides it; it stays hidden across pages and after
   killing and reopening the app.
3. `api minimum`, cold start: the blocking screen, with the installed version under the button. Then:
   - `adb -s <serial> shell input keyevent KEYCODE_BACK` minimises the app, and reopening it shows the
     same screen;
   - Home, then reopening it, shows the same screen;
   - a deep link does not get past it (`am start` below with a known address);
   - "Update Compass" opens Play on the Compass listing.
4. With the app open and past the gate, restart the API with `api minimum`, wait a minute, put the app
   in the background and bring it back: the screen appears without a restart.
5. `api off` again, wait a minute, background and resume: the screen lifts.
6. `api latest`, then deep-link to addresses this build lacks (a debug build is not verified for App
   Links, so name the activity):
   ```bash
   adb -s <serial> shell am start -a android.intent.action.VIEW \
     -d "https://www.compassmeet.com/impact/no-such-page" -n com.compassconnections.app/.MainActivity
   adb -s <serial> shell am start -a android.intent.action.VIEW \
     -d "https://www.compassmeet.com/no-such-member" -n com.compassconnections.app/.MainActivity
   ```
   Both show "Update Compass to see this"; with `api off`, "Page not found".

Back to normal:

```bash
yarn app-update-dev restore <serial>            # adb reverse removed, shell synced back to the bundled export
adb -s <serial> uninstall com.compassconnections.app   # then install Compass from Play again
```

Notes from running it:

- The 60-second cache is real: a cold start within a minute of the last answer reuses it, and only
  the CORS preflight reaches the new API. Wait it out before judging a state change.
- Pointing the device's 8088 at a different API process while the app is open drops its websocket.
  Until 2026-12-08 `next dev` then showed "Websocket message ... timed out" in its error overlay;
  the subscription hook handles that now, so the switch should pass without one.
- The Play prompt in `MainActivity.onCreate` never appears on a sideloaded debug build, since Play
  has no update for an app it did not install. "Dismiss Play's prompt, then meet the block" cannot be
  exercised this way; it needs a build installed from a Play testing track that is behind a newer one.
- Dev mode does not exercise the shell's own fallback for an unknown address (Android answering it
  with `index.html`), since the page comes from `next dev`. That path needs the bundled export
  (`yarn build-sync-android`), which calls the deployed API, so only the not-found wording can be seen
  there unless the build's `versionName` is set below `latest` locally (do not commit that).

### iOS

The same steps apply with the `_IOS` variables, `NEXT_PUBLIC_LOCAL_IOS=1` (Simulator, which reaches
the host on `localhost`, so the API is `localhost:8088`) or `NEXT_PUBLIC_WEBVIEW_DEV_PHONE=1` with
`NEXT_PUBLIC_DEV_LAN_IP` (a phone; the API follows the same address). `yarn app-update-dev` is
Android-only (`adb`). There is no back button to check. Two limits:

- A dev-mode build has to be built and installed from Xcode, so it needs a Mac; the iOS shell is
  otherwise built in CI and installed through TestFlight, whose builds carry the static export and call
  the deployed API (`ios/README.md`). Without a Mac, check the web side with `?simulateApp=ios@...` in a
  browser and the rest on a TestFlight build.
- The Simulator has no App Store app: the store button opens the App Store page in Safari there. Only a
  phone shows it opening the App Store.

### What was run

On 2026-12-02, while building this:

- Unit tests: `common/tests/unit/app-version.test.ts`, `notification-fallback.test.ts`,
  `web/tests/unit/known-routes.test.ts`, `app-update-simulation.test.ts`,
  `backend/api/tests/unit/get-app-versions.unit.test.ts` and `get-notifications.unit.test.ts`, with
  `yarn typecheck` and lint on the touched files.
- A real API process on its own port with each override, answering `app-versions` with the raised
  thresholds.
- The browser simulation, in headless Chrome at 390x844 in both themes and as both platforms: the
  card, the blocking screen, "Update Compass to see this" for a deep and a single-segment address, and
  "Page not found" for an up-to-date app.
- Steps 1 to 6 above on an Android phone (Samsung, debug build 2.1.0, `adb reverse` to a dev server
  and four API processes, one per state): all passed. The Play prompt was not exercised (see above).
- Not run: the `yarn app-update-dev` script as a whole (the same commands were run by hand, on other
  ports), anything on iOS, the bundled export, and the generic notification row, which needs a
  signed-in member.
