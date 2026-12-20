# Photo verification

**Status: plan, nothing built.** Draft of 2026-12-20, to edit before implementation. It covers §4.2 and
§4.5 of [`bad-actors.md`](bad-actors.md): a member proves, with a live selfie, that the photos on their
profile are of them.

What was decided before this draft (Martin, 2026-12-20):

- A provider does the check. Fewer than 100 a month are expected; free if possible, and the provider must
  not train on what it is sent.
- Any member can verify their photos when they choose.
- **Only a moderator can require it.** Nothing decides on its own, at signup or later, that an account
  must verify.
- A member can ask that only members with verified photos write to them first.
- "Verified photos" is a filter in the advanced filters.
- The mark means that the photos were verified, and nothing else about the profile.

## 1. What the mark says

> **Verified photos.** {name} took a live selfie, and it matched these photos. Nothing else on this profile
> was checked.

Three choices keep it to that:

- **It sits on the photos, not beside the name.** A check in the corner of the main photo (profile hero
  and cards) and next to the "Photos" heading. A mark beside a name reads as a mark on the person. The
  place beside the name already holds the Impact space's "Verified" badge, which is about a claim on work
  or giving ([`spaces.md`](spaces.md) §5.2): two marks there would be read as one.
- **It is always written "Verified photos",** never "Verified" alone and never "Verified member" or
  "Verified profile". The filter, the switch, the notices and the settings use the same two words.
- **Pressing it opens the sentence above,** with a link to `/safety#checking-that-someone-is-who-they-say-they-are`.
  That section and "What Compass does on its side" gain a paragraph: what the check is, that it is not an
  identity check, and that a member without the mark is not suspect (many have no photo of their face).

## 2. The provider

| Provider                      | Price at 100 a month                                         | Training on the data                                 | Fit                                                                                    |
| ----------------------------- | ------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Didit** (recommended)       | free: 500 checks a month for each of liveness and face match | says no, in its privacy policy and biometric policy  | hosted page for the selfie, a 1:1 face match API that takes our own reference photo    |
| Amazon Rekognition (fallback) | about 2 USD: 0.015 a liveness check, 0.001 a face comparison | yes unless opted out, by an AWS Organizations policy | no hosted page: the camera runs in our own page, which the Android shell cannot do yet |
| Azure Face                    | about 2 USD                                                  | not established                                      | liveness is gated behind an application form; not worth it at this size                |
| A moderator comparing by hand | free                                                         | none                                                 | ruled out: a provider was asked for                                                    |

Figures are from the providers' own pages in December 2026 (sources at the end) and are theirs to change.

**To settle in a half-day trial before any code** (the Didit sandbox):

1. A session with liveness only, no identity document, and our photo as the reference of the face match.
   The docs describe the face match against "a previously enrolled photo"; whether one hosted session does
   both, or the selfie has to be fetched and sent to the standalone face match, decides §4.
2. A reference photo with several faces in it (a group photo): what the match answers.
3. The data processing addendum, asked for at their privacy address: processor role, where the data is
   held, no training, and deletion on request through the API. Their pages disagree on the default
   retention, so the plan deletes each session itself (§4).
4. The webhook and its signature.

The code talks to the provider through one small interface (§6), so moving to Rekognition later is one
file.

## 3. What a member does

**By choice.** In Settings, under Privacy, and from the mark's place on their own profile ("Verify my
photos"). Also from the notice of §5.2 when someone they want to write to asks for it.

1. A screen says what will happen and asks for consent, with a box to tick: a short video selfie is sent
   to the provider, compared with the profile photos and deleted; Compass keeps the result and the date,
   never the selfie. A face compared this way is biometric data under the GDPR, so the consent is explicit
   and is its own step.
2. The provider's page opens, **in the system browser on Android and iOS**. The Android shell declares no
   camera permission and its WebView would refuse the camera, and builds already installed could not be
   fixed. A page in the browser works on every build.
3. The member is sent back to `/verify-photos`, which shows the result, usually within seconds.

Needs a main photo that shows the member's face. Without one the screen says so and links to the photo
form.

**Result.**

- **Matched:** the mark appears at once.
- **Not matched, or the selfie was not live:** nothing is shown to anyone. The member can try again,
  3 times a day (which also keeps a script from using up the month's free checks).
- **Some photos could not be matched** (see §4): the member is shown which ones, and chooses between
  removing them and keeping them without the mark.

**Changing photos afterwards.** The selfie is not kept, so a new photo is compared with a photo that is
already verified (photo against photo, one face match, no new selfie). It matches: still verified. It
does not: the member is told that this photo takes the mark away, before saving. Replacing every verified
photo at once needs a new selfie.

## 4. What is checked

The mark has to hold for every photo, or a verified face in front and someone else's photos behind it
passes.

| Photo                                        | Rule                                        |
| -------------------------------------------- | ------------------------------------------- |
| The main photo (`pinned_url`)                | must match the live selfie                  |
| Another photo with a face in it              | must match the main photo                   |
| A photo with no face (a landscape, a cat)    | ignored                                     |
| A photo where a face is found and none match | the profile is not marked while it is there |

A group photo where the provider cannot find the member is the awkward case. If the trial of §2 shows it
is common, the fallback is to verify the main photo alone and write the mark as "Main photo verified".

One verification costs one liveness check and one face match per photo with a face: about 4 on average, so
100 verifications a month stay inside the free 500.

## 5. Who can ask for it

### 5.1 A moderator: hold until verified

The only way an account is made to verify.

- **Where.** "Require photo verification" in the moderator bar of a profile (`BannedUserModBar`) and in its
  "..." menu, next to the hold. A new endpoint `require-photo-verification` (`userId`, `require`), for
  moderators as `ban-user` is.
- **What it does.** The ordinary provisional hold: `is_banned_from_posting`, `ban_reason = 'under_review'`,
  and a new cause `photo_verification` in `private_users.data.holdCause`. So the account cannot write or
  post and its profile leaves search, as for every hold ([`automatic-moderation.md`](automatic-moderation.md)),
  and it can still browse and edit, which it needs to change its photos.
- **What the member reads.** `AccountOnHoldNotice` for that cause: "Before you can write to anyone, we need
  to check that the photos on your profile are yours", a button to `/verify-photos`, and the two other ways
  out: replace the photos and write to us, or ask for a moderator to check by hand (`/contact`). An email
  says the same with the link, because a store build from before this shows only its general "on hold"
  paragraph, with no button.
- **Lifted on its own.** A match lifts the hold in the same request, only if the cause is still
  `photo_verification`: a hold a moderator has since replaced is theirs to lift. #reports gets a line
  either way ("verified, hold lifted" or "did not match"). A failed match changes nothing and can be tried
  again; the moderator decides what a failure means.
- **No clock.** Nothing bans an account that never verifies: it stays unable to reach anyone. A reminder
  email after 7 days, once.
- **The way out without a selfie** is there on purpose: consent to a biometric check has to be free, so a
  member who refuses the provider is offered the moderator.

### 5.2 A member: "Only members with verified photos can write to me first"

- **Where.** Settings, under the switch for direct messages (`connection-preferences-settings.tsx`), off by
  default. Stored on the profile: `profiles.verified_photos_senders_only`.
- **Offered only to a member whose own photos are verified.** Asking of others what you have not done
  yourself is the asymmetry Compass avoids elsewhere, and it gives careful members the first reason to
  verify. (To decide: the Impact switch left the same question open, [`spaces.md`](spaces.md) §5.3.) If
  their mark is lost, the switch stops applying and the setting says why.
- **Who it stops.** A first message from a member without the mark. Not a conversation that exists, not an
  answer, not an administrator. One way: the member who asks can still write first to anyone.
- **Enforced** in `create-private-user-message-channel.ts`, beside `assertVerifiedWhereAsked`: 403 with
  `VERIFIED_PHOTOS_SENDERS_ONLY_CODE`.
- **Said before a word is written.** The profile endpoints send `needs_verified_photos_to_write`, as they
  send `needs_verification_to_write`, and the composer shows in the editor's place: "{name} only takes
  first messages from members with verified photos", with "Verify my photos".
- Both switches can be on for an Impact member; each is checked.

### 5.3 The filter

"Verified photos" in the Advanced group of the filter panel: `photos_verified` in `common/src/filters.ts`,
one clause in `get-profiles.ts` (`profiles.photos_verified_at is not null`), its label in
`filters-format.ts`, a line in [`filters.md`](filters.md). It is a column of the profile, so a saved
search and its email alert replay it with no other change. It is not `verified_only`, which is the Impact
space's and stays there.

## 6. Implementation

**Database** (one migration):

```sql
alter table profiles
add column photos_verified_at timestamptz,
add column verified_photos_senders_only boolean not null default false;

create table photo_verifications (
  id bigint generated always as identity primary key,
  user_id text not null references users (id) on delete cascade,
  provider text not null,
  provider_session_id text,
  status text not null check (
    status in ('pending', 'passed', 'failed', 'expired')
  ),
  -- the photos compared, and what each answered: 'match', 'no_match', 'no_face'
  photos jsonb not null default '{}',
  liveness_passed boolean,
  failure_reason text,
  required_by text references users (id) on delete set null,
  created_time timestamptz not null default now (),
  decided_time timestamptz
);
```

No selfie, no score beyond pass or fail per photo, no template. `photo_verifications` has row level
security with no policy (the API alone reads it). `photos_verified_at` is public profile data, sent like
any other column; it is the one fact the mark states.

**Backend.**

- `backend/shared/src/photo-verification/provider.ts`: the interface (`createSession`, `getDecision`,
  `compareFaces`, `deleteSession`, `verifyWebhook`), and `didit.ts` behind it. Secrets `DIDIT_API_KEY` and
  `DIDIT_WEBHOOK_SECRET`, optional as `PROXYCHECK_API_KEY` is: without them
  `photoVerificationConfigured()` is false and every entry point is hidden.
- `start-photo-verification` (authed, 3 a day): needs a main photo; creates the session with the main
  photo as reference; stores a `pending` row; returns the provider's URL.
- `get-photo-verification` (authed): the member's latest row. If it is still `pending` it asks the
  provider for the decision, so the result does not depend on the webhook arriving.
- `photo-verification-webhook`: the API's first webhook. Raw body, signature checked, then the same
  function as above; the body is never trusted for the decision. All of it runs before the response
  (Cloud Run gives no CPU afterwards).
- `settlePhotoVerification()`, shared by both: on a live selfie that matches the main photo, compare the
  other photos with the main one, write the row and `photos_verified_at`, lift a `photo_verification`
  hold, notify the member, post to #reports if a moderator had required it, and **delete the session at
  the provider**. On a failure: the row, and the deletion.
- `require-photo-verification` (moderators), §5.1. `ban-user` already clears `holdCause` when a moderator
  lifts or replaces a hold.
- Photo changes: `update-profile` compares a new photo with a verified one when `photos_verified_at` is
  set, and clears the column when the main photo no longer matches (§3).
- `delete-me` needs nothing: the rows cascade, and nothing is left at the provider.

**Web.**

- `/verify-photos`: consent, start, result. Opens the provider's URL in the browser on the apps, and reads
  the result again when the app comes back to the front (`@capacitor/app`).
- `VerifiedPhotosMark` (the check on the photo, the sheet with the sentence of §1), used by the profile
  hero, the Photos section and the cards.
- The settings switch, the composer notice, the filter, the moderator's button, the new cause in
  `AccountOnHoldNotice`.
- Strings in English, French and German.

**Copy and policy**, in the three languages: `/privacy` (the provider as a processor, what is sent, that
it is deleted, the legal basis), `/safety` (§1), `/terms` (the moderator may require it), `/help` and the
FAQ.

**Installed store builds** ([`app-updates.md`](app-updates.md)): they ignore the new profile columns and
show no mark; the refusal of §5.2 reaches them as a 403 with a readable sentence; the new hold cause falls
back to their general paragraph, and the email carries the link. Nothing here needs a new build.

## 7. Order of work

1. **The trial of §2.** It can change §4.
2. **Verify by choice:** migration, provider module, the three endpoints, `/verify-photos`, the mark on the
   member's own profile only. Privacy text first.
3. **Shown to others:** the mark on profiles and cards, the filter, `/safety`.
4. **The member's switch** and the composer notice.
5. **The moderator's hold** and its notice, email and #reports lines.

Steps 3 to 5 are independent of each other once 2 is in.

## 8. Tests

- Unit: the provider module against recorded answers (match, no match, no face, not live, a bad
  signature); `settlePhotoVerification` for each row of §4; the hold lifted only for its own cause; the
  switch offered only to a verified member; the notice for the new cause.
- Integration, against real Postgres: the filter; the refusal of a first message and what passes it (an
  existing conversation, an administrator); a photo change that keeps or clears the mark; row level
  security on `photo_verifications`.
- By hand, once, on a phone of each kind: the browser hand-off and the way back.

## 9. To decide

1. **Every photo or the main photo** (§4). The draft says every photo with a face.
2. **Must a member be verified to ask it of others** (§5.2). The draft says yes.
3. **The moderator's hand check as the way out** (§5.1): keep it, or is replacing the photos enough.
4. **A reminder, then nothing** for an account that never verifies, or a closure after some weeks.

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
