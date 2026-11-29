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
  button.
- **It shows, it does not explain.** A rule appears as the thing itself (the counter passing 200 in the
  composer), never as a paragraph about the rule.
- **It does not hold:** the founder's story, the accounts, how decisions are made, the limits, how the score
  is computed, privacy settings, anything that needs a second sentence to be true. Each fear gets one fact
  here and its full answer on About.
- **One button.** Sign-up, in the hero and at the end. About is linked as text ("How we do it" under the
  reliability facts), never as a second button.
- **Real members only** in the hero, the member row and the closing quote, each with their consent
  (`profile_spotlights`). The people in the story are made up, with generated portraits, and the page says so.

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
  testimonials (home has the member quote), no mission and vision blocks.
- **Its members are not home's.** The row takes members the home page does not show that day first
  (`pickAboutRow` in `web/lib/home/home-data.ts`).
- **Short stays short.** If a part grows past what a sceptic needs to decide, the detail moves to the page
  that owns it (`/how-it-works`, `/financials`, `/constitution`, `/stats`, `/safety`) and About keeps the
  fact and the link.

### How it works (`/how-it-works`)

`web/pages/how-it-works.tsx`, `web/components/how-it-works/`.

- **Job:** the manual. What a member meets, in the order they meet it, and the reason for each rule.
- **It holds:** writing a profile; searching; how people are ranked; the first message and what comes before
  it; after the first message; the saved search; spaces; what you control (who reads your profile, who finds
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

`/vegan/home` and `/impact/home` are the same landing pages shown to everyone, a member of the space
included, as `/home` is for the general home page. They hold nothing of their own.

A change to a home block is a change to the space pages too: the blocks take their content as props
(`web/components/home/home-content.ts`).

## Reference pages

Each owns one subject. Home, About and `/how-it-works` state a fact and link here; they do not restate the
page.

| Page                   | Owns                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `/faq`                 | Short answers to the questions people ask most. The long answer lives on the page that owns the subject.   |
| `/help`                | How to do a concrete thing in the app (account, profile, messages, privacy), and how to reach a person.    |
| `/compatibility-score` | How the score is computed: dealbreakers, factors, weights, the research and what it leaves out.            |
| `/stats`               | Every live number about the membership. Other pages quote a few and link here.                             |
| `/financials`          | The accounts, line by line.                                                                                |
| `/constitution`        | The rules of governance. `/members` lists the voting members; `/vote` holds the proposals.                 |
| `/values`              | What Compass stands for, gathered in one place.                                                            |
| `/safety`              | Scams, fake profiles, meeting in person, what to do when something has gone wrong.                         |
| `/security`            | How to report a vulnerability.                                                                             |
| `/privacy`, `/terms`   | The legal texts. A promise made on another page must not exceed or contradict them.                        |
| `/contribute`          | How to support Compass with money or work. `/support` redirects here; `/donate` is the page to give money. |
| `/referrals`           | What a member has brought, and the tools to invite others. The case for sharing is made here.              |
| `/careers`             | The open position.                                                                                         |
| `/press`               | The coverage.                                                                                              |
| `/testimonials`        | What members wrote about Compass, whole.                                                                   |
| `/download`            | The one install page.                                                                                      |
| `/tips-bio`            | How to write a bio.                                                                                        |
| `/organization`        | The index of all of the above.                                                                             |
| `/news`, `/blog`       | What changed, and longer writing.                                                                          |

## Facts that several pages state

When one of these changes, every place in its row changes with it. Where a constant exists, pages read it;
do not type the figure.

| Fact                                                                                                                          | Source of truth                                                                           | Stated on                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A first message is at least 200 characters                                                                                    | `MIN_FIRST_MESSAGE_CHARS` (`common/src/moderation/first-message.ts`)                      | Home (story, hero fact), `/how-it-works`, `/help`                                                                                                                                                                                                                                                                 |
| A bio of 500 characters before writing to anyone                                                                              | `MIN_BIO_CHARS_TO_MESSAGE` (same file)                                                    | `/how-it-works`, `/help`                                                                                                                                                                                                                                                                                          |
| The limit on new conversations (3 in 20 minutes, 10 in 24 hours)                                                              | `common/src/moderation/ban.ts`                                                            | `/how-it-works`, About, the on-hold notice, `/terms` (typed by hand, in `web/public/md/` and its `fr/` and `de/` copies)                                                                                                                                                                                          |
| A held account is reviewed, normally within 24 hours                                                                          | `AUTO_BAN_REVIEW_HOURS` (`common/src/moderation/ban.ts`)                                  | `/how-it-works`, `/terms`, `/privacy` (About stated it until 2026-11-28)                                                                                                                                                                                                                                          |
| A report or a data request is answered within a business day                                                                  | Martin's decision of 2026-11-27 (`spaces-and-home-roadmap.md`)                            | Home (reliability facts), About                                                                                                                                                                                                                                                                                   |
| Running Compass costs less than $100 a month, paid by the founder                                                             | Same roadmap, "Decided"                                                                   | Home, About                                                                                                                                                                                                                                                                                                       |
| Spent, donated, paid by the founder                                                                                           | `FINANCIALS` (`common/src/constants.ts`)                                                  | About, `/financials`                                                                                                                                                                                                                                                                                              |
| Members, replies to first messages, shares                                                                                    | The `stats` endpoint, read live                                                           | Home, About, space pages, `/stats`                                                                                                                                                                                                                                                                                |
| Words per profile, on average (shown from `MIN_PROFILE_WORDS_SHOWN`)                                                          | `averageFreeTextChars` of `stats`, via `profileWordsShown` (`web/lib/marketing-stats.ts`) | Home and space pages ("Who you'd be joining"), the home page's description, About (opening), `/how-it-works` (writing a profile), `/stats`. `/faq` says "long" without the figure: it is static. `/tips-bio` gives a typed range ("300 to 700 words is normal"), which must stay compatible with the live average |
| Free, no ads, no investors, no paid tier                                                                                      | None: a standing commitment                                                               | Home, About, `/how-it-works`, `/faq`, the site description (`OG_DESCRIPTION`), the footer, the share messages and posts (`share-compass-button.tsx`, `common/src/socials.ts`), the welcome email                                                                                                                  |
| The pitch: long written profiles, what has to match, a first message of a paragraph, to find a life partner and close friends | [`positioning.md`](positioning.md) §6                                                     | Home (lead and hero facts), the site description, the home, About, FAQ and space page descriptions, the footer, the message to a friend and the post about Compass, the profile shares (someone else's and one's own)                                                                                             |
| Profiles are members-only by default                                                                                          | [`profile-visibility.md`](profile-visibility.md)                                          | About, `/how-it-works`                                                                                                                                                                                                                                                                                            |
| The made-up people of the story (Nora, Inès, Maud, near Bristol)                                                              | `web/components/home/how-it-goes-story.ts`                                                | Home, space pages, the alert email on `/how-it-works`                                                                                                                                                                                                                                                             |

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
