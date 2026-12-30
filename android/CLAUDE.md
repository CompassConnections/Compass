# android

Capacitor wrapper that loads the Next.js build into an Android WebView. Java/Kotlin shell; the actual app
is the `web` build, synced in via `npx cap sync android`.

See [README.md](README.md) for the full build, signing, Firebase and Play Store flow.
Cross-package context is in the [root CLAUDE.md](../CLAUDE.md).

## What's here vs not here

- Native scaffolding (`app/`, `gradle/`, `build.gradle`, `AndroidManifest.xml`, signing keystore).
- The web bundle lives in `/web` — to refresh it in the APK, build the web view and sync:
  ```bash
  yarn build-web-view           # builds web for Android
  npx cap sync android          # copies into android/app/src/main/assets
  ```

## Two run modes

- **Local-asset mode (default)**: app ships with the synced web build and loads it from `assets/`. Fast,
  offline, App-Store-compliant. Use for releases.
- **Remote / dev mode**: app loads from `http://10.0.2.2:3000` (emulator) or your LAN IP (physical device)
  so changes to `/web` show up instantly. Enable with:
  ```bash
  export NEXT_PUBLIC_LOCAL_ANDROID=1
  export NEXT_PUBLIC_WEBVIEW_DEV_PHONE=1     # only when targeting a physical device
  yarn dev                                   # or `yarn prod`
  ```

## Common tasks

```bash
./gradlew clean
./gradlew assembleDebug                          # → app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease                        # signed release (needs keystore set up)
npx cap open android                             # open in Android Studio
```

Logs:

```bash
adb logcat | grep -E 'CompassApp|com.compassconnections.app|Capacitor'
# WebView console → chrome://inspect/#devices
```

## Launch screen

Navy (`#001026`) from edge to edge with the compass mark in cream, the same in light and dark mode:
`AppTheme.NoActionBarLaunch` in `res/values/styles.xml` (and `values-v33`), the mark in
`res/drawable/splash_mark.xml`. The web page opens with a copy of that screen. While the app loads the heart beats,
slowly and gently. When it is ready
the mark shrinks away into the screen together with a last beat, and the plain screen splits open down the middle
(`web/lib/native-splash.ts`): all of that motion is the web page's. `MainActivity.holdLaunchScreen` makes the handover: the system's screen
stays until the page says its copy is drawn (3 s at most), and the window behind the transparent WebView
shows the same picture until the page says it has opened (12 s at most). The page opens when its
loading mark has gone (for a member, on the grid's grey placeholders), and after 8 s whatever is there. The mark's shapes, scale and
offset are the same in `splash_mark.xml` and in `native-splash.ts`, and
`web/tests/unit/native-splash.test.ts` fails when they differ. The `splash.png` drawables that
`capacitor-assets` generates are no longer used.

## Releases

Push to `main` with a bumped `versionCode` in `app/build.gradle` triggers
[`.github/workflows/cd-android.yml`](../.github/workflows/cd-android.yml), which builds the signed AAB and
uploads to Play Console. `gh workflow run cd-android.yml` (or "Run workflow" in the Actions tab) runs it
on `main` without the version check, to retry a failed upload. Manual release: build a signed AAB in
Android Studio and upload yourself. See [README.md](README.md) for keystore + Play API setup.

A released version (a `CHANGELOG.md` entry, not a `versionCode` bump) also gets Play's universal APK attached
to its GitHub release as `compass.apk`, for IzzyOnDroid and Obtainium: see
[`../docs/apk-distribution.md`](../docs/apk-distribution.md).

## Live updates (removed)

Capawesome live updates were disabled in early 2026 (free plan capped at 100 MAU) and **removed entirely in
August 2026** — the plugin, `capawesome.json`, `scripts/android_live_update.sh` and the GitHub Action are
all gone. Web changes ship via the normal Play Store / App Store release.

Removed rather than left dormant because the dependency was still being synced into both native shells,
including the new iOS one, where a remote-bundle mechanism is an extra thing to justify under App Review.
Re-enabling means re-adding `@capawesome/capacitor-live-update` to `web/package.json`, the `LiveUpdate`
block and `includePlugins` entry in `capacitor.config.ts`, and restoring the deleted files from git
history.

## Caveats

- App package name is `com.compassconnections.app` — must match Firebase Android-app config and signing
  cert's SHA-1/SHA-256.
- After installing a new signing key you'll see `INSTALL_FAILED_UPDATE_INCOMPATIBLE` until the previous APK
  is uninstalled.
- Don't commit `local.properties`, the keystore, or `google-services.json` changes unintentionally.
