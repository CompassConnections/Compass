# The APK outside Google Play

The Android app is also published as a plain APK on GitHub Releases, for phones without Google Play and for
people who would rather not use it. The same file is what [IzzyOnDroid](https://izzyondroid.org/) and
[Obtainium](https://github.com/ImranR98/Obtainium) read. The Play listing stays the main way to install.

Status (2026-12-05): **published and linked.** The first 2.1.0 file (`versionCode` 213) only ran when
Play had installed it ([The installer check](#the-installer-check)). 2.1.0 was built again as
`versionCode` 214 after the check was turned off, that file replaced it, and Martin installed and opened
it on his phone. `IS_ANDROID_APK_PUBLISHED` (`common/src/constants.ts`) is true, so `/download`, the
README, the FAQ and the update buttons of APK installs link to it. The listings are under
[Steps after the first release](#steps-after-the-first-release).

## The installer check

Installed from the release on a phone with Play (2026-12-05), the first 2.1.0 APK passed Play Protect's
scan, then opened on a screen saying "Get this app from Play", with no way past it.

That screen is not ours. It is **Play's automatic protection** (Play Console, Test and release, App
integrity, Automatic protection, "Installer checks"): when it is on, Play adds an installer check to every
APK it generates from our bundle, the universal one included. In that file it showed as the application
class `com.pairip.application.Application`, the activity `com.pairip.licensecheck.LicenseActivity` and the
permission `com.android.vending.CHECK_LICENSE`, none of which are in our manifest or our dependencies. A
Play install passes the check without anyone seeing it, which is why it went unnoticed.

What it took, and what holds from now on:

- **Installer checks are off** in Play Console ("0 of 1 service active", 2026-12-05) and have to stay
  off. They protect against modified copies being passed around, which matters little for an open-source
  app whose data is all behind the API.
- **The setting applies to bundles uploaded after the change.** Asked again for 213 once the checks were
  off, Play served the same file, check included. A bundle uploaded afterwards (214) comes without it.
- **`cd-android-apk.yml` refuses to attach an APK whose manifest names `com.pairip`**, so a release made
  with the checks back on ends with a failed APK job and no file, not with a file that cannot be opened.
  By hand: `aapt2 dump xmltree compass.apk --file AndroidManifest.xml | grep pairip` must print nothing.

If Play ever keeps adding the check with the setting off, the Play API route is dead and the
[fallback](#which-signature-and-why) (our own build, signed with the upload key) is the only way, with its
three costs.

## Rebuilding a released version

What was done for 2.1.0, for the day a released APK has to be replaced again. `main` has moved on to the
next version by then, so the build comes from a branch:

1. Reserve the next `versionCode` on `main` by hand, in a commit whose message carries `[skip ci]`: a push
   that raises `versionCode` uploads a bundle of the open version under that number, and the rebuild
   needs it. The next `yarn bump:build` then continues after it.
2. Make a branch at the release tag with that `versionCode` in `android/app/build.gradle` (for 2.1.0:
   `release-2.1.0-android`, 214; that branch also sets `IS_ANDROID_APK_PUBLISHED` to true for its own
   build, so its update buttons lead to the APK).
3. `gh workflow run cd-android.yml --ref <branch>` builds and uploads the bundle to Play's internal track.
4. `gh workflow run cd-android-apk.yml -f tag=<version> -f version_code=<code>` takes that bundle's APK
   and replaces the release's file. It accepts only a later `versionCode` than the one at the tag, and the
   APK still has to identify as the tag's `versionName`.

The Play build of that version and the APK then differ in `versionCode` (213 and 214 for 2.1.0) unless
the rebuilt bundle is the one promoted to production. Promote the rebuilt one: same code, and a Play
install and an APK install are then the same build.

## The file in 2.1.0, as checked

From the workflow log and from `apksigner verify --verbose --print-certs` and `aapt2 dump` run on the
downloaded asset (2026-12-05), first on 213, then on 214, which is the file on the release now
(SHA-256 of the file `b5090f1cceaa35576326e58724ebb6c655b3cf8d01c2505b3785e853d3c09989`):

- No `com.pairip` class or activity in the manifest or the dex files, and no `CHECK_LICENSE` permission.
- Package `com.compassconnections.app`, `versionCode` 214, `versionName` 2.1.0, target SDK 36, all four
  ABIs (`arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`), 13,693,624 bytes.
- Signed with APK Signature Scheme v2 and v3, one signer. No v1 (JAR) signature, which only Android 6 and
  earlier need; `minSdkVersion` is 24.
- **Signing certificate SHA-256**
  `9d88966681e9c5825e966cb7c4a00caa261b0a04f87d9df24dc43e0299a342df`, DN
  `CN=Android, OU=Android, O=Google Inc.`: a key Google generated, and the third fingerprint of
  `web/public/.well-known/assetlinks.json`. So it is Play's app signing key, the one a Play install
  carries, and the app links already trust it. Obtainium and IzzyOnDroid pin this certificate: it must
  be the same on every later release (the workflow prints it).
- A source stamp from Play (`com.android.stamp.source`, `STAMP_TYPE_STANDALONE_APK`, its own Google
  certificate): part of the metadata Play adds, harmless, and one more reason the file cannot be
  reproduced.
- Not debuggable, not test-only, no `AD_ID` permission, and no `FirebaseAnalytics` or
  `play-services-measurement` classes in the dex files.
- `releases/latest/download/compass.apk` redirects to the 2.1.0 asset.

## What gets published

- **One file per released version**, `compass.apk`, attached to the GitHub release of that version.
- **One stable link** to the newest one:
  `https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk`
  (`ANDROID_APK_URL`). GitHub redirects `latest/download/<name>` to the asset of the newest release.
- **Released versions only.** `main` carries the next, unreleased version between releases, and the
  `yarn bump:build` dev builds go to Play's internal track ([releases.md](releases.md)). None of them become
  an APK: the job runs only after `scripts/release.sh` has created a release from a `CHANGELOG.md` entry.
  Otherwise Obtainium and IzzyOnDroid would install builds that were never released.

## How a release produces it

1. The `## <version>` entry lands on `main`. `cd.yml` runs `scripts/release.sh`, which tags the version and
   creates the GitHub release (unchanged).
2. When a release was created, `cd.yml` calls `cd-android-apk.yml` with the tag, beside the Mastodon and
   Discord announcements. It is its own job, so a failure here leaves the release and the announcements
   alone.
3. `cd-android-apk.yml` reads `versionCode` and `versionName` from `android/app/build.gradle` as it is
   at the tag (`git show`, without checking the tag out, so a retry for a tag older than the workflow
   still finds the script). A `versionName` that is not the tag stops it.
4. `scripts/play-universal-apk.mjs` asks the Play Developer API for the universal APK that Play generated
   from the bundle with that `versionCode`, and downloads it. When the release push also raised
   `versionCode`, `cd-android.yml` is still building and uploading that bundle, so the script asks again
   every minute for up to 90 minutes. A bundle uploaded by an earlier push is there at once.
5. The job checks the file with `aapt2` (package name, `versionCode` and `versionName` must match), prints
   the signing certificate with `apksigner`, warns above 30 MB, and attaches it to the release as
   `compass.apk` (`gh release upload --clobber`).

To retry a release whose APK step failed (the bundle never reached Play, a permission error):
`gh workflow run cd-android-apk.yml -f tag=<version>` after fixing the cause. Between the release being
created and the APK being attached (usually minutes, up to the 90-minute wait), the latest release has no
APK: the stable link answers 404 and Obtainium falls back to the previous release.

The API calls, from the [reference](https://developers.google.com/android-publisher/api-ref/rest/v3/generatedapks):

```
GET https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{packageName}/generatedApks/{versionCode}
GET https://androidpublisher.googleapis.com/download/androidpublisher/v3/applications/{packageName}/generatedApks/{versionCode}/downloads/{downloadId}:download?alt=media
```

The first returns, per signing key, a `generatedUniversalApk.downloadId`; the second downloads it (the
`/download` prefix and `alt=media` come from `useMediaDownloadService` in the API's discovery document).
Scope `https://www.googleapis.com/auth/androidpublisher`, the same service account as the Play upload
(`PLAY_SERVICE_ACCOUNT_JSON`). The script signs the service account's token request itself, with no
dependency. If Play ever returns universal APKs for more than one signing key, it stops and asks for
`PLAY_APP_SIGNING_CERT_SHA256` rather than pick one.

## Which signature, and why

The APK is **Play's universal APK, signed with Play's app signing key**, not a build signed with our upload
key.

Play re-signs every bundle we upload with the app signing key it holds (Play App Signing). An APK signed
with our upload key would therefore:

- not install over a Play install, nor Play's update over it (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`):
  switching between the two would mean uninstalling, which loses the app's data;
- need its own SHA-1 and SHA-256 registered in Firebase for native Google sign-in to work
  (`Account reauth failed [16]` otherwise, [android/README.md](../android/README.md));
- need a second build in CI.

Play's universal APK has none of these problems: it is the same signature as a Play install, so the two
update over each other, and Google sign-in already knows the certificate. The costs:

- **It cannot be reproduced.** Play adds its own metadata when it generates APKs, so a build from source
  never matches the published file byte for byte. IzzyOnDroid lists apps without reproducible builds, but
  ours could never earn its "reproducible" mark.
- **The signing key is Google's.** IzzyOnDroid's policy asks for APKs "signed by its developer(s) using a
  release key". Play App Signing holds the key on our behalf; whether that satisfies them is their call.
- **It depends on the Play API.** If Play stops offering the universal APK, or the service account loses
  access, the job fails and no APK is published until it is fixed.

If the API route cannot work (see [What is unverified](#what-is-unverified)), the fallback is to build in
`cd-android-apk.yml` with `./gradlew assembleRelease` and the upload keystore that `cd-android.yml` already
injects, and accept the three consequences listed above. Register that APK's SHA-1 and SHA-256 in Firebase
(Project settings, Android app) before linking it.

## How the update buttons pick a target

The update nudge, the "Update Compass to continue" screen and "Update Compass to see this"
([app-updates.md](app-updates.md)) all take their link from `appStoreUrl` in `web/hooks/use-app-update.ts`:

- iOS: the App Store, as before.
- Android: `AndroidBridge.installerPackage()` (`MainActivity.java`) returns the package that installed the
  app: `getInstallSourceInfo(...).getInstallingPackageName()` on Android 11 and later,
  `getInstallerPackageName(...)` before. Anything other than `com.android.vending` (Play), such as a
  browser's or file manager's package installer, `org.fdroid.fdroid`, an IzzyOnDroid client or
  `dev.imranr.obtainium`, sends the button to `ANDROID_APK_URL`.
- Everything uncertain stays on Play, as before this change: a store build without the bridge method (all
  of them before this release), an empty answer (an `adb install`, or Android could not say), a bridge
  that throws, and any Android app while `IS_ANDROID_APK_PUBLISHED` is false.

Members who installed through IzzyOnDroid or Obtainium normally update there; the button is the way out
for someone who installed the APK by hand. Play's own in-app update prompt (`checkForUpdates` in
`MainActivity`) does nothing on an APK install: Play has no update for an app it did not install, and the
failure is only logged.

## On a phone without Google Play services

The APK installs and runs on any Android 7.0 or later (`minSdkVersion 24`). Without Google Play services:

- **Push notifications do not arrive.** They go through Firebase Cloud Messaging, which needs Play
  services (microG may provide it; untested). Email notifications and the in-app notification list work.
- **Signing in with Google does not work**: the native sign-in (`@capgo/capacitor-social-login`) uses
  Play services. Email and password work; someone who signed up with Google can set a password through
  the reset email.
- **The store review card** never shows (it needs the Play review API).
- Everything else is the web app in the WebView, which needs nothing from Google.

## What the APK still carries

Since step 1 of [fdroid.md](fdroid.md) (2026-12-03), `firebase-analytics`, `firebase-auth` and
`play-services-auth` are no longer declared by the app, and nothing pulls in `firebase-analytics` or
`play-services-measurement` any more (`./gradlew app:dependencies --configuration releaseRuntimeClasspath`).
What remains from Google:

- `firebase-messaging` (FCM), declared by the app for `CompassMessagingService` and by
  `@capacitor/push-notifications`. It brings `firebase-measurement-connector`, an interface with no
  analytics code (`com.google.firebase.analytics.connector.*`). Exodus's "Google Firebase Analytics"
  signature (`com.google.firebase.analytics.FirebaseAnalytics`, `com.google.android.gms.measurement.`)
  does not match it, but another scanner might.
- `play-services-auth`, `credentials-play-services-auth` and `googleid`, from
  `@capgo/capacitor-social-login`, for native Google sign-in.
- `com.google.android.play:review` from `@capacitor-community/in-app-review`, and `app-update` declared by
  the app.

In the web bundle: Sentry error reporting is on by default (`web/instrumentation-client.ts`); PostHog
analytics waits for consent (`web/lib/consent.ts`).

## Listing it

### IzzyOnDroid

Requirements, from the [App Inclusion Policy](https://izzyondroid.org/docs/general/AppInclusionPolicy/)
and the [inclusion request template](https://codeberg.org/IzzyOnDroid/repodata/issues/new) (read
2026-12-03), against our state:

| Requirement                                                                                                                                         | Our state                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Free licence (OSI or FSF approved)                                                                                                                  | Met: AGPL-3.0, with MIT parts                                                                                                                                                  |
| Source openly accessible (GitHub accepted)                                                                                                          | Met                                                                                                                                                                            |
| APK on the project's GitHub releases, tags matching a version                                                                                       | Met once the first release carries `compass.apk`. Tags are the `versionName` (`2.1.0`)                                                                                         |
| Signed with a release key, not debuggable, not test-only                                                                                            | Play's release key (see [above](#which-signature-and-why)); release builds are neither debuggable nor test-only                                                                |
| About 30 MB per APK                                                                                                                                 | Last local release build 17 MB; the job warns above 30 MB                                                                                                                      |
| Fastlane metadata in the repo (short and full description, icon, screenshots)                                                                       | **Partly met** (2026-12-05): the text is in `fastlane/metadata/android/` (en-US, fr-FR, de-DE). The icon and the screenshots are not: images stay out of this repository       |
| No trackers (ads, analytics); proprietary parts only if essential                                                                                   | Firebase Analytics removed. FCM and Google sign-in libraries remain; Sentry runs by default and PostHog after consent in the web bundle. Their call                            |
| Not "a website in a webview that adds little over a bookmark"                                                                                       | The app ships the whole web export in the APK and adds push, its own notification rendering and file saving, but it is a WebView shell. Their call                             |
| AI policy: they are "strongly opposed to apps which are fully or in part created by generative AI tools", and the request asks how much AI was used | **Likely blocker.** Much of the code is written with Claude (commits carry `Co-Authored-By: Claude`). The request has to say so; hiding it is grounds for rejection on its own |

**On hold (2026-12-05).** Martin stopped the preparation of the request the day the Fastlane text went
in. Release 2.1.0 carries `compass.apk`; what a request would still need is the images (below), the
answer to the AI question, and sending it from his Codeberg account.

**The Fastlane folder.** `fastlane/metadata/android/<locale>/` holds `title.txt`, `short_description.txt`
and `full_description.txt` for en-US, fr-FR and de-DE, and the release notes as
`changelogs/<versionCode>.txt` in English and French. None of the text is typed there:
`node scripts/fastlane-metadata.mjs` copies it from the listing the stores use
([app-store-listing.md](app-store-listing.md) and its two JSON files); `--check` fails when the text has
drifted, and `--notes` writes the release notes from the store notes block of the version's
`CHANGELOG.md` entry ([releases.md](releases.md)).

**No images in it.** Fastlane would hold the icon, the feature graphic and the phone screenshots under
`en-US/images/`, and IzzyOnDroid reads them from there. They are left out on purpose: images are not
committed to this repository (the Play set is in the `CompassConnections/assets` repository,
`assets/store/play/`), and the eight screenshots weigh 2.2 MB. Whether IzzyOnDroid accepts a listing
without them, or screenshots from another repository, is not known.

The request is an issue on <https://codeberg.org/IzzyOnDroid/repodata/issues/new>, template "App Inclusion
Request", title `[AppRequest] Compass`. Ready to paste, field by field:

- **Guidelines**: tick "I am the developer of the app" and "not already listed" (check the
  [repo browser](https://apt.izzysoft.de/fdroid/) and the tracker first); tick the policy and Fastlane boxes
  only once they are true.
- **Link to the source code**: `https://github.com/CompassConnections/Compass`
- **Link to app in another app store**:
  `https://play.google.com/store/apps/details?id=com.compassconnections.app`
- **License used**: `AGPL-3.0-only, MIT` (AGPL-3.0 for Compass; MIT for the code from manifold.love, see
  `NOTICE`)
- **Categories**: Social Network
- **Summary**: `Find a partner and close friends who say what they want: a free directory of long written profiles, with no ads and no investors.`
- **Description**:

  ```
  Compass is a free, open-source directory of long written profiles for finding a life partner and close
  friends. Members write at length about who they are and what has to match, search the profiles
  themselves, and a first message has to be a paragraph about what the other person wrote.

  The Android app wraps the same web app as compassmeet.com: the whole web export is bundled in the APK,
  and the app adds push notifications and saving files. The account, profiles and messages are the same
  on the web, Android and iPhone.

  Accounts and media use Firebase (Google); the data is in Postgres (Supabase). Push notifications use
  Firebase Cloud Messaging and native Google sign-in uses Google Play services; without Play services the
  app works with email sign-in and without push.
  ```

- **Build instructions**:

  ```
  The published APK is the universal APK Google Play generates from our signed bundle, so it carries
  Play's app signing key and cannot be reproduced byte for byte. To build from source:

  yarn install --frozen-lockfile
  yarn build-sync-android     # web export into android/app/src/main/assets, then cap sync
  cd android && ./gradlew assembleRelease

  The web build reads NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_SUPABASE_KEY and MEDIA_SOURCE_BASE_URL
  (public values, shipped in the bundle), and push needs android/app/google-services.json.
  ```

- **AI Tools Usage**: answer truthfully. The tool is Claude (Claude Code); the level is for Martin to state.
- **Further Notices**:

  ```
  Releases: one APK per released version, attached to the GitHub release as compass.apk by
  .github/workflows/cd-android-apk.yml. Unreleased dev builds are never published.
  Signing certificate SHA-256: 9d88966681e9c5825e966cb7c4a00caa261b0a04f87d9df24dc43e0299a342df
  (Play's app signing key).
  Remaining non-free parts: FCM, Google sign-in (play-services-auth, googleid), Play review and in-app
  update libraries. The web bundle reports errors to Sentry by default; PostHog analytics only after
  consent.
  ```

### Obtainium

Obtainium installs from the GitHub release directly; anyone can add the repository URL by hand today. The
crowdsourced list at [apps.obtainium.imranr.dev](https://apps.obtainium.imranr.dev/) is a pull request to
[ImranR98/apps.obtainium.imranr.dev](https://github.com/ImranR98/apps.obtainium.imranr.dev). Its rules
(`APP_CRITERIA.md`, `CONTRIBUTING.md`, read 2026-12-03): an official source, at least 35 stars (we have
46), a project at least 4 months old (created 2025-07-28), source updated in the last 12 months, and
default settings unless something needs changing. A GitHub release without an `.apk` asset cannot install
anything, so open the pull request only after the first release with `compass.apk`.

With the default GitHub settings and one APK per release, the config is a "simple" one, in
`public/data/apps/simple/com.compassconnections.app.json` (LF, final newline, no trailing whitespace;
the files there use a four-space indent):

```json
{
  "config": {
    "id": "com.compassconnections.app",
    "url": "https://github.com/CompassConnections/Compass",
    "author": "CompassConnections",
    "name": "Compass"
  },
  "icon": "https://www.compassmeet.com/icons/icon-512x512.png",
  "categories": ["community_clients"],
  "description": {
    "en": "A free, open-source directory of long written profiles for finding a life partner and close friends."
  }
}
```

`categories` must be keys of `public/data/categories.json` in that repo; `community_clients` is the
nearest ("other" also exists). `icon` must be `null` or a direct `https` link returning an image; the one
above answered `200 image/png` on 2026-12-03. Their validator (`npm run validate`) checks it.

### APKPure

[APKPure](https://apkpure.com/) is an independent Android store that hosts APK files itself. Unlike
IzzyOnDroid and Obtainium, it does not read the GitHub release: a developer uploads each version by hand
in the [Developer Console](https://developer.apkpure.com/). Compass is not listed there (2026-12-09: a
search for the package name finds nothing), so it is a new submission and not a claim.

**Not done, on hold (2026-12-09).** Martin decided not to submit while a new release would need a manual
step: nothing below has been entered, and no account exists. The hold ends when a version can reach
APKPure with no one uploading it, which means an upload API that `cd-android-apk.yml` can call, or
APKPure taking each version from Play or the GitHub release by itself. Neither is documented on the
pages read. What follows is what was found and prepared, for that day.

Requirements, from the [developer page](https://apkpure.com/developer.html), the console's landing page,
[Submit APK](https://apkpure.com/submit-apk) and their
[how-to](https://apkpure.com/howto/how-to-create-apkpure-developer-console-account-for-free) (read
2026-12-09), against our state:

| Requirement                                                                            | Our state                                                                                                      |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| An APKPure account, then a developer profile: name, email, website, optional bio       | **Not created (on hold).** Free; no identity or company document is asked for on the pages read                |
| App name and package name                                                              | `Compass: Partner & Friends`, `com.compassconnections.app`                                                     |
| Icon, description, screenshots, category                                               | Met: the Play listing's text and images (below)                                                                |
| An APK or XAPK of 2 GB at most (no bundle)                                             | Met: `compass.apk` of the release, 13.7 MB for 2.1.0                                                           |
| A higher `versionCode` for each update, so that existing users receive it              | Met: every release has its own                                                                                 |
| Manual review: free of malware, and within their content guidelines                    | Their call. 24 to 48 hours by the how-to; the developer page says to recheck a submission after 3 working days |
| To claim an app already listed: a code sent to the developer email of the Play listing | Does not apply while Compass is not listed. Register with that email anyway, which keeps the claim route open  |

Not found on those pages: the content guidelines themselves (the developer page refers to a sample that
is not there), so any rule for dating apps is unknown, and what the console's forms ask beyond the fields
above (a privacy policy link, a content rating), since they are behind the sign-in.
`developer@apkpure.com` answers questions about submissions.

**The file is the release's `compass.apk`, unchanged**, so it carries Play's app signing key
([above](#which-signature-and-why)): an APKPure install updates over a Play install and the reverse, and
APKPure's own signature check sees the certificate of the Play build. Never upload a local build, which
would be signed with another key. An install made by the APKPure app has an installer other than
`com.android.vending`, so its update buttons lead to the GitHub APK
([above](#how-the-update-buttons-pick-a-target)), which installs over it.

Ready to enter, field by field:

- **Developer name**: the one on the Play listing.
- **Email**: the developer email of the Play listing.
- **Website**: `https://compassmeet.com`
- **Bio**:

  ```
  Compass is a free, open-source directory of long written profiles for finding a life partner and close
  friends. It is built by volunteers, has no ads and no investors, and its code and accounts are public.
  ```

- **App name**: `fastlane/metadata/android/en-US/title.txt`
- **Package name**: `com.compassconnections.app`
- **Category**: the one of the Play listing.
- **Short description**: `fastlane/metadata/android/en-US/short_description.txt`
- **Description**: `fastlane/metadata/android/en-US/full_description.txt`, whole. The `fr-FR` and `de-DE`
  folders hold the French and German text, if the console takes other languages.
- **What's new**: `fastlane/metadata/android/en-US/changelogs/<versionCode>.txt` (`214.txt` for 2.1.0).
- **Icon**: `web/public/icons/icon-512x512.png`. The console also reads one from the APK.
- **Screenshots**: the eight Play screenshots (1080 x 1920) of the `CompassConnections/assets`
  repository, `assets/store/play/01-profile.png` to `08-open.png`, in that order; `feature-graphic.png`
  (1024 x 500) in the same folder if a banner is asked for.
- **File**: <https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk>, or
  `gh release download <version> --pattern compass.apk`.
- **Privacy policy**, if asked: `https://compassmeet.com/privacy`. **Support**: `https://compassmeet.com/help`.

**Each release after that is a manual step, which is why this is on hold**: once the "Attach Android
APK" job has run, in the console, the app, _Manage versions_, upload the new `compass.apk`, paste that
version's notes, submit for review. No upload API is documented, so it cannot be added to
`cd-android-apk.yml`. A skipped upload would leave APKPure one version behind, with the app's own update
button still leading members to the latest APK.

## Steps after the first release

Steps 1 to 4 are done (2.1.0, 2026-12-05). Step 3 is where the first 2.1.0 file failed
([The installer check](#the-installer-check)); it passed with the rebuilt file.

1. **Before the next release, check the API route by hand.** (Not needed any more: the release itself
   showed that the route works.) With the Play service account's key file,
   run `PLAY_SERVICE_ACCOUNT_JSON="$(cat key.json)" node scripts/play-universal-apk.mjs <versionCode> /tmp/compass.apk`
   for a `versionCode` already on the internal track. It only reads. It shows whether the service account
   may call `generatedApks` and whether Play makes a universal APK for an internal-track bundle. Compare
   the printed certificate SHA-256 with Play Console, Test and release, App integrity, App signing key
   certificate. If it fails on permissions, give the service account access in Play Console, Users and
   permissions; if it cannot work at all, switch to the [fallback](#which-signature-and-why) before
   releasing.
2. **Release as usual** (`CHANGELOG.md` entry). Watch the "Attach Android APK" job of the "GitHub Release"
   workflow; retry with `gh workflow run cd-android-apk.yml -f tag=<version>` if needed.
3. **Install the APK** from the release on a phone with Play (it should update over a Play install, and
   Google sign-in and push should work) and, if one is at hand, on one without Play services.
4. **Set `IS_ANDROID_APK_PUBLISHED` to true** in `common/src/constants.ts` and merge: `/download` then
   shows the APK line under the Play badge, and the update buttons of APK installs point to it in every
   build made after the change. In the same commit, add the link to the README and the FAQ
   ([below](#readme-and-faq-text)): they are plain Markdown and cannot read the constant, so they wait
   for the file to exist rather than link to a 404.
5. **Obtainium**: the pull request with the config above is open since 2026-12-05,
   [ImranR98/apps.obtainium.imranr.dev#2075](https://github.com/ImranR98/apps.obtainium.imranr.dev/pull/2075).
6. **IzzyOnDroid**: on hold. The Fastlane text is in; the images, the AI disclosure (see the table) and
   the request itself are not done.
7. **APKPure**: not done, on hold since 2026-12-09 ([above](#apkpure)). The listing is prepared, but
   every release would need an upload by hand in their console; it waits until none is needed.

Attaching an APK to the existing `2.0.0` release (`gh workflow run cd-android-apk.yml -f tag=2.0.0`)
would also work, without waiting for a release, but that build (`versionCode` 201) still contains
`firebase-analytics`. Fine for Obtainium; not what IzzyOnDroid should see first.

## README and FAQ text

Held back until step 4 above. In `README.md`, the Android link of the first line of links becomes:

```markdown
[Android](https://play.google.com/store/apps/details?id=com.compassconnections.app)
([APK](https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk)) ·
```

In the FAQ, under "What platforms does Compass run on?", after the paragraph that ends with the link to
the download page. `web/public/md/faq.md`:

```markdown
On an Android phone without Google Play, install [the APK](https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk) from our GitHub releases instead. Push
notifications and signing in with Google need Google Play services; signing in with email works without them.
```

`web/public/md/fr/faq.md`:

```markdown
Sur un téléphone Android sans Google Play, installez plutôt [l’APK](https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk) publié sur GitHub. Les
notifications push et la connexion avec Google nécessitent les services Google Play ; la connexion par e-mail fonctionne
sans eux.
```

`web/public/md/de/faq.md`:

```markdown
Auf einem Android-Telefon ohne Google Play installierst du stattdessen [die APK](https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk) aus unseren
GitHub-Releases. Push-Benachrichtigungen und die Anmeldung mit Google brauchen die Google-Play-Dienste; die Anmeldung per
E-Mail funktioniert auch ohne sie.
```

## What is unverified

Settled by the 2.1.0 release: the workflow runs, the upload service account may call `generatedApks`
with the permissions it already had, and Play generates a universal APK for a bundle that is only on the
internal track (213 was uploaded by the release push itself and attached minutes later).

Still open:

- Settled since: the rebuilt file (214) installs and opens on a phone with Play (Martin, 2026-12-05).
- That the APK installs over a Play install and the reverse: true by signature (the certificate is the
  one in `assetlinks.json`), not tried on a phone.
- Google sign-in and push on an APK install, and the app on a phone without Google Play services.
- That `installerPackage()` answers something other than `com.android.vending` for an install from a
  browser or from Obtainium, so that the update buttons go to the APK.
