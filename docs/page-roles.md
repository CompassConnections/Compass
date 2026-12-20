# Page roles

What each public page of Compass is for, who reads it, and what belongs on it. Read this before reviewing or
editing any page listed here.

**The rule.** A suggestion about one of these pages is checked against the page's role first. Text that is
true and well written is still wrong on a page whose job it is not: it belongs on the page that owns the
subject, with a link. So before proposing to add, move or cut anything:

1. find the page in this file and read its role, its reader and its "does not hold";
2. if the content has an owner elsewhere, edit it there and link to it, do not copy it;
3. check the facts in ["Facts that several pages state"](#facts-that-several-pages-state): a figure or a
   promise changed on one page is changed on all of them, in the same change;
4. if a page's role itself should change, say so and change this file first, with Martin. Do not let a role
   drift one paragraph at a time.

## The three pages a visitor reads before signing up

They are read in this order by a visitor who is deciding, and each one hands over to the next. None repeats
the one before it at the same depth.

| Page            | Reader                                                  | Job                                                     | Length                       |
| --------------- | ------------------------------------------------------- | ------------------------------------------------------- | ---------------------------- |
| `/` (home)      | Someone who has never heard of Compass                  | Make them want to join, in thirty seconds               | Six blocks, little prose     |
| `/about`        | The sceptic who clicked "About" to check before joining | Say who is behind it, who is here, whether it will last | A letter, about 700 words    |
| `/how-it-works` | Someone who wants the details, before or after joining  | The manual: every rule a member meets, with its reason  | Reference, about 1,600 words |

### Home (`/`)

`web/pages/index.tsx`, `web/pages/home.tsx`, `web/components/home/`.

- **Job:** show what Compass is by showing it in use, and get one click on "Write your profile".
- **It holds:** the one-sentence pitch; a real member's profile; the four-step story (search, read, write, get
  a reply) with made-up people; a few numbers and a row of real members; one fact against each of the three
  fears (it will vanish, it is empty, nobody answers for it); the spaces; a member's own words beside the last
  button, always a testimonial.
- **It shows, it does not explain.** A rule appears as the thing itself (the counter passing 200 in the
  composer), never as a paragraph about the rule.
- **It does not hold:** the founder's story, the accounts, how decisions are made, the limits, how the score
  is computed, privacy settings, anything that needs a second sentence to be true. Each fear gets one fact
  here and its full answer on About.
- **One button.** Sign-up, in the hero and at the end. About is linked as text ("How we do it" under the
  reliability facts), never as a second button.
- **Real members only** in the hero, the member row and the closing quote. The first two are profiles shown
  with the member's consent (`profile_spotlights`), and the member in the hero is not shown again in the row
  where enough others consent. The closing quote is a testimonial, never a profile again; on a space's page
  one set to that space where there is one, and the highest ranked of all otherwise. The people in the story
  are made up, with generated portraits, and the page says so.

### About (`/about`)

`web/pages/about.tsx`, `web/components/about/`.

- **Job:** answer the three fears in full, for a reader who is checking: who is behind Compass, is anyone
  here, will it last, who answers when something goes wrong, and what it does badly.
- **It holds, in this order:** what Compass is (two short paragraphs); why Martin started it, with his
  portrait; a pointer to `/how-it-works` and the answer to "who can read my profile"; who is here, with
  numbers and a row of real members; what it costs and who pays; who decides; what happens when something goes
  wrong; what Compass is not good at yet; press and ways to help.
- **A letter with evidence.** First person where Martin speaks. Each visual is the real object (the accounts,
  the members, the repository's activity), never an illustration. A ballot with its tally was one of them
  until 2026-11-28; "Who decides" now links to the proposals instead. Prose, no card grids, no icon per heading.
- **It does not hold:** how the product works. That is `/how-it-works`, and About gives it one sentence and a
  link. It does not re-pitch what home already showed: the opening is short on purpose. No feature list, no
  testimonials (home has one beside its last button), no mission and vision blocks.
- **Its members are not home's.** The row takes members the home page does not show that day first
  (`pickAboutRow` in `web/lib/home/home-data.ts`).
- **Short stays short.** If a part grows past what a sceptic needs to decide, the detail moves to the page
  that owns it (`/how-it-works`, `/financials`, `/constitution`, `/stats`, `/safety`) and About keeps the
  fact and the link.

### How it works (`/how-it-works`)

`web/pages/how-it-works.tsx`, `web/components/how-it-works/`.

- **Job:** the manual. What a member meets, in the order they meet it, and the reason for each rule.
- **It holds:** writing a profile; searching; how people are ranked; the first message and what comes before
  it, with the private interest signal beside it; after the first message; the saved search; spaces; what you control (who reads your profile, who finds
  you, blocking, export and deletion); where it runs.
- **It describes what the site does today,** not what is planned. A rule stated here is one the code
  enforces, and its figure is read from the constant that enforces it, not typed in.
- **Each rule has its reason,** given once, in the part that describes the rule. Only reasons on record are
  given; where the honest answer is "we chose it and have not measured it", the page says that.
- **It does not hold:** who runs Compass, the money, governance, the limits (all About); the full derivation
  of the score (`/compatibility-score`); the legal text (`/privacy`, `/terms`); advice (`/safety`,
  `/tips-bio`); step-by-step instructions for a setting (`/help`).
- **Reached from** About, the footer and the first lines of `/help`. Not from home's hero.

## Space pages

| Page                | Role                                                                                                                                                                                                            |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/vegan`, `/impact` | Home for one group: the same six blocks with that space's members, numbers and wording. A visitor should feel the platform is for them, so the page does not present the other spaces or the general directory. |
| `/spaces`           | The list of spaces, for discovering and joining. See [`spaces.md`](spaces.md) §9.1.                                                                                                                             |

`/covid-conscious` is a third page of the same kind (2026-12-10). Its wording and the rules it is held
to (describe the members, promise no safety, make no health claim) are in
[`covid-conscious-space.md`](covid-conscious-space.md) §6.1.

`/vegan/home` and `/impact/home` are the same landing pages shown to everyone, a member of the space
included, as `/home` is for the general home page. They hold nothing of their own.

A change to a home block is a change to the space pages too: the blocks take their content as props
(`web/components/home/home-content.ts`).

## Reference pages

Each owns one subject. Home, About and `/how-it-works` state a fact and link here; they do not restate the
page.

| Page                   | Owns                                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `/faq`                 | Short answers to the questions people ask most. The long answer lives on the page that owns the subject.    |
| `/help`                | How to do a concrete thing in the app (account, profile, messages, privacy), and how to reach a person.     |
| `/compatibility-score` | How the score is computed: dealbreakers, factors, weights, the research and what it leaves out.             |
| `/stats`               | Every live number about the membership. Other pages quote a few and link here.                              |
| `/financials`          | The accounts, line by line (`expenses` and `donations`, read through `get-financials`), and the supporters. |
| `/constitution`        | The rules of governance. `/members` lists the voting members; `/vote` holds the proposals.                  |
| `/values`              | What Compass stands for, gathered in one place.                                                             |
| `/safety`              | Scams, fake profiles, meeting in person, what to do when something has gone wrong.                          |
| `/security`            | How to report a vulnerability.                                                                              |
| `/privacy`, `/terms`   | The legal texts. A promise made on another page must not exceed or contradict them.                         |
| `/contribute`          | How to support Compass with money or work. `/support` redirects here; `/donate` is the page to give money.  |
| `/referrals`           | What a member has brought, and the tools to invite others. The case for sharing is made here.               |
| `/forum`               | Members talking to each other, members only, reading included ([`forum.md`](forum.md)).                     |
| `/careers`             | The open position.                                                                                          |
| `/press`               | The coverage, then, under its own heading, a short list of public posts by members and others.              |
| `/testimonials`        | What members wrote about Compass, whole.                                                                    |
| `/download`            | The one install page.                                                                                       |
| `/tips-bio`            | How to write a bio.                                                                                         |
| `/organization`        | The index of all of the above.                                                                              |
| `/news`, `/blog`       | What changed, and longer writing.                                                                           |

`/events` is not in this table and none of the pages above promotes it. It stays that way while there are no
events to show: `upcomingEvents` in the `stats` endpoint is the figure to check before a page sends a reader
there.

## Outside the site: the repository's README

`README.md` at the repository root. Not a page of the site, but it is read by the same sceptic: About links
to the repository ("read our public code").

- **Readers:** someone who followed that link to check the claim, and a developer deciding whether to help.
- **Job:** say what Compass is in the pitch sentence, point each rule at the code that enforces it, and get a
  developer running in four commands.
- **It holds:** the pitch; the table "What the code enforces" (a rule and its file, nothing a link cannot
  back); where the project stands, in a few plain sentences; the quick start; the map of the workspaces; the
  ways to help; the open tasks; the licence.
- **It does not hold:** the full setup, the standards and the pull-request steps (`CONTRIBUTING.md`); the
  founder's story, the accounts and the details of governance (About and the pages it links to); finished
  tasks (`CHANGELOG.md`); a member count typed by hand. The two badges under the links ("1100+ members", "80+ joining every month")
  are drawn by shields.io from the `stats-badge` endpoint (`backend/api/src/stats-badge.ts`), which rounds the
  members down to the hundred and the arrivals of the last 30 days down to the ten (`membershipBadges` in
  `common/src/stats.ts`).
- **It states facts from the table below,** typed by hand, since Markdown cannot read a constant. It is
  listed in their rows, and changes with them.

## Outside the site: the store listings

The text of the Google Play and App Store listings, in English and French:
[`app-store-listing.md`](app-store-listing.md) and the JSON file beside it. Martin pastes it into the
two consoles; a change in the repository changes neither store until he does.

- **Reader:** someone who searched a store or followed a link to it, and decides in a few lines whether to
  install. Most read the title, the first screenshots and the short description, and no further.
- **Job:** say the pitch sentence, then each rule a member meets, as a fact, in the order of the
  screenshots.
- **It holds:** the pitch; the profile and its length; how much each point matters; the search; the first
  message; the saved search; the spaces; who reads a profile; who pays and who decides.
- **It does not hold:** a live number (the text is frozen between two uploads), another app's name, a
  donation ask, the founder's story. On the App Store, no word about price outside the description, and
  none in our description either (guideline 2.3.7, in that file).
- **It states facts from the table below,** typed by hand in three languages. It is listed in their rows,
  and changes with them.

## Facts that several pages state

When one of these changes, every place in its row changes with it. Where a constant exists, pages read it;
do not type the figure.

| Fact                                                                                                                                                                                                                                                | Source of truth                                                                                                                                                               | Stated on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A first message is at least 200 characters                                                                                                                                                                                                          | `MIN_FIRST_MESSAGE_CHARS` (`common/src/moderation/first-message.ts`)                                                                                                          | Home (story, hero fact), `/how-it-works`, `/help`, `README.md`, the store listings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A bio of 500 characters before writing to anyone                                                                                                                                                                                                    | `MIN_BIO_CHARS_TO_MESSAGE` (same file)                                                                                                                                        | `/how-it-works`, `/help`, `README.md`, the store listings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The limit on new conversations (3 in 20 minutes, 10 in 24 hours)                                                                                                                                                                                    | `common/src/moderation/ban.ts`                                                                                                                                                | `/how-it-works`, About, the on-hold notice, `/terms` (typed by hand, in `web/public/md/` and its `fr/` and `de/` copies), `README.md` (typed by hand)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| A held account is reviewed, normally within 24 hours                                                                                                                                                                                                | `AUTO_BAN_REVIEW_HOURS` (`common/src/moderation/ban.ts`)                                                                                                                      | `/how-it-works`, `/terms`, `/privacy` (About stated it until 2026-11-28)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| A reported conversation: copied when reported, read only by an administrator, deleted 30 days after resolution                                                                                                                                      | `REPORTED_CONVERSATION_RETENTION_DAYS` (`common/src/reports.ts`)                                                                                                              | `/privacy` (typed by hand, in `web/public/md/` and its `fr/` and `de/` copies), `/terms` (that a reporter can include it), the report form ([`reported-conversations.md`](reported-conversations.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| A question to the help assistant: sent to Google's Gemini API with the public pages, kept 12 months with the account and the IP address, read by administrators; and the number of AI features (four in `/privacy`, three in `/terms`)              | `ASSISTANT_RETENTION_MONTHS` (`common/src/assistant.ts`)                                                                                                                      | The notice under the question box (`assistant.notice`, which takes the constant), `/privacy` and `/terms` (typed by hand, in `web/public/md/` and its `fr/` copy) ([`ai-assistant.md`](ai-assistant.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| The "Verified photo" mark: a live selfie matched that photo, nothing else. Optional; only a moderator can require it. Didit runs it, the selfie never reaches Compass, the session is deleted once the result is known                              | [`photo-verification.md`](photo-verification.md) §1 and §2                                                                                                                    | `/safety` (two places), `/privacy` ("What we collect", the Didit entry), `/terms` (the hold), typed by hand in `web/public/md/` and `fr/`; `/verify-photo`, the mark's tooltip, the filter's help line                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| An account deleted while banned or on hold leaves a fingerprint of its email address, never the address; 90 days for a hold                                                                                                                         | `BANNED_EMAIL_HOLD_TTL_DAYS` (`backend/shared/src/moderation/banned-emails.ts`)                                                                                               | `/privacy` (typed by hand, in `web/public/md/` and its `fr/` and `de/` copies), `/delete-account` ("What remains")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A report or a data request is answered within a business day                                                                                                                                                                                        | Martin's decision of 2026-11-27                                                                                                                                               | Home (reliability facts), About                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Running Compass costs less than $100 a month, paid by the founder                                                                                                                                                                                   | Same roadmap, "Decided"                                                                                                                                                       | Home, About, `README.md`, the store listings (Play only)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Spent, donated, paid by the founder, the monthly average, the last expense and the last gift                                                                                                                                                        | The `get-financials` endpoint, read live (the `expenses` and `donations` tables); never typed                                                                                 | About, `/financials`, `/donate`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| So far every dollar paid for hosting and infrastructure; a gift may also fund outreach later; development and moderation are volunteer work                                                                                                         | Martin's decision of 2026-11-29 ([`money-pages.md`](money-pages.md))                                                                                                          | `/financials` (as the record so far, not a promise), `/contribute`, `/donate`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| A donation goes to the founder personally, without a tax receipt, until Compass is a registered association                                                                                                                                         | None: the legal status                                                                                                                                                        | `/donate` (moved from `/contribute` on 2026-11-29; in the note under the button since 2026-11-30), `/financials` (who holds the accounts, under the funding bar)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| The ways to pay: by card (Stripe), then PayPal and GitHub Sponsors                                                                                                                                                                                  | Martin's decision of 2026-12-08                                                                                                                                               | `/donate` only. `/contribute` links to it; the short links (`common/src/external-redirects.ts`) stay for old mail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Members, replies to first messages (published only from 70%, `MIN_REPLY_RATE_PUBLISHED`), shares                                                                                                                                                    | The `stats` endpoint, read live                                                                                                                                               | Home, About, space pages, `/stats`, `README.md` (the badge, through `stats-badge`), the early-growth banner of the People directory (the badges' two rounded figures, `useMembershipFigures`) and the one of each space's directory (that space's own figures, `spaceGrowthFigures`, [`spaces.md`](spaces.md) §8)                                                                                                                                                                                                                                                                                                                                                                           |
| Words per profile, on average (shown from `MIN_PROFILE_WORDS_SHOWN`)                                                                                                                                                                                | `averageFreeTextChars` of `stats`, via `profileWordsShown` (`web/lib/marketing-stats.ts`)                                                                                     | Home and space pages ("Who you'd be joining"), the home page's description, About ("Who's here"), the description of each space page (the space's own average, since 2026-12-12), `/how-it-works` (writing a profile), `/stats`. `/faq` says "a page" without the figure: it is static. `/tips-bio` gives a typed range ("300 to 700 words is normal"), which must stay compatible with the live average                                                                                                                                                                                                                                                                                    |
| Free, no ads, no investors, no paid tier                                                                                                                                                                                                            | None: a standing commitment                                                                                                                                                   | Home, About, `/how-it-works`, `/faq`, the site description (`OG_DESCRIPTION`), the footer, the share messages and posts (`share-compass-button.tsx`, `common/src/socials.ts`), the welcome email, `README.md`, the store listings (the App Store one says only "no investors"). Since 2026-12-12 the short places say "no paywall" and leave "no investors" out (the hero's third fact, the footer, the message to a friend, the link cards) or say "no ads" alone (the site and space descriptions, the posts): "no investors" meant little to a reader outside the project. It stays where a sentence gives its reason: home's block 4, About, `/values`, `README.md`, the store listings |
| What an app is paid for decides what it builds: one paid by subscription or advertising earns while its users are still looking; Compass earns nothing from a member's time. Said about the way of earning money, never about an app by name        | [`user-acquisition.md`](user-acquisition.md) §10.1                                                                                                                            | Home (the heading "We earn nothing by keeping you here", our side only), About (half a sentence in the founder's story), `/values` ("A public good", in full: the one page that explains it), `/press` (the paragraph to copy)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| The pitch: a page about who they are and what has to match, a first message of a paragraph, to find a life partner and close friends ("a page" since 2026-12-12; it said "long written profiles")                                                   | [`positioning.md`](positioning.md) §6                                                                                                                                         | Home (lead and hero facts), the site description, the home, About, FAQ and space page descriptions, the footer, the message to a friend and the post about Compass, the profile shares (someone else's and one's own), `README.md` (headline and opening), the store listings, the link cards (`OG_CARD`, `OG_SPACE_CARDS`)                                                                                                                                                                                                                                                                                                                                                                 |
| Profiles are members-only by default                                                                                                                                                                                                                | [`profile-visibility.md`](profile-visibility.md)                                                                                                                              | About, `/how-it-works`, `README.md`, the store listings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| The made-up people of the story (Nora, Inès, Maud, near Bristol)                                                                                                                                                                                    | `web/components/home/how-it-goes-story.ts`                                                                                                                                    | Home, space pages, the alert email on `/how-it-works`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Hiding is one-sided (out of your own results, the other person still sees you and can write); a block cuts both ways (neither finds, reads or writes to the other); neither is told to the other person; both are undone in Settings, under Privacy | `hidden_profiles` and the block clause in `backend/api/src/get-profiles.ts`, `backend/api/src/helpers/blocks.ts`, `get-user-and-profile.ts`                                   | The card a hidden profile leaves in the grid, the block dialog and its toasts (`block-user.tsx`), Settings (the two rows under Privacy), `/help` (hide or block), `/how-it-works` (what you control), `/safety`                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| A private interest signal changes nothing for the other person until it is mutual: no notification, no change in where you appear in their results. Made for someone you already know                                                               | `backend/api/src/update-connection-interests.ts`, the only writer, with `get-connection-interests.ts` the only reader; the purpose is Martin's answer to a member, 2026-12-03 | The signal section of a profile (`connect-actions.tsx`), `/how-it-works` (the first message)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

## Choosing which numbers a page shows

Kept from the copy draft of July 2026 (`marketing-copy.md`, removed since: see git history). Three kinds of
number do three different jobs:

- **Size** (members) is the number a visitor compares with apps that have millions of users, and Compass
  loses that comparison. It is stated where it comes with context, not as the opening claim.
- **Activity** (conversations, replies to first messages) answers the fear behind the question, "is this
  dead?", without stating how small the pool is.
- **Composition** (shares by education, belief, diet, what people are looking for) describes who is here
  and reads the same at 700 members as at 7,000. This is where the persuasion is.

**State the denominator.** Most profile fields are optional, so a share is of the members who answered that
question, not of the membership, and the page says so ("of those who gave one"). On pages that argue for
transparency it is a sentence that helps, not a hedge to bury.

## Reviewing one of these pages

- **State the role you are judging against,** in one line, before the findings. A review that does not name
  the role is judging taste.
- **"Too long" and "too short" are relative to the role.** Thirty seconds for home, a short letter for
  About, a complete reference for `/how-it-works`.
- **Repetition between pages is judged by depth.** The same fact at one line on home and in full on About is
  the design. The same paragraph, the same faces or the same list on two pages is a defect.
- **A contradiction between pages is always a defect,** and outranks everything else in the review. Check the
  table above.
- **Missing content:** before asking a page to add something, check that another page does not own it. The
  finding is then "link to it", not "add it".
- **Copy and layout rules** are in [`ui-guidelines.md`](ui-guidelines.md); this file is about what a page is
  for, not how it is drawn.
