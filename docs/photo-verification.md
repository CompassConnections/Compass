# Photo verification

**Status: built on 2026-12-20, switched off until the provider's two secrets are set (§7).** Nothing of it
has run against the provider yet: §7 lists what was tested and what was not. It is §3.1 of
[`bad-actors.md`](bad-actors.md): a member shows, with a live selfie, that the photos on their profile are
of them.

What Martin decided (2026-12-20):

- A provider does the check. Fewer than 100 a month are expected; free if possible, and the provider must
  not train on what it is sent.
- Any member can verify their photos when they choose.
- **Only a moderator can require it.** Nothing decides on its own, at signup or later, that an account
  must verify.
- A member can ask that only members with a verified photo write to them first, **and must be verified to
  ask it**.
- A filter in the advanced filters.
- The mark means that the photo was verified, and nothing else about the profile.
- **The mark is kept per photo, not for the profile,** so that a member does not take a new selfie for
  putting another photo first (§4). Only the main photo is compared, and a photo made the main one later.
- A member for whom the check fails is told that it is new and may be wrong, and how to reach us.

## 1. What the mark says

> **Verified photo.** The person in this photo took a live selfie, and it matched. Nothing else on this
> profile was checked.

- **It sits on each photo that matched, not beside the name** (`VerifiedPhotoMark`). On the main photo of
  a profile it is written out, "Verified photo"; on the other photos and on the cards of the search it is
  the icon alone, with the same sentence on hover and for screen readers. A mark beside a name reads as a
  mark on the person, and that place already holds the Impact space's "Verified" badge, which is about a
  claim on work or giving ([`spaces.md`](spaces.md) §5.2).
- **It is always "Verified photo" or "Main photo verified",** never "Verified" alone, "Verified member" or
  "Verified profile". The filter, the switch, the notices and the settings keep to those words.
- **A profile is "verified" for the filter, the switch and the hold when its main photo is.** That is
  `profiles.main_photo_verified_at`, which the database derives (§6).
- `/verify-photo` ends, in every state, with "What the mark says", which links to
  `/safety#checking-that-someone-is-who-they-say-they-are`. `/safety` says the same in two places, and
  that a profile without the mark is not suspect.

## 2. The provider

| Provider                      | Price at 100 a month                                         | Training on the data                                 | Fit                                                                                    |
| ----------------------------- | ------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Didit** (recommended)       | free up to 10 USD a month: 40 to 100 verifications           | says no, in its privacy policy and biometric policy  | hosted page for the selfie, a 1:1 face match API that takes our own reference photo    |
| Amazon Rekognition (fallback) | about 2 USD: 0.015 a liveness check, 0.001 a face comparison | yes unless opted out, by an AWS Organizations policy | no hosted page: the camera runs in our own page, which the Android shell cannot do yet |
| Azure Face                    | about 2 USD                                                  | not established                                      | liveness is gated behind an application form; not worth it at this size                |
| A moderator comparing by hand | free                                                         | none                                                 | ruled out: a provider was asked for                                                    |

Figures are from the providers' own pages in December 2026 (sources at the end) and are theirs to change.

**Which plan.** Didit's free plan is a credit of 10 USD a month, spent on any check and lost at the end
of the month. It replaced "500 free checks a month" on 1 November 2026, the figure this plan was first
drawn up with. The credit goes to an organisation that signed up in the console with a work address,
which is why the account is on `admin@compassmeet.com`; "Settings, Billing and plan" says whether it
has it. What a verification costs (the console and their price list, December 2026):

- the selfie check, liveness and face match with the main photo: 0.10 USD a session;
- each other photo compared: 0.05 USD.

Only the main photo is compared (`MAX_OTHER_PHOTOS_PER_RUN` is 0), so a member costs 0.10 USD whatever
the number of their photos, and 0.05 USD more each time they put first a photo that was never compared:
the credit covers about 100 verifications a month. Past it, checks stop unless the account is topped up
(50 USD at least). The first check on production, on 2026-12-20, compared all six photos of a profile and
cost 0.35 USD, which would have left 28 such members a month; the main photo is what the filter, the
switch and the hold read, so the others were dropped. Raising `MAX_OTHER_PHOTOS_PER_RUN` brings them
back, that many at the selfie check and that many more at each save that sends the photos.

**How it stops a photo or a video held up to the camera.** The workflow's liveness step has three modes:
passive (one frame), a 3D action (turn the head) and flashing colours read back from the face. On the web
their signals against an injected camera feed are "evidence, not proof", in their own words. The workflow
uses the 3D action or the flashing mode, not the passive one.

**Nothing identifying is sent.** The session's `vendor_data` is a random id, the photos go as bytes with
no file name, and there is no name, email address or account id in any call.

The code talks to the provider through one small interface (§6), so moving to Rekognition later is one
file.

## 3. What a member does

**By choice.** From Settings ("First messages from verified photos only", which carries "Verify my photos"
while the member is not verified), from the line under the photos of the profile form, and from the notice
of §5.2 when someone they want to write to asks for it.

1. `/verify-photo` says what will happen in three steps and asks for consent with a box to tick: the
   selfie and the profile photos are sent to Didit to compare the faces. A face compared this way is
   biometric data under the GDPR, so the consent is explicit and is its own step. The API refuses to start
   without it (`consent: true`).
2. The provider's page opens: in the same tab on the web, **in the system browser on Android and iOS**.
   The Android shell declares no camera permission and its WebView would refuse the camera, and builds
   already installed could not be fixed.
3. The provider sends the member back to `/verify-photo`. The page asks the API for the result, and asks
   again whenever it comes back to the front, which is what an app does when the browser is closed.

It needs a main photo, held in our own storage. Without one the page says so and links to the photo form.

**Result.**

- **Matched:** the marks appear at once. The page says how many photos could not be matched, if any; the
  photos themselves show which, since only the matched ones carry the mark.
- **Not matched, not live, unclear or abandoned:** nothing is shown to anyone. The page gives the reason,
  what helps (a main photo of the face, from the front, alone, without sunglasses), and this, which Martin
  asked for: "This check is new, and we may not have everything right. If you think the result is wrong,
  do not hesitate to contact us: a person will look at it."
- **3 attempts in 24 hours** (`MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY`), which also keeps a script from
  using up the month's checks.
- A session the member never finishes is given up after an hour and counts as abandoned.

## 4. What is checked, and what a change of photos costs

Verifying the main photo alone would make a member start again for putting another of their photos first.
Verifying every photo with a selfie each time would make adding a photo a chore. So the selfie is taken
once, and a photo put first later is compared with a verified one:

| Photo                                     | Compared with                    | When                                      |
| ----------------------------------------- | -------------------------------- | ----------------------------------------- |
| The main photo (`pinned_url`)             | the live selfie                  | the selfie check                          |
| A photo made the main one later           | a photo that is already verified | when the profile is saved, with no selfie |
| A photo behind the main one               | nothing                          | it carries no mark until it is put first  |
| A photo with no face (a landscape, a cat) | the same; it answers "no face"   | it carries no mark, and takes none away   |

The photos behind the main one were compared too until the first check on production showed the bill
(§2): each comparison is charged, and nothing reads their marks but the profile page. The cap is
`MAX_OTHER_PHOTOS_PER_RUN` in `backend/api/src/helpers/photo-verification.ts`, at 0.

What follows for the member:

- **Reordering needs nothing from them.** The marks belong to the photos. A verified photo made the main
  one keeps the profile verified, and keeps its date. A photo never compared, made the main one, is
  compared on save with a verified photo: it matches, it gets the mark and the profile stays verified.
- **Adding a photo changes nothing.** Behind the main photo it is not compared and has no mark.
- **A new selfie is needed in one case only:** the main photo is replaced by one that cannot be matched
  with a verified photo, because it does not match or because no verified photo is left on the profile
  to compare it with. The profile then stops being verified (filter, switch) until a selfie matches the
  new main photo. The photos behind it keep their marks.
- **Removing a photo forgets its mark.** Put back later as the main one, it is compared again.
- A photo is asked about once. One that did not match is not sent again on the next save, and a passed
  check stops at 30 comparisons, so re-saving cannot run up a bill.

What this accepts: a stranger's photo behind a verified main photo carries no mark, but stays on the
profile. The mark is per photo so that this is visible, and the sentence of §1 says no more than that.

**A mark belongs to an address, so the file at that address must not change.** Storage is readable by
anyone and an address keeps serving whatever sits at its path. Two things hold this:

- **A file that exists cannot be replaced, even by its owner** (`backend/firebase/storage.rules`:
  `create` only, on a path with no file). Before this rule a member could pass the check with their own
  photo, then upload someone else's under the same name and keep the mark. The web app gives every upload
  a new random name, so it never needs to replace one. Clients cannot delete either.
- **Only photos in a bucket we vouch for are verified** (`isVerifiablePhotoUrl`): this environment's, and
  production's. In production that leaves out the dev bucket, where anyone can sign up and write, and
  whose rules are deployed apart. A profile may show a photo kept there; it gets no mark.

## 5. Who can ask for it

### 5.1 A moderator: hold until verified

The only way an account is made to verify.

- **Where.** "Require photo verification" in the "..." menu of a profile, for moderators, with a
  confirmation. Endpoint `require-photo-verification` (`userId`, `require`); `require: false` takes it
  back. Refused for a banned account and for a member whose main photo is already verified.
- **What it does.** The ordinary provisional hold: `is_banned_from_posting`, `ban_reason = 'under_review'`
  (installed store builds lock out on a reason they do not know), and the cause `photo_verification` in
  `private_users.data.holdCause`, with the moderator in `holdPlacedBy`. So the account cannot write or
  post and its profile leaves search, as for every hold ([`automatic-moderation.md`](automatic-moderation.md)),
  and it can still browse and edit, which it needs to change its photos. It is not a quiet hold: the member
  is told at once.
- **What the member reads.** `AccountOnHoldNotice` for that cause: "Please verify your main photo", why,
  a "Verify my photos" button, and "This check is new and may get it wrong. If it does, or you would rather
  not take a selfie, tell us about it and a person will look at your account." An email says the same with
  the link (`photo-verification-required.tsx`), because a store build from before this shows only its
  general "on hold" paragraph, with no button.
- **Lifted on its own.** A selfie that matches the main photo lifts the hold in the same request, only if
  the cause is still `photo_verification`: a hold a moderator has since replaced is theirs to lift.
  #reports gets a line when it is required, taken back, passed, failed and placed again. A failed check changes nothing
  and can be tried again; the moderator decides what a failure means.
- **Removing the photos is not a way out.** The hold lifts on one condition, a main photo that is
  verified. With no main photo the check cannot even start, so the account stays held.
- **Replacing the photos with their own is a way out, and is meant to be:** the profile then shows the
  person who holds the account.
- **The request outlasts the hold.** A member who passed and then leaves their main photo unverified is
  held again, and #reports is told what the new photo answered. Otherwise the check could be passed once
  with a photo of oneself, and the photos in doubt put back the next minute. It runs on a profile save
  that sends the photos, after the new photos were compared (§4), so a new main photo that matches a
  verified one changes nothing. A photo that cannot be compared holds too: an unreadable file must not be
  a way round. A profile with no photo left is left alone. The member lifts this hold with a new selfie,
  or by putting a verified photo back as the main one.
- **Only for members a moderator asked.** The request is kept in `private_users.data`
  (`photoVerificationRequiredBy`) and ends when a moderator takes it back or lifts the hold by hand
  ("Genuine: unban"). A member who verified by choice is never held by this, whatever they do with their
  photos: their profile only stops being verified.
- **No clock.** Nothing bans an account that never verifies: it stays unable to reach anyone.
- **The way out without a selfie** is there on purpose: consent to a biometric check has to be free, so a
  member who refuses the provider writes to us, and a moderator lifts the hold by hand.

### 5.2 A member: "First messages from verified photos only"

- **Where.** Settings, with the other switches on who may write (`connection-preferences-settings.tsx`),
  off by default. Stored in `profiles.verified_photo_senders_only`.
- **Only a member whose own main photo is verified can turn it on.** Until then the row shows "Verify my
  photo" in the switch's place, and `update-profile` refuses the setting. If their main photo later stops
  being verified, the switch stops applying until it is again (`verifiedPhotoSendersOnlyAmong`).
- **Who it stops.** A first message from a member whose main photo is not verified. Not a conversation
  that exists, not an answer, not an administrator. One way: the member who asks can still write first to
  anyone.
- **Enforced** in `create-private-user-message-channel.ts` by `assertVerifiedPhotoWhereAsked`, beside
  `assertVerifiedWhereAsked`: 403 with `VERIFIED_PHOTO_SENDERS_ONLY_CODE`.
- **Said before a word is written.** `get-profile` sends `needs_verified_photo_to_write`, and the composer
  shows `VerifiedPhotoSendersNotice` in the editor's place, with "Verify my photos". The setting itself is
  sent to its owner only.
- Both this and the Impact space's switch can be on for one member; each is checked.

### 5.3 The filter

"Main photo verified", with "Matched with a live selfie" under it, in the Advanced group below "Has
photos": `hasVerifiedPhoto` in `common/src/filters.ts`, one clause in `get-profiles.ts`
(`main_photo_verified_at is not null`, and the photos visible to the searcher), its chip in
`filters-format.ts`. It is a column of the profile, so a saved search and its email alert replay it with
no other change. It is not `verified_only`, which is the Impact space's.

## 6. Implementation

**Database.** Three migrations, written as the design moved from the main photo to each photo
(`20261220164311_photo_verification`, `…164936_photo_verification_per_photo`, `…165311_photo_verification_prune`).
They were applied to the dev database one by one, so they stay three files. What they leave:

- `profiles.verified_photo_urls text[]`: the photos that matched. Written by the API alone.
- `profiles.main_photo_verified_at timestamptz`: **derived by a trigger**
  (`sync_main_photo_verification`), never written. Set while `pinned_url` is in `verified_photo_urls`,
  keeping its first date; null otherwise. The same trigger drops from `verified_photo_urls` any address
  that is no longer `pinned_url` or in `photo_urls`. So no code path can leave a mark on a photo that is
  gone, or a "verified" profile whose main photo is not.
- `profiles.verified_photo_senders_only boolean`: the switch of §5.2.
- `photo_verifications`: one row per selfie check (`status`, `photo_url`, `failure_reason`, `required_by`,
  `photo_results`: what each compared photo answered, to which later comparisons are added). Row level
  security with no policy, and no grant to `anon` or `authenticated`: the API alone reads it.

No selfie, no score, no template is stored. Both server-owned columns are absent from the request schema
of `update-profile`, which also drops them by name. `main_photo_verified_at` and `verified_photo_urls` are
sent with the photos and follow the photos' visibility ([`profile-visibility.md`](profile-visibility.md)).

**Backend.**

- `backend/shared/src/photo-verification/provider.ts`: the interface (`createSession`, `getDecision`,
  `compareFaces`, `deleteSession`); `didit.ts` behind it; `photos.ts` fetches a profile photo, only from
  our own storage, and asks the web app's image optimizer for a smaller copy when the file is over the
  provider's limit; `senders.ts` holds the query of §5.2.
- `start-photo-verification` (authed, rate limited, 3 a day): needs consent and a main photo; creates the
  session with the main photo as reference; stores a `pending` row; returns the provider's address.
- `get-photo-verification` (authed): the state the page shows. A check still `pending` is settled here,
  so the result does not depend on the webhook.
- `photo-verification-webhook` (no login, rate limited): **the body is believed for one field, the session
  id,** which is only a cue to ask the provider for the decision with our key. So it needs no signature,
  and a forged call can do no more than make us ask. An unknown session is answered like a known one.
- `settlePhotoVerification()` (`helpers/photo-verification.ts`), shared by both. It claims the row with a
  conditional update, so two callers settle once. On a pass: the checked photo goes into
  `verified_photo_urls` (and, were `MAX_OTHER_PHOTOS_PER_RUN` raised, each other photo that matches), the
  hold of §5.1 is lifted. Either way the session is deleted at
  the provider. All of it runs before the response: Cloud Run gives no CPU afterwards.
- `verifyAddedPhotos()`, called by `update-profile` after a save that sent photos: §4's comparison of
  added photos. It never throws; a provider that is down leaves the photo unmarked until the next save.
- `require-photo-verification` (moderators), §5.1. `ban-user` clears `holdCause` and `holdPlacedBy` when a
  moderator lifts or replaces a hold.
- `delete-me` needs nothing: the rows cascade, and nothing is left at the provider.

**Web.** `/verify-photo` (listed in `APP_ROUTES`), `VerifiedPhotoMark` on the profile's photos and on the
cards, the settings row, `VerifiedPhotoSendersNotice`, the filter row, the line under the photos of the
profile form (`VerifyPhotosLine`), the moderator's button, the new cause in `AccountOnHoldNotice`. Strings
in English and French.

**Public texts**, in English and French: `/safety` (what the mark says, twice, and the moderator's hold),
`/privacy` (what is kept, and Didit among the third parties), `/terms` (the moderator's hold). Since
2026-12-20 the hold is also one sentence where a page speaks of scams or bad actors: About,
`/how-it-works`, `/faq` and `/values` (English only, it has no French copy). Their row in
[`page-roles.md`](page-roles.md) lists them.

**Installed store builds** ([`app-updates.md`](app-updates.md)): they ignore the new profile columns and
show no mark; the refusal of §5.2 reaches them as a 403 with a readable sentence; the new hold cause falls
back to their general paragraph, and the email carries the link. Nothing here needs a new build.

## 7. Turning it on

The feature is off while either secret is missing: `photoVerificationConfigured()` is false,
`/verify-photo` says the check is not available, and `start-photo-verification` refuses. The mark, the
filter and the switch are harmless meanwhile, since no photo is verified.

4. **Sandbox first, then live.** The sandbox application has its own API key and its own workflow id,
   costs nothing, and sends webhooks, but the liveness result and the face match are simulated: it
   tests the plumbing (session, return, webhook, reading the decision), not whether faces are told
   apart. The dev API gets the sandbox key and workflow; production gets a workflow published in the
   live application, with its key.
5. The data processing addendum, asked for at their privacy address: processor role, where the data is
   held, no training, deletion through the API.

**Tested:** the trigger, the handlers, the hold, the switch, the first-message refusal and the filter,
against real Postgres with the provider faked (`photo-verification.integration.test.ts`); how Didit's
answers are read and what is sent to it, against the shapes in its documentation
(`backend/shared/tests/unit/photo-verification.unit.test.ts`); the hold notice; the storage rule, by
hand against the local emulator (a second upload to the same path is refused, by the plain and the
resumable upload, and the address still serves the first file).

**Checked against Didit's sandbox on 2026-12-20,** with synthetic portraits (`web/public/images/showcase`),
by calling it as the adapter does: opening a session with `portrait_image`, `vendor_data` and `callback`
(201, with `session_id` and `url`), reading its decision (`status: "Not Started"`, features `LIVENESS` and
`FACE_MATCH` for the Biometric workflow), deleting it (200, `face_retention_outcome: "none"`), and the
photo comparison (`face_match.status`, `score`, `warnings`). The paths, the key header and the field names
are right. The sandbox approves every comparison, so nothing was learned about matching.

**Not tested:**

- **A whole check, from the selfie to the result,** on dev with the sandbox key, then once in the live
  application: the decision of a finished session (`liveness_checks`, `face_matches` and the statuses the
  adapter reads), the return to `/verify-photo`, the webhook's body, and real faces told apart.
- What a group photo answers as the reference of a comparison.
- The hand-off to the system browser and the way back, on an Android phone and an iPhone.

## 8. Not built

- A way for a moderator to end the standing request of a member who passed and is not held. Today it
  ends the next time the hold comes back and the moderator lifts it.
- A regular check that the files behind the marks are the ones that were compared. The storage rule makes
  a change impossible from a client; nothing would notice one made with the admin key.
- A reminder email to an account that was asked to verify and has not, after 7 days.
- A button for a member to remove their own marks. Until then: replace the photo, or write to us
  (`/privacy` says so).
- A notification to the member when a check passes; they are on the page when it does.
- German strings: the interface has English and French.
- `/help` and the FAQ say nothing of it yet.

## Sources

- [Didit pricing](https://docs.didit.me/getting-started/pricing), [free plan](https://help.didit.me/getting-started/free-plan),
  [standalone face match](https://docs.didit.me/standalone-apis/face-match),
  [biometric data policy](https://didit.me/terms/biometric-data-policy/),
  [privacy policy](https://didit.me/terms/privacy-policy/),
  [data retention](https://docs.didit.me/console/data-retention)
- [Amazon Rekognition pricing](https://aws.amazon.com/rekognition/pricing/),
  [Face Liveness](https://aws.amazon.com/rekognition/face-liveness)
- [Azure Face pricing](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/face-api/),
  [liveness pricing announcement](https://techcommunity.microsoft.com/blog/azure-ai-foundry-blog/announcing-face-api-liveness-pricing/4066296)
