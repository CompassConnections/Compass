# Changelog

Release notes for Compass. `scripts/release.sh` reads the entry for the version being tagged straight out
of this file and uses it as the GitHub release body. That release body is what the [/news](/news) page
reads, via the GitHub Releases API — so an entry here only reaches users once its version is actually
tagged and released.

**Landing an entry on `main` is what releases that version.** Between releases root `package.json`
already carries the next, unreleased version (see [docs/releases.md](docs/releases.md)), so the version
number cannot be the trigger — the entry is. A version with no entry here is never tagged and never
announced.

Each entry:

- Starts with `## <version> — <date>` (the version must match `package.json`'s `version` exactly) and
  ends at the next `## ` heading or a `---` separator line — `scripts/release.sh` parses on that
  boundary. The heading itself is not part of the release body.
- Has four parts, in order, separated by two HTML comments each alone on its own line. `/news` splits on
  those exact markers (`web/lib/util/release-notes.ts`); Discord and Mastodon announce the first two
  parts only.
  1. A **title**: one bold line, `**Choose who sees each part of your profile**`. It names the release by
     its main change, from the member's side, and is the headline of the release on `/news`. Sentence
     case, no closing full stop, under about 60 characters.
  2. **Highlights**: three to five bullets, each `- **Short name.** One or two sentences.` Only what a
     member would notice without being told. These are what `/news` shows for a release.
  3. `<!--more-->`, then **everything else a member can notice**, under `### Improvements`, `### Fixes`
     and `### Trust & safety` (omit an empty one). Behind "All changes" on `/news`.
  4. `<!--tech-->`, then the **technical details**: implementation notes for contributors, under their
     own `###` headings, ending with the `**Full Changelog**` compare link. Behind "Technical details"
     inside "All changes" on `/news`.
- Ends with a **store release notes** block (see below) — the copy pasted into Play and App Store Connect
  when the build is promoted to production by hand.

A release without a title or markers still renders: no title line means the version is the heading, no
`<!--more-->` means the whole summary shows, no `<!--tech-->` means no technical section.

Template:

```
## <version> — <YYYY-MM-DD>

**One line naming the main change**

- **Short name.** What you can now do, in one or two sentences
- **Short name.** ...

<!--more-->

### Improvements

- ...

### Fixes

- ...

<!--tech-->

### Backend & API

- ...

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/<previous>...<version>

<!-- Store release notes ... (see below) -->
```

## Writing the member-facing parts

The title, highlights and "All changes" are read by members, so they follow the copy rules of
[`docs/ui-guidelines.md`](docs/ui-guidelines.md) (sections 5 and 7). The technical section is for
contributors and may name files, tables and endpoints.

- **Write what the member can now do or will notice**, in their words: "your profile", "the people you
  trust", "messages". Not how it works: no server, client, API, endpoint, redaction, websocket, cache,
  migration, recompute, table or file names.
- **The test for each line: would a member notice this without being told?** If not, it belongs in the
  technical section. Move it there; never delete it.
- **Choose the highlights.** Three to five, best first. A release with one big change leads with it and
  says the rest in "All changes". Twenty highlights is no highlights.
- **No links to repository files** (`docs/…`, source files) above `<!--tech-->`: members cannot use them.
  Links to pages of the site are fine, named by what they are ("open positions"), not by their path.
- **No em dashes.** Use a full stop, a comma, a colon or parentheses.
- **No emojis, no arrows (→), no ALL-CAPS labels, no middle-dot-joined strings.**
- **No filler**: "seamless", "empower", "unlock", "actually", "real", "every", "now with", "enhanced",
  "improved experience". If a line only says something got better, say what changed.
- **Don't repeat the title in the first highlight** in slightly different words. The title names the
  change; the highlights say what is in it.
- **"Compatible" is not a label for people**: "people who fit you", "like-minded". The score keeps its
  name where it is the thing being described.
- **Sentence case** in the title and the headings. One line per bullet idea; no sub-bullets above
  `<!--tech-->`.
- **Images**: a highlight may carry one screenshot, `![What it shows](https://…)`, under its bullet. Use
  an absolute URL (an image committed under `web/public/news/` and served from compassmeet.com), so it
  shows on GitHub and `/news` alike. Discord and Mastodon drop images.

To edit an already-published release's notes, use `gh release edit <tag> --notes-file <file>` with the
entry's body (everything under the `##` heading) — `scripts/release.sh` only runs at tag-creation time,
so it won't touch releases that already exist. Editing a release does not announce it again: the
announcement workflows fire on `published` only.

## Store release notes

CI ships Android to Play's internal track and iOS to TestFlight; promoting either to production is a
manual step in the console, and both ask for release notes in that moment. Writing them at the same time
as the changelog entry — rather than improvising them in the console — is what keeps the two consistent,
so every entry ends with a ready-to-paste block:

- It lives inside an **HTML comment**, so it never shows on the GitHub release page or `/news` (GitHub
  hides comments, and `/news` strips them before rendering). Copy it out of the raw file, not the
  rendered page.
- **Play** takes all languages in one field, tagged. Paste the whole `<en-US>…</fr-FR>` block into
  _Release notes_ on the production release; **500 characters per language**, tags excluded. Play falls
  back to `en-US` for locales with no block of their own — which is what `de` gets until a German
  listing exists.
- **App Store Connect** has no tagged format: _What's New in This Version_ is one field per localisation
  (English (U.S.), French), each up to **4000 characters**. Same copy, pasted twice, without the tags.
- Keep the two stores' text identical unless a platform genuinely differs — a line about an iOS-only fix
  has no business in the Play notes.
- **No price references anywhere in it** — "free", "no subscriptions", "donations", any figure. The
  description is the only field where Apple permits it (guideline 2.3.7, and the 1.42.0 rejection that
  established it: see [`docs/app-store-listing.md`](docs/app-store-listing.md)).
- User-facing voice, one line per item, no internals. Six to eight lines fits 500 characters; the
  changelog's "New features" section is the source to cut down from, not a section to reproduce.

Template for a new entry, at the end of that entry:

```
<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
Enter or paste your release notes for en-US here
</en-US>
<fr-FR>
Enter or paste your release notes for fr-FR here
</fr-FR>
-->
```

---

## 2.5.0 — 2026-12-31

**An AI features switch, pronouns and a new app opening**

- **One switch for the AI features.** "AI features" is asked at sign-up and kept in your settings,
  under Privacy. Turned off, auto-fill and the question box of the help pages are hidden.
  Where a feature calls an AI model, a small "AI" mark says which model, what is sent to it and what
  its answer does
- **First messages are checked without AI.** No first message is sent to an AI model. Fixed rules
  check it: 200 characters with a repeated sentence counted once, no link, no copy of an earlier
  first message, and no threat, insult, explicit word or scam phrase. A message sent back names the
  rule and what it found, so you can rephrase
- **Pronouns, Big Five aspects, and cis and trans chosen separately.** Your profile has an optional
  pronouns field, shown after your gender, with its own audience. Each Big Five trait takes its two
  aspects once the trait has a score. Where you pick who you want to meet, and in the Gender filter
  of the search, "Cis and trans separately" opens the five options
- **An app that moves with you.** The app opens on a navy launch screen that parts once the page is
  ready. A card of the people list grows into the profile and shrinks back, a conversation slides in
  over the inbox, and on an iPhone a swipe from the left edge goes back. The bottom bar marks the
  current page with a pill
- **A new constitution.** The team makes the decisions, and members can veto any of them, an
  amendment included. Introducing advertising, subscriptions or the sale of data takes a vote of the
  members. All members have the same standing, and the membership levels are gone. The terms, the
  FAQ and the values page say the same

<!--more-->

### Improvements

- The notifications page is the list alone, under New, This week and Earlier. An unread row has a
  gold dot, identical notifications are one row with their count, and the settings open from a gear
- "Where did you hear about Compass?" is asked in steps at sign-up: the channel, then the group or
  subreddit, then the post. Each step is optional
- While your profile is created, a compass dial is drawn around your main photo, and its needle
  settles on north when the profile exists
- In "New message", picking one person you never wrote to opens the first-message window, with the
  same rules and notices as the Message button of a profile
- Auto-fill opens on "By link or text". Voice is one tab away
- Letters typed in the text fields of the profile form show at once
- Opening a profile and going back asks for far less data, and pages load less code
- The page of your profile card shows the card at once, in place of waiting for its image
- After you sign in, and while an account is deleted, the page shows the loading mark until the next
  page is there
- On a wide screen, a conversation that loads shows the outline of its two columns
- On a profile, the Verified badge sits inside the Impact space pill
- The star rating has larger tap areas
- When you delete your account because you found someone on Compass, the form invites a word to the
  team
- The Covid-conscious heading reads "What I need in a partner or friends"
- The list of other places to meet people has r/cc4cc under Covid-conscious
- In the browser built into Instagram or Facebook, the sign-in page says to open it in Safari or
  your browser, or to continue with email. A blocked sign-in window says what to do
- How it works advises on what to put in a profile and what to keep for a private conversation, and
  recommends a video call early
- The FAQ says where Compass uses AI, whether it makes money from member data, why it is free and how
  it is funded, and who its members are
- The terms state what writing to someone requires: a bio of 500 characters and a verified email
  address
- How it works, the privacy policy and the terms say that the messages you sent stay in the other
  person's conversation, with no sender, when you delete your account
- A report and a deletion request are looked at within a business day, on all pages
- Google Search shows the current logo as the site's icon

### Fixes

- On phones and in Safari, the app could stay on the loading mark when a script of Google's did not
  answer
- A profile opened from the people list could arrive as a whole page load, and going back then
  reloaded the list from the top
- A member opening profiles at a normal pace could be told they made too many requests
- A privacy switch turned off came back "on" after a reload, although the change was saved. A switch
  being saved no longer holds the others
- The notification switches are saved one by one, and show the settings of the account once it has
  loaded
- "Not for me" in the inbox and "Decline kindly" in the reminder email could write "Hi Deleted user"
- On a page translated by the browser, the character count of the bio and the topics of the message
  window could end on "Something went wrong"
- On a phone, a tap on the selected star cleared the rating while the stars stayed filled
- A profile with more than 100 rare interests showed numbers in place of their names
- Auto-fill given a picture alone said only that it failed. It now says it cannot read pictures
- The title of What's new moved when the releases arrived

### Trust & safety

- The privacy policy and the terms list the AI features, all optional, and what each one sends. They
  no longer say administrators may use AI tools on profiles
- A first message with words about money or with contact details is not refused. The moderators are
  told
- Administrators have a page listing the deleted accounts with the reason given when leaving

<!--tech-->

### Backend & API

- API 1.135.1 → 1.140.0. New: `get-deleted-accounts` (administrators), `heardAboutChannel`,
  `heardAboutPost` and `utmContent` at sign-up, `recipientId` and `aiCheck` on `get-profile-gate`,
  `noAi` on the option name check. No endpoint or field that an installed app reads was removed.
  `APP_VERSIONS.latest` is 2.4.0 on both platforms
- Four migrations: `heard_about_steps` (the channel and the post, `signup_sources.utm_content`),
  `big5_aspects` (ten `big5_aspect_*` columns), `third_party_ai` (`profiles.third_party_ai`, true by
  default, owner only) and `add_pronouns`
- First messages (`docs/first-messages.md`): `OPENER_REVIEW_MODE` is `off`, so `reviewOpener` sends
  nothing to Gemini. The fixed rules are in `common/src/moderation/first-message.ts` and the word
  lists in `first-message-words.ts` (English, French, German). Between 25 and 31 December the model
  review was narrowed in steps (the recipient's profile as the sender is shown it, a second answer
  before a refusal, a threshold of 0.25, the message alone, obvious abuse only), and the code of
  the last step stays behind the switch
- The AI features switch (`docs/third-party-ai.md`): `ThirdPartyAiField` at sign-up and in the
  settings, `AiMark` beside the features that call a model. The endpoints of auto-fill and of the
  assistant are hidden in the app, not refused by the API
- Rate limiting: the read limit is doubled, to 120 at once, then 240 a minute. The directory limit
  is unchanged
- The write of a member's compatibility scores locks the accounts that still exist and leaves out
  the pairs of an account deleted meanwhile
- Three scripts, run by hand: `2026-12-27-deliver-refused-first-message.ts` delivers a first message
  refused by mistake, `2026-12-29-notify-space-ai-check-opt-out.ts` tells the members of a space
  about the switch, and `2026-12-24-french-informal-tu.sql` now matches the no-break space of two
  announcements

### Web

- A read made when a page is drawn takes the answer of the same call from the last minute. Any call
  that is not a GET forgets them, and an explicit refresh reads. Opening a profile and going back
  makes 7 calls in place of about 37, and "online" is said once a minute
- Each Vercel deployment has its own build id, so page data kept by the browser is not read as an
  outdated deployment
- The shared JavaScript goes from 839 to 604 kB gzipped: `_app` no longer reaches tiptap and
  ProseMirror, and `react-datepicker` loads with the event dialog alone
- View transitions around the page change for a card of the grid and a conversation. The pages that
  animate Back leave it out when `popstate` carries `hasUAVisualTransition`
- Firebase starts without the part that opens sign-in windows (`apis.google.com/js/api.js`). The
  pages with a Google or Apple button load it ahead of the tap
- The profile card is drawn from one layout (`web/components/og/profile-card.tsx`) by the page and
  by the link-preview image
- `useTypedText` keeps a text field of the profile form in its own state, `useChatSplit` measures
  the two columns of a conversation, and `useUser()` is "not known yet" between sign-in and the
  account
- A page change that fails and loads the page whole is reported to Sentry. Sentry drops the errors
  of Brave's wallet script and the links the profile import refuses on purpose
- `/admin/deleted-accounts` is in `APP_ROUTES`. The web manifest lists the two PNG icons that exist

### Mobile

- The launch screen (`native-splash.ts`): the Android launch theme and the iOS launch screen are
  navy with the mark, held until the page has drawn the same screen, which opens after 8 seconds at
  most. `scripts/ios_splash_mark.mjs` draws the iOS mark
- The iOS view controller turns on the back and forward gestures of WKWebView, from iOS 18
- Android `versionCode` 229 → 233, iOS build 36 → 38, both on 2.5.0

### Tooling, scripts & docs

- Tests: the API and common tests are transpiled in Jest and their types checked in
  `yarn typecheck`, with the E2E tests. The integration tests empty the tables with deletes (523
  tests in 41 s, from 111 s). 60 promise assertions that were not awaited are awaited. The E2E tests
  run on a production build of the web app and wait for what they check
- `yarn.lock` holds the versions the `resolutions` ask for, and six locked dependencies are
  refreshed (`undici`, `body-parser`, `qs`, `path-to-regexp`, `proxy-addr`, `parse5`)
- New doc: `third-party-ai.md`. `asbl.md` lists the commitments to write into the statutes, and
  `ui-guidelines.md` bans three more phrase patterns
- `CLAUDE.md`: one heavy job at a time on a shared machine, and the local and dev databases can
  always be wiped

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/2.4.0...2.5.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• One switch turns the AI features off, at sign-up and in your settings
• First messages are checked by fixed rules, with no AI
• Add your pronouns and the two aspects of each Big Five trait
• Choose cis and trans separately in who you want to meet
• The app opens on a new launch screen
• A profile grows out of its card, and a conversation slides in
• Notifications grouped by time
• Faster pages
</en-US>
<fr-FR>
• Un seul réglage désactive les fonctions d’IA, à l’inscription et dans tes paramètres
• Les premiers messages sont vérifiés par des règles fixes, sans IA
• Ajoute tes pronoms et les deux aspects de chaque trait du Big Five
• Choisis cis et trans séparément parmi les personnes à rencontrer
• L’application s’ouvre sur un nouvel écran de lancement
• Un profil s’ouvre depuis sa carte, et une conversation glisse à l’écran
• Les notifications sont groupées par date
• Des pages plus rapides
</fr-FR>
-->

---

## 2.4.0 — 2026-12-25

**Verified photos, a help box and a new conversation screen**

- **A "Verified photo" mark.** You can take a live selfie, which is matched with your main photo. A
  photo that matched carries a "Verified photo" mark, and the search has a "Main photo verified"
  filter. Once yours is verified, you can ask in your settings that first messages come from members
  with a verified photo only
- **A question box on the help pages.** On Help, the FAQ and Contact, you can ask a question about
  Compass in your own words. The answer is written from the public pages of the site and links to
  them. When they do not answer, the box hands your question over to the contact form
- **A new conversation screen.** A message shows the time it was sent, under a row for its day, and
  appears as soon as you send it. In a group, each person typing has their own dots beside their
  photo. On a phone the conversation takes the whole screen, and the formatting buttons sit in a row
  under your text
- **A flyer or a poster with your invite link.** From the invite page, you can make a printable sheet
  with your link as a QR code: one poster or four handouts, A4 or US Letter, in English or French.
  The QR code can also be downloaded alone
- **Orientation and children, whatever you are looking for.** The profile form offers Orientation,
  Kids and Desire for children to all members. They were shown only to members looking for a
  relationship. The search has the Orientation and Has kids filters for everyone too

<!--more-->

### Improvements

- A profile across a block is one line in place of an empty profile. If you blocked the member, the
  line says so and has an Unblock button. The page changes as soon as you block or unblock
- Filling your profile from a link reads more: the photos of a Google Doc, a Google Doc of up to
  20 MB, the vegan, health and Covid answers, and your maximum distance. The photo that becomes your
  profile picture is no longer repeated in your bio
- If we sent you a link to a draft profile built from your public date-me doc, you can read it as it
  would look on Compass, then claim it or delete it. A draft is not visible to members and is deleted
  after 30 days
- A space's directory has the early-growth note too, with the day the space opened and its own
  member count
- When you add several pictures or videos and one is too large or in a format we cannot read, the
  message names that file and the others are added
- A first message sent back to be rewritten reads "Not sent yet" on a plain card, with one sentence
  of advice and a shorter note under it. It was drawn as an error
- A compliment in passing no longer puts an account on hold. A first message is held for looks only
  when looks are its subject
- The photo viewer closes on a click outside the photo, its arrows stop at the first and last
  photo, and its background is dark in both themes
- The forum, the inbox, a conversation, the compatibility questions, the leaderboard and the news
  page show the outline of the page while it loads, in place of a spinner
- The steps of onboarding, sign-up and the compatibility questions slide from one to the next, and
  the browser's Back returns to the previous step of onboarding
- A tap on the bottom bar or on Back stays lit until its page is there, and a thin line at the top
  shows when a page change takes long
- Coming back to the people list and opening the profile form are faster on a phone
- In the apps, buttons, sliders and the steps of a flow give feedback under your finger
- The apps open without a white flash in dark mode. When photos cannot be resized, the originals
  are shown, and a profile that did not load says so with a button to try again
- The home page says in its headline that nobody profits while you look, and shows two short
  testimonials from members under the story
- The help page opens on the question box and the topics
- French says "tu" in all its texts. It mixed "tu" and "vous"
- The site is in English and French. German is no longer offered, and readers who had chosen it get
  English
- The Covid-conscious space is named "CC" in the bottom bar, where its name took two lines
- The list of other places to meet people has a Covid-conscious category, and the Discord server of
  r/cf4cf under Childfree
- An info icon can be reached and opened with the keyboard
- The private signal section explains itself in one paragraph, with the rest behind an info icon
- A conversation has a slim scrollbar, clear of your messages
- A finger can scroll the page across a slider. The value moves on a sideways drag or a tap
- On a profile, the notes under "Disabled" and "Chronically ill" are in the same colour as the ticks
- The logo is redrawn with clean edges, and the QR code of the invite page carries it on white
- The privacy policy lists what reaches Google and names Apple, Discord, GeoDB, UI Avatars and
  proxycheck.io. It also says that the address an account was created from is kept

### Fixes

- On a page translated by the browser, pressing a button with a spinner, pressing "Get notified" or
  scrolling the home page's example message could end on "Something went wrong"
- A second press of the sign-up button could create the account twice and end on an error
- A new member who skipped the compatibility questions saw nobody's score until their first answer
  or profile edit
- The consent banner was covered by the profile form's floating button, which hid "Allow"
- The sign-in buttons stayed disabled for several seconds after the provider's window was closed
- The home page could keep its loading mark until a reload when a request failed at start-up
- Two profiles whose username is a reserved word with a capital letter answered "Page not found"
- On an iPhone, holding a profile card or a message selected text and opened the system's Copy bar
  over the menu
- A link to a Google Doc ending in "/view" filled the bio with Google's own notice. A site's notice
  about browsers, robots or sign-in is now kept out of an imported profile

### Trust & safety

- A moderator can require the selfie check from an account whose photos look like someone else's.
  The account is on hold until its main photo is verified, and the hold lifts by itself. About, How
  it works, the FAQ, the safety guide and Values say so
- A bio, a message, a comment or a forum post shows only the pictures and videos uploaded to
  Compass. One hosted elsewhere told its host who opened the text, and when
- You receive your own compatibility scores only, and only with profiles you can open
- An account on hold can no longer react to a message or RSVP to an event
- A new account that is checked by hand before it can write is told so when it tries to write, in
  place of a notice above the people list
- A link pasted to fill a profile is refused when it leads anywhere but a public web page

<!--tech-->

### Backend & API

- API 1.128.0 → 1.135.1. New endpoints: three for draft profiles (1.130.0), photo verification and
  the help assistant, `get-ban-status` for moderators and the `rateLimit` field of a route
  (1.134.0), and the administrator's account deletion (1.135.0). `compatible-profiles` answers any
  id but the caller's with an empty map, except for an administrator. No endpoint or field that an
  installed app reads was removed. `APP_VERSIONS.latest` is 2.3.0 on both platforms
- Eight migrations: `prebuilt_profiles`, three for photo verification (`photo_verifications`,
  `profiles.verified_photo_urls`, `main_photo_verified_at` kept by a trigger,
  `verified_photo_senders_only`), `assistant_questions`, `user_blocks`, `rate_limits` and
  `rate_limit_lease`
- Rate limiting (`docs/rate-limiting.md`): every route takes from token buckets kept in Postgres
  (`rate_limits`, unlogged, `rate_limit_take` and `rate_limit_lease`), by account and by address, so
  the count is shared by all instances. The calls to paid providers take from a quota of the day.
  `RATE_LIMIT_MODE` and `PAID_QUOTA_MODE` choose between enforce, log and off. The count in memory
  stays as the fallback
- WebSocket (`docs/websocket-auth.md`): a message is 16 KiB at most and one of the four the client
  sends. A connection holds 100 topics, sends 120 messages in ten seconds and is closed after four
  minutes, when the client reconnects. An address opens 20 connections an instance. `ws` 8.23.4
- Blocks (`docs/blocks.md`): one row per block in `user_blocks`, read through
  `shared/supabase/blocks`. `me/private` still sends the two lists, filled from the table, for the
  web client and installed apps. A trigger keeps the lists of `private_users` during a deploy
- Photo verification (`docs/photo-verification.md`): Didit, off until `DIDIT_API_KEY` and
  `DIDIT_WORKFLOW_ID` are set. One session compares the main photo alone; a save compares a photo
  newly put first with a verified one. Three tries in 24 hours
- Help assistant (`docs/ai-assistant.md`): Gemini over the rendered public pages and the figures of
  `/stats`. Questions and answers are in `assistant_questions`, kept 12 months, deleted with the
  account and part of the data download. Five questions an hour per address signed out, 20 per
  account, 500 a day for the site. `/admin/assistant` lists them
- Draft profiles (`docs/prebuilt-profiles.md`): `backend/scripts/prebuild-profiles.ts` builds a
  draft from a public date-me doc (a PDF on Drive through `pdf-doc.ts`), keyed by the hash of the
  token in its link. The daily job purges expired and claimed drafts
- Profile import (`docs/profile-import.md`): `safeFetch` connects only to an address it resolved
  and checked, and follows three redirects by hand. The browser version is worked out from the date.
  `POST /internal/check-profile-import` checks each route every day
- Rich text: `contentSchema` and `stripForeignMedia` take out media that is not in our storage, on
  save and on read
- Account deletion (`docs/account-deletion.md`): `removeAccount` in `shared/delete-account.ts` is
  the one routine behind a member's own deletion and the administrator's, from the menu of the
  member's profile. The reason `admin` is kept in `deleted_users`
- Moderation: the "Private info" panel looks up the signup address with proxycheck.io
  (`PROXYCHECK_API_KEY`, optional), a VPN signup is held with the cause `signup_review`, reactions
  and RSVPs go through `assertCanWrite`, and a first message sent back is quoted in #reports
- Sign-up computes the new member's pair scores, and a request that loses a race for the same
  account is answered 409
- PostHog receives events from a deployed production build only (`POSTHOG_ENABLED`), from the web
  app and the API
- Storage rules: `user-images` is create-only from the client. The rules are deployed apart from
  this release
- Two scripts for the live database, run by hand: `2026-12-24-french-informal-tu.sql` (the
  compatibility questions and three announcements) and
  `2026-12-24-home-testimonials-translation-fr.sql`

### Web

- Conversation: `MessageTime`, `DaySeparator`, `useHideBottomNav`, `TypingIndicator` with the
  typers as users, an optimistic bubble that the stored message takes over, and the composer's
  format row. `BackButton` reads `navigation.canGoBack` and takes a `fallbackHref`
- `/flyer` (`docs/invite-flyers.md`): one painter behind the preview and the file, PDF and PNG made
  in the browser, `utm_medium=flyer` on the link. The hero's copy is in `hero-copy.ts`, and
  `useTFor` gives the strings of another language than the interface's
- `/verify-photo`, `/your-draft` (a `draft` prop of `ProfileInfo`) and the ask box of `/help`,
  `/faq` and `/contact`
- German is removed from `LOCALES`. A stored `de` goes through `toSupportedLocale` and reads as
  English (`docs/internationalization.md`, "Removing a language")
- Loading: `DrawnNearScreen` for the cards of the people list, `useAfterFirstPaint` for the lower
  half of the profile form, `RouteProgress` and `lib/navigation-pending.ts` for a page change in
  progress, skeleton rows in place of spinners, and the View Transitions API between steps
- Text that a browser's translation replaces has a span of its own in `Button`, the "Get notified"
  button and the home page's example message
- The Supabase client is created without a session, so it takes no lock shared between tabs
- The admin pages have no `IS_LOCAL` bypass. A test administrator is seeded locally and on dev
  (`docs/testing.md`, "Test accounts")
- Sentry drops the errors of a Safari extension and of Brave's own scripts on iPhone, and the
  notifications fetch keeps its list when it fails

### Mobile

- `@capacitor/haptics`, six kinds of feedback in `web/lib/haptics.ts`
- The iOS app is built on the `macos-15` runner again: a build made with the iOS 27 SDK and no
  scene lifecycle closes at launch on iOS 27 (`docs/ios.md`, `ios/README.md`)
- The Android WebView takes the page's background, and the theme script is inline in `<head>`
- Android `versionCode` 224 → 229, iOS build 32 → 36, both on 2.4.0

### Tooling, scripts & docs

- New docs: `product-principles.md`, `threat-model.md`, `rate-limiting.md`, `blocks.md`,
  `photo-verification.md`, `bad-actors.md`, `ai-assistant.md`, `prebuilt-profiles.md`,
  `profile-import.md`, `invite-flyers.md`, `account-deletion.md` and `instagram-videos.md`
- Skills for the checks that run on a schedule (`.claude/skills/`): docs, Sentry, security,
  dependencies, public pages, `/elsewhere`, flaky tests, dead code and bundle size, with
  `web/scripts/bundle-sizes.mjs`
- `yarn dev` reads `.env.dev` and `yarn prod` reads `.env.prod` first. `scripts/two-accounts.mjs`
  signs in as the member and the administrator at once
- `media-creator` renders an Instagram carousel for each space and the link card with the new
  headline (`og-card-v4.jpg`)
- `AGENTS.md` points at the `CLAUDE.md` files, and `SECURITY.md` describes the rate limiter as built

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/2.3.0...2.4.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• Verify your main photo with a live selfie, and filter the search by verified photo
• A question box on the help pages, answered from the site's own pages
• Conversations show the time and the day of each message
• Your message appears as soon as you send it
• Make a flyer or a poster with your invite link
• Orientation and children answers for all members
• The app gives feedback under your finger
• Faster page changes
</en-US>
<fr-FR>
• Vérifie ta photo principale avec un selfie en direct, et filtre la recherche par photo vérifiée
• Une boîte à questions sur les pages d’aide, qui répond à partir des pages du site
• Les conversations affichent l’heure et le jour de chaque message
• Ton message apparaît dès que tu l’envoies
• Crée un flyer ou une affiche avec ton lien d’invitation
• Orientation et enfants : des réponses pour tous les membres
• L’application réagit sous ton doigt
• Des changements de page plus rapides
</fr-FR>
-->

---

## 2.3.0 — 2026-12-15

**Other places to meet people, and a clearer gender choice**

- **Other places to meet people.** Compass is still small, so a search sometimes finds few people.
  When it finds fewer than ten, a line under the results leads to a list of communities outside
  Compass: subreddits, Discord servers, Facebook groups and a directory of date-me docs, for vegans,
  for people who write long profiles and for the childfree. The list is for members
- **Your profile link for those places.** With a public profile, the page gives you its link to copy.
  Where links are allowed, you can introduce yourself there with your Compass profile in place of a
  new presentation, and it stays up to date
- **"Trans too" in the gender choice.** Where you pick who you want to meet, and in the Gender filter
  of the search, Women, Men and Non-binary are followed by one "Trans too" switch. It replaces the two
  options that sat behind "Show trans genders", so including trans people or not is a choice you can
  see
- **A plain line when a preference leaves trans people out.** Where two profiles differ on gender
  only because one of them has not included trans women or trans men, the line says so: "They have not
  included trans women in who they want to meet", in place of "You are not each other's preferred
  gender"

<!--more-->

### Improvements

- The members shown on the home page, on a space's page and on About appear from the first member
  who agreed to be shown there
- A first message from a Compass admin has "Reply" alone under it, and its reminder has no "Decline
  kindly" link. You can still close the conversation from its menu
- On a profile, the "Prefers you ..." line under Cannabis and Psychedelics lists its options in one
  order, from using it to not using it
- A gender sought with its trans counterpart reads "women (cis and trans)", in place of "women
  (including trans)"
- The "Something went wrong" screen names the version of the app you have, so a screenshot of it
  tells us which version to look at

### Fixes

- When a space opens after your version of the app was made, the app leaves that space out until you
  update. On 2.1.0, members of the new Covid-conscious space got "Something went wrong" on all pages
- In French and German, the "Prefers you ..." line joined its last two options with the English "or"
- On a phone, a long error on the "Something went wrong" screen pushed the text past the left edge.
  It now wraps

<!--tech-->

### Backend & API

- API 1.127.1 → 1.128.0, with no change to an endpoint's contract. `APP_VERSIONS.latest` is 2.2.0 on
  Android and iOS (it was still 2.0.0), so an app older than 2.2.0 reads a page it lacks as "Update
  Compass to see this". `minimum` and `recommended` stay at 0.0.0
- The day-3 reminder of an unanswered first message (`send-answer-reminders.ts`,
  `answer-reminder.tsx`) drops the "Decline kindly" link and the short-no sentence when an admin
  wrote the message. `decline-first-message` still accepts a decline, so builds from before 2.3.0
  keep working
- No migration

### Web

- Values a build does not know (`docs/app-updates.md`): an installed app keeps the lists it was built
  with, so the client checks a value from the API before reading a list with it. `useSpaces` and
  `SpaceLabels` drop a space that is not in `SPACES`, and `forumCategoryInfo` lets a forum category
  the build lacks be named from its key. The API is unchanged. Builds up to 2.2.0 do not do this:
  raise `minimum` to 2.3.0 on both platforms before opening a new space
- `/elsewhere`: the list is `ELSEWHERE_PLACES` in `common/src/elsewhere.ts`, typed by hand. The page
  is signed-in only, `noindex`, out of the sitemap and in `APP_ROUTES` at 2.3.0. `ElsewhereLine` in
  `profile-grid.tsx` shows under an empty search and under fewer than ten results (`FEW_RESULTS`); in
  a space it leads to that space's category, and the Covid-conscious space has none yet. The
  underlined row link of `/organization` moves to `site-link.tsx`
- Gender pickers: `GendersPicker` and the search's Gender filter share `ModifierPill`. Stored values
  are unchanged (`female` with the switch is `female` and `trans-woman`), and a stored list the switch
  cannot say is shown as the five checkboxes and kept. The filter's summary is a count when the
  switch is on
- The gender dealbreaker's wording for a trans member is in `compatibility-factor-labels.ts`, from
  `stated-mismatches.ts` and `compatibility-util.ts`. Which pairs are a dealbreaker is unchanged
- `MIN_MEMBER_ROW` (was 4) and `MIN_SPACE_FACES` (was 3) are 0, and the hero's member no longer
  stands in the row
- Sentry: `error-boundary.tsx`, `_app.tsx`, `profile.tsx` and `optional-profile-form.tsx` imported
  `@sentry/node`, the API's package at another version, whose calls find no client in the browser.
  From 2.0.0 to 2.2.0 no crash caught by the error screen reached Sentry, and the `nativeApp.*` tags
  of `_app.tsx` were never set. They import `@sentry/nextjs`, and ESLint refuses the other in `web/`
  (`no-restricted-imports`). The extraction and transcription reports no longer attach what the
  member pasted or the account object
- The error screen prints `buildLabel()` (`web/lib/build-label.ts`): the version the bundle was built
  at and the platform in an app, the commit on the website. `/sentry-example-page` has a "Crash While
  Rendering" button, which throws while the page is drawn and so goes through that screen

### Mobile

- fastlane 2.238.0 → 2.242.0: with Xcode 27, an upload that altool reports as succeeded no longer
  fails the iOS job (`ios/README.md`)
- Android `versionCode` 221 → 224, iOS build 31 → 32, both on 2.3.0

### Tooling, scripts & docs

- New doc: `elsewhere.md`. Updated: `app-updates.md` (values a build does not know, and raising
  `latest` once a release is submitted for review), `sentry.md` (the import rule, and how to check
  that reports arrive), `releases.md`, `closed-conversations.md`, `waiting-answers.md`,
  `first-messages.md`, `profile-fields.md`, `filters.md` and `user-acquisition.md`

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/2.2.0...2.3.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• A list of other places to meet people, when a search finds few
• Copy your profile link to introduce yourself there
• One "Trans too" switch where you choose who you want to meet
• A clearer line when a preference leaves trans people out
• The error screen names your version of the app
• The app keeps working when a new space opens
</en-US>
<fr-FR>
• Une liste d’autres lieux où faire des rencontres, quand une recherche trouve peu de monde
• Copiez le lien de votre profil pour vous y présenter
• Un seul bouton « Trans aussi » là où vous choisissez qui rencontrer
• Une phrase plus claire quand une préférence exclut les personnes trans
• L’écran d’erreur indique votre version de l’application
• L’application continue de fonctionner à l’ouverture d’un nouvel espace
</fr-FR>
-->

---

## 2.2.0 — 2026-12-13

**A Covid-conscious space, and first messages kept in sight**

- **Covid-conscious space.** A space for people who take precautions against COVID and other airborne
  illness. You join it with a tick on your profile, say which precautions you take, why, and what you
  need in a partner, and search the people who do the same. It has its own forum category
- **Health and accessibility.** A section of the profile form where you can say that you are
  disabled, chronically ill, covid-conscious, or open to COVID precautions for a partner or a close
  friend. You choose who sees each one, and search has a filter for the first three
- **Waiting for your answer.** A first message you have read and not answered stays at the top of
  your inbox, with "Reply" and "Not for me" under it. The messages icon carries a mark while one
  waits, and you get one reminder after three days
- **Unsaved profile changes are kept.** Leaving the profile form with changes you have not saved asks
  first, and the changes stay on your device: your next visit offers to restore them. A sign-up you
  left comes back with what you had entered
- **Where your profiles differ.** Before you write to someone for the first time, the message box
  lists where the two of you differ on what each asked for: the dealbreakers, the age range and the
  distance. The person you write to reads the same list. Nothing is refused

<!--more-->

### Improvements

- The number on the messages icon counts the conversations you have not opened, on the messages page
  too, and goes down as you open each one. Opening the inbox no longer clears it
- A conversation in the inbox has a menu, with a press and hold on a phone or the "..." that shows
  under the pointer: View profile, Mark as read, Mute, Close conversation and Block
- On a wide screen, a group conversation shows its members beside it, and the profile of the one you
  pick. The sender's first name stands above their messages
- Pictures and videos at the start of a message show above its text at full size, as those at the end
  already did
- A message shows no time in its first minute, where it used to read "12s"
- The reminder about a first message comes once, by email and notification, and follows your settings
  for new messages. Its "Decline kindly" link opens the short no for you to edit, and sends nothing
- Members of the Impact space can turn on "Only verified members can write to me first" in the
  settings. It applies to new conversations only, and you can still write first to anyone
- When someone takes first messages only from verified members, or only from people in their space,
  the message button stays and the message box says why, with your way past it
- A request for the Impact space's Verified badge asks for your LinkedIn profile first, filled in
  from your Compass profile when it is listed there. It stays optional
- Covid-conscious members answer "Indoors, I mask" and "I also", and can add other precautions in
  their own words. Inside the space, "Include people open to precautions" adds to your search the
  people outside it who ticked "Open to COVID precautions"
- On a profile, Health and accessibility sits right below Details, and the covid answers have a
  section of their own under the bio
- "Why I'm vegan" and "Why I take doing good seriously" can be as long as a bio, and the box grows as
  you type
- A card in the directory shows the headline whole. Inside a space it shows the bio, and the member's
  words about the space only when there is no bio
- The People page and the directory of each space carry the same row of places to search, with the
  one you are in filled
- On a phone, a profile has a Back button, which returns to the space you came from
- The Share button of a profile card opens the share panel: the link to copy, then your phone's share
  sheet or X, LinkedIn and Facebook
- The bio editor on your profile page keeps what you typed until it is saved
- A member who agreed to be featured can be shown on the home page with a members-only profile. The
  profile itself stays for members
- Sign-up moves to the next step after auto-fill by voice, and a failed auto-fill keeps the recording
  and its transcript
- The Donate page takes cards directly, on an amount you can change. PayPal and GitHub Sponsors stay,
  and Open Collective leaves the page. The donate icon in emails opens the Donate page
- The download page and the FAQ link to an Android file (APK) for phones without Google Play, and
  the FAQ gives the versions the apps need: Android 7.0 and iOS 16.4
- In the stores, the app is named "Compass: Dating & Friends"
- The home page opens on "No swiping. You search people yourself." and "Truly free. No ads, no
  paywall." Where the site and the texts you share said "long profiles", they say that a profile is a
  page long
- The home page and the page of each space end on a testimonial, from a member of the space when
  there is one. On a phone, the photo sits under the quote
- The member at the top of the home page is no longer repeated in "Who's here", and the spaces page
  shows different members under each space
- The page of a space gives the share of first messages answered between its own members
- The About, values and press pages say how the way an app earns money shapes what it builds
- The press page is a plain list of the coverage, with a section of posts about Compass by members
  and other people
- The footer links to the forum for members, and the form of a new proposal points to the forum's
  Ideas category for an idea that is not clear yet
- The referral leaderboard names members who can be found only in their spaces
- The Vegan space is named "Vegans" in the phone's bottom bar
- Links to the Impact and Covid-conscious spaces preview with the headline of their page
- The email about an unfinished sign-up says what finishing the profile brings

### Fixes

- A message in a group conversation notifies its members. It used to reach only those who had the
  app open
- After you change your email address in the settings, emails from Compass go to the new address
- The inbox shows unread conversations as unread from the start, not after a second, and a first
  message from someone new counts as unread
- A notification of a message that quotes another or holds a list marks the quote and the list
  items
- The messages menu opens over the inbox, not under it
- A menu opened by a press and hold stays open when the finger lifts
- Typing in the bio editor no longer slows down as the text grows, and a save that fails leaves the
  editor open
- A panel opened inside a dialog stays by its button when the page under it grows
- The sidebar marks the page you are on whatever follows its address, and the bottom bar lights your
  photo on your own profile only
- A member who paused their profile is no longer featured on the home, About and space pages

### Trust & safety

- A new account can start 3 conversations a day in its first 48 hours. A fourth is refused with a
  sentence saying so, without a hold
- In an account's first 7 days, a first message is delivered only once the automatic check has read
  it. When the check is unavailable, the sender is asked to try again
- In your first week on Compass you can post 10 forum replies a day
- An account is put on hold when members it wrote to report it, until a moderator has read the
  reports: one report in the account's first 7 days, two members after that. Only reports from
  members who joined at least 14 days ago count. The account is told that members reported it, not
  who or how many
- A forum post that two established members report is hidden until a moderator restores or removes
  it, and reads "Hidden after reports"
- An account that is deleted while banned or on hold keeps its ban if the same email address signs up
  again. Compass keeps a fingerprint of the address for this, never the address, and for 90 days in
  the case of a hold. The privacy policy and the page to delete an account say so
- When a first message puts its sender on hold, the moderators read that message, which was not
  delivered. The privacy policy says so
- Compass records where a new member came from: the campaign tags of the link they followed and the
  site it was on, without the page. Only administrators read it, and it is in your data export and
  the privacy policy
- Error reports sent from the site and the apps carry your account id and username when you are
  signed in, so that a fault can be traced. The privacy policy says so
- The report reason "Is not covid-conscious" is offered about a member who says they are
- The account that the app stores' reviewers sign in with is hidden from members

<!--tech-->

### Backend & API

- Covid-conscious space and health ticks (`docs/covid-conscious-space.md`): `covid-conscious` joins
  `SPACE_SLUGS`, with the tick as its rule, checked on save and on every read (`saysCovidConscious`
  beside `saysVegan` in `common/src/spaces.ts`). `update-profile` takes `space_join` as one slug or a
  list, joins each space whose rule the saved profile meets and takes the member out of each space
  the save unticks. `get-profiles` takes `has_disability`, `has_chronic_illness` and `covid_conscious`
  (yes, no or left out; "no" is whoever did not tick, and a tick hidden from members counts as not
  ticked) and `include_covid_open`, the one filter that widens: inside the space it adds the people
  outside it who show "Open to COVID precautions" to members. Each tick is a field of
  `common/src/profiles/visibility.ts` with its own audience. A tick is saved as null when unticked
- Waiting answers (`docs/waiting-answers.md`): `get-channel-memberships` carries
  `first_message_user_id`, `first_message_time` and `has_written` for each channel, from metadata
  alone. The numbers are in `common/src/waiting-answers.ts`: shown as waiting for 365 days, one
  reminder for a first message 3 to 30 days old. `sendAnswerReminders` picks the conversations in SQL
  (unanswered, not closed, not muted, nobody banned, sender not reported), skips a block, follows the
  member's settings for new messages on each channel and claims the conversation
  (`answer_reminder_time`) before sending. It runs in the daily search-alert job and at
  `POST /internal/send-answer-reminders`, which takes a dry run
- Group messages (`docs/push-notifications.md`): `private-messages.ts` returned as soon as a channel
  had more than one other member, so a group message notified nobody. Each other member still in the
  group who has not muted it gets a push, titled with the group's name as their app shows it
  (`groupChatName` in `common/src/chat-message.ts`) with the sender's name in the text, and no
  email. A 1:1 channel is one with exactly two member rows, so a group that shrank to two is no
  longer emailed as a 1:1
- Verified senders (`docs/spaces.md` §5.3): the new authed `update-space-settings` stores
  `verifiedSendersOnly` on the membership. `assertVerifiedWhereAsked` (`helpers/blocks.ts`) runs in
  `create-private-user-message-channel` after the lookup of an existing conversation and answers 403
  with `VERIFIED_SENDERS_ONLY_CODE`. The profile endpoints set `needs_verification_to_write` for a
  reader without a conversation. `request-space-verification` takes an optional `linkedinUrl`
  (`toLinkedinUrl` in `common/src/space-verification.ts`), asks for at least one of the LinkedIn
  profile, another link or files, and never posts the address to #reports
- Automatic moderation (`docs/automatic-moderation.md`): `holdIfReportedEnough`
  (`helpers/report-holds.ts`) runs on each report before the response and holds the account as
  `under_review` with the cause `reports` (`REPORTERS_TO_HOLD`, `REPORTERS_TO_HOLD_NEW_ACCOUNT`,
  `REPORTER_MIN_ACCOUNT_AGE_DAYS` in `common/src/moderation/ban.ts`). Staff are never held by
  reports. A new account's fourth conversation in 24 hours is a 429 with no hold
  (`MAX_NEW_CHANNELS_PER_DAY_NEW_ACCOUNT`, `NEW_ACCOUNT_HOURS`). A first message with no verdict from
  the model is a 503 in the sender's first `OPENER_REVIEW_REQUIRED_DAYS`, where a model key is set.
  `maxForumRepliesPerDay` is 10 in a member's first 7 days. Two reports from established members
  hide a forum post (`FORUM_REPORTERS_TO_HIDE`), once
- Banned addresses: an account deleted while banned or on hold leaves `keyedFingerprint` of its
  normalised address in `banned_emails` (`backend/shared/src/moderation/banned-emails.ts`). A signup
  with the same mailbox starts under that ban and is posted to #reports without the address. Lifting
  the ban clears the row, and a hold's row expires after `BANNED_EMAIL_HOLD_TTL_DAYS`
- The #reports post of a hold placed for a first message ends with the message in a code block,
  cropped to Discord's limit. Only a message that was not delivered is quoted
- Demo account (`docs/demo-account.md`): `users.is_demo`, set by hand, leaves the account out
  wherever a paused profile is left out: the grid, the feed, name search, the profile page, the
  member counts, the emails, the outreach tools and the two functions the anon key reaches. Members
  cannot open a conversation with it
- Sign-up source: `create-user-and-profile` takes an optional `signupSource` (`utmSource`,
  `utmMedium`, `utmCampaign`, `referringHost`; `common/src/signup-source.ts`), written to
  `signup_sources` in the account's transaction. `get-private-user-admin` returns it with the
  referrer and the answer to "Where did you hear about Compass?". `me/data` exports it
- The new authed `me/sync-email` copies the address Firebase holds into `private_users.data`. It
  takes no address, so a member cannot point notifications at one they do not sign in with
- Testimonials: `get-testimonials` takes an optional `space` and puts the testimonials set to it
  first, and `update-testimonial-status` takes `homeSpace`
- Stats: `firstMessageRepliesMeasured` carries the measured reply rate with no floor on the ratio,
  and `spaces.<slug>.firstMessageReplies` the rate between two members of a space, under the two
  floors
- Spotlights: the public read requires a member who is on Compass (not paused, not banned, not a
  demo account) and no longer a public profile. The referral leaderboard no longer leaves out
  space-only members
- `richTextToString` follows the structure of the text: a quote in quotation marks, list items with
  a bullet or their number, nested lists indented, a table one row per line. `jsonToMarkdown` numbers
  lists, quotes each line with "> " and keeps bold and italic marks off the spaces beside a word
- Sentry (`docs/sentry.md`): the production API reports its errors for the first time, errors only,
  with the endpoint and the member's id passed with the event. `/internal/livez` is what Sentry's
  uptime monitor requests
- `updateProfile` and `convertUserToSQL` no longer accept the generated columns `bio_tsv` and
  `name_username_vector`. Some VPN providers are commented out of `VPN_ASNS` after false positives
- Emails: the footer's donate icon opens `/donate`, and the unfinished sign-up and new-message emails
  are reworded
- API version 1.116.0 → 1.127.1, all additive

### Database & deploys

- `20261206121501_testimonial_home_space.sql`: `testimonials.home_space`
- `20261208140338_answer_reminder.sql`: `answer_reminder_time` on `private_user_message_channels`
- `20261208230609_signup_sources.sql`: `signup_sources`, one row per member, RLS with no policy and
  no grants
- `20261209135841_verified_senders_only.sql`: `space_members.verified_senders_only` and
  `space_verification_requests.linkedin_url`
- `20261210111512_health_and_covid_conscious_fields.sql`: `has_disability`, `has_chronic_illness`,
  `covid_conscious`, `covid_precautions` (GIN index), `covid_details` and `covid_partner_needs` on
  `profiles`, with the search text rebuilt to read the two free texts
- `20261210112621_forum_covid_conscious_category.sql`: `covid-conscious` in the category check of
  `forum_threads`
- `20261210223621_demo_accounts.sql`: `users.is_demo`
- `20261211125403_covid_precautions_other.sql` and `20261211130458_covid_open_to_precautions.sql`:
  `covid_precautions_other`, read by the search text, and `covid_open`
- `20261211215430_forum_hidden_after_reports.sql`: `hide_decided_by` on forum threads and replies
- `20261212125313_banned_emails.sql`: `banned_emails`, an HMAC of the address and the ban it had
- `backend/scripts/2026-12-06-sync-changed-emails.ts` brings over the addresses changed before
  `me/sync-email` existed, dry run by default. To be run by hand
- `cd-android.yml` and `cd-ios.yml` compare the build counter before the push with the one after, so
  the commit raising it can be anywhere in the push, and both upload the bundle's source maps to
  Sentry. `cd-android-apk.yml` refuses an APK that carries Play's installer check (`com.pairip`) and
  takes a `version_code` to attach a rebuild of a released version
- The link cards are `og-card-v3.jpg`, `og-card-vegan-v2.jpg`, `og-card-impact-v3.jpg` and
  `og-card-covid-conscious-v2.jpg`. A card is cached by its URL, and the earlier files stay in the
  build for links already shared

### Web

- Inbox: seen times are one store (memory and `localStorage`, per member) shared by the badge and
  the inbox, with `NEVER_SEEN` for a conversation the server has no row for. `inboxView`
  (`lib/inbox-views.ts`) and `isUnread` are shared by the messages page and the icon, and
  `isWaitingForAnswer` decides the "Waiting for your answer" group. The badge asks for the list at
  most once a minute. `inboxRowActions` (`lib/inbox-row-actions.ts`), `useHoldMenu` and `PressMenu`
  draw the row menu, and `LeaveChatModal` and `unmuteChat` are shared with the conversation page
- Conversations: a group gets the two-column layout with a member list and a picked profile.
  `splitEdgeMedia` in `picture-only.ts` replaces `splitTrailingMedia`. `useIsOlderThan` hides the
  time of a message under a minute old. `?decline=1` opens the kind decline in the composer.
  The differences between two profiles are worked out in the browser from the profiles as each
  reader is sent them, so a hidden field says nothing. The "Open profile" button of the chat's
  profile panel is quieter
- Profile drafts (`docs/profile-drafts.md`): `lib/profile-draft.ts`, `hooks/use-profile-draft.ts`,
  `profile/draft-offer-modal.tsx` and `hooks/use-leave-guard.ts`. A draft holds the fields that
  differ from the saved profile, is written a second after the last change and when the page is
  left, and is kept for 30 days in `localStorage`. `ConfirmModal` takes `dismissible={false}`. The
  bio editor reads its length with `useEditorState` in place of a listener added on each render
- Covid-conscious space: `/covid-conscious` with its landing page, onboarding step and directory,
  `CovidSpaceNotes` in the form, and the space's section in every export format. The page is in
  `sitemap.xml`. The main home page lists the space once it has `MIN_SPACE_COUNT_SHOWN` members
- Directory: `useRenderedLines` counts the lines a card's headline takes and gives the excerpt the
  rest of six. The scope row is the same on `/people` and each space's directory. `LongTextarea`
  shares the bio editor's `fieldMaxHeight`
- Home and info pages: the hero's member is left out of "Who's here", the closing block is a
  testimonial on each page, and the pitch strings have new keys in English, French and German
  (`docs/positioning.md` §6). `/press` is rows between hairlines. `/donate` builds a Stripe payment
  link with the amount in the address (`donationUrl`), and the leaving screen offers $100 and $200
- Sentry: the client drops four errors nobody would act on, groups failed fetches by host, and
  tags each event with the member, the API call and the state of the device. A websocket message
  lost under a pending subscribe is `WebsocketUnavailableError`, handled by the subscription hook
- Admin: "Sign-up source" under Private info, "Profile visible to" in the profile's "…" modal, "Also
  shown on" at `/admin/testimonials`, and members-only candidates marked with a lock at
  `/admin/spotlights`
- Smaller: the modal root is pinned to the viewport, the messages menu's row no longer makes a
  stacking context, the sidebar compares the path without its query, and the settings page calls
  `me/sync-email` after Firebase accepts a new address. `IS_ANDROID_APK_PUBLISHED` is true

### Mobile

- The iOS pods are raised to the app's 16.4 deployment target in `post_install`, for the Xcode 27
  runner
- The 2.1.0 APK was rebuilt as `versionCode` 214 without Play's installer check
  (`docs/apk-distribution.md`)
- Store listings: the title is "Compass: Dating & Friends" ("Compass : Rencontres & Amis", "Compass:
  Dating & Freunde"), and the descriptions follow the new pitch in the three languages
- Android `versionCode` 213 → 221, iOS build 30 → 31, both on 2.2.0

### Tooling, scripts & docs

- `scripts/fastlane-metadata.mjs` writes `fastlane/metadata/android/` from the store listing, and
  with `--notes` the release notes of a version from its entry here
- `CLAUDE.md` says what "commit" means and that no new file over 50 kB is committed without asking
- New docs: `covid-conscious-space.md`, `waiting-answers.md`, `automatic-moderation.md`,
  `profile-drafts.md`, `demo-account.md`, `sentry.md` and `user-acquisition.md`. `marketing-copy.md`
  is removed. `spaces.md`, `first-messages.md`, `forum.md`, `push-notifications.md`,
  `closed-conversations.md`, `reply-rates.md`, `positioning.md`, `page-roles.md`, `releases.md`,
  `apk-distribution.md`, `app-store-listing.md`, `money-pages.md` and `ui-guidelines.md` are updated

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/2.1.0...2.2.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• Covid-conscious space, for people who take precautions against COVID
• Say on your profile that you are disabled, chronically ill or covid-conscious
• First messages you have not answered stay at the top of your inbox
• Unsaved profile changes are kept, and offered back
• See where your profiles differ before you write
• A menu on each conversation of the inbox
• Notifications for group messages
</en-US>
<fr-FR>
• Espace Covid-conscient, pour les personnes qui se protègent du COVID
• Indiquez sur votre profil un handicap, une maladie chronique ou vos précautions
• Les premiers messages sans réponse restent en haut de la messagerie
• Les modifications de profil non enregistrées sont conservées
• Voyez où vos profils diffèrent avant d’écrire
• Un menu sur chaque conversation de la messagerie
• Des notifications pour les messages de groupe
</fr-FR>
-->

---

## 2.1.0 — 2026-12-05

**A forum for members, and a kind way to say no**

- **Forum.** A place to talk with other members in the open: spreading Compass, using it well, ideas,
  meetups, contributing, and a category for each of the Vegan and Impact spaces. Only members can
  read it
- **Not for me.** Under a first message you have not answered, "Not for me" writes a short, kind no
  that you can send as it is. Sending it closes the conversation, and a closed conversation takes no
  more messages until the person who closed it reopens it
- **Notifications that hold the conversation.** A conversation's messages show together in its
  notification, not only the latest one. On Android it carries the sender's photo, and you can reply
  from the notification without opening the app
- **Photos shown whole.** A profile shows each photo in its own shape, with no sideways scrolling: as
  many as fit beside the text, and the rest under the bio
- **Include the conversation in a report.** When you report someone from a conversation between the
  two of you, you can attach it, so that an administrator reads both sides, and mark the message the
  report is about

<!--more-->

### Improvements

- You close a conversation between two people from its menu ("Close conversation", in place of "Leave
  chat"). It moves to "Closed conversations" in the inbox, where you can read it and reopen it
- Under the box of a first message, a switch tells the other person that a short "no" is a fine
  answer. It is on until you turn it off
- Pictures and videos in a conversation show at a readable size, without a bubble. Pictures at the end
  of a message sit under its text
- The conversation list says "Typing…" while someone is writing to you
- The up arrow in an empty message box edits your last message, and Cancel asks before it discards an
  edit you changed
- Opening a conversation clears its notifications. On Android, the notification of a first message
  has a "View profile" button
- Vegan and Impact answers have their own sections under the bio, such as "Why I've been vegan for 6
  years", in place of one grey line beside the diet. On your own profile, a pencil opens the field
- The bio and the line of location, age and gender are darker and easier to read, and the sections of
  a profile are evenly spaced
- A note written on a compatibility prompt reads as the member's own sentence. A prompt hidden until
  you answer it shows its question and one "Answer yourself" button
- Connection goals take one row when they fit, captions are centred under their photos, and the
  profile beside a conversation shows the other photos under the bio
- The Verified badge sits beside the name, and the supporter badge is quieter
- In the Impact space, a card shows a member's paths as an icon and a word each, and the time path is
  called "Volunteering". "How this space works" has a "Get verified" link, and the space's numbers
  say how many effective altruists it has
- Settings has a list of blocked members, with Unblock beside each. Hiding a profile, blocking a
  member and signalling interest privately each say what they do at the button, and help explains
  how hiding differs from blocking
- Proposals open on "Trending" and on those you have not voted on. Status, your vote and the order
  are three dropdowns in one row
- Referrals has a link to the page your invite opens, and a form to suggest a place where Compass
  would fit. Sign-up has an optional question on where you heard about Compass
- Sign-up moves to the next step by itself when auto-fill succeeds
- Signing out takes you to the home page
- When you come back signed in, the home page shows the loading mark from the start, not the
  visitors' page
- The home page shows as many different members as it can, its story follows the scroll at the pace
  of the page, and its last line is "Your turn to say what you want"
- The share of first messages that get a reply is shown on the home, About, stats and space pages
  only when it is 70% or more. Below that, the home and space pages show the share of members
  looking for a relationship
- The member figures above the People directory are read live, and "this month" on stats counts the
  last 30 days
- Stats is translated into French and German, with numbers and dates in your language's format. The
  "Based on N members" note is behind an info icon, and the messages panel is named "Messaging"
- A testimonial shows in your language when it has a translation, marked as translated, with a link
  to the member's own words
- The page on the compatibility score has a two-sentence introduction, a section on how much to
  trust the score, and a heading for each study
- The French of the home and About pages is rewritten to read as French
- The new-message email states the daily limit once, the emails about being added to a space are
  rewritten, and the donate icon in the email footer is a hand holding a heart

### Fixes

- Older messages load when you scroll up in a conversation, and the view stays on the message you
  were reading
- A long message no longer stops later notifications from reaching the receiver's phone
- Clicking a message notification on the web opens the conversation once, not once per message
- Notifications about spaces, likes and ships no longer show as an empty row in an app that has not
  been updated
- A profile card no longer sinks as if pressed when a scroll starts on it
- In the apps, opening the bio tips no longer loses what you entered in sign-up or the profile form,
  and the phone's back button goes back one sign-up step
- The typing dots in a conversation are visible
- A cleared bio no longer leaves an "About me" heading over nothing
- The Big Five tooltips are no longer cut off at the top of the Personality section
- The selected chip of a filter has one edge, not two
- The Compass name in the phone's "More" drawer lines up with the rows under it

### Trust & safety

- A closed conversation takes no message, edit, deletion or reaction from either side. The person it
  was closed on cannot start another conversation with the one who closed it, like them, signal
  interest or comment on their profile while it stays closed. Unlike a block, this runs one way and
  hides nothing
- A conversation attached to a report is copied at that moment, so a later edit or deletion does not
  change what is read. Only administrators read it, each reading is logged, and the copy is deleted
  30 days after the report is resolved, or at once when either person deletes their account. The
  privacy policy has a section on it
- The forum is closed to visitors, reading included. A space's category exists only for members of
  that space, a post can be reported, and a moderator can remove a post, lock a thread or move it. In
  your first week you can start one thread a day
- An account put on hold automatically is told which rule it broke. A first message is held for
  looks only when it says more about the person's appearance than about what they wrote
- The report reason "Is not vegan" is offered only about a member who says they are vegan

<!--tech-->

### Backend & API

- Forum (`docs/forum.md`): 12 authed endpoints, the writes rate limited: `get-forum-threads`,
  `get-forum-thread`, `create-`, `edit-` and `delete-forum-thread`, `create-`, `edit-` and
  `delete-forum-reply`, `set-forum-mute`, `report-forum-post`, `moderate-forum-thread` and
  `moderate-forum-reply`. The walls are in `backend/api/src/helpers/forum.ts` and the categories in
  `common/src/forum.ts`. A space category answers a member outside the space like a thread that does
  not exist, a banned or held account neither reads nor posts, and a space-only member posts only in
  the categories of their spaces. Caps: 10 threads and 100 replies in 24 hours, one thread for an
  account under 7 days old (`maxForumThreadsPerDay`). Notifications are in-app only and not broadcast
  (`forum_reply`, at most one a day per thread; `forum_new_thread` for an admin's thread, inserted in
  the creating transaction). A new websocket topic, `forum`, carries an empty signal after each
  write. Reports use `content_id` `forum_thread_<id>_<uuid>` or `forum_reply_<id>_<uuid>`. `me/data`
  exports the member's threads, replies and mutes under `forum`
- Closed conversations (`docs/closed-conversations.md`): in a two-member channel the member status
  `left` means closed, through the decline or "Close conversation". The API enforces the lock: no
  message, edit, deletion, reaction or typing signal from either member. The member it was closed on
  cannot reach the closer through a new conversation or group, a like, a declared interest, a profile
  comment, an access request or a ship naming them. The decline is an ordinary message with
  `kind = 'decline'`. Closed threads are listed only for a client that sends `includeClosed`, and a
  closed conversation answers an old composer with a sentence it can show. The receiver of a first
  message is shown `opener_review_passed` (stored only on an approval in enforce mode) and
  `short_no_welcome`
- Reported conversations (`docs/reported-conversations.md`): `report` takes optional `channelId` and
  `messageId`, refuses a channel either person is not in, a group, or a message from elsewhere, and
  copies the messages, still encrypted, into `report_conversation_messages` in the report's
  transaction. Admin-only `get-reports`, `get-report-conversation` (writes to
  `report_conversation_reads` before it reads, refuses a resolved report) and `resolve-report` (note,
  `reopen`). Copies are purged 30 days after resolution by the daily search-alert job and at
  `/internal/purge-reported-conversations`
- Message pushes (`docs/push-notifications.md`): Android builds that draw their own notifications
  (`push_subscriptions_mobile.renders_message_notifications`) get a data-only push with the sender's
  photo URL, the profile path and a reply token; iOS stacks messages under the conversation's thread;
  the web service worker appends to the notification showing. The new `reply-from-notification`
  takes the token (`backend/shared/src/push-reply-token.ts`: HMAC-SHA256 over receiver, conversation,
  device row and a 7-day expiry, signed with `PUSH_REPLY_TOKEN_SECRET`) in place of a sign-in and
  sends through `sendPrivateUserMessage`, now shared with `create-private-user-message`. The secret
  is optional (`OPTIONAL_SECRETS`): without it no token is sent and the notification has no Reply
  action
- Push size and failed sends: each device gets only its platform's block (`PushTarget.platform`).
  Texts are cut at a word: 1000 bytes for a text the system draws, 2000 for the text the Android app
  draws, 120 for the title, and `boundWebPushPayload` for web push. `isTokenGoneError`
  (`backend/shared/src/mobile.ts`) deletes a subscription only for a dead token. A message over FCM's
  4096 bytes used to delete the receiver's row
- App updates (`docs/app-updates.md`): the public `app-versions` serves a minimum, a recommended and
  a latest version per platform from `APP_VERSIONS` (`common/src/app-version.ts`, thresholds at
  0.0.0), and `routes`, the pages of the web build with the version each first shipped in
  (`APP_ROUTES` in `common/src/app-routes.ts`, held to `web/pages` by a test). `RESERVED_PATHS` is
  built from the same list plus `RESERVED_NAMES`; 23 page names could be taken as a username.
  `update-me` refuses a reserved name only when it is being taken, not kept
- Notifications: `get-notifications` fills a title, text and link an older app can show, in the
  reader's language, for the reasons the current client writes from `reason` and `data`. Every reason
  is in `NOTIFICATION_REASONS` and the fallbacks are a `Record` over them. `Notification` is what the
  server creates, `StoredNotification` what is read back
- Holds (`docs/first-messages.md`): each automatic hold records its cause (`HOLD_CAUSES` in
  `common/src/moderation/ban.ts`: `conversation_limit`, `duplicate_opener`, `opener_looks`,
  `opener_review`) through `placeAutomaticHold` in `backend/shared/src/moderation/hold.ts`, in
  `private_users.data.holdCause` and in the refusal's details. `ban-user` clears it. `looksBased` is
  now a comparison between what the message says about appearance and about the profile
  (`send_message.guidance.v3`)
- Stats: `firstMessageReplies` is left out under `MIN_REPLY_RATE_PUBLISHED` (0.7, first 0.5), and the
  share looking for a relationship is counted for the Impact space. Arrivals are the last 30 days,
  one window for `stats-badge`, the directory banner and `/stats`. `MEMBER_SQL` and `MEMBERS_FROM`
  moved to `backend/api/src/helpers/members.ts` with `countMembers`, which the signup handler calls
  for the Discord milestone post (`memberMilestoneDiscordMessage`): members, not profile rows, and
  nothing for a held signup
- Place suggestions: `create-user-and-profile` takes optional `heardAbout` (300 characters), written
  in the account's transaction. New authed `create-place-suggestion`, which also posts to the staff
  contact channel before responding, and admin `get-place-suggestions`. `me/data` exports
  `placeSuggestions`
- Smaller additions: `get-testimonials` sends each testimonial's translations.
  `get_votes_with_results` takes a `trending` order, `(for - against + 1) / sqrt(age in days + 1)`.
  Admin-only `get-contact-messages` (filter, search, counts; `parseContactContent` in
  `common/src/contact.ts`). `saysVegan` in `common/src/spaces.ts` gates the vegan report reason.
  `isRichTextEmpty` in `common/src/util/parse.ts`
- Discord posts are cut to 2000 characters, a failed post goes to the API logs and Sentry through a
  reporter `serve.ts` registers, and `sendDiscordMessage` no longer throws when the webhook is
  unreachable
- An API instance that can no longer reach the database restarts, and a database connect fails in
  15 s instead of 127 s
- Emails: the decline email carries no Reply button, the `space-added` emails are rewritten for each
  space, the new-message note states the daily limit in one sentence, and the footer's donate image
  is replaced under the same name
- API version 1.105.0 → 1.116.0, all additive

### Database & deploys

- `20261201120000_push_subscriptions_mobile_renders_messages.sql`: `renders_message_notifications` on
  `push_subscriptions_mobile`
- `20261201221000_testimonial_translations.sql`: `testimonial_translations`, one row per testimonial
  and language (body, headline, home excerpt), not readable with the anon key
- `20261203104417_closed_conversations.sql`: `opener_review_passed` and `short_no_welcome` on
  `private_user_message_channels`, `kind` on `private_user_messages`
- `20261203105247_votes_trending_order.sql`: the `trending` order of `get_votes_with_results`
- `20261203145420_reported_conversations.sql`: `resolved_time`, `resolved_by` and `resolution_note` on
  `reports`, and the tables `report_conversations`, `report_conversation_messages` and
  `report_conversation_reads`, with RLS and no policy
- `20261205093856_place_suggestions.sql`: `place_suggestions` (`on delete cascade`, RLS with no
  policy, no grants for `anon` or `authenticated`)
- `20261205104209_forum.sql` and `20261205104901_forum_keep_replies.sql`: `forum_threads`,
  `forum_replies` and `forum_subscriptions`, with RLS, no policy and no grants. `forum_replies.user_id`
  is nullable with `on delete set null`, so a deleted account's posts stay without an author
- The types of the report, place and forum tables in `common/src/supabase/schema.ts` were written by
  hand and should be regenerated
- `PUSH_REPLY_TOKEN_SECRET` has to be in Secret Manager for the Reply action to be sent
- `cd-android-apk.yml`, called by `cd.yml` after a release is created, attaches Play's universal APK
  of that version as `compass.apk` (`scripts/play-universal-apk.mjs`; retried with
  `gh workflow run cd-android-apk.yml -f tag=<version>`). `cd-android.yml` can be run by hand,
  skipping the `versionCode` check. `cd-ios.yml` builds on the Xcode 27 runner
- `yarn db:push:dev` regenerates the Supabase types after a successful push (`--no-types` to skip).
  The Codecov patch target goes from 80% to 30%

### Web

- Forum: `/forum` and the thread page have no static or server props, are `noindex` and absent from
  the sitemap. They refetch through the authed endpoints on the `forum` signal
  (`hooks/use-forum-live-updates.ts`). Linked in the sidebar and on `/organization` for signed-in
  members
- Messages: `messaging/decline-offer.tsx` and the Closed view of the inbox. `MessagePictures` and
  `splitTrailingMedia` in `picture-only.ts` draw trailing media under the text bubble.
  `useTypingByChannel` holds who is typing by channel, for the inbox and `useTypingIndicator`, and
  `useLastPrivateMessages` refetches on a new message or a reconnect. `CommentInputTextArea` takes
  `onArrowUpWhenEmpty`. The report form takes the conversation and a marked message
- Loading older messages: `usePaginatedScrollingMessages` reads the list's scroll position in place
  of an observed marker, releases its loading flag when the request settles, keeps older pages across
  a refresh (`mergeRefreshedMessages`) and restores the reader's distance from the end of the list in
  a layout effect. The opening fetch says so (`load({opening: true})`) and replaces the stored copy
- Profile: the hero takes as many photos as fit and the rest go under the bio in rows, with the
  lightbox paging in the order shown. `components/profile/space-sections.tsx` and
  `lib/spaces/profile-sections.ts` build the vegan and Impact sections for the page and every export
  format (new `space_sections` key in the JSON, the "Helping others" row removed). The prose grid is
  `grid-rows-[auto_1fr]`, Photos uses `SectionHeading`, and the bio's read view is `fg`.
  `ImpactPathMarks` in `spaces/space-labels.tsx` draws the paths on a card
- Home: member placement prefers members not yet shown, and the story scrolls a pixel of profile for
  a pixel of page. A script in `<head>` marks the page for a device whose last visit was signed in,
  and the served HTML holds both the loading mark and the landing page. The app starts in the served
  language and switches before paint, which ends the failed hydration for French and German readers
- App updates: `components/app-update/` (blocking screen, banner, `update-to-see-this.tsx`),
  `use-app-update`, `use-unknown-native-route`, `use-needs-update-to-see` and `lib/util/known-routes.ts`.
  `404.tsx` asks for an update only when the store's latest version has the page and the installed one
  does not. `?simulateApp=android@2.0.0` under `next dev`. `appStoreUrl` sends an install from outside
  Play to the APK
- In the apps: `useIsNativeApp` moved to `hooks/use-is-native-app.ts` and is used by the sidebar and
  `NewTabLink`. `useBioGuideInPlace` shows the bio guide on the form's own page, and history entries a
  page pushed for itself are marked `inPageEntry` for the back button. `/signup` and `/profile` ship
  the bio guide through `loadBioGuide`
- Admin: `/admin/contact`, `/admin/reports` and `/admin/places` are new. `/admin/spaces?user=<username>`
  opens on one member's spaces with each action, "Put back" for a removed member, and a "Send the
  notice" tick on removals
- Other pages: `/stats` reads its values under the profile translations and formats numbers in the
  reader's locale. `DocPage` is capped at the reading column, `DocHeader` sets the lede in `fg`, and
  `MarkdownBody` draws list dots in `fg-subtle`. Settings lists blocked members with `MemberListRow`.
  `/referrals` has the landing-page link and `referrals/suggest-place-form.tsx`. The proposals
  controls are three dropdowns laid out by `useFitsOneLine`. `use-membership-figures` feeds the
  directory banner. `/download` has an APK line behind `IS_ANDROID_APK_PUBLISHED`, false until a
  release carries the file

### Mobile

- Android draws message notifications itself (`MessageNotifications`) on a new high-importance
  Messages channel: one per conversation with each message appended, the sender's photo with the
  Compass icon as a badge, and a long-lived shortcut that makes it a conversation notification from
  Android 11. `NotificationReplyReceiver` posts a reply and marks one that was refused or may not
  have been sent. Sign-out removes the notifications, shortcuts and cached photos
- `AndroidBridge.installerPackage()` in `MainActivity` reports the installer. `firebase-analytics`,
  `firebase-auth` and `play-services-auth` are no longer declared in `android/app/build.gradle`
- Dev mode on a handset sends API calls to `NEXT_PUBLIC_DEV_LAN_IP`
- Store listings: the French one is rewritten and a German one is added
  (`docs/app-store-listing.de-DE.json`)
- Android `versionCode` 201 → 213, iOS build 29 → 30, both on 2.1.0

### Tooling, scripts & docs

- Scripts: `2026-11-30-push-space-added-notice.ts`, `2026-12-01-testimonial-translation-fr.sql`,
  `2026-12-03-move-picked-members-to-impact-space.ts` and
  `2026-12-03-email-picked-members-impact-space.ts`. Scripts read `.env` before initialising Firebase,
  so their pushes reach phones again. `yarn app-update-dev` (`scripts/app_update_dev.sh`) drives a
  debug build into the update screens over adb
- The `ui-check` skill and the `ui-reviewer` agent cover English and French, with French as the
  long-text case
- New docs: `forum.md`, `closed-conversations.md`, `reported-conversations.md`,
  `push-notifications.md`, `app-updates.md`, `apk-distribution.md`, `reply-rates.md` and `tagline.md`
  (draft). `first-messages.md`, `spaces.md`, `page-roles.md`, `releases.md`, `database-schema.md`,
  `database-migrations.md`, `websocket-auth.md`, `profile-export.md`, `ui-guidelines.md` and `ios.md`
  are updated

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/2.0.0...2.1.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• Forum: talk with other members in the open, by topic
• "Not for me": answer a first message with a short, kind no
• Close a conversation, and reopen it later from the inbox
• A conversation's messages together in one notification
• Each profile photo shown whole
• Attach the conversation when you report someone
• "Typing…" in your conversation list
• A list of blocked members in the settings
</en-US>
<fr-FR>
• Forum : échangez entre membres, par thème
• « Pas pour moi » : répondez à un premier message par un non court et bienveillant
• Fermez une conversation, et rouvrez-la plus tard depuis la messagerie
• Les messages d’une conversation réunis dans une seule notification
• Chaque photo de profil affichée en entier
• Joignez la conversation quand vous signalez quelqu’un
• « En train d’écrire… » dans la liste des conversations
• La liste des membres bloqués dans les réglages
</fr-FR>
-->

---

## 2.0.0 — 2026-11-30

**Compass 2: spaces and a new look**

- **Spaces.** Vegan and Impact are places inside Compass for people who share a way of living, each
  with its own page, its own directory and its own sign-up. As a member of a space you choose whether
  all of Compass can find you, or only your spaces
- **Navy and gold throughout.** The site, the apps and the emails are redrawn as one design, in light
  and dark, with the same buttons, fields and headings from page to page
- **A home page about what members write.** It follows a first conversation from a profile to a reply,
  with members and numbers taken live from Compass. About is a short letter, and how Compass works has
  its own page
- **Reply rates.** Beside the Message button and in the composer, you see how often and how fast a
  member replies to first messages
- **Export your profile.** Save it as PDF, Word, Markdown, text or JSON, or copy it formatted, the way
  the audience you pick would see it

<!--more-->

### Improvements

- Sign-up is a series of short steps, and you can skip any of them. In the profile form, pills replace
  the number boxes and dropdowns
- Gender, relationship status and orientation have shorter lists. An option that was removed moved to
  the free-text details of the profiles that had it
- One location field searches a city or a country
- A keyword also finds the other names of an interest, cause or line of work, so "EA" and "effective
  altruism" are one search. Short keywords match whole words only
- People search fits two rows on a phone, with both saved lists behind one bookmark button, shorter
  filter pills, and 24 profiles per page. Has photos and incomplete profiles are switches
- A long press on a profile card opens its actions, the notes above the grid can be dismissed, and an
  empty search offers to remove filters
- In messages, actions appear on hover or on press and hold, where you can also select part of a
  message to copy. The inbox shows short timestamps and the composer toolbar is compact. New reactions
  can no longer be added; those already given still show
- You pick how long to mute a conversation, and a muted one sends no push and no email
- Profiles have a reworked top bar, an Activity row with when the member joined and last updated,
  a photo count, and arrows on the photo strip. The bio is edited from a pencil and shows its length
  against the minimum
- The compatibility comparison says whose answer is accepted, and the prompts page has one toolbar
  row with a "Pinned only" toggle
- Stats open on the growth chart, group demographics in four blocks, and add the share of first
  messages that get a reply, the words members write on their profile, and the figures for one space
- Financials, Donate and Contribute read from the accounts: each expense and gift, the spending by
  month, the balance as one bar, and the supporters. The ways to help moved to Contribute
- Help, the FAQ, the safety guide, the bio tips, the terms and the privacy policy are rewritten in
  plain sentences. The terms state the conversation limits, and the values page keeps six values
- Contact takes an optional name, email and subject, and holds the social links
- Emails read as plain letters. Search alerts spell out your filters in words, and a new-message email
  says when the sender is an administrator
- Settings are three sections, with units as pills
- Onboarding is rewritten around how members talk to each other, with the house rules as titles
- If you leave because Compass worked, the goodbye screen celebrates it
- Testimonials are redesigned, and a moderator can quote one on the home page, in the member's own words
- News gives each release a title and highlights, with the rest behind "All changes", and a dot in the
  menu marks a release you have not read
- The referral leaderboard shows ranks and ties
- The not-found page offers ways out, and the download and organization pages are rebuilt as plain rows
- Links shared from Compass carry new preview cards, one for each space
- When Compass adds you to a space, you get a push as well as the email
- French and German follow the new pages

### Fixes

- The has-photos filter was dropped before it reached the search
- Saved-search descriptions no longer list filters that were retired
- The location filter can start from a profile whose city is not in the list
- A tap outside a profile card's menu only closes it, and no longer opens what lies under it
- The constellation no longer collapses to a strip on wide screens
- The other person's bubbles are visible in dark mode, and the composer's focus ring is no longer cut
  at its sides
- The collapsed sidebar toggle is visible in light mode
- The auto-fill progress bar moves smoothly
- A group of pills no longer stays lit after you clear a field that started empty
- The email about joining a circle only goes to someone who asked to join

### Trust & safety

- A member who chose "only my spaces" cannot be found or written to from outside them
- A report inside a space can say that someone does not belong there. A moderator who agrees removes
  them from the space
- Live notifications and typing indicators reach only the member they belong to
- QR codes are drawn for Compass addresses only
- An email that names a member near you does so only if they show their location and neither of you
  blocked the other

<!--tech-->

### Backend & API

- Spaces (Vegan, Impact; slugs and paths in `common/src/spaces.ts`): new `get-spaces`, `join-space`,
  `leave-space`, `update-space-paths`, `propose-space` and `request-space-verification`, and the admin
  `get-space-members-admin`, `set-space-member-admin`, `get-space-verification-requests` and
  `decide-space-verification`, under a new `Spaces` OpenAPI tag. Verification evidence goes to the
  private bucket under `private-images/<uid>/verification/`. Admins read it through expiring signed
  URLs, and it is deleted on decision, on leaving the space and with the account
- Who can find and write to a space-only member (`profiles.discoverable_outside_spaces = false`):
  `shared/spaces.ts` holds `findableBySql`, `openToEveryoneSql`, `inSpaceSql` and `canReachUsers`.
  `get-profiles`, `search-users`, the feed, the referral leaderboard, nearby counts and outreach density
  filter on them. `assertCanReach` in `helpers/blocks.ts` guards new conversations, likes, ships and
  connection interests (error context `SPACE_ONLY`). Admins are exempt
- Spaces in existing endpoints: `create-user-and-profile` takes `space` and `alsoJoin`.
  `update-profile` takes `space_exit` and `space_join`, and refuses a save that takes a space-only member
  out of their last space with `SPACE_EXIT_CHOICE_REQUIRED`. `get-profiles` takes `space` and
  `verified_only`, and cards carry `spaces`. `get-spotlights` and `stats` take `space`. New profile fields:
  `vegan_since`, `vegan_reasons`, `diet_details`, `vegan_activism`, `vegan_scope`, `impact_since`,
  `impact_details`, `impact_giving`. Saved-search alerts re-scope a stored space filter to the creator's
  current spaces (`helpers/search-scope.ts`), and `space_members` joins the profile snapshot. A
  moderator's add (`addMemberAsModerator`) sends the new `space-added` email and a push
- Money ledger: the public `get-financials` (CDN-cached) sends every expense, every gift without names,
  the totals (`summarizeLedger` in `common/financials.ts`) and the supporters. New admin endpoints:
  `get-expenses-admin`, `create-expense`, `delete-expense` and `update-donation`. `create-donation`
  takes a gift without an account (`userId` nullable), a `provider` (`DONATION_PROVIDERS`) and a
  `feeUsd`. `create-expense` takes `amount` with `currency` `USD` or `EUR`. Euros are converted at the
  latest ECB rate from Frankfurter (`helpers/eur-usd-rate.ts`), with no fallback rate. `amountUsd` is
  still accepted
- First-message replies: one definition for the site figure and the profile figure, in
  `helpers/first-message-replies.ts` (`answeredFirstMessagesCte`). It counts two-person conversations
  opened 7 to 90 days ago, with no banned member in them. `get-profile` takes `withReplyStats` and
  returns `reply_stats` (`common/profiles/reply-stats.ts`): the rate from 5 first messages, the median
  reply time from 3 replies, and the member's own counts for the owner only. `stats` returns
  `firstMessageReplies`
- `stats` counts per space and leaves out paused and banned accounts (`MEMBER_SQL`, `membersOf`). It
  adds `averageFreeTextChars`, `compatibilityPrompts`, `compatibilityAnswers` and `spaces`.
  `averageFreeTextChars` covers the bio, `FREE_TEXT_PROFILE_FIELDS` and prompt explanations, over the
  profiles a search lists (`shownInSearchSql`). The new public `stats-badge` returns a shields.io
  endpoint badge (`badge=members|joining`) for the README
- Keyword search widens each keyword to the option's names, aliases and translations
  (`expandSearchKeywords` in `shared/supabase/options.ts`) and matches them as one regex (`keywordPattern`
  in `shared/helpers/search.ts`). Keywords of up to 3 characters match whole words. `get-profiles` pages
  by 24 instead of 20. `hasPhoto` is no longer dropped by `pickKnownFilters`
- Testimonials: `update-testimonial-status` takes `homeExcerpt` (40 to 600 characters).
  `getTestimonialExcerptError` checks it against the body: the member's own words in their order, with
  `[…]` (or `[...]`) for cuts. `get-testimonials` takes `placement: 'home'`
- Websocket topic auth is on by default: only `WS_ENFORCE_TOPIC_AUTH=false` turns it off. Store builds
  that predate `identify` lose live updates
- Gender, relationship status and orientation go down to 5, 3 and 7 options. `profileSchema` folds old
  gender and orientation values on the way in (`normalizeGender` and `normalizeGenders` in
  `common/gender.ts`, `normalizeOrientations` in `common/orientation.ts`), so a client on the previous
  release still saves
- `occupation`, `religious_belief_strength` and `raised_in_radius` leave `profileSchema`, the card
  columns, the outreach queue, the member-value ranking and the scripts. `occupation_title` is the one
  job title. The `raised_in_radius` search parameter stays
- Emails: every template is redesigned as a left-aligned letter built from `emails/utils.tsx`
  (`EmailShell`, `Heading`, `LetterParagraph`, `LetterButton`, `TextLink`, `Quote`, `Person`, `Muted`).
  The rules are in `backend/email/CLAUDE.md`. New-message subjects name an admin sender, and search
  alerts spell out their filters. Circle emails go only in answer to a request; an unrequested add gets
  the notification and push. The test email and `/local/send-test-email` are removed
- A muted conversation (`notify_after_time`) no longer sends a push or email. `contact` takes optional
  `name`, `email` and `subject`, posted to Discord as unverified. `me/delete` takes
  `followUpEmailConsent` and keeps the address for members who leave because they found someone.
  Outreach names a nearby member only when their location is visible to members and there is no block,
  and share emails use `nearbyPublic`
- Scripts: `2026-11-26-move-vegans-to-space.ts` and `2026-11-30-move-effective-altruists-to-impact-space.ts`
  place members as `moved` and tell them by push rather than email.
  `2026-11-24-export-compatibility-prompts-sheet.ts` exports the prompts to an .xlsx for review
- Versioning rules in `backend/api/CLAUDE.md` (strict semver, fold old input, raise the major on a
  break). Error messages and the API docs drop em dashes. `RESERVED_PATHS` adds `contribute`, `impact`,
  `opencollective`, `spaces`, `vegan` and `vegans`. lodash 4.18.1 (api, shared, common), ws 8.21.0,
  compression pinned to 1.8.2
- API version 1.98.0 → 1.105.0

### Database & deploys

- Spaces: `space_members` (one row per member and space; `source` is `landing`, `moved`, `invited` or
  `self`; Impact `paths` and `verified_paths`; `removed_until` for the 3-month block). Also
  `space_proposals` and `space_verification_requests` (one pending request per member and space). All
  three have RLS with no policy and anon and authenticated grants revoked. `profiles` gains
  `discoverable_outside_spaces` (default true) and the eight space columns. `diet_details` and
  `impact_details` join `rebuild_profile_search` and its trigger
- Option cut: three `do`-block migrations rewrite `gender`, `pref_gender`, `relationship_status` and
  `orientation` in `public.profiles`, the `profile_snapshot` and `profile_snapshot_staging` copies, and
  `bookmarked_searches.search_filters`, with `trigger_update_last_mod_time` off. Old gender and
  orientation labels are appended to `gender_details` or `orientation_details`. `open` becomes
  `long_term` and `casual` is dropped. A saved filter made only of removed values is left as is (it
  matches nobody) rather than widened. Compatibility scores need a "recompute all" after the gender
  change
- Ledger: an `expenses` table, whose category check mirrors `EXPENSE_CATEGORIES`. It is seeded with the
  24 bills from 2025-08-11 to 2026-10-01, only when empty. `donations.user_id` becomes nullable with
  `on delete set null`, so gifts outlive the account. New `provider` and `fee_cents` (at most
  `amount_cents`), and a `users_forget_deleted_donor` trigger clears a deleted donor's notes
- Smaller changes: `profiles.occupation`, `religious_belief_strength` and `raised_in_radius` are dropped,
  after copying a leftover `occupation` into an empty `occupation_title`; the search function and
  trigger are redefined without it. New columns `contact.name`, `contact.email`, `contact.subject`,
  `deleted_users.follow_up_email`, `deleted_users.follow_up_sent_time` and `testimonials.home_excerpt`
  (40 to 400, then 600 characters). New index `private_user_message_channel_members_user_id_idx`
- `cd-backend.yml` compares the API version with `github.event.before`, so it covers the whole push
  rather than `HEAD^`. An unreadable `before` counts as changed. `workflow_dispatch` deploys `main` by
  hand. The API Docker build runs `npm list --omit=dev`
- `backend/firebase/storage-cors.json` lets the site and app origins GET from the public bucket, for the
  profile export. It is applied by hand with `gsutil cors set`. Release posts to Discord and Mastodon
  stop at `<!--more-->` and lead with the release's bold title

### Web

- Tailwind CSS 4.3.5 through `@tailwindcss/postcss`. `tailwind.config.js` is deleted, along with
  `autoprefixer` and `@tailwindcss/container-queries`. The palette, the role tokens (surface, fg,
  primary, line, and a fill, text and tint for each status), the type, radius and shadow scales,
  control heights and breakpoints are now theme variables in `styles/tokens.css`. Colour variables
  hold whole colours and are read with `var()` and `color-mix()`, and custom CSS sits in the
  utilities layer of `globals.css`
- Role classes everywhere. `cn()` in `lib/util/cn.ts` (clsx plus `tailwind-merge`) replaces `clsx`,
  with the caller's `className` last. `eslint.config.mjs` rejects palette steps, bracketed px/rem
  sizes, literal colours, `shadow-[...]`, Tailwind's own radius and text sizes, and numbered
  `duration-*`, which are replaced by four tokens (`--duration-instant`, `-fast`, `-base`, `-slow`).
  New `control-outline` and own-bubble slate tokens; `use-theme-colors` is removed
- One theme: navy and gold. The warm theme is removed and dark mode is near-black. The emails,
  `manifest.json`, the app shell colours and the share image follow it
- Shared controls. `Button` has the variants primary, secondary, quiet, ghost, danger,
  danger-outline, accent and signup, on three control heights plus a compact step. Also
  `widgets/form-field.ts`, `widgets/headings.ts`, `widgets/pill.ts` (shared by `ChoicesToggleGroup`
  and `MultiCheckbox`), the overlay recipe in `widgets/surface.tsx`, a custom `Select` in place of
  native selects, `AppToaster`, `ConfirmModal` in place of `confirm()`, and `PressMenu` with
  `useLongPressReveal`. `alert-box`, `info-box`, `container` and `radio-toggle-group` are removed.
  Em dashes are taken out of UI copy, markdown pages and the fr/de translations
- Markdown pages are parsed at build time: `loadDocs` in `lib/load-docs.ts` reads
  `public/md/<name>.md` and its translations in `getStaticProps`. `DocPage` renders constitution,
  privacy, terms, safety, values and compatibility-score. The new `GuidePage` (with an `aside` for
  `/financials`) renders tips-bio, members, financials, contribute and security. Both use
  `doc/doc-header`, `doc/topic-index` and `doc/closing-band`. `MarkdownPageLoader` and `use-markdown`
  are removed. `security.md` and `contribute.md` are new in en/fr/de, and `support.md` is removed
- Home rebuilt in `components/home/`: `home-hero.tsx`, the scroll story `how-it-goes.tsx` driven by
  `how-it-goes-story.ts`, `home-blocks.tsx`, and copy in `home-content.ts`. Data comes from
  `lib/home/home-data.ts` (`getHomeStaticProps`, hourly revalidate, refreshed in the browser by
  `useLiveHome`), with `use-scroll-end-fade`. `profile-spotlights` and `search-demo` are removed
- `/about` is a letter in seven parts: `about/about-*.tsx` on `about-layout.tsx` and
  `about-parts.ts`, a live member row (`use-live-member-row`, `getMemberRowStaticProps`) and words
  per profile (`use-profile-words`). `platform-stats`, `search-alert-demo` and `section` are removed.
  The new `/how-it-works` is built from `components/how-it-works/` (steps, `score-example`,
  `alert-email`, control, where)
- Money pages on the ledger. `/financials`, `/donate` and `/contribute` read `use-financials` and
  share `financials/funding-bar`, `ledger-tables`, `monthly-spend-chart` and `supporter-list`.
  `/donate` links to Open Collective in place of the embedded form. New `/admin/expenses` (entered
  in euros). In the delete survey, `donate-before-delete.tsx` and `heart-burst.tsx` appear when a
  member leaves because Compass worked
- Spaces: `/vegan` and `/impact` (plus `/vegan/home` and `/impact/home`) run on `SpacePage`, and
  there is a new `/spaces` page. `components/spaces/` has the directory header and `DirectoryScope`
  for the people page, the `space-onboarding` sign-up steps, `space-fields`, `space-rules`,
  `get-verified`, `impact-statement`, `who-can-find-me`, `profile-form-notes` and `space-labels`.
  Also new: `settings/spaces-settings.tsx`, `use-spaces`, `use-live-space-faces`,
  `lib/spaces/labels.ts`, `filters/filter-chip` and `verified-only-toggle`, space notifications in
  `notification-items.tsx`, and `/admin/spaces`
- Admin pages share one frame, `admin/admin-layout.tsx`: screen title, top-right action, counts,
  section headings, table cells, a labelled field and the member picker. Lists are rows and
  `journeys` is rebuilt. `/admin/testimonials` cuts a home page excerpt (up to 600 characters) with
  its own save button
- Profile export: `profile/export-profile-modal.tsx` asks what the export is for
  (`lib/profile-export/reasons.ts`) and opens from the own-profile menu, Settings and the delete
  dialog. `lib/profile-export/` builds one `model.ts`, redacted for the chosen audience, and renders
  it as `pdf.tsx` (`@react-pdf/renderer`), `docx.ts` (`docx`), `text.ts` (text and Markdown),
  `json.ts`, or `html.ts` for Copy formatted. `images.ts` embeds the photos and a QR code, and QR
  codes are drawn only for Compass addresses (`lib/util/compass-url.ts`). The Details rows moved to
  `lib/profile/profile-details.ts`, shared with `profile-about.tsx`. The PDF no longer fails past
  ten pages
- `/news`: `parseReleaseNotes` in `lib/util/release-notes.ts` splits an entry into title,
  highlights, `<!--more-->` and `<!--tech-->` parts and strips HTML comments. `release-links.ts`
  points relative links at GitHub, and the last two parts sit behind toggles. An unread dot comes
  from `nav/news-nav-label.tsx` and `use-news-unread`, against `NEXT_PUBLIC_LATEST_RELEASE`, which
  `next.config.ts` reads from `CHANGELOG.md`
- Sign-up in `signup.tsx` runs as skippable steps: name, auto-fill, audience, basics, photos, card,
  looking for, then the rest. In `optional-profile-form.tsx`, kids, alcohol, exercise, psychedelics
  and cannabis are pills, with new `profile/age-range-field.tsx` and
  `widgets/placeholder-sized-textarea.tsx`. `widgets/extraction-progress-bar.tsx` times itself
  outside the form state. `add-photos.tsx` tiles, a pencil in place of the bio menu and a bio
  character count
- Profile page: a new top bar in `profile-header.tsx`, an Activity row in `profile-info.tsx`, and a
  photo count plus previous/next arrows in `profile-hero-photo.tsx`. Also `use-prose-carries-rail`,
  a dashed View as panel in `profile-access.tsx`, `profile/reply-stats.tsx` beside the Message
  button, and `messaging/message-length-meter.tsx` in the composer
- Messages: `chat/message-bubble.tsx` shows actions on hover and a press-and-hold menu (Copy text,
  Select text, Edit, Delete). Deletes go through `delete-message-modal.tsx`, and reactions can no
  longer be added. New `messaging/mute-chat-modal.tsx`. The inbox uses `shortTimestamp` in
  `lib/util/time.ts`. The composer gets a compact toolbar and a reply placeholder with the other
  member's name (`widgets/editor.tsx`, `editor/sticky-format-menu.tsx`)
- People search: the toolbar fits two rows on a phone, with both saved lists behind one bookmark
  (`searches/button.tsx`). `filters.tsx` keeps each section's name beside its value and marks
  active filters in ink. `FilterSwitchRow` serves has-photos and incomplete profiles, and
  `location-filter.tsx` takes a city or a country in one field. `profile-grid.tsx` cards open a
  `PressMenu` on long press. The notes in `profiles-home.tsx` can be dismissed, and pages load 24
  profiles instead of 20
- `/stats`: growth chart first, demographics in four blocks, and figures per space.
  `StatSplitBar`/`StatColumns` in `widgets/stat-split.tsx` replace `stat-donut`, alongside
  `stat-base-note.tsx`, `use-enter-once` and `heatmap-fill-order.ts` for `world-heatmap.tsx`
- Redirects and other pages. `/support` goes to `/contribute` (permanent in `next.config.ts`;
  `pages/support.tsx` stays as a client redirect for the apps). `/social` is deleted and goes to
  `/contact#elsewhere`. `contact.tsx` gets optional name, email and subject fields. The footer is
  regrouped (`FOOTER_COLUMNS`, `FOOTER_LEGAL`) and `/organization` is built from it. Help, FAQ,
  settings, download, testimonials, leaderboard, referrals, press, onboarding, 404 and the
  constellation are restyled. `SEO.tsx` sets `twitter:image:alt`, and the space pages use
  `OG_SPACE_CARDS`
- Dependencies: next 16.1.7 to 16.4.5, nanoid 5.0.9 to 5.1.16, lodash 4.17.23 to 4.18.1, postcss
  8.5.10 to 8.5.23, `@sentry/nextjs` pinned to 10.75.2. New: `tailwind-merge` 3.7.1,
  `@react-pdf/renderer` 4.9.1, `docx` 9.16.0

### Mobile

- iOS deployment target 15.0 → 16.4 (`project.pbxproj` and `Podfile`), which Tailwind 4 needs
  (`@property`, `color-mix()`, cascade layers)
- `web/scripts/prune-webview-media.mjs` runs after the build in `scripts/build_web_view.sh` and removes
  the media the apps do not need from the export. The earlier pre-build `rm` never took effect
- Home, about, `/spaces` and the space pages are built with no members in the app build, and the
  browser fills them in (`useLiveHome`, `useLiveMemberRow`, `useLiveSpaceFaces`)
- `pages/support.tsx` stays as a client redirect to `/contribute`, since `next.config.ts` redirects do
  not run in the static export
- The Android notification icon accent goes from amber to navy
- Android `versionCode` 195 → 201, iOS build 28 → 29, both on 2.0.0

### Tooling, scripts & docs

- `ui-check` skill (`.claude/skills/ui-check/SKILL.md`) and `ui-reviewer` agent
  (`.claude/agents/ui-reviewer.md`). The skill screenshots the signed-in page through the
  Playwright MCP browser and has an independent reviewer judge it against `ui-guidelines.md` and
  the page's role, for up to three rounds. `scripts/check-ui-copy.mjs` checks added lines for em
  dashes, arrows and emojis (errors) and for title case and filler words (warnings)
- `yarn --cwd=web ui-screenshots` (`web/scripts/ui-screenshots.mjs`) captures the signed-out pages
  in light and dark at two widths. `compare` diffs two sets pixel by pixel, and `conflicts` lists
  elements carrying two classes for the same property
- Showcase seed: the hand-written personas get real activity in place of faker accounts
  (`tests/e2e/utils/seed-content.ts`): prompts and answers, conversations, proposals, endorsements,
  events, testimonials and referrals. `seed-community.ts` and `space-personas.ts` add space members,
  spotlights, a verification request and answered first messages, and `seed-money.ts` adds made-up
  gifts. `fetch-showcase-portraits.ts` pulls missing portraits on `yarn dev`/`dev:isolated`, and
  `generate-showcase-portraits.ts` is extended for the new personas
- `yarn dev:db:seed` runs `scripts/dev_db_seed.sh`. It and `scripts/seed.sh` take an entry file
  (`seed-money-only.ts` seeds the gifts alone)
- `media-creator`: store images redrawn in the site's colours (`render-store.mjs`), shot from the
  seeded viewer with `capture-store.mjs --viewer`. New social preview cards `OgCard`, `OgCardVegan`
  and `OgCardImpact` (`og-card-v2.jpg`, `og-card-vegan-v1.jpg`, `og-card-impact-v1.jpg`), with
  `CompassMark.tsx` and an updated `upload-media.sh`
- E2E: page objects follow the current pages, `socialPage.ts` is removed, and slider thumbs are
  named again. `.env.test` raises the API rate limits for the run. Seeded users get a minimum
  preferred age of 19. The age and collaboration-filter tests in `people.spec.ts` are stabilised.
  The `backend/shared` coverage ratchet goes up to 41/33/41/42. New web unit tests for `cn`,
  release notes and links, profile export, `compass-url`, financials, `shortTimestamp`, the heatmap
  fill order, the how-it-goes story and space faces
- README rewritten around what the code enforces, with the setup detail moved to `CONTRIBUTING.md`.
  `CLAUDE.md` and `web/CLAUDE.md` cover tokens, `cn()`, `ui-check` and page roles
- New docs: `ui-redesign-plan.md`, `page-roles.md`, `positioning.md`, `spaces.md`,
  `money-pages.md`, `profile-export.md`, `message-reactions.md`, and `people-map.md` (draft).
  `spaces-and-home-roadmap.md` was added and retired within the release. `ui-guidelines.md` is
  rewritten for the finished redesign. `releases.md` says which version number to raise and sets
  the API's semver rules. `testing.md` covers the screenshot script. `ios.md`, `fdroid.md`,
  `app-store-listing.md`, `marketing-visuals.md`, `first-messages.md`, `filters.md`,
  `profile-fields.md`, `profile-visibility.md` and `database-schema.md` are updated
- Root dev dependencies: `@faker-js/faker` 10.1.0 to 10.5.0, lodash 4.18.1, and `write-excel-file`
  4.1.1 for the compatibility prompts export sheet

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.48.0...2.0.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• Spaces: Vegan and Impact, places inside Compass with their own directory
• Choose whether all of Compass can find you, or only your spaces
• A new navy and gold look, in light and dark
• See how often and how fast a member replies to first messages
• Export your profile as PDF, Word, Markdown or text
• Sign up in short steps you can skip
• Search a city or a country from one field
• Simpler messages, filters and settings
</en-US>
<fr-FR>
• Espaces : Végane et Impact, des lieux dans Compass avec leur propre annuaire
• Choisissez qui peut vous trouver : tout Compass ou seulement vos espaces
• Nouveau design bleu marine et or, en clair et en sombre
• Voyez si un membre répond aux premiers messages, et en combien de temps
• Exportez votre profil en PDF, Word, Markdown ou texte
• Inscription en étapes courtes, que vous pouvez passer
• Cherchez une ville ou un pays dans un seul champ
• Messages, filtres et réglages simplifiés
</fr-FR>
-->

---

## 1.48.0 — 2026-11-15

**Choose who sees each part of your profile**

- **An audience for each field.** Every field and section of your profile can be open to everyone, to
  members, to your circle, or only to you. The setting at the top of the form is the default for the rest
- **Circles.** Add the people you trust, one by one. Someone you have already talked with can ask to
  join, and you hear about requests in the app, by push and by email
- **View as.** The menu on your own profile shows it the way a visitor, a member or someone in your
  circle sees it, and a notice on your profile says who can see it right now
- **Pause instead of delete.** Step away without losing anything. Pausing lives in Settings, and the
  delete-account dialog offers it first

<!--more-->

### Improvements

- Photos and videos swipe as a strip: the next one follows your finger
- Live updates come back by themselves after a long session, and your own comment on a profile shows
  up as soon as you post it
- The Help Center and the delete-account page are rewritten, in English, French and German
- On wide screens the profile details scroll with the page, and the actions menu stays above the photos
- A field you hide is also left out of search filters and keyword search, so it cannot be found that way
- Online communities on a profile carry a caption, so they read as an answer
- The block dialog closes once it worked, and stays open so you can retry if it did not
- Members who voted on or wrote a proposal can now delete their account. Their votes go with it; the
  proposal stays, without an author
- In the apps, a long press on a link no longer pops up its address
- Narrow pages are centred, and profile cards have a quieter hover
- [Open positions](https://www.compassmeet.com/careers), with an application form and a list of what you
  have applied to
- The privacy policy and terms describe who can see what

### Fixes

- Removing a message reaction only removes yours, not everyone's on that emoji
- Your own profile could briefly show as a signed-out visitor sees it, until you reloaded
- Direct links to members-only profiles said endorsements were off
- The data export works for an account without a profile, and includes every like and ship
- A deleted member no longer lingers in your likes, ships and search alerts
- Usernames containing `_` or `%` are found exactly

### Trust & safety

- Banned and held accounts can no longer publish events, proposals or compatibility prompts
- Only moderators can bring back a hidden comment, so its author cannot undo a removal
- Referral counts can no longer be inflated

<!--tech-->

### Backend & API

- Per-field visibility: a `profiles.field_visibility` jsonb of per-field exceptions and a
  `profile_access` table for circles (`requested`, `approved`, `removed`; service-role only); new `get-profile-access`, `set-profile-access` and `request-profile-access`
  endpoints. `helpers/profile-access.ts` and `helpers/profile-visibility.ts` redact in
  `get-user-and-profile`, `get-profiles` (hidden fields dropped from filters and keyword search),
  `get-profile-feed`, answers and comments; admins read in full. Blocking removes circle membership.
  New `circle` email
- Careers: `apply-to-position` and `get-my-job-applications`, a `job_applications` table with RLS,
  Discord notification on submit
- Websockets: connections are authenticated and private topics restricted to their owner behind
  `WS_ENFORCE_TOPIC_AUTH`; profile-comment broadcasts are viewer-neutral so subscribers refetch with
  access rules applied; the client reconnects after the session limit for tabs in use and refetches,
  while idle tabs disconnect so the API can scale to zero
- Compatibility: scoring consolidated into fewer SQL statements, score inserts batched with chunked
  `unnest`, and `update-profile` batches option writes and runs one recompute. Answer importance is
  bounded to the supported range
- Security pass: generic message for every 500, failed JWTs and API keys no longer logged, Cloud Run
  detected from `K_SERVICE` too, Discord webhooks sent with mentions disabled, anon inserts on
  `deleted_users` and anon reads of `user_notifications` revoked, `user_events` insert-only for anon,
  `X-Frame-Options` and `Permissions-Policy` on the web app, rejected Firebase tokens return 401
  rather than 500, `updateProfile` no longer accepts an `id`, express 5.2.1
- Deleted members: likes and ships cascade, `delete-me` clears search alerts, ballots cascade and
  proposals keep a null author. Ban events are no longer written to the non-existent `audit_events`
- Staff checks for message and profile gates go through the shared `isStaff`; `messaging_status` is
  dropped from the first-message fields; the unused prompt answer-count RPC is removed
- Banned profiles are redacted by the server, not only by the browser; event location links must be
  http(s); sign-in redirects are validated before use; the anonymous rate limit keys on the real client
  address. Only admins can un-hide a comment, and the referrer on an account is fixed after signup
- The feed carries whichever fields are public; its separate visibility level is retired. Saving a
  profile recomputes compatibility once rather than once per changed field
- Reply-to on emails is hello@compassmeet.com; Gemini model list updated
- API version 1.92.0 → 1.98.0

### Database & deploys

- Migrations move to the Supabase CLI: `supabase/migrations/`, starting from a baseline pulled from
  prod, tracked per database in `supabase_migrations.schema_migrations`. Merging to `main` applies
  them to dev, then prod, then deploys the API (`cd-api.yml` becomes `cd-backend.yml`). The pre-CLI
  SQL under `backend/supabase` is removed (tag `pre-cli-migrations`); the local stack is Postgres 17.
  See `docs/database-migrations.md`
- Drift cleanup: legacy `love_*` objects renamed, missing indexes added, duplicate unique indexes
  dropped (keeping whichever `private_user_message_channels` key the foreign keys reference)
- Supabase CLI 3.1.0; generated schema aligned with PostgREST 14.18

### Web

- `audience-chip.tsx`, `field-visibility.tsx` and `profile-access.tsx` for the per-field audience and
  circle UI; `use-pause-profile` with `pause-profile-setting` and `pause-instead-of-delete`
- `media-modal.tsx` renders a three-panel strip that tracks the drag
- `use-suppress-link-long-press` for internal links in the native shells
- `use-sticky-rail` replaces `ScrollPanel` on the two-column profile; the top bar gets a z-index
- `use-profile` ignores a late signed-out response once the signed-in one has landed
- `/careers` with `application-form.tsx`, linked from the footer, the organization page and the sitemap
- The contact page drops its feedback-form and social links

### Mobile

- Android `versionCode` 193 → 195, iOS build 27 → 28, both on 1.48.0

### Tooling, scripts & docs

- `yarn test:integration`: API handlers against real Postgres built from the migrations, covering
  privacy, access, auth, the data export and account deletion, with Supabase's default grants applied
- A scan that runs `prepare` on every query string in the API and shared code against the real schema
- E2E covers the main web journeys (people, messaging, profile edit and access, block, compatibility,
  endorsements, settings), split into two shards; web unit tests can render through
  `jest-environment-jsdom`
- A coverage ratchet per workspace and a patch coverage target, replacing the 90% goal
- New docs: `profile-visibility.md`, `database-migrations.md`, `websocket-auth.md`,
  `altruists-only.md`, `test-coverage-plan.md`; `feed.md`, `profile-fields.md` and the bounty rules
  updated

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.47.0...1.48.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• Choose who sees each part of your profile: everyone, members, your circle, or only you
• Circles: add the people you trust, one by one
• "View as" previews your profile as others see it
• Pause your profile instead of deleting it
• Photos and videos swipe smoothly
• Live updates recover after long sessions
• A clearer Help Center
• Message reaction fix and many other fixes
</en-US>
<fr-FR>
• Choisissez qui voit chaque partie de votre profil : tout le monde, les membres, votre cercle ou vous seul
• Cercles : ajoutez une à une les personnes de confiance
• « Voir en tant que » : votre profil vu par les autres
• Mettez votre profil en pause plutôt que de le supprimer
• Photos et vidéos défilent en douceur
• Mises à jour en direct plus fiables
• Un centre d'aide plus clair
• Réactions aux messages corrigées, et autres correctifs
</fr-FR>
-->

---

## 1.47.0 — 2026-11-02

**One overall compatibility score per pair**

- **Dealbreakers, then the details.** The score checks who you're looking for, connection type,
  monogamy and wanting children first, and a pair that fails one gets no score. Otherwise it blends
  profile factors with the answers you have both given, which weigh the most
- **A range, not a bare percentage.** Three shared answers and eighty no longer both read "72%". The badge
  shows the likely range, and the block at the top of a profile opens the breakdown, factor by factor
- **People who fit you come first.** The people grid is ordered by score by default, and a new filter
  keeps only people above a minimum you pick, from 50 to 90%. Saved with your search, it sets the bar
  for your alerts too
- **First messages are reviewed before they reach anyone.** An opener needs your own profile written
  first and at least 200 characters, and an automatic check reads both profiles and refuses a generic one
- **Typing, blocking and the profile beside the chat.** See when the other person is typing, block or
  unblock from the conversation's header, and on wide screens read their profile without leaving

<!--more-->

### Improvements

- The breakdown lists each factor with its weight, value and likely range, the ones still unknown
  because a field is blank, and the dealbreaker when there is one
- Pairs with no shared answers are scored on their profiles alone, so any two people whose genders fit
  each other get a number
- When sorting by score, people are ranked by the low end of their range, so fuller profiles win ties
- The [compatibility score page](https://www.compassmeet.com/compatibility-score) walks through each
  factor, its weight, how they add up, the studies behind them (including what each one did not
  measure) and what is left out on purpose, in English, French and German
- Saved searches can be edited in place: the pencil in a saved search's row loads it into the filters,
  "Get notified" becomes "Update search", and saving keeps its alert history. Deleting one asks first
- The Get notified button moves from the search bar into the filters column, with its label
- The author of a proposal can edit it while voting is open. An "(edited)" marker opens every earlier
  version, so nobody votes on text that changed without knowing
- The browser tab title shows your unread count, so a background tab tells you when something arrived
- The inbox has Blocked, Banned and Deleted accounts views, so those threads stay out of your main
  list, and the thread menu drops mute and report when the other person is gone
- A site footer with links, socials and the language picker. FAQ, Organization and Contact move there
  from the sidebar
- The sidebar has three groups: People, Messages, Notifications and Invite under your profile; Vote,
  What's New, Blog and About in the middle; Settings, Help and the app links at the bottom. On desktop
  it folds to a single column in one click, and your browser remembers it
- Online communities on profiles: where you gather online besides Compass (forums, group chats,
  servers, newsletters). Shown under Links and found by keyword search
- Donation badges for the members who help keep Compass free and independent
- A short video from Martin asking long-time members to bring a few people in, shown at the moments a
  member is most likely to share
- The sign-in buttons mark your last method "Last used", so you don't have to guess which of three
  you used
- A [values page](https://www.compassmeet.com/values) gathers the platform's values from the about page,
  FAQ, constitution and terms, ending with the rules we strongly enforce
- Compatibility questions come in the order the community marked important, on the prompts page and
  in the answer dialog (random and newest stay available)
- "Keep answering" after onboarding no longer replays the core questions you just answered
- The answer column is now "Accept from them", with a tooltip saying what the ticks do to the score,
  and comparing answers opens a larger, clearer window
- Search shows a Load more button instead of loading as you scroll ("Load more as I scroll" is an
  option under Display). The end of the list says so and suggests which filters to relax, and a very
  small search radius gets a warning. The "People" heading above the grid is gone
- Two-way search no longer reads a blank "interested in" as "anyone": a profile with no stated
  preference only shows up for searchers of the opposite sex
- The bar at the top of a profile stays in place and slides away while you scroll down. On phones the
  bottom bar hides as you scroll too
- New-message emails in an ongoing conversation no longer introduce the sender as if it were a first
  message
- The welcome and unfinished-signup emails are plain letters, and the welcome skips "confirm your
  email" when Google or Apple already confirmed the address
- Home page: a "Community facts" block replaces the "Looking for" chart, the member count shows members
  rather than conversations, milestones come every 100 profiles, and the spotlight holds up to 100
- The cookie banner has a visible "No thanks" instead of a hidden "Other options"
- The financials page writes its numbers the way your language does
- Location search understands "City, Region" instead of finding nothing
- Pages no longer crash in browsers that block site storage (cookies off, some in-app browsers)
- The proposal page shows your own vote without asking you to write an argument first
- Text in the chat box and in bios is one size, which also stops iPhones zooming in on the chat box
- Text in the main colour has enough contrast to read comfortably
- In the iPhone app, a new message no longer pops up a notice inside the app; the unread badge shows it
- The Android app needs Android 7.0 or later
- 1,100+ members, and the counters say so

### Trust & safety

- A refused first message shows why under the bubble. The check is new and still being tested: you
  can edit and resend, and report a decision that seems unfair. Staff are exempt, replies are never
  checked, and group conversations skip these rules
- Sending an opener copied from one you already sent puts the account on hold
- New conversations: besides the daily limit, starting three within twenty minutes puts the account on
  the same automatic hold, and one conversation can include at most ten people
- An account banned for confirmed abuse is remembered by its device and signup network (for 90 days).
  A later signup from the same device is locked out; one from the same network is held for review.
  Shared VPN addresses are never recorded
- A security review closed a long list of holes, with no sign any were used. Among them: votes, who
  wrote anonymous proposals, likes, stars, saved searches, answers and profile comments could be read in
  bulk; photo folders could be listed; most phone photos kept their location; a profile picture could
  point to a site that recorded who viewed it; push notifications could be redirected to another member;
  a blocked member could still like, star or show interest in the person who blocked them; disabled and
  blocked profiles were hidden only on screen; event guest lists were public; messages could be changed
  after leaving a chat or being blocked; and the contact form trusted the sender it was given

<!--tech-->

### Database

- New migrations, in order: `20260928_add_share_prompts.sql`,
  `20261010_add_online_communities_to_profiles.sql`,
  `20261023_compatibility_prompts_importance_default_zero.sql`,
  `20261023_compatibility_scores_range.sql`, `20261024_add_banned_networks.sql`,
  `20261028_add_donations.sql`, `20261028_drop_compatibility_answers_free.sql`,
  `20261028_lock_client_read_tables.sql`, `20261028_lock_likes_ships.sql`,
  `20261029_private_votes_and_stars.sql`, `20261029_redact_disabled_profiles.sql`,
  `20261031_compatibility_scores_prompt.sql`, `20261102_add_vote_edits.sql`
- `compatibility_scores` gains the credible-interval edges (nullable until the next recompute), then
  the prompt-only score moves to its own columns and the main columns hold the overall score
- `compatibility_prompts.importance_score` defaults to 0 — non-zero marks a prompt as core, and
  member-created prompts were coming in as core
- New tables: `share_prompts`, `banned_networks`, `donations`, `vote_edits`. Dropped:
  `compatibility_answers_free` and the two functions that read it (one row in prod, UI only reachable
  from an unmounted page)
- Client (anon-key) SELECT revoked on `profile_likes`, `profile_ships`, `bookmarked_searches`,
  `compatibility_answers`, `profile_comments`, `votes` and `vote_results`; `get_profile_stars` no
  longer answers for other members. Reads move to `get_votes_with_results` (security definer, creator
  hidden on anonymous proposals) and the API endpoints below
- `get_profile_by_user_id` redacts disabled profiles too, keeping the disabled flag

### Backend & API

- New endpoints: `get-compatibility-ranking`, `update-bookmarked-search`, `get-bookmarked-searches`,
  `edit-vote`, `get-my-proposal-ids`, `get-my-vote-choices`, `get-my-stars`, `get-profile-comments`,
  `get-profile-gate`, `set-channel-typing`, `delete-subscription`, `request-share-prompt`,
  `create-donation`, `delete-donation`, `get-donor-badge`, `get-donations-admin`,
  `get-member-value-ranking`, `get-private-user-admin`. Removed: `get-likes-and-ships` (accepted any
  userId; the query stays for the owner's data export)
- Overall score in `common/src/profiles/compatibility-score.ts`: dealbreakers → no row; otherwise a
  weighted geometric mean of profile factors with the prompt score as the heaviest, each factor
  carrying a range, blank fields at a neutral value with a wide range and half weight. Profile and
  option edits trigger the same per-user recompute answers do. The compatibility sort ranks by the
  low edge, keeps unscored pairs at the bottom, and falls back to newest-first when there is nobody to
  compare against instead of throwing. `get-profiles` with someone else's `compatibleWithUserId`
  answers 403 unless the caller is that member or an admin. The `minCompatibility` filter reads the
  stored point score; the alert job reads live scores on both sides of its diff
- First messages: `common/src/moderation/first-message.ts` (`MIN_FIRST_MESSAGE_CHARS` 200,
  `referencesProfile`, `findDuplicateOpener`) shared by the composer and
  `api/helpers/first-message.ts`; the profile gate in `api/helpers/profile-gate.ts` is previewed by
  `get-profile-gate` when a composer opens. `shared/moderation/opener-review.ts` sends both profiles
  whole (options by name, up to 30 answers, every filled column minus a deny-list) and says the
  profile may be incomplete; a refusal carries `OPENER_REVIEW_REJECTED_CODE`
- `MAX_NEW_CHANNELS_PER_BURST` 3 in `BURST_WINDOW_MINUTES` 20, beside the daily cap;
  `MAX_CHANNEL_MEMBERS` 10 enforced in the schema. The Discord report, API error and hold notice name
  whichever window tripped
- `banned_networks` replaces the hardcoded device tokens and IPs in `create-user-and-profile.ts`: a
  `confirmed_abuse` ban writes the signup IP (/32, or /64 for IPv6, 90-day expiry) and device token,
  lifting it removes them. `getIp` reads the rightmost `X-Forwarded-For` entry (the one Cloud Run
  appended) instead of the leftmost, which the client could set
- Security fixes: `isOwnImageUrl` on `pinned_url`, `photo_urls`, `avatarUrl` and at render time in
  the avatar widget, raw `<img>` tags and emails; upload rules and the client share one content-type
  allow-list (`image/svg+xml` was matching `image/*`; iPhone/Android video types added);
  `deleteUserFiles` prefixes end in `/` (deleting `bob` swept `bobby/`) and usernames under 3
  characters are rejected server-side; `save-subscription*` leave rows owned by someone else alone
  and sign-out calls `delete-subscription`; `assertCanInteract` on like, ship, star and declared
  interest; `get-user-and-profile` and `compatible-profiles` redact disabled and blocked profiles
  server-side; `get-events` sends attendee ids only to signed-in callers minus blocks; `edit-message`
  and `delete-message` share `getChangeableOwnMessage`; `create-comment` checks `comments_enabled`
  and two-way blocks; the contact form takes the sender from the token; `requireInternalKey` fails
  closed when `COMPASS_API_KEY` is unset and compares in constant time; `MOD_USER_IDS` /
  `VERIFIED_USER_IDS` replace `MOD_USERNAMES`; the unsubscribe endpoint binds `notification_type`
  as a parameter
- Storage rules: `allow get` instead of `allow read` on the public bucket (read = get + list)
- `fetch-media` retries transient connection errors with exponential backoff (`HttpError`)
- New-message email: one query answers both the daily cap and whether the receiver ever replied,
  which picks the `opener` / `ongoing` wording. New `plain` email shell for the welcome and
  unfinished-signup letters
- Share prompt: `request-share-prompt` evaluates the rules in `docs/share-prompt.md` and records
  the outcome in `share_prompts`
- `get-member-value-ranking`: a member's contribution score from messaging patterns, profile
  completeness, community interactions and referrals, documented with the weights
- Two-way gender clause: a blank preference passes only the opposite sex of the searcher
- First-message rules and enforcement are described in `docs/first-messages.md`
- The security pass, as first announced: ballots, anonymous proposal authors, who starred whom, the
  like graph, saved searches, compatibility answers and profile comments were all readable in bulk
  with the public key; the photo bucket could be listed folder by folder; most phone photos kept their
  GPS metadata; an avatar could point at a server that logged viewers' IP addresses; a push
  subscription could be redirected to another member; disabled and blocked profiles were only hidden
  in the browser. None shows any sign of having been used
- API version 1.80.0 → 1.92.0

### Web

- New pages: `compatibility-score`, `values`, `admin/compatibility`, `admin/member-value`,
  `admin/donations`
- Compatibility block on the profile rail opening the breakdown modal (rows at or under 30% in red,
  score-based caveats); range whisker on the badge; `AnswerComparison` replaces `PreferredList`;
  the free-response question UI is gone with its table
- Saved-search editing in `filters` with the edit banner and Cancel; the save button lives in the
  filters column header, full width under the chips, count and Reset on one non-wrapping line
- `PageBase` renders the footer in its own grid row (`hideFooter` for viewport-sized pages); the
  sidebar takes `NavGroup`s, is as wide as its widest row (capped at 16rem), collapses via a toggle
  remembered in localStorage, and shows native-app items when running in the shells. Events and
  Testimonials are commented out of the nav, not deleted
- `ChatProfilePanel` beside 1-on-1 conversations; block/unblock in the chat header dropdown;
  Blocked / Banned / Deleted accounts views in the inbox; `useUnseenCountTitle`; typing indicator
  hook and animation
- `useHideBottomNavOnScroll` and the sticky profile top bar riding the same body class; the bar
  carries the native top inset as padding
- `useDrift` for the home spotlight auto-scroll; `use-signup-cta-visible` keeps the sidebar and page
  CTAs in step; `AuthSocialButtons` groups the providers with the "Last used" badge;
  `ShareProfileButton` replaces `ShareCTAButton`
- Every image upload is re-encoded through the canvas (was: only above 1 MB), with `strict: false`
  so the original file can never come back with its EXIF
- The web hooks for saved searches, answers and comments wait for the auth state so a signed-in
  member is never answered as a visitor
- The three localStorage readers (theme, font, …) guard against `SecurityError`
- Admins see a "Private info" button in the profile options modal (signup IP, device, email)
- Unprefixed Tailwind class tie-breaking follows stylesheet order; `HERO_SPLIT_BELOW_REM` retuned
- The primary colour ramp meets WCAG AA for text contrast
- Chat input and bio text sizes are standardised, which stops iOS Safari zooming into the composer
- fr/de translations for all of the above (255 lines each)

### Android & iOS

- `minSdkVersion` 24 (Android 7.0)
- Web-only assets are filtered out of native builds; iOS push messages no longer raise an in-app
  toast, the unread badge carries it
- Android `versionCode` 181 → 193, iOS build 26 → 27, both on 1.47.0

### Tooling, scripts & docs

- Load testing: a JMeter plan under `tests/load/` with smoke and full workflows, `check_results.py`
  failing the run above a 1,200 ms p95 or the error-rate limit; `docs/load-testing.md`
- `keep-dev-db-awake.yml` pings the dev database so Supabase doesn't pause it; the E2E workflow is
  pinned to `ubuntu-24.04` for Playwright's browsers
- New docs: `ui-guidelines.md` (tokens, palette, anti-patterns), `compatibility-score.md`,
  `first-messages.md`, `share-prompt.md`, the bounties proposal, the ASBL setup guide and the Hungry
  Minds visual style spec. The FAQ, privacy policy and terms describe the score as arithmetic on
  answers and fields and link to the explainer; the schema doc describes the client read policy
- Supabase types regenerated (`banned_networks`, `donations`, minus `compatibility_answers_free`)

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.46.0...1.47.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• One overall compatibility score per pair, with its likely range and a full breakdown
• People are sorted by compatibility by default, with a minimum-score filter
• Saved searches can be edited in place
• See when someone is typing, and block or unblock from the chat
• The other person's profile sits beside the conversation on wide screens
• Tell people where else you gather online
• First messages are checked so generic openers never reach you
• A new footer, a tidier sidebar, and many fixes
</en-US>
<fr-FR>
• Un score de compatibilité global par paire, avec fourchette et détail
• Tri par compatibilité par défaut, avec un filtre de score minimum
• Les recherches enregistrées se modifient sur place
• Voyez quand on vous écrit, et bloquez depuis la discussion
• Le profil de l'autre à côté de la discussion sur grand écran
• Indiquez où vous vous retrouvez ailleurs en ligne
• Les premiers messages sont vérifiés : fini les ouvertures génériques
• Nouveau pied de page, barre latérale rangée et correctifs
</fr-FR>
-->

---

## 1.46.0 — 2026-09-24

**See when your profile is hidden from search, and why**

- **A notice at the top of your profile.** If search leaves your profile out, the notice says so and
  what to add. It follows the rule search applies; before, it warned from 250 characters, well past
  where search stopped hiding anyone
- **A simpler rule.** A headline or a bio of 100 characters is what it takes to show up, unless the
  person searching chooses to include incomplete profiles. A job or interests no longer stand in for
  saying something about yourself

<!--more-->

### Improvements

- The app asks for a store review when you leave a conversation someone has replied in, rather than on
  the inbox, where your next tap usually cancelled it before it appeared. Still at most three times a
  year, and never in your first sessions
- 900+ members, and the counters say so

<!--tech-->

### Backend & API

- `get-profiles`: the `shortBio` filter is `bio_length >= MIN_BIO_LENGTH OR headline IS NOT NULL`; the
  work / interests / `occupation_title` exemptions are dropped (`getManyToManyAnyClause` commented
  out). `MIN_BIO_LENGTH` 250 → 100, now shared by the query and `ProfileHero`'s `isFilteredFromSearch`
- `request-review-prompt`: new `conversation-exit` moment, mapped to the `got-reply` trigger. `inbox`
  stays in `REVIEW_MOMENTS` so builds already installed don't 400. Evaluation refactored into shared
  functions with per-rule diagnostics in the logs
- Review prompt rules: `REVIEW_PROMPT_COOLDOWN_DAYS` 120 → 60; `REVIEW_PROMPT_MIN_DAYS_INSTALLED`
  temporarily 0 (was 2) while the sequence is tried on real members
- Contact-form messages to Discord link the sender's username
- API version 1.79.0 → 1.80.0

### Web

- `useReviewPromptOnConversationExit` in `use-review-prompt.ts`, wired into `messages/[channelId]`;
  the inbox page no longer asks
- The too-short-bio notice moves from `ProfileBio` (`TooShortBio` removed) to a `Notice` in
  `ProfileHero`; `profile.bio.too_short` key dropped, `too_short_tooltip` reworded in fr/de
- The admin review-card tester shows the install-local half of the rules (sessions, days installed,
  calm blocker), which the real prompt fails on silently

### Tooling, scripts & docs

- `backend/scripts/2026-09-24-review-prompt-dry-run.ts`: read-only, what the review-prompt rules
  would decide for existing members

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.45.0...1.46.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• Your profile now tells you when it's hidden from search, and why
• A headline or a 100-character bio is all it takes to show up in search
• Small fixes and polish
</en-US>
<fr-FR>
• Votre profil vous indique s'il est masqué des recherches, et pourquoi
• Un titre ou une bio de 100 caractères suffit pour apparaître dans les recherches
• Petites corrections et améliorations
</fr-FR>
-->

---

## 1.45.0 — 2026-09-11

**Compatibility questions, rewritten from scratch**

- **About 300 new questions.** The set inherited from OKCupid is gone, replaced by questions written
  for Compass. They come lightest first: films and sleep schedules early, addiction history and anger
  last, so nobody is asked for an admission before they have any reason to give one
- **Filter answers by topic.** Each question sits under a topic (kids and family, money, work,
  politics, religion, sex and intimacy, health, and more). What someone thinks about money, out of a
  hundred answers, is one tap away
- **Answer first, then read.** You see someone's answer once you have answered that question yourself.
  Until then the row shows the question and a way to answer it
- **A clearer answer screen.** Your own answer and what you'd accept sit side by side, and importance
  is a scale that fills as you hover, so you see what a click means before you make it
- **A referral leaderboard.** The [leaderboard](https://www.compassmeet.com/leaderboard) shows who has
  brought the most people to Compass. Your own row is always on the page: highlighted where you rank,
  or pinned to the bottom if you are further down

<!--more-->

### Improvements

- Finishing the core questions says so and offers to keep going, instead of closing without a word
- Community importance takes less room on a question, so it no longer wraps onto two lines on a phone
- Rarer interests, causes and jobs stay on a profile. Anything outside the most used ones, including an
  option someone had just created, was left off the page
- Emails show a member's initial where they have no photo, instead of a blank silhouette next to the
  members who do
- You can start ten new conversations a day before the anti-spam limit stops you, up from five. It was
  catching people who were simply busy
- The FAQ covers the iPhone app instead of the add-to-home-screen workaround it replaced, and the
  platforms answer names both stores and the oldest phone software they support
- "Pause AI / Tech Skeptic" is now "Pause AI": the two are not the same position
- Profile notes are easier to read, with clearer contrast

### Trust & safety

- An account on hold can still browse. A hold is automatic and not a verdict: nobody has looked at it
  yet, and most turn out to be genuine, so it only takes away what can hurt other people. A short notice
  sits above the people grid, and trying to write says that the hold is automatic, that a person will
  review it within a day, and that nothing already written is lost
- Signups through a commercial VPN are held for that review. In the September 2026 audit those
  networks carried 12 of the 13 confirmed-abuse accounts. It is a signal, never proof, so it brings a
  hold and a moderator's attention rather than a ban. Apple's Hide My Email is exempt: it protects
  privacy and is no sign of fraud

<!--tech-->

### Database

- New migrations: `20260909_categorize_compatibility_prompts.sql`,
  `20260910_recategorize_compatibility_prompts.sql`
- `compatibility_prompts.category` is populated for the whole live corpus against
  `common/src/profiles/compatibility-categories.ts`. The column existed but was effectively unused — 187 of
  220 prompts null, the other 33 carrying a mix of answer _shapes_ and domains, sometimes several
  semicolon-joined in one field. The second migration supersedes the first for the 130 prompts in the
  2026-09-10 export: the taxonomy was reshaped between them (`politics_religion`, `money_work`,
  `health_rhythm`, `conflict_communication`, `growth_emotions` and `care_obligation` split or merged),
  and applying the first alone would write 101 rows matching nothing the filter offers
- `importance_score` becomes the **serving order**, not a weight: `get-compatibility-questions` orders
  by it `DESC`, so the core 67 run 67 down to 1 and everything else sits at 0 after the ramp. A low
  number means "ask this later", never "this counts less"

### Backend & API

- New endpoints: `get-referral-leaderboard`, `get-compatibility-question-degeneracy`,
  `delete-compatibility-prompt`, `recompute-all-compatibility-scores`
- `get-referral-leaderboard` is public but `cache: 'private'` — the response varies by caller (the
  `you` row, and whether avatars are redacted), so a shared cache would serve someone else's place on
  the board. The handler, not the page, applies `redactMemberOnlyUser`
- VPN check at signup: `shared/moderation/vpn-check.ts` resolves an IP against prefixes announced by
  known VPN/hosting ASNs, fetched from RIPEstat at boot and refreshed daily (`startVpnRangeRefresh` in
  `serve.ts`, cached in tmpdir so a dev restart doesn't re-ask). Run after the user row exists, not
  inline in the signup, because a cold instance can take ten seconds to load the tables; a hit sets
  `isBannedFromPosting` with `banReason: 'under_review'` and posts to Discord `#reports`
- `canBrowseWhileBanned` / `isFullyBanned` / `bannedFromWritingError` in `common/moderation/ban.ts`,
  with `assertCanWrite` in `helpers/endpoint.ts` — the three write paths that tested
  `isBannedFromPosting` themselves all threw a bare "You are banned"
- `MAX_NEW_CHANNELS_PER_DAY` 5 → 10
- `get-user-and-profile` returns option **names** alongside ids, index for index, as `get-profiles`
  already did; queries `ORDER BY id` so the two arrays stay aligned
- `avatarSrc` in `backend/email/emails/utils.tsx`, replacing `/images/default-avatar.png`;
  `DEPLOYED_WEB_URL` dropped as unused
- API version 1.78.0 → 1.79.0

### Web

- New pages: `leaderboard`, `admin/compatibility-questions`
- The admin dashboard shows the two independent ways a prompt stops discriminating — the share on the
  most-picked self-answer and on the most-picked accepted set — greyed below 20 answers, flagged at
  70% and 85%, with delete + recompute wired to the new endpoints
- `web/components/compatibility/category.tsx` (`CompatibilityCategoryFilter`,
  `CompatibilityCategoryTag`, `matchesCategory`) and `community-importance.tsx`, which replaces the
  spelled-out "Community Importance: 35%" that wrapped to two lines on a phone
- `isPromptHiddenUntilYouAnswer` is front-end only — the answer is already in the payload, so this is
  a nudge, not a privacy boundary. A hidden prompt is searched by its question alone, so a covered
  answer isn't findable by its own text
- The answer dialog sizes to content on desktop instead of inheriting `MODAL_CLASS`'s fixed height,
  and the core run is ordered (sort control hidden) while everything after it is shuffled
- `ProfileGrid` shows a compact hold notice above the grid for a member who can still browse
- fr/de translations for all of the above

### Tooling, scripts & docs

- `scripts/bump-version.sh` rewritten: `yarn bump` moves the three versions only, `yarn bump:build`
  (new) moves the two store counters independently, both read every number back after writing and
  refuse a version that isn't higher than what's on disk
- `scripts/release.sh` and `docs/releases.md` reworked around the split between "open the next
  version" and "release it"; `cd.yml` now triggers on `CHANGELOG.md`, since the entry — not the
  version bump — is what says ship
- `docs/compatibility-questions.md`: how to write a prompt that screens, the coverage table the
  category keys derive from, and what to retire
- `backend/scripts/2026-09-10-import-selected-compatibility-prompts.ts` (validation + dry run) and
  `2026-09-10-vpn-asn-dry-run.ts` (read-only: what the VPN rule would have done to existing members)
- E2E seed sets `importance_score` descending so onboarding takes the real core-questions path
  instead of the "no core questions" fallback

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.44.0...1.45.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• A rebuilt set of compatibility questions: 300 curated prompts, asked lightest first
• Filter someone's answers by topic — money, kids, politics, work and more
• You see an answer once you've answered that question yourself
• A clearer answer screen: your answer and what you'd accept, side by side
• A leaderboard of who has brought the most people to Compass
• Rarer interests and jobs no longer vanish from profiles
• Accounts under review can keep browsing while a person checks them
</en-US>
<fr-FR>
• 300 questions de compatibilité choisies, des plus légères aux plus engageantes
• Filtrez les réponses par thème : argent, enfants, politique, travail…
• Vous voyez une réponse une fois que vous avez répondu vous-même
• Un écran plus clair : votre réponse et ce que vous acceptez, côte à côte
• Un classement des membres qui ont amené le plus de monde sur Compass
• Les intérêts et métiers rares ne disparaissent plus des profils
• Les comptes en vérification peuvent continuer à naviguer
</fr-FR>
-->

---

## 1.44.0 — 2026-09-08

**Compass arrives on iPhone and iPad**

- **Download page.** One page sends each device to the right store, with a QR code for anyone reading
  on a laptop. The iOS app sits alongside Android and the web
- **Two-way search.** Results only include people who would also be open to you, on gender, age,
  distance, connection type and wanting kids. Anything someone left blank still passes. It is on by
  default, and you can turn it off any time
- **How far is too far.** Say it once, in "Who I'm looking for", and you are left out of searches
  beyond that distance, instead of setting a radius on each search. No limit is the default
- **Interests, causes and work you can find.** "Gaming", "gaming" and "GAMING" are one option now, and
  the picker shows the most-used options and an existing match before offering to create a new one
- **Safety guide.** A full page on meeting people safely, in English, French and German, linked from
  help, onboarding and your messages

<!--more-->

### Improvements

- Search for interests, causes and work looks at names, translations and former names, so typing
  "computer programming" finds it
- The kid-desire filter is a band across the five answers, rather than a single value that quietly
  included everything above or below it
- Filter by country
- Your referral constellation: a star map of who joined through your link, and who joined through them
- A blog, with a list of posts and a page for each one
- Search your conversations, and search members by name or username when starting a new message
- A redesigned share panel with ready-made messages, and support for LinkedIn and X
- Separate consent for being featured on Compass's own social media, under the spotlight setting, with
  an honest note on what withdrawing it can and cannot undo
- If you start signing up and never finish, you get one email about it, with a page to delete the
  leftover login yourself
- Fill your profile from a Setup Sheet link, alongside the Notion and Firefly imports
- Admins carry a visible badge
- Search returns up to 500 profiles instead of 100
- Signing in is steadier: Google always offers the account chooser, cancelling a social sign-in no longer
  looks like an error, and failures say what to do
- Photos imported with your profile are stored on Compass instead of linked from elsewhere, and the first
  one can become your profile picture
- The referral constellation loads faster: each face is a small image, not the full photo of about 1 MB
- Compass may ask you to rate it in the App Store or Play Store, at sensible moments, rarely, and never
  past a fixed limit
- Emails are redesigned on one shared look, and display correctly in dark mode across mail apps
- Clearer onboarding text and button labels, and shorter share and welcome emails
- US locations read "USA" everywhere: in search, on profiles and in what is saved
- On phones, the view no longer jumps around the on-screen keyboard, the chat box and editor stop
  catching your scrolls, and the iOS bottom bar sits where it should
- Spotlights on the home page are a carousel of six members
- Proposal pages show a proper preview when shared, and are described properly for search engines
- A failed upload says what went wrong instead of failing silently
- The delete-account survey is down to six options
- Admins can message members who have turned off direct messages
- Importing your profile from a write-up says what went wrong instead of showing a generic failure
- Web, Android and iOS now share one version number, which is why this release jumps from 1.15.0 to
  1.44.0. There were no releases in between

### Trust & safety

- Members-only profiles were reaching signed-out visitors in full. They are now kept from them
- Each member's uploads go to their own folder, and nobody else can upload into it
- Links you paste to import a profile are fetched with limits on the kind of link, redirects and size
- The admin badge cannot be faked, and staff names and usernames cannot be impersonated
- Members who have only just signed up are not sent outreach emails
- Logins that never became accounts are removed, after one notice
- The iPhone app declares the data it uses, as Apple requires

<!--tech-->

### Versioning

> Version numbers converge here: web, Android and iOS now share one number (see
> [`docs/releases.md`](docs/releases.md)). The jump from `1.15.0` is the one-off cost of bringing the
> root up to the mobile shells — nothing was released as `1.16.0`–`1.43.0`.

### Database

- New migrations: `20260822_add_blog_posts.sql`, `20260822_add_referred_by_user_id.sql`,
  `20260822_add_social_media_consent.sql`, `20260824_add_review_prompts.sql`,
  `20260826_raise_get_display_users_cap.sql`, `20260901_redact_member_only_profiles.sql`,
  `20260905_add_unfinished_signups.sql`, `20260907_add_pref_max_distance.sql`,
  `20260907_canonical_options.sql`
- `get_profile_by_user_id()` redacts `visibility = 'member'` rows for `anon` down to
  `user_id`/`visibility`/`disabled`; the two client reads that legitimately need the whole row moved to
  the authenticated `get-profile` endpoint
- Members-only profiles were reaching logged-out visitors in full — the page showed a placeholder while
  the row itself travelled to the browser. Redaction now happens in the database function every browser
  can reach, not in the component
- Options gained a canonical identity: `UNIQUE (lower(name))` replaces the misnamed `idx_*_name_ci`
  indexes, per-table `*_aliases` records the names that lose a merge, `usage_count` breaks ranking ties,
  and an `AFTER UPDATE OF name` trigger rebuilds holders' `search_text` on rename
- `profiles.pref_max_distance` (miles, `NULL` = no limit) with a btree index; `wants_kids_strength` is
  replaced by the `wants_kids_range_min`/`_max` band
- `get_display_users` row cap raised 100 → 500
- `unfinished_signups` deliberately stores no email address and no FK to `users`; `review_prompts`
  records asks, not reviews, since the store APIs report nothing back

### Backend & API

- New endpoints: `search-options`, `check-option-name`, `rename-option`, `merge-options`,
  `set-option-alias`, `delete-option`, `get-options-admin`, `get-countries`, `get-blog-post(s)`,
  `get-blog-posts-admin`, `create-blog-post`, `update-blog-post`, `get-referral-tree`,
  `get-my-referral-count`, `request-review-prompt`, `sweep-unfinished-signups`,
  `delete-unfinished-signup`
- `twoWay` search costs one extra query, only when the toggle is on; each mutual check is skipped when
  the searcher has nothing to compare with. `pickKnownFilters` strips the retired
  `wants_kids_strength` out of cached localStorage and bookmarked searches so neither can 400 a strict
  props check
- `llm-extract-profile` gained Setup Sheet extraction (`recordId` → record fetch → per-heading
  `JSONContent`), `rehostExternalImages` with username-based foldering, and an `error` field on cached
  results
- `safeFetch` (`backend/api/src/helpers/safe-fetch.ts`) for user-supplied URLs; documented alongside
- Links pasted for profile import are fetched through a hardened fetcher with scheme, redirect and size
  limits
- Uploads are confined to per-user storage paths, enforced by the storage rules rather than by the
  client picking a folder
- `normalizeCountry` applied across search, DB writes and display, with `UNITED_STATES` centralised in
  the GeoDB module
- `OUTREACH_MIN_DAYS_SINCE_SIGNUP` shared by the `city-number` and `empty-room` jobs
- Logins that never became accounts are tracked and swept, after one notice
- Discord hooks on new releases and new proposals; report descriptions included in report notifications
- API version 1.66.0 → 1.77.0

### Web

- New pages: `blog/index`, `blog/[slug]`, `admin/blog`, `admin/options`, `constellation`, `download`,
  `safety`, `delete-unfinished-signup`
- `optimizedImageUrl` addresses the Next image optimiser by hand for surfaces that must build a URL
  themselves (SVG `<image href>` in the constellation); media viewer switched to plain `<img>` where
  `next/image` blocked external hosts
- The referral constellation loads its faces through the image optimiser — a star used to pull the full
  ~1 MB original to draw a face a few dozen pixels across
- Webview image loader (`next.config.ts`) routes app-build images through the deployed web app so static
  export keeps optimisation
- Visual-viewport keyboard handling extended across components; `overscroll-behavior` containment in the
  chat composer, editor and scroll panel
- `SaveReferral` captures referrals app-wide; `invalidateProfilesCache` / `removeProfileFromCache`;
  `clampQuestionIndex` guards a shrinking question list
- `SharePanel` / `ShareCompassButton` replace `ShareCTAButton`; `AdminBadge`; searchable select reused by
  the country filter and the option pickers
- Compatibility answers fetch in one consolidated request with an explicit refresh
- Locale and consent persist in `localStorage` for WKWebView; diagnostics generalised from Android-only
  to `NativeApp` with per-platform labels
- Profile write-up import reports backend errors instead of a generic failure; proposal pages get link
  previews and search metadata

### iOS

- The shell landed this cycle: `NextExportRouter` / `NextExportViewController` resolve extension-less
  static and dynamic export paths; `ios_plugin_classlist.mjs` fails the build when plugins don't
  register; deployment target raised to 15.0; app name `Compass Meet`; `contentInset = never`
- `initializeAuth` instead of `getAuth` to dodge the gapi iframe on `capacitor://localhost`; Google
  sign-in presenter patched idempotently via `postinstall` for the iOS 15+ window lookup
- `cd-ios.yml` builds on `macos-15` and uploads to TestFlight; Ruby setup reordered for Capacitor 7's
  `cap sync`; WebView debugging off by default for App Store builds
- Privacy manifest plus `verify_ios_privacy.sh`; App Review replies documented in
  `docs/app-review-reply.md`
- iOS ships a privacy manifest, with tracking compliance checked in CI
- `MARKETING_VERSION` 1.44.0, `CURRENT_PROJECT_VERSION` 20

### Android

- versionCode 157 → 175, versionName 1.39.0 → 1.44.0
- Native deep-link handling removed in favour of the Capacitor solution, with an external-redirects
  handler for deep-linked paths
- Live-update scripts removed from the build pipeline

### Tooling, scripts & docs

- `capture-store.mjs` / `render-store.mjs` automate App Store and Play screenshots (iPad canvas
  included); `make-x-ad.py` renders 1080×1080 feed creatives from demographic stats
- `scripts/cap.sh`, `sync_ios.sh`, `build_sync_ios.sh`, `webview-eval.mjs` for WKWebView evaluation via
  `ios-webkit-debug-proxy`
- New docs: `releases.md`, `app-store-reviews.md`, `app-store-listing.md` (+ `fr-FR` listing JSON),
  `app-review-reply.md`, `git-stash.md`, `feature-ideas.md`, the relationship-science module drafts, and
  the Sign in with Apple design note. Removed the stale `dev-rules.mdc`, `guidelines.md` and `rules`
- Store assets scrubbed of price wording for App Store guideline 2.3.7; `sharp` pinned to `^0.34.5` with
  install troubleshooting written up
- E2E: explicit consent checkbox on registration; CI cache fixed across operating systems

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.15.0...1.44.0

<!-- Store release notes. Play: paste the tagged block whole (500 chars/language).
     App Store Connect: paste each language into "What's New in This Version" without the tags.

<en-US>
• Compass is now on iPhone and iPad, alongside Android and the web
• Two-way search: results only show people who would also be open to you
• Say once how far is too far, instead of setting a radius every search
• Filter by country, and search interests, causes and work as you type
• Your referral constellation, a blog, and a full guide to meeting safely
• Search your conversations, and find members by name
• Steadier sign-in, a new share panel, and clearer emails
</en-US>
<fr-FR>
• Compass est sur iPhone et iPad, en plus d'Android et du web
• Recherche réciproque : seules les personnes ouvertes à vous apparaissent
• Indiquez une fois votre distance maximale, au lieu d'un rayon à chaque fois
• Filtrez par pays ; intérêts, causes et métiers sont enfin cherchables
• Votre constellation de parrainage, un blog et un guide de sécurité
• Cherchez dans vos conversations et trouvez des membres par nom
• Connexion plus fiable, nouveau panneau de partage et e-mails plus clairs
</fr-FR>
-->

---

## 1.15.0 — 2026-08-17

**Proposals become discussions**

- **Arguments for and against.** Comment for or against a proposal, reply to others and edit your
  comment (its history is kept). You hear when someone responds, and the strongest arguments on each
  side show at the top
- **Testimonials.** Share your experience of Compass with a rating and a short write-up, read everyone
  else's, and leave one on your way out if you delete your account
- **Spotlight.** The home page features members who chose to be shown. Turn it on or off any time in
  settings
- **Search alerts.** Bookmark a search and get an email as soon as a new member matches it. Each alert
  has its own page showing who is new
- **Fill your profile from a write-up.** Paste a Notion page or Firefly profile link and Compass drafts
  your answers from it

<!--more-->

### Improvements

- A referrals page showing who joined through your link
- Reorder your profile photos by dragging them or with arrow buttons. Your profile picture can no
  longer be added twice
- Footnotes in profiles and posts, with a preview on hover and smooth scrolling between the marker and
  the note
- Choose how the profile grid looks (masonry or uniform cards) from the display options button in the
  search toolbar
- Copy any chat message as plain text
- Choose whether your profile is public or members-only in the sign-up form, and separately whether it
  appears in Compass's public feeds
- Analytics are opt-in: a consent banner on your first visit, and a setting to change it later
- Pressing Enter in a message starts a new paragraph instead of sending. Use the send button (or
  Ctrl/Cmd+Enter). It works the same on desktop and mobile, so half-written messages don't go out
- Profiles store a birth date, so your age stays correct instead of going out of date
- Conversations show when someone has left, instead of looking like an active chat with nobody in it
- Pasting formatted text (from Markdown or another document) keeps its structure instead of collapsing
  into one block
- Saved searches have cleaner rows, and applying one restores both its filters and its location
- Vote buttons show which way you voted, with much better contrast and screen-reader support
- A redesigned preview card for profiles shared on social media
- Profile previews no longer repeat bio headings like "About me" or status notes
- The privacy policy and terms of service are available in French and German
- Height moved to demographics, and age and location swapped places on profiles
- Clearer onboarding and compatibility text, shorter share and welcome emails, and better username
  suggestions from your email
- Distances in miles are rounded, and US locations read more naturally
- Emails mention how many members are near you
- Proposal pages and profiles load faster
- The social page no longer links to Reddit, where the Compass account was suspended

### Fixes

- A dropdown closed before you could pick an option
- A large gap showed under the header on Android
- Chat jumped when scrolling to the newest message

<!--tech-->

### Database

- New tables and migrations: `outreach_contacts`, `outreach_sends`, `search_alert_sends`, `testimonials`,
  `vote_comments` (+ stance extension, top-arguments ranking, edit history, nullable avatar),
  `profile_spotlights`, plus `feed_visibility` and `birth_date` columns on `profiles`
- `birth_date` replaces stored `age` — DB triggers derive and backfill age, with matching frontend
  validation and input handling
- Highlighted-argument ranking moved into SQL so list and detail views rank identically and comment
  payloads shrink

### Backend & API

- New endpoints: testimonials (create/get/moderate), vote comments (create/edit/mute/hide), spotlights
  (public/admin create/update), `get-search-alert`, `create-outreach-search`, `get-my-referrals`,
  `get-outreach-stats`, `send-city-number-emails`, `send-empty-room-emails`
- `llm-extract-profile` gained Notion (`fetchNotionRecordMap` → TipTap `JSONContent`) and Firefly
  (Supabase RPC, displayed fields only, quiz answers excluded) extraction paths, with unit tests
- Outreach system: admin interface, member queue, contact tracking, local-density and referral helpers;
  banned and disabled members excluded from the queue
- New-member profiles announced on Discord via `newMemberDiscordMessage`, with referrer attribution
- Batched creator lookups on vote pages and deduplicated concurrent `useProfileByUserId` requests
  (faster proposal pages and profile loading — fewer redundant lookups behind the scenes)
- API version 1.57.1 → 1.66.0

### Web

- Analytics consent (`web/lib/consent.ts`) gates Sentry and analytics init; markdown-backed doc pages
  (`markdown-doc.ts`, `doc-page.tsx`) now serve privacy/terms from `web/public/md/{,fr,de}`
- Added `build-sitemap.mjs`, `robots.txt` entries, and JSON-LD structured-data components
- Split editor toolbars into `minimal` / `full` modes; added footnote marker pairing/indexing and
  Markdown-paste-to-HTML conversion, both with unit tests
- Profile rail switched from flex to block layout; grid layout selector, display-options button, and
  optional plain-text location rendering for non-linked cards
- Single member profile links use `Link` so open-in-new-tab and copy-link work

### Android

- versionCode 145 → 157, versionName 1.35.0 → 1.39.0

### Tooling, scripts & docs

- Scripts: `render-scroll.mjs` profile scroll videos, `build-social-logos`, chat-transcript export to
  Markdown (with local-timezone timestamps), interest deduplication, ranked candidate generation with
  off-platform `TARGET_FILE` support
- CI: conditional Jest worker settings, lint timeout down to 5 min, test timeout up to 15 min, `jq` for
  `metadata.json` generation, `package.json` in the Node cache key
- Docs: iOS-without-a-Mac workflow, Play Store review plan, fediverse/ActivityPub feed plan
- E2E: scoped locators, centralized `clearFilters`, "Search as member" admin filter for testing
  member-specific results

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.14.0...1.15.0

---

## 1.14.0 — 2026-08-02

**A new look for home, profiles and settings**

- **Photos first.** A profile opens on a large hero photo, with a carousel you can swipe underneath
- **Settings.** Pick your theme, font and language, with clearer account and privacy controls
- **Your own referral link.** Choose the link yourself, and the share button and QR code follow it
- **Find your way in the profile form.** A section index stays in view on desktop and folds into a bar
  on mobile
- **Exercise habits.** Say how you exercise on your profile, and filter by it

<!--more-->

### Improvements

- The home, about, profile and press pages are redesigned
- Long-press a profile card on a touch screen to show its actions
- Links you type in bios, comments and messages are detected by themselves, and stay correct when you
  edit them
- You can take back an emoji reaction on a message
- When no profiles match, the search page sums up the filters you applied
- The Filters button shows how many filters are on
- Proposals are redesigned, with color-coded vote buttons, a status for each one, and filters
- The new-message email shows the sender's photo, a link to their profile and some of the conversation
- A warmer welcome email, with a note from the founder and your referral link
- Notifications from the same conversation collapse into one instead of stacking up
- "My Matches" is renamed "Looking For"
- Ethnicity and where you were raised sit with cultural background, orientation comes before languages,
  and photos have their own part of the optional profile form
- Going back returns you to where you were on the page, instead of the top
- On phones, the bottom bar moves out of the way of the keyboard and the message view keeps its place
- Compass links open inside the app instead of in the browser
- The filters panel is docked on desktop and slides over on mobile, and remembers whether it was open
- More inclusive pronoun wording where you connect with or comment on a profile
- Type and contrast adjusted on profiles, in chat and on timestamps
- A shorter, clearer introduction to the FAQ

### Trust & safety

- When an account is on hold, it says why, in words that fit the reason
- Profiles and activity can no longer be copied from Compass in bulk

<!--tech-->

### Security & database

- Revoked bulk-read grants on `profiles`, `users`, `user_activity`, `profile_stars` and
  `compatibility_scores`; client reads now go through row-limited security-definer functions
  (`20260730_cap_profiles_users_reads.sql`, `20260731_lock_activity_stars_compat.sql`)
- Added `ban_reason` to `users` (`20260728_add_ban_reason_to_users.sql`) and `exercise` to `profiles`
  (`20260731_add_exercise_to_profiles.sql`)
- Aggregate stats moved server-side into `stats.ts` now that the client can no longer scan tables
- Dropped the obsolete `temp_users` / `user_waitlist` reference SQL and the import-profile finalize script
- Fixed redundant parentheses in the `is_banned_from_posting` condition

### Backend & API

- Enabled `compression` middleware to cut response payload size
- OpenAPI: centralized the `securitySchemes` definition and omitted internal endpoints from the public spec
- `projection` defaults to `card` in the profiles schema
- Backend support for `banReason` on ban actions
- Moderators can act on a banned account directly from their profile
- Staff accounts are exempt from the spam guard
- API version bumped 1.51.0 → 1.57.1

### Web

- Added `SyncAutolink`, a TipTap extension that updates or removes link marks as URLs are edited;
  `linkifyUrls` replaces `linkifyTrailingUrl` throughout; `linkifyjs` upgraded to 4.3.2
- New hooks: `useScrollRestoration`, `useLongPressReveal`, `useHideBottomNavOnKeyboard`, `useScrolledPast`
- Visual-viewport-based keyboard handling in `_app.tsx`; fixed scroll measuring during programmatic updates
  and container resizes; allowed scroll chaining in short panels
- Replaced `ProfileGallery` with modular `ProfileHeroPhoto`, `ProfilePhotoCarousel` and a shared
  `useProfilePhotos`
- Extracted `Section`/`SectionHeading`, `ScrollPanel`, `CompatibleBadge` and `DottedList`; added a
  `font-microcaps` utility
- Push notifications use `collapseKey` for deduplication; added `ServiceWorkerGlobalScope` globals to the
  ESLint config
- Moved the Vercel build-ignore logic into a standalone script that handles a missing previous SHA

### Android

- versionCode 134 → 145, versionName 1.32.0 → 1.35.0
- Deep links to compassmeet.com resolve via client-side navigation instead of an OS handoff

### Testing

- Capped `ts-jest` worker usage to prevent memory exhaustion on high-core-count machines
- Raised the Playwright expect timeout to 60 seconds
- Extracted `clickCheckbox` and `optionChip` helpers and added missing `data-testid` attributes
- `get-profiles` tests now mock the database client

### Tooling & docs

- Added a GitHub Action that announces published releases on Mastodon (`@compassmeet`)
- Added the iOS implementation plan (`docs/ios.md`) and reputation-system design notes
- Revamped the README; testing docs and `CLAUDE.md` now discourage monorepo-wide `yarn test`
- Deduplicated `yarn.lock`; upgraded `compression` and `react-is`

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.13.0...1.14.0

---

## 1.13.0 — 2026-07-27

**Voice messages and a searchable FAQ**

- **Voice messages.** Record audio on your profile and in chats. It is transcribed, and others can play
  it back
- **FAQ.** Search the questions, browse them by category, and link straight to one answer
- **Media creator.** Make profile photos and videos without leaving Compass
- **More ways to describe yourself.** Sexual orientation is its own field, gender has more options, and
  you can add your neurotype and other accessibility details
- **Get notified.** A button on a saved search alerts you as soon as a new match appears

<!--more-->

### Improvements

- Share contact details through Signal, with a phone number or a signal.me link
- Finnish is in the list of profile languages
- Notifications are redesigned, with clearer settings and empty states that explain what triggers an
  alert
- The About page is redesigned, with growth numbers and clearer help cards
- The sidebar is redesigned, easier to read and to use with assistive tools
- Saved profiles are called "bookmarks" instead of "stars" throughout the app
- Open a profile's pinned photos and videos full screen
- A nudge to keep your account rather than delete it, when few people match you
- A customizable share icon, and a share sheet for sending profiles to friends
- A hint to center your face when you upload a profile picture
- Tidier filter labels. "Relationship style", "raised in" and "causes" moved into clearer sections
- Number range filters and the diet filter handle edge cases better
- The stats page has a world map and demographic breakdowns

### Trust & safety

- A limit on new conversations per day, and accounts that abuse it are banned automatically
- Banned and disabled profiles no longer appear in search results
- Accounts flagged as suspicious are limited in what they can do
- You can report a conversation

<!--tech-->

### Backend & API

- `compute-scores`: delete invalid compatibility-score rows instead of nulling them; exclude null scores
  when ordering profiles, with test coverage
- `searchUsers`: exclude banned users and disabled profiles at the query level when `excludeUnavailable` is
  set, with unit tests
- Hardened SQL across notification settings, private messages, and GeoDB API requests (input sanitization,
  stricter limit validation)
- `content_owner_id` made nullable on `reports`; removed the outdated "self update" policy on `profiles`
- Added `getChannelsCount` API endpoint
- Refactored profile column retrieval for better caching
- API version bumped 1.40.0 → 1.50.0 across the range

### Android

- Declared microphone permissions and runtime permission handling for voice recording
- Added a custom icon/color for FCM push notifications
- Added `MEDIA_SOURCE_BASE_URL` to the CD build environment
- Bumped `compileSdkVersion`/`targetSdkVersion` to 36; app version bumped through 1.31.1 (versionCode 133)

### Testing

- Restructured the Playwright E2E suite around a POM/Fixture app-class pattern
- Added a multi-account context manager for tests that need several accounts interacting at once
- Added coverage for messaging, profile hiding/bookmarking, filters, onboarding, compatibility questions,
  and Google-account sign-in
- Added DB seeding and account-cleanup helpers for test isolation

### Performance

- Reduced excessive re-renders in the rich-text editor; editor max-height is now computed dynamically
- Added loading skeletons and avoided redundant refetches on the profiles grid

### Tooling & docs

- Added scripts for OG/social-preview card rendering, AI-generated showcase portraits, vote-tally capture,
  and demo/tour video generation (Remotion)
- Vote-tally images switched to PNG; dropped the narrow and WebP variants
- Added `.env.local` override support to `run_local.sh`; added dev DB/Firebase reset commands
- Added F-Droid publishing documentation and a React/TypeScript fundamentals guide; added `CLAUDE.md` to
  several sub-packages

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.12.0...1.13.0

---

<!-- Backfill older releases above this line, following the same two-section pattern and marker described at the top of this file. -->

---

## 1.12.0 — 2026-05-15

**A redesigned profile page**

- **Profile pages.** Profiles are laid out in cards, with more room and easier reading, and your pinned
  photo leads the header
- **Messages.** The messages page and conversations are redesigned, with clearer empty states and error
  messages
- **Act from the people page.** Message or star someone straight from their card
- **Search more of a profile.** Search covers usernames and more of the text and choices on a profile
- **A new look.** A new colour palette, dark mode colours, and icons in place of emojis

<!--more-->

### Improvements

- Profiles appear with a short animation
- Turning your profile's visibility on or off happens in one step, with a confirmation message
- The notices about who can see your profile carry icons and a clearer style
- A profile that is gone, because the account was deleted or never existed, shows one clear message
- The send-message dialog has better spacing and clearer errors
- The back button fits small screens better, and hides its label there
- Search waits until you stop typing, so it keeps up with your input
- The search box has a clear button and icons, and filter chips have a new style
- Vote buttons have consistent colours
- Emails have a new layout, with clearer spacing and type
- The saved searches and saved people dialogs are redesigned
- Images in posts open full screen
- A checkbox to show or hide incomplete profiles
- A "Pinned only" filter on the compatibility page
- Unsubscribe from Compass emails in one click
- Choose whether you get emails about platform updates
- Home, email and notification wording is updated in French and German
- An email inviting members to share Compass

### Fixes

- A field in the optional profile form was the wrong width
- Shared profile previews could break on some links
- A grammar error in the keywords hint

<!--tech-->

### Web & design system

- Profile entry animation is `profile-appear`
- The profile visibility toggle makes a direct API call with toast notifications instead of a modal
- User page error handling consolidates account deletion and profile-not-found into a single fallback;
  conditional rendering across profile sections streamlined
- `SendMessage` modal refactored; `BackButton` uses router integration
- Profile query includes user metadata and usernames in text fields; full-text indexing improved for
  the new text and choice fields
- Search filter updates are debounced
- Color palette overhauled and color token naming updated across the codebase; vote button colors set
  to explicit RGB values
- Emoji icons replaced with Lucide React components
- Image lightbox added to `RichContent`
- `ShortBioToggle` replaced with a reusable `IncompleteProfilesToggle` using a new `Checkbox` component

### Emails & notifications

- Email unsubscribe token support with a one-click unsubscribe endpoint and `List-Unsubscribe` header;
  `List-Unsubscribe` handling improved and the unsubscribe URL uses path-based tokens
- `ShareCompassEmail` component for user engagement outreach

### Infrastructure

- Migrated backend from VM to Cloud Run, removing the Load Balancer for a simpler, more scalable deployment
- Added service account and IAM roles for Cloud Run API runtime
- Simplified Docker CMD by removing `tsconfig-paths/register`
- Added `robots.txt` to disallow all web crawlers

### LLM Profile Extraction

- Added async profile extraction with caching and processing state
- Added progress bar and UI feedback during extraction
- Added validation and normalization of extracted profile fields (`validateProfileFields`)
- Added support for `psychedelics_intention` and `cannabis_intention` fields
- Removed LinkedIn from extraction prompts for consistency

### Testing & Tooling

- Restructured E2E tests using a POM/Fixture app class pattern (thanks @O-Bots!)
- Added coverage for auth, settings, social, and organization pages
- Added CodeRabbit configuration for automated PR reviews
- Integrated Sentry for Android app version and build tracking

### Bug Fixes

- Fixed max pool size in session mode
- Fixed input width in optional profile form
- Fixed URL encoding issues with `amp;` prefixes in OG profile parameters
- Fixed hoursFromNow type handling in admin journeys API
- Fixed grammar in keywords hint text

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.11.0...1.12.0

---

## 1.11.0 — 2026-04-02

**Fill in your profile from a link or a text**

- **Profile auto-fill.** Paste a link or some text about yourself, and Compass fills in your profile
  for you to review
- **Pinned questions.** Pin the compatibility questions that matter most to you
- **Show your interest.** Let someone know you would like to connect, and hear about it when someone
  does the same for you
- **Your cards, your way.** Choose the size of profile cards, which details they show, and browse
  photos right on the card
- **Videos.** Add mp4 videos to your profile

<!--more-->

### Improvements

- Two new profile fields on substances: cannabis and psychedelics
- Keyword search covers compatibility questions and answers, including free answers
- Sort compatibility questions by how important the community finds them, or by how many people
  answered
- New filters: has photos, and online now
- The stats page shows the gender ratio, the number of messages and the supporting members
- A short explanation of the Big Five personality traits
- Members must be at least 18
- Dark mode looks better and follows your theme more closely
- The animated ring behaves better while you drag
- Your profile page shows a preview of your profile card
- Headlines on profiles are shown in quotation marks
- Clearer wording, spacing and layout in many places
- Profile links shared from Compass open straight in the Android app

### Fixes

- Tooltips did not open on a tap on mobile
- The emoji list could appear while scrolling
- Long conversations did not always load older messages or scroll properly
- New choices on profiles did not show up right after you created or edited your profile
- Some new members could not find their profile right after signing up
- Signing in from the sign-up page by mistake did not log you in
- Some profile photos did not show in link previews
- The search box did not always show what you typed
- During sign-up you could not change your display name after clicking next

<!--tech-->

### Android App

- Added Android App Links support — profile share URLs (e.g. `compassmeet.com/Martin`) now open directly in the app
- Improved deep link handling with pending link consumption on cold start
- Added WebView debugging toggle tied to build type (debug/release)
- Improved build scripts and Android configurations for WebView handling

### Infrastructure

- Upgraded Next.js 14 → 16 and React 18 → 19
- Improved Sentry error capture with additional context
- Added structured logger with configurable log levels
- Added error boundary
- Added skip links for accessibility
- Migrated apex domain redirect logic to middleware
- Fixed Vercel not deploying when only common packages changed
- Discord notification on event creation
- Pinned compatibility questions: backend support and UI integration

### Bug Fixes

- Fixed messaging pagination and scrolling
- Fixed global choices not refreshing after profile creation/edit
- Fixed profile not found on some signups
- Fixed user not logging in when accidentally using the sign-up page
- Fixed `.webp` not rendering in OG images — now converted to `.jpg` on upload
- Fixed cached user key
- Fixed search input value not updating
- Fixed sign-up flow: unable to edit display name after clicking next (#32)

### Tests (by @O-Bots)

- Added database checks to onboarding flow (#34)
- Completed test suite for onboarding (#35)
- Organized test structure and fixed non-descriptive errors (#38)

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.10.0...1.11.0

---

## 1.10.0 — 2026-02-22

**Events, hidden profiles and your data**

- **Events.** An events page lists what is coming up, with dates in your own format and the time zone
  on each card
- **Hide a profile.** Hide someone you do not want to see again. Hidden profiles are listed in Settings,
  where you can bring them back
- **Download your data.** Get a copy of everything you have on Compass, messages included
- **A guided start.** New members are walked through their first steps after signing up
- **Two new profile fields.** Say where you grew up, and share your Big Five personality traits

<!--more-->

### Improvements

- You can edit your bio from the profile editor
- Profile cards show work, interests and short bios by default, in a cleaner layout
- Instagram can be added to your profile, and links on a profile are easier to manage
- Messages from members who deleted their account still show in your conversations
- Deleting your account asks why you are leaving, with clearer wording in every language
- Filters, saved searches, buttons, tooltips, profile fields, compatibility prompts and referral
  invitations are translated into French and German
- Times like "2 hours ago" read in your language, and your language is picked from your browser when
  you sign up
- Keyword examples in search are shown in your language
- Compatibility answers can be found by keyword search
- The age filter only offers ages that make sense together, and the minimum cannot go above the
  maximum
- Filters read more clearly, and the reset button is easier to find
- Cancelling an event asks you to confirm
- You need a verified email to send messages. If you ask for the verification email again too soon,
  you are told to wait, and the page refreshes once your email is verified
- Pages written as text have a back button, the menu bar stays out of the way during sign-up, and
  dialogs fit better on mobile
- Loading indicators on the profile page and elsewhere, and more consistent buttons
- The socials and organization pages are reworked
- Leftover spaces at the end of profile answers are trimmed

### Fixes

- Interests showed as codes instead of names in saved searches and emails
- Several translations were inconsistent
- Several mobile layout and scrolling problems
- The logo did not load in conversations
- The verification page did not always refresh after you verified your email
- The people list could keep loading forever
- Hiding a profile did not always take effect
- HEIC photos did not show
- Downloads did not work in the Android app
- Some screens flashed briefly while loading
- Several alignment and spacing problems

<!--tech-->

- Profiles & moderation:
  - Add `hidden_profiles` table; hidden profiles persisted in storage
  - Add reason tracking for user deletion (with unit tests)
  - Data export includes DMs parsing fixes
  - Remove deprecated profile fields

- i18n, filters & search:
  - Add multi-lingual support for `fromNow()`
  - Add language mapping based on signup locale
  - Add language filter support in `useFilters`
  - Add translation support for compatibility prompts
  - Refactor `useFilters` initialization logic
  - Remove impossible min/max age combinations
  - Store option IDs instead of labels for search consistency

- Events, onboarding & messaging:
  - Locale-aware date formatting in event creation
  - Onboarding E2E foundations & tests
  - Fix logo loading in `/messages/[id]`

- Testing & quality improvements:
  - Add onboarding E2E tests
  - Refactor unit tests to use `sqlMatch`
  - Add environment tests
  - Improve test documentation
  - Add pre-commit hooks (Husky, lint-staged, Prettier)
  - Enforce lint + type checks
  - Remove test files cleanup
  - Improve debug logging in scripts
  - Added/Updated Documentation by @O-Bots in https://github.com/CompassConnections/Compass/pull/27
  - Adding onboarding E2E foundations and first tests by @O-Bots in https://github.com/CompassConnections/Compass/pull/30
  - Add pretty formatting by @MartinBraquet in https://github.com/CompassConnections/Compass/pull/29

- Dev & infrastructure improvements:
  - Add local Supabase for DB isolation
  - Add Firebase storage to emulator
  - Add `run_local_emulated.sh` and improve local scripts
  - Add optional environment variable logging
  - Improve migration cleanup & timestamp handling
  - Add database indices
  - Upgrade Java & dependencies
  - Install from lock file

- Performance & stability fixes:
  - Fix `/get-channel-memberships` and `/get-channel-seen-time` over-calling
  - Fix profile list infinite loading
  - Fix hidden profile updates
  - Fix HEIC photo rendering
  - Fix Android download issues
  - Fix flash UI issues
  - Fix multiple UI alignment & padding bugs
  - Multiple API releases & rollbacks to stabilize deployments

- Platform releases:
  - Multiple Android releases
  - Multiple API releases
  - API Version bumps (including 1.8.0 → 1.11.1)

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.9.0...1.10.0

---

## 1.9.0 — 2026-01-15

**Compass in French and German**

- **French and German.** The whole site is available in French and German, with a language picker even
  before you sign in
- **On Google Play.** The Android app is out of testing and available to everyone on Google Play

<!--more-->

### Improvements

- Settings show which version of Compass you are using
- A press page for journalists
- On mobile, swipe left or right to open and close the side menu

### Fixes

- Your profile is found right after you create it

<!--tech-->

### Web

- Add open / close mobile sidebar on left / right swipe

### Testing

- Add unit tests for `continue` in /create-profile by @O-Bots in https://github.com/CompassConnections/Compass/pull/24
- Add more API endoints unit tests by @O-Bots in https://github.com/CompassConnections/Compass/pull/25
- Adding/Updating API unit tests by @O-Bots in https://github.com/CompassConnections/Compass/pull/26

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.8.0...1.9.0

---

## 1.8.0 — 2025-12-13

**Work areas, causes and interests on profiles**

- **Work areas, causes and interests.** Three new profile fields say what you work on, the causes you
  care about, and what you enjoy
- **Faster profiles.** Compatibility scores are ready ahead of time, so profiles open faster
- **Results count.** The people grid shows how many profiles match your search
- **Photo captions.** A description can sit below your profile photos

<!--more-->

### Improvements

- The compatibility questions load bit by bit, so the page opens quickly
- A "new" badge marks the newest search filters
- A clearer icon for relationship status
- Profile photos are shown square
- No compatibility score is shown when one of you has not answered any question yet

<!--tech-->

### Backend & API

- Pre compute compatibility scores for faster profile lookup
- Add git info to backend API
- Add auto API deploy

### Testing

- Add backend API unit tests by @O-Bots in https://github.com/CompassConnections/Compass/pull/21
- Add firebase emulator, Add registration script, Add signup spec by @n3c777 in https://github.com/CompassConnections/Compass/pull/22
- Add API unit tests for `create-*` endpoints by @O-Bots in https://github.com/CompassConnections/Compass/pull/23

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.7.0...1.8.0

---

## 1.7.0 — 2025-11-23

**Languages, MBTI and relationship status**

- **Languages.** Say which languages you speak, and find people who speak yours
- **MBTI.** Add your MBTI type to your profile, and filter people by it
- **Relationship status.** Share your relationship status, and filter by it
- **All the compatibility questions on one page.** Browse every question in one place, and skip the ones
  you do not want to answer yet

<!--more-->

### Improvements

- A "Get it on Google Play" link points to the Android app
- The search filters are easier to read and use
- The Android app picks up updates by itself, without a new download from the store

### Fixes

- A message you send shows up in the conversation straight away
- Compatibility questions no longer move on before you are done with them

<!--tech-->

### Mobile

- Add live updates for the webview Android app

### Testing

- Add database seeding script and backend testing folder structure by @O-Bots in https://github.com/CompassConnections/Compass/pull/18
- Clean and set up backend unit tests by @O-Bots in https://github.com/CompassConnections/Compass/pull/20
- Test/e2e login auth by @n3c777 in https://github.com/CompassConnections/Compass/pull/19

### New Contributors

- @n3c777 made their first contribution in https://github.com/CompassConnections/Compass/pull/19

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.6.0...1.7.0

---

## 1.6.0 — 2025-11-08

**Compass on Android**

- **An Android app.** Compass comes as an Android app, with push notifications and sign-in with your
  Google account
- **Edit, delete and react to messages.** Change or remove a message you sent, and react to any message
  with an emoji
- **A settings page.** Verify your email, change your password or email, or delete your account, all in
  one place
- **Turn off your profile.** Take your profile out of view without deleting your account
- **Religion.** Add your religion to your profile, and filter people by it

<!--more-->

### Improvements

- Politics on a profile can carry more detail
- Proposals show their status
- A what's new page lists the latest changes
- Tapping a message notification opens that conversation
- In the Android app, the back button goes back one page instead of closing the app

### Fixes

- Tapping someone's photo now opens their profile on mobile
- Moving from one profile to another shows the right person

### Trust & safety

- Profiles no longer show the exact time someone was last online

<!--tech-->

### Mobile

- The Android app is a WebView wrapper around the web build, with FCM push notifications and native
  Google Sign In

### Testing

- Setting up test file structure by @O-Bots in https://github.com/CompassConnections/Compass/pull/16
- Added further playwright structure by @O-Bots in https://github.com/CompassConnections/Compass/pull/17

### New Contributors

- @O-Bots made their first contribution in https://github.com/CompassConnections/Compass/pull/16

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.5.0...1.6.0

---

## 1.5.0 — 2025-10-25

**Push notifications for messages, and many more filters**

- **Push notifications.** Add Compass to your phone's home screen and you get a notification when someone
  writes to you, even with the app closed
- **More filters.** Narrow your search by politics, diet, education level, drinking, smoking, how much
  someone wants kids, relationship style and romantic type
- **Easier to read.** Text and controls have more contrast
- **Help and security pages.** Two new pages: where to get help, and how Compass keeps your account
  safe

<!--more-->

### Improvements

- Compass can be installed from the browser to your home screen, like an app
- The stats page counts proposals, votes and compatibility prompts
- A message warns you when your bio is short

### Trust & safety

- Chat messages are stored encrypted

<!--tech-->

### Backend & API

- Chat messages encrypted with AES
- Progressive web app ("WPA" in the original notes): `manifest.json` and a service worker
- Push subscriptions for mobile notifications (`save-subscription`, `push_subscriptions` table)
- Show all endpoints in the API Swagger UI

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.4.0...1.5.0

---

## 1.4.0 — 2025-10-18

**Save profiles and vote on how Compass is run**

- **Save profiles.** Bookmark a profile to come back to it later
- **Proposals and votes.** A new page where members put forward proposals for Compass and vote on them
- **20 core prompts.** A starter set of 20 compatibility prompts covering what matters most when getting
  to know someone
- **Romantic style and politics.** Say whether you are monogamous, polyamorous or something else, and
  add your political views

<!--more-->

### Improvements

- The stats page shows its numbers in boxes
- Relationship questions always show when the kind of connection you want includes a relationship
- A profile's "About me" shows when the person was last online
- The loading indicator is a turning compass
- The location filter works by distance, so results are more accurate and come faster

<!--tech-->

### Backend & API

- Move email links to our domain
- Fix threading issue in email resend
- Do not render protocol and subdomain in socials
- Update keyword search placeholder names
- Fix pagination for last active sorting
- Make API calls authed and add rate limiting
- Add webhook to report to Discord
- Improve importance radio contrast

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.3.0...1.4.0

---

## 1.3.0 — 2025-10-13

**A font made for reading, and a welcome email**

- **New font.** Text is set in Atkinson Hyperlegible Next, a typeface designed to be easy to read
- **Welcome email.** When you sign up, an email confirms your account and welcomes you
- **Socials and organization pages.** Find where Compass is on social media, and who runs it
- **Short bios hidden by default.** Profiles with a very short bio are left out of the results unless
  you choose to see them

<!--more-->

### Improvements

- A character count shows as you write your bio
- The location list offers more places, and you can search a wider radius
- The stats charts count profiles rather than accounts

### Fixes

- Messages show up straight away again, without reloading
- Avatars show correctly again

<!--tech-->

### Backend & API

- Upgrade geodb plan to increase radius and page limit by @MartinBraquet in
  https://github.com/CompassConnections/Compass/pull/14
- Add link to Stoat / Revolt
- Show profile count instead of user count in charts
- Increase number of locations in dropdown list
- Add full backup for Supabase, Firebase Auth and Storage
- Add temporary maintenance banner
- Fix websockets issue preventing real-time message sync
- Fix avatar URL
- Add bio character count
- Add stem vector search in bios
- Increase geodb location limit

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.2.0...1.3.0

---

## 1.2.0 — 2025-10-07

**Tips for writing your bio, and full account deletion**

- **Bio tips.** A guide to writing a good bio, a starting template, and a warning while your bio is
  still short
- **Delete an answer.** You can remove a compatibility prompt you have answered
- **More links on your profile.** Add your OkCupid, Calendly, and dating, friendship, connection or
  work docs
- **Deleting your account deletes everything.** Your profile, sign-in and photos are all removed

<!--more-->

### Improvements

- The home page says more plainly what Compass is: a public good built to serve people, not profit
- Bios show headings and lists properly in the profile grid
- Age, city and gender are hidden on a profile when they are not filled in
- The stats page charts community growth over time
- Compatibility prompts come in a shuffled order
- The FAQ covers donations (now also through Ko-fi), open source, the platforms Compass runs on, and
  links a video on how the compatibility score is calculated

### Fixes

- Ages show correctly on profiles

<!--tech-->

### Backend & API

- Improve home by @MartinBraquet in https://github.com/CompassConnections/Compass/pull/10
- Fully delete profile in database and Firebase auth + storage by @MartinBraquet in
  https://github.com/CompassConnections/Compass/pull/7
- Discord message at each profile creation and at 50, 100, ... members; prod channels no longer
  spammed from dev
- Supabase backup VM to Firebase Storage, Firebase Storage backup script, Discord error hook
- Resend email rate limit (2 per second) respected
- Local dev works out of the box: env config cleaned, dev Supabase and Firebase keys fixed
- Logos hosted by Compass; profile count logged

### New contributors

- @MartinBraquet made their first contribution in https://github.com/CompassConnections/Compass/pull/7

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.1.2...1.2.0

---

## 1.1.2 — 2025-09-17

**Get an email when new people match a saved search**

- **Saved searches.** Bookmark a set of filters and get an email when new profiles match it
- **Several keywords at once.** Keyword search takes more than one word
- **Message anyone.** Every member can write to every other member, for now
- **Support page.** A new page explains how to help fund Compass, which stays free and ad-free

<!--more-->

### Improvements

- Emails have a cleaner design with links back to the site
- A profile without photos shows an avatar instead
- Filters for kids show readable names, and the age slider only searches once you let go of it
- Likes are no longer shown on profiles
- Location is hidden on a profile when it is not filled in
- The like button is smaller, the colours and fonts are reworked, and dialogs fit on a phone
- Better link previews when you share a page

### Fixes

- Your username shows correctly when you open your profile right after signing up
- The notifications page works again
- Ages in filters are correct
- Fixes to broken links and typos

<!--tech-->

### Backend & API

- `bookmarked_searches` table and migration; `send-search-notifications` (internal, behind an API key)
  matches users from the last 24 hours; React email templates
- Rename "lover" to "profile" across code, endpoints and tables (`getLovers` becomes `loadProfiles`)
- API docs, served at `/` instead of `/v0/`; age optional in API requests; empty `orderBy` allowed
- `location` and `last_modification_time` columns
- Free-text prompt answers removed for now, as not stored in the database
- PostHog analytics; SEO and image cleanup
- Next.js upgrades, package cleanup, `yarn clean-install`, `build_api.sh`, `source.sh`
- Docs and README updates, GitHub org rename, PayPal and sponsor links updated

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.1.1...1.1.2

---

## 1.1.1 — 2025-09-11

**Keyword search, an FAQ and a members page**

- **Keyword search.** Search profiles by words in them
- **FAQ and financials.** A new FAQ, including how the compatibility score works, and a page showing
  how Compass is funded and spends its money
- **Members page.** A page listing the people on Compass
- **Simpler sign-in.** The sign-in and sign-up pages are clearer and quicker to get through

<!--more-->

### Improvements

- Gender options are updated, and the gender someone is interested in is no longer shown on their
  profile
- You see a compatibility score even with someone who has no preferred gender
- Your own profile no longer appears among the profiles you browse
- A new, bookish font, a narrower sidebar and a better laid out share button
- Emails have a footer with a working unsubscribe link
- The site says more about Martin, who started Compass

### Fixes

- Location filtering returns the right people
- The like button no longer stays stuck
- Gender and connection type show correctly

<!--tech-->

### Backend & API

- `reports` table
- Supabase anon key moved to env
- `geodbFetch` factored out
- Signed-in profile view without the picture, showing the first lines of the bio

### Tooling

- Yarn install and lock-file fixes, sub lock files removed, `install.sh`, Vercel build fixed
- Attempt at React icons in emails, rolled back

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.1.0...1.1.1

---

## 1.1.0 — 2025-09-09

**Compass gets its name, messages and likes**

- **A new name.** The app is now Compass, with a compass logo, simpler navigation and shorter pages
- **Messages and likes.** Write to members directly, like their profiles, and get notified about it
- **Compatibility prompts.** Answer prompts, say how much each one matters to you, and see how well you
  fit each person
- **Guided sign-up.** New members answer onboarding questions step by step, and can sign up with an
  email and password

<!--more-->

### Improvements

- Profiles are only visible to signed-in members
- Every field when completing your profile is optional, and your username is fixed once chosen
- Keyword search matches all the words you type, and your filters are kept in the page link
- A constitution, terms of service and a privacy notice
- The about page is shorter and clearer
- A social style slider on your profile, and new connection types

### Fixes

- Sign-in and sign-up pages no longer hang while loading
- A clear error when an email is already in use
- Profiles load again on the home page

### Trust & safety

- You can block and report members

<!--tech-->

### Backend & API

- Rebuilt on the manifold.love codebase (acknowledged in the repo): Express API on Google Cloud,
  Supabase, Firebase; endpoints for messages, likes, ships, comments, notifications, block, ban and
  report
- Email sending
- A `books` feature on the earlier Prisma stack, before the rebuild
- License moved from MIT to AGPL; NOTICE added

### Contributions

- UI redesign: Add compass branding, improve navigation, & simplify content by @emilyokeefe in
  https://github.com/CompassConnections/Compass/pull/1
- Changed wording by @emilyokeefe in https://github.com/CompassConnections/Compass/pull/4
- Added onboarding questions and worked on style by @emilyokeefe in
  https://github.com/CompassConnections/Compass/pull/3
- More concise wording on the about page by @emilyokeefe in
  https://github.com/CompassConnections/Compass/pull/5

### New contributors

- @emilyokeefe made their first contribution in https://github.com/CompassConnections/Compass/pull/1

### Tooling

- Base tests, CI fixes, lint fixes, README badges, setup script, API deploy script

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/1.0.0...1.1.0

---

## 1.0.0 — 2025-08-04

**Version 1.0**

- **Same app, first major version.** Nothing changes for members since 0.1.0: this release moves the
  version number to 1.0

<!--tech-->

### Tooling

- Release workflow: `.github/workflows/cd.yml` and `scripts/release.sh`, to tag and publish
  releases

**Full Changelog**: https://github.com/CompassConnections/Compass/compare/0.1.0...1.0.0

---

## 0.1.0 — 2025-08-04

**The first version**

- **Create a profile.** Sign up with Google, verify your email, and describe yourself: photos, age,
  gender, occupation, the connections you want, your core values, causes you care about, where you
  sit between introvert and extrovert, and answers to prompts
- **Browse and search.** See who else is here, search by keyword, and filter by age, connection type
  and cause area
- **Dark mode.** The site has a dark theme
- **Your data, your call.** Edit your name and profile at any time, or delete your profile

<!--more-->

### Improvements

- A manifesto, terms and privacy pages, and a "learn more" page about the project

<!--tech-->

### Overview

- Next.js app with Prisma, Google auth and email verification, photos stored per user, query caching
  and IP throttling; named IntentionalBond at the time of the tag
- GitHub workflow, issue templates, contributing guide, code of conduct, security policy and license

**Full Changelog**: [0.1.0](https://github.com/CompassConnections/Compass/commits/0.1.0)
