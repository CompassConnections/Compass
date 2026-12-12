# App store listing copy

Store metadata for the Google Play and App Store listings: title, short description, full description,
and the iOS-only fields that have no Play equivalent.

**Status (2026-11-30): rewritten, not uploaded.** Both stores still show the earlier listing:
"Compass: Social Connections", "Search friends and dates by values and personality" and a description
that opens on "finding your people". That is the pitch the site dropped, and one of its statements is
now false: it calls profiles "public pages by default", and they are members-only by default
([profile-visibility.md](profile-visibility.md)). The copy below replaces it. Martin pastes it into the
Play Console and App Store Connect: nothing in the repository uploads listing text.

The same text is in the repository as Fastlane metadata, `fastlane/metadata/android/`, which is where
IzzyOnDroid and F-Droid read a listing from ([apk-distribution.md](apk-distribution.md)). It is a copy:
after changing a title, a short description or a full description here or in the two JSON files, run
`node scripts/fastlane-metadata.mjs` and commit the result.

It follows three files, and changes with them:

- [positioning.md](positioning.md): a claim another app could print is not a difference. The listing says
  the pitch of its §6 (a page about who they are and what has to match, a first message of a paragraph, to find a
  life partner and close friends) and names the rules the code enforces.
- [page-roles.md](page-roles.md), "Facts that several pages state": the listing is in the rows of the
  facts it states, typed by hand, since a store cannot read a constant.
- [ui-guidelines.md](ui-guidelines.md) §5: no em dashes, no "thing", sentence case. So the section
  headings of the description are plain lines, not capitals, as on the site.

One rule is the listing's own: **a store listing cannot render a live number.** The site reads its
figures on each load; a store description is frozen until someone pastes a new one. So a claim below is
either a rule (200 characters, 500 characters, less than $100 a month) or left without a figure ("still
small", "many countries"). Do not paste a member count in: it will be wrong within weeks.

The one sentence that leans on a live figure is "Profiles run to several hundred words on average". On
2026-11-30 the average was about 470 words (`averageFreeTextChars` of the `stats` endpoint, 2,812). If
it falls under about 300, reword the sentence.

---

## Title: 25 / 30 characters

```
Compass: Dating & Friends
```

Play caps the title at 30 characters and the App Store caps the name at 30. "Compass" alone cannot be
found in a store: it collides with navigation apps, browsers and a dozen other products. So the words
after the colon are what store search reads: the word people type, and the other half of what Compass
is for.

"Social Connections", the title since the first listing, said neither what Compass is for nor how it
differs.

**Decided on 2026-12-12 (Martin): the word "dating" is in the title.** It is what people type into a
store, and the title is the field both stores weigh most. The site does not use it, and Compass is for
close friends as much as for a partner, which is why "& Friends" stays beside it. Until that day the
title was "Compass: Partner & Friends" and the App Store keywords carried "dating", unseen; they carry
"partner" now, since Apple indexes the name on its own. The options that were weighed:

| Option                        | Chars |
| ----------------------------- | ----- |
| `Compass: Partner & Friends`  | 26    |
| `Compass: Partners & Friends` | 27    |
| `Compass: Long Profiles`      | 22    |

On the App Store a new name ships with the next version and goes through review. The address in
`IOS_APP_URL` (`common/src/constants.ts`) holds the old name as a slug; Apple resolves the link by its
id, so it keeps working.

---

## Short description: 77 / 80 characters

```
Profiles a page long, to find a life partner and close friends. Free, no ads.
```

Play's `short description`, shown above the fold: the one line most visitors read. It is the pitch
sentence cut to its two ends, the object (profiles a page long) and the purpose (a life partner and
close friends), then the two facts about money that fit.

_"Long written profiles" until 2026-12-12. A reader from outside the project said "long" reads as a
chore; the length now comes with its unit, a page, which the average bears out (460 words that day,
800 in the Vegan and Impact spaces). The opening line of the description, the App Store subtitle and
the line under frame 1's headline changed with it, and "No feed" became "No swiping" in the heading,
the subtitle and frame 4, as in the hero's first fact._

The App Store has no such field. Its **subtitle** is 30 characters and may not mention price: see the
mapping below.

---

## Full description: 3,212 / 4,000 characters on Play, 2,993 on the App Store

```
Compass is a directory of written profiles, a page each, for finding a life partner and close friends.

Members write at length about who they are and what has to match. They ask each other early whether the lives they want would fit. When it doesn't fit, they say so kindly instead of going quiet.

Profiles are long, and people read them
A profile is a bio in your own words, answers to prompts, the causes you care about, your work, and what you are looking for. Profiles run to several hundred words on average. Many members also say first what a partner would otherwise learn late: their hours, their doubts, where they plan to live. A first version takes about twenty minutes, and you leave out what is too private for you.

You say how much each point matters
Members write what has to match, what they would like and what can differ. The compatibility questions ask the same: each takes your answer, the answers you would accept from someone else, and how important it is to you. One important mismatch, such as where to live, sinks the score, and small agreements do not average it away. The score is a rough estimate: a high one makes someone worth reading, and we can't promise more.

No swiping, you search
You look at members when you want, in the order you choose. We don't pick a daily handful for you. There are more than twenty filters, and a search that reads what people wrote: type “garden” or “effective altruism” and you get the people whose profile mentions it.

First messages are a paragraph
A first message is at least 200 characters and has to be about the person you are writing to. Before you write to someone, you verify your email address and your own bio reaches 500 characters, so that they can know you too. The first exchange is then usually about whether it would work.

Nobody fits yet? Get notified
Compass is still small and its members live in many countries, so you may find few people near you. Save a search and we email you the day someone who matches it joins. You don't have to come back and look.

Spaces
A space is a part of Compass for people who share one way of living. There are two today: a Vegan space, and an Impact space for people who made helping others central to their life. Members of a space can choose to be found only by each other.

You decide who reads you
Your profile is for members only unless you open it to the web. Each field can have an audience of its own: the web, members, the people you approved one by one, or only you. You can hide a profile, block or report someone, pause your profile, export it, or delete your account with your profile and your messages. Messages are stored encrypted.

Free, with no ads and no paid tier
Running Compass costs less than $100 a month, which its founder pays, and the accounts are public line by line. We earn no money by deciding who you see or by keeping you in the app.

Built in the open
The code is public, so you can read how the search and the score work. Members make proposals and vote on them in public. Volunteers build Compass, and it has no investors.

In English, French and German. For adults only (18 and over).

Website: compassmeet.com
Code: github.com/CompassConnections/Compass
```

**The App Store cut is the same text without one paragraph:** the heading "Free, with no ads and no
paid tier" and the two sentences under it. With that paragraph gone the text holds no word about price
(see ["No price outside the description"](#no-price-outside-the-description-guideline-237) for why the
cut is made although Apple allows price in this field). Nothing else differs between the two stores.

It names no platform. Apple's guideline 2.3.10 forbids naming other mobile platforms in metadata; if a
"web, Android and iPhone" line is ever added for Play, leave it out for Apple.

**The order is that of the screenshots.** A visitor sees the frames, then reads: profiles (frames 1 and
2), how much each point matters (3), the search (4), the first message and what the exchange is then
about (5 and 6), the saved search (7), who runs it (8). The headings are the frames' own lines, or
close to them. Spaces and "You decide who reads you" have no frame.

### Why each section is there

| Section                             | What it states                                                   | Source of truth                                                                                    |
| ----------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Opening                             | The pitch, then the home lead                                    | [positioning.md](positioning.md) §6; `home.hero.lead.v2`, `about.opening.p2`                       |
| Profiles are long                   | What a profile holds, its length, what members say first         | `/how-it-works`, "Writing a profile"; the live average, above                                      |
| You say how much each point matters | Difference 2, and the three answers per question                 | `/how-it-works`, "How people are ranked for you"; [compatibility-score.md](compatibility-score.md) |
| No swiping, you search              | Hero fact 1; more than twenty filters; the search reads the bio  | `/how-it-works`, "Searching"                                                                       |
| First messages are a paragraph      | 200 characters, about the person                                 | `MIN_FIRST_MESSAGE_CHARS` (`common/src/moderation/first-message.ts`)                               |
|                                     | A verified email address and a bio of 500 characters first       | `MIN_BIO_CHARS_TO_MESSAGE` (same file); [first-messages.md](first-messages.md)                     |
| Nobody fits yet?                    | The limit said plainly, and the saved search that answers it     | About, "There may be few people for you"; `/how-it-works`, "If you don't find anyone"              |
| Spaces                              | The Vegan and Impact spaces, and being found only inside one     | [spaces.md](spaces.md)                                                                             |
| You decide who reads you            | Members-only by default, an audience per field, export, deletion | [profile-visibility.md](profile-visibility.md); `/how-it-works`, "What you control"                |
|                                     | Messages are stored encrypted (AES-256, not end to end)          | `about.control.leave_note`                                                                         |
| Free, with no ads and no paid tier  | Less than $100 a month, paid by the founder; public accounts     | [page-roles.md](page-roles.md), facts table; [money-pages.md](money-pages.md)                      |
| Built in the open                   | Public code, proposals and votes, volunteers, no investors       | About, "Who decides"; `/vote`                                                                      |
| Last lines                          | Three languages; adults only                                     | `LOCALES` in `common/src/constants.ts`; the profile form refuses an age under 18                   |

When one of these rules changes, the listing changes with it, in the three languages.

### What changed from the listing it replaces

- **The purpose.** "Friends, a partner, or collaborators" became "a life partner and close friends".
- **The lead.** "Search, don't swipe" and a count of filters were the argument; any app can print both.
  The argument is now what members write and the two rules that produce it. The search keeps a section,
  and the list of filters is gone from it.
- **Profile visibility.** "Public pages by default" was false. The section now says members-only unless
  the member opens the profile, and an audience per field.
- **The first message.** The bio of 500 characters before writing to anyone was missing.
- **Spaces** are new.
- **Money.** "Runs on donations" became what the site states: it costs less than $100 a month and the
  founder pays it. "Governed by a written constitution" became what About says: members make proposals
  and vote on them in public.
- **"Early".** The launch date and "hundreds of conversations" are gone. That Compass is small is said
  where it helps the reader, in the section on the saved search.
- **The form.** No em dashes, no capitals for headings, and none of the words positioning.md asks to stop
  leaning on.

### Deliberately left out

- **Events.** `upcomingEvents` is 0. A listing that promises events and delivers an empty page is a
  one-star review.
- **Member and country counts, the reply rate.** Frozen text, stale within weeks.
- **Another app's name, or a comparison with one.** Apple forbids it in metadata, and the site never
  names one.
- **A donation ask.** Both stores treat solicitation in a listing as a payments-policy risk. Who pays is
  stated as a fact, never as a request.
- **The founder's story, the limits other than size, the arithmetic of the score.** About and
  `/compatibility-score` own them.
- **Collaborators.** Still a kind of connection a member can choose; no longer part of the pitch.

---

## Localised listings

Play stores one listing per language, with the same three fields. The French and German cuts are
[app-store-listing.fr-FR.json](app-store-listing.fr-FR.json) and
[app-store-listing.de-DE.json](app-store-listing.de-DE.json), each shaped as a Play Developer API
`Listing` resource: pass it to `edits.listings.update`, or paste field by field in the Play Console
under _Grow > Store presence > Main store listing_.

| Field              | Limit | fr-FR                                                                           | Chars | de-DE                                                                       | Chars |
| ------------------ | ----- | ------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------- | ----- |
| `title`            | 30    | `Compass : Rencontres & Amis`                                                   | 27    | `Compass: Dating & Freunde`                                                 | 25    |
| `shortDescription` | 80    | Des profils d’une page, pour trouver un partenaire de vie et des amis. Gratuit. | 79    | Profile, eine Seite lang, um Partner und enge Freunde zu finden. Kostenlos. | 75    |
| `fullDescription`  | 4000  | Section for section, the English block                                          | 3,935 | Section for section, the English block                                      | 3,894 |

- **The wording is the site's.** A sentence that the site already says in French or German
  (`common/messages/fr.json`, `de.json`) follows its wording there: the lead, the hero facts, the rules of
  `/how-it-works`. A member who reads the listing and then the site meets the same words.
- **"Vous" and "Sie",** as on the site.
- **The App Store cut** is made the same way in each language: drop the paragraph headed
  "Gratuit, sans publicité et sans formule payante" (French, 3,680 characters left) or
  "Kostenlos, ohne Werbung und ohne Bezahlstufe" (German, 3,621 left).
- **Both run close to the limit** (French 3,935, German 3,894 of 4,000). A sentence
  added in English needs one taken out in these two.
- **Titles.** With the word people search for, as in English since 2026-12-12. Before that:
  `Compass : Partenaire & Amis` (27) and `Compass: Partner & Freunde` (26).

The App Store's own fields in French and German are in the mapping below.

---

## No price outside the description (guideline 2.3.7)

Submission 1.42.0 (11) was **rejected on 27 Aug 2026** under 2.3.7: "the app screenshots include
references to the price of the app or the service it provides". The offender was screenshot 8 —
"Free forever. Open source." over badges reading "No ads" and "No subscriptions" — plus screenshot 7's
caption, "what it costs to run".

Two things to hold on to:

- **"Free" is a price.** Apple's notice says it outright: "references to free or discounted services
  are considered a price reference". So are "no subscriptions", "no paywall", "no in-app purchases",
  "donations", a currency figure, or a running-cost number. Anything that answers "what does this
  cost" is a price reference, including the answer "nothing".
- **The description is the one exception.** Apple's own next step is "if you would like to advertise
  changes to the app's price, consider including this information in the app description." Even so, the
  description on the App Store today holds no price wording: its first sentence reads "an open-source
  directory" where Play's reads "a free, open-source directory", and the section "FREE, AND STRUCTURALLY
  SO" is not in it (read from the public page on 2026-11-30). The rewrite of 2026-11-30 keeps to that.
  Everything about money is in one paragraph, "Free, with no ads and no paid tier", which Play's
  description has and the App Store's does not. Putting it back on the App Store is within Apple's
  letter, and is Martin's call.

| Field                      | Price talk? | Note                                                      |
| -------------------------- | ----------- | --------------------------------------------------------- |
| Name, Subtitle             | No          | Neither has ever mentioned it                             |
| **Screenshots / previews** | **No**      | What got 1.42.0 (11) rejected                             |
| Promotional text           | No          | Sits above the description but is not the description     |
| Keywords                   | No          | Also where competitor brand names are banned, same 2.3.7  |
| What's New                 | No          | Safer to treat it as promo copy than as description       |
| **Description**            | **Yes**     | Allowed, and where Apple says to put it; our cut has none |

What to reply to Apple, and the order to change the fields in, is in
[app-review-reply.md](app-review-reply.md#round-2--guideline-237-metadata-reply-this) — round 2.

The screenshot set is generated, not hand-made, so the fix lives in code: frame 8 of `FRAMES` in
[`media-creator/scripts/render-store.mjs`](../media-creator/scripts/render-store.mjs) is now
"Built in the open." (open source / member governed / no hidden ranking) and outputs `08-open.png`
rather than `08-free.png`; frame 7's caption reads "how the place is run". Re-render with
`node media-creator/scripts/render-store.mjs --only 7,8`. The file carries the same rule as a comment
so the next person editing the copy sees it before Apple does.

_Since 2026-11-29 the set is a different one (see [Store images](#store-images) below): frame 7 is the
saved search, the statistics frame is out, and frame 8 keeps the wording above word for word. The rule
is unchanged, and it is why the hero's third fact ("Truly free. No ads, no paywall.") is the one line of the
home page that no frame carries._

**This is metadata only.** The rule covers what App Store Connect holds — listing text, screenshots,
app previews — not the app itself. The hero eyebrow (`home.eyebrow.v3`, "Free forever · Open source"),
the "Open Source & Free Forever" strip on the home page, the "$0 / Cost to join" stat in
`components/about/platform-stats.tsx` and the funding copy in `/terms` are all untouched and fine:
2.3.7 does not police in-app copy. The one crossover is that a _screenshot of_ an in-app screen is
metadata, so a captured screen must not have price wording in frame either. None does today — the
store captures shoot search, filters, profiles, the composer, alerts and /stats, and never the home
or about page — but that is now a constraint on which screens `capture-store.mjs` may shoot, not a
coincidence.

---

## Store images

Redrawn on 2026-11-29 for the redesign and for [positioning.md](positioning.md). **Rendered, not uploaded:**
the files are in `media-creator/out/store/{play,ios,ipad}/`, and the set they replace is kept beside them
in `media-creator/out/store-2026-08/`.

**What changed in how they look.** Amber on cream and espresso became the site's navy and gold on light
grey, flat, with the home hero's gold curve under the words that carry each headline, as on the social
preview card. Newsreader headlines, Atkinson Hyperlegible Next under them, the mark on a disc beside
"Compass" in the wordmark face. Every phone screen is a new capture of the redesigned app.

**What changed in what they say.** The old set argued "Don't swipe. Search." and counted filters, which
any app can print. The new one shows the three differences as objects and the two rules that produce them:

| #   | File              | Headline                                                | Screen                                                         | Why it is there                                     |
| --- | ----------------- | ------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------- |
| 1   | `01-profile`      | Find a partner and close friends who say what they want | Top of Julien's profile ("…says so on the first date")         | The home headline, over a member who does it        |
| 2   | `02-bio`          | Profiles are long. People read them.                    | His bio ("I want kids. I would rather say that early…")        | Difference 1: length, shown                         |
| 3   | `03-matters`      | Say how much each thing matters.                        | His compatibility answers, each with its importance and "Fits" | Difference 2, and the idea no other app is built on |
| 4   | `04-search`       | No swiping. You search.                                 | The people list, searched for "garden"                         | Hero fact 1, with a word no filter holds            |
| 5   | `05-message`      | First messages are a paragraph.                         | The composer at 0 / 200                                        | Hero fact 2: the rule, as the thing itself          |
| 6   | `06-conversation` | Whether it would work comes first.                      | The viewer and Julien saying what each is here for             | Difference 3, as an exchange                        |
| 7   | `07-alert`        | Nobody fits yet? Get notified.                          | An empty search and its "Get notified" button                  | The answer to "and if nobody is there"              |
| 8   | `08-open`         | Built in the open.                                      | None: the dial, three badges                                   | Who owns it. The wording of the 2.3.7 reply, kept   |

The Play feature graphic is the social preview card at 1024×500, without its price line.

**Left out, on purpose**

- **The filter sheet.** A list of filters is a claim another app can print. Its capture still exists.
- **The statistics page.** It is shot from production, which still wears the old design. It can come back
  as a ninth App Store frame once the redesign is live.
- **A number of words per profile.** The site reads it live; an image is frozen until the next upload.
  If the live average holds above about 200, frame 2's line can become "Several hundred words, in their
  own voice." Martin confirms the figure first.
- **"Free", "no ads", "no investors".** Guideline 2.3.7, above.

**Still to do**

- [ ] Upload: Play Console (phone screenshots and feature graphic), App Store Connect (6.9-inch iPhone
      and 13-inch iPad). Apple reviews new screenshots with the next version.
- [ ] Bring Nora's seeded profile (`tests/e2e/utils/space-personas.ts`) in step with the home page's
      (`web/components/home/how-it-goes-story.ts`), with its "What has to match", "What I'd prefer" and
      "What can differ" sections, then shoot frame 2 on her. Julien's bio says what he needs in prose;
      hers would show the grading itself, which is the object positioning.md asks for. The seed's bio is
      a list of paragraphs today and cannot hold headings or lists.
- [ ] Portraits for the four vegan personas without one, so a search for "vegan" can be the search of
      frame 4, as on the home page.
- [ ] The app icon is still the mark on a cream tile, beside navy and gold frames
      ([ui-redesign-plan.md](ui-redesign-plan.md) leaves it "a decision of its own").
- [x] The listing text above predates positioning.md too: "Social Connections", "Search by values, not
      photos" and the short description are the old pitch. Rewritten on 2026-11-30, in English, French
      and German.
- [ ] Paste the new listing text: Play Console (title, short and full description, three languages),
      App Store Connect (name, subtitle, promotional text, keywords and description; the name, the
      subtitle and the description are reviewed with the next version).
- [ ] French and German frames: the copy is English only, and both stores take a set per language.

**Frames 1 and 2 are one picture** (Martin's choice, 2026-11-29), cut down the middle: the phone, with
Julien's bio in it, stands on the cut and is larger than either frame could hold. The cut goes through
every line of the bio, which then reads as "a lot of writing"; what has to be read is pulled out and
stands whole on one side: the top of his profile (portrait, name, headline) on the left, one sentence of
his bio as a quotation on the right. Each half keeps its headline, since a frame is also seen alone. So
in the table above the screen of frames 1 and 2 is the same one, his bio, and `01-profile` and `02-bio`
are its two halves. `render-store.mjs --no-spread` writes the set with the two frames each on its own, to
`media-creator/out/store-single/`.

The quotation is the one place a member's words are set in type and not captured, so
`capture-store.mjs` holds the same sentence and fails its `bio` shot when the bio no longer contains it.

**To redo them** (the local stack must be running, `yarn dev:isolated`, seeded):

```bash
node media-creator/scripts/capture-store.mjs --viewer                # light screens, as the seeded viewer
node media-creator/scripts/capture-store.mjs --viewer --theme dark   # frames 3 and 6 are dark
node media-creator/scripts/render-store.mjs                          # all three canvases
```

---

## App Store Connect field mapping

The App Store splits what Play puts in two fields across four. Same copy, re-cut.

### Version-page fields

Set on the version record rather than at app creation, and editable between releases.

| Field                         | Value                          | Note                                                     |
| ----------------------------- | ------------------------------ | -------------------------------------------------------- |
| **Support URL**               | `https://compassmeet.com/help` | **Not** `/support` — that route leads to donations       |
| **Marketing URL**             | `https://compassmeet.com`      | Optional                                                 |
| **Version**                   | `1.42.0`                       | Must match `MARKETING_VERSION` in the uploaded build     |
| **Copyright**                 | `2026 Martin Braquet`          | Year + rights holder; no legal entity, so the individual |
| **Routing App Coverage File** | (empty)                        | Navigation apps only                                     |

The Support URL is the one with a trap in it. `/support` redirects to `/contribute` (it was the page
itself until 2026-11-28), which renders `web/public/md/contribute.md` and
solicits donations (it links to `/donate`, which offers Open Collective, PayPal and GitHub Sponsors). A reviewer following a "Support" link to
a donation page is a plausible rejection on an app already under guideline 1.2 scrutiny. `/help` is the
actual help page.

### App Review Information

Not part of the public listing — this is what the reviewer sees and how Apple reaches you.

**Sign-In Information.** The same demo account as Google Play: one seeded account, one backend, and
both reviewers can hold sessions concurrently. Two hard requirements:

- **Email + password**, not a social login. A reviewer cannot complete a Google or Apple sign-in on
  their own account, so the demo user must have a password set.
- **The email must be verified.** `web/lib/dev-flags.ts:16` gates `skipEmailVerification` on
  `IS_LOCAL`, so it is off in every shipped build, and `send-message-button.tsx:359` hides messaging
  behind `firebaseUser?.emailVerified`. An unverified demo account leaves the reviewer unable to
  message anyone — the core feature — which reads as a broken app rather than a locked one.

Seed it with a populated profile (photo, bio past the 200-character minimum, a few prompt answers),
a saved search, and at least one existing conversation, so search, filtering and messaging can all be
exercised without the reviewer having to create content.

Mark it as a demo account (`users.is_demo`), so members never find it or write to it, even when a
reviewer resumes its paused profile: [`demo-account.md`](demo-account.md).

**Contact Information.** Real name, a phone number Apple can actually reach, and an email that is
monitored during review — `hello@compassmeet.com` forwards, so it works. This is how Apple asks a
clarifying question instead of rejecting outright; an unreachable contact turns a question into a
rejection round.

**The draft below is superseded.** Submission 1.42.0 (11) was rejected under guideline 2.1 for
thin App Review Information; the text that answers Apple's seven questions, and the screen-recording
shot list that goes with it, are in [app-review-reply.md](app-review-reply.md).

**Notes.** 4,000 characters, and worth using properly — it is the cheapest way to pre-empt the four
rejections [ios.md](ios.md) §8 flags. Draft:

```
Compass is a free, open-source directory for finding friends, partners or collaborators based on
values and interests rather than photos. It is community-governed and non-commercial: no ads, no
subscriptions, no in-app purchases, no data sales.

DEMO ACCOUNT
The credentials above have a populated profile, a saved search and an existing conversation. Sign in
with email and password (social sign-in is available but not needed for review).

NATIVE INTEGRATION (guideline 4.2)
This is not a website wrapper. The entire web bundle ships inside the binary and loads from local
assets — the app works with no network for everything except live data. Native integrations: push
notifications (APNs via FCM), Sign in with Apple, native Google Sign-In, the iOS share sheet,
Universal Links, and data export through the Files/share sheet.

SIGN IN WITH APPLE (guideline 4.8)
Offered alongside Google on both the sign-in and registration screens.

ACCOUNT DELETION (guideline 5.1.1(v))
Settings > General > "Delete account", reachable in-app without contacting support. It deletes the
profile, messages and uploaded media, and removes the authentication record.

USER-GENERATED CONTENT AND MODERATION (guideline 1.2)
- Report: the "..." menu at the top of any profile, and inside any conversation.
- Block: the same "..." menu on a profile.
- Terms acceptance is an explicit checkbox at registration.
- The published moderation policy is at https://compassmeet.com/terms — see "Community standards"
  and "Safety tools, moderation, and holds". Reports go to human moderators.
- Accounts are 18+ only; the profile form rejects any age below 18.
- Automated spam limits put an account on hold after more than five new conversations in 24 hours.

Happy to clarify anything — the contact above is monitored.
```

Trim the sections that stop being true, but keep the guideline numbers: they tell the reviewer you
have already considered the thing they are about to check.

**Attachment.** Optional and normally skipped. Worth using only if a feature needs a walkthrough the
notes cannot carry.

### Record-creation fields (set once, immutable)

Entered when the app record is created, before any listing copy exists. None of them are public.

| Field                | Value                        | Note                                                            |
| -------------------- | ---------------------------- | --------------------------------------------------------------- |
| **Platforms**        | iOS only                     | macOS would mean a Catalyst build and its own review            |
| **Bundle ID**        | `com.compassconnections.app` | Same as Android; must match the App ID and every profile        |
| **SKU**              | `compass-ios`                | Internal only, appears in sales reports, **cannot be changed**  |
| **Primary Language** | English (U.S.)               | The listing's base language, independent of the app's `fr`/`de` |
| **User Access**      | Full Access                  | Only matters on multi-person teams                              |

The SKU is deliberately not the bundle id: it sits next to it in reports, and a distinct slug leaves
room for a matching `compass-android` if Play reporting is ever unified.

| Field                | Limit | Value                                                                 |
| -------------------- | ----- | --------------------------------------------------------------------- |
| **Name**             | 30    | `Compass: Dating & Friends` (25), the Title above                     |
| **Subtitle**         | 30    | `A page per profile, no swiping` (30)                                 |
| **Promotional text** | 170   | See below — editable without a new build, so use it for what changes. |
| **Description**      | 4000  | The full description above, minus its one paragraph about money.      |
| **Keywords**         | 100   | See below — comma-separated, **no spaces after commas** (they count). |

**Subtitle.** Difference 1 and the hero's first fact, in the 30 characters the field has. It may not
mention price, and it should not repeat the name: Apple indexes the two together.

**Promotional text** (168 chars). It sits above the description and can be changed without a new
build. It is _not_ the description, so guideline 2.3.7 applies to it: no price, and "free" counts as a
price (see "No price outside the description" above). It is the pitch sentence, whole:

```
Members write several hundred words about who they are and what has to match. You search them yourself, and a first message has to be a paragraph about what they wrote.
```

**Keywords** (100 chars). Comma-separated, no spaces. They do not repeat a word of the name or the
subtitle, which Apple indexes on its own. No competitor's name and no price (guideline 2.3.7). "dating"
was here until 2026-12-12; it is in the name now, and "partner", which left the name, took its place.

```
partner,relationship,friendship,values,vegan,altruism,serious,single,love,match,meet,slow,opensource
```

### The App Store fields in French and German

For the French and German localisations of the App Store listing. The description of each is the Play
`fullDescription` of the same language without its paragraph about money (see "Localised listings").

| Field            | Limit | French                                                                                                                                                                | Chars | German                                                                                                                                                          | Chars |
| ---------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Name             | 30    | `Compass : Rencontres & Amis`                                                                                                                                         | 27    | `Compass: Dating & Freunde`                                                                                                                                     | 25    |
| Subtitle         | 30    | `Une page par profil, qu’on lit`                                                                                                                                      | 30    | `Eine Seite Text pro Profil`                                                                                                                                    | 26    |
| Promotional text | 170   | Les membres écrivent plusieurs centaines de mots sur qui ils sont et sur ce qui doit correspondre. C’est vous qui cherchez, et un premier message fait un paragraphe. | 165   | Mitglieder schreiben mehrere hundert Wörter darüber, wer sie sind und was passen muss. Sie suchen selbst, und eine erste Nachricht muss ein ganzer Absatz sein. | 159   |
| Keywords         | 100   | `partenaire,relation,amitié,valeurs,végane,altruisme,sérieux,célibataire,amour,couple,opensource`                                                                     | 95    | `partner,beziehung,freundschaft,werte,vegan,altruismus,ernsthaft,single,liebe,kennenlernen,opensource`                                                          | 100   |

---

## Pre-submission checklist

- [ ] **No price references** in the name, subtitle, screenshots, app preview, promotional text,
      keywords or What's New — "free" included (guideline 2.3.7, above). The description is exempt.
- [ ] **Age rating 18+** on both stores. Compass carries romantic intent and user-to-user messaging;
      rating it lower invites a takedown, not just a rejection.
- [ ] **Data safety / privacy nutrition label** must match what the app does: account data, messages,
      photos, approximate location. "Data is never sold" in the description has to agree with the form.
- [ ] **Demo account** for App Store review (ios.md §8) — a seeded profile with a saved search and at
      least one conversation, so a reviewer can exercise search, messaging and the 200-character gate.
- [ ] **Account deletion** must be reachable in-app, not only on the web (`/delete-account`). Both
      stores require it for any app that creates an account.
- [ ] Re-read the description against the shipped app the week of submission. Every claim here is a
      feature that must still exist and still work.
