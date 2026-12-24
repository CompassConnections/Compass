# Positioning: what only Compass can say

Other apps now use our words. Hinge talks about putting values upfront and about complete profiles, and any
app can call itself intentional. A visitor who has read that elsewhere hears nothing new when we say it. This
file says what sets Compass apart in terms a competitor cannot copy, and where each page should say it. Page
roles stay as [`page-roles.md`](page-roles.md) sets them.

## The rule

**A claim another app could print is not a difference. Say the number, show the object, or name the rule the
code enforces.**

| Weak: anyone can say it   | Strong: only true here                                                             |
| ------------------------- | ---------------------------------------------------------------------------------- |
| "Values first", "depth"   | A profile of several hundred words, shown at its real length                       |
| "Complete profiles"       | "{words} words per profile, on average", read live                                 |
| "Know what you want"      | A profile that says what has to match, what would be nice and what does not matter |
| "Honest", "authentic"     | A profile that says the awkward things first: the hours, the doubts, the plans     |
| "Intentional", "no games" | A first message of at least 200 characters about what the person wrote             |
| "Honest from the start"   | The first exchange asks whether it would work, and the page shows that exchange    |

Words to stop leaning on, on any page: shared values, depth, deep, meaningful, authentic, intentional,
complete. They can stay where they name a feature ("search by shared values"); they should not carry a
sentence whose job is to say why Compass is different.

## What real profiles look like

**Length.** From under 300 words to about 700 of free text. Five profiles Martin chose are not the average;
the live figure is still the proof.

**Shape.** Two use headings of their own (who I am, what I believe, what I am looking for). Three use bullet
lists: facts about themselves, relationship preferences, plans. Two are plain paragraphs.

**What all five do**

- Say what they do about the world and why (research, AI safety, effective altruism, veganism), and what that
  work costs them: long hours, weekends, a burnout.
- Say what kind of relationship they want, in a sentence a reader could act on.

**What most do**

- **Grade their preferences.** A slight preference, a strong one, something hoped for but not required,
  something that has to be there already. Almost nothing is stated flat.
- **Say what does not need to match.** Hobbies need not be shared; distance is fine if the rest is right.
- **Say the awkward things about themselves first.** Little free time, a need for time alone, a dislike of
  long written exchanges, a doubt about children or about where they will live.
- **Leave doubts open.** Children, family and the future come with their uncertainty spelled out, not as a
  yes or a no.
- **End with a way in:** questions to answer, subjects to write about, or a proposed next step such as a
  short call.

**Voice.** Casual, specific and a little self-mocking: a named painter, a song, an object on the desk, a
weekly habit, what they are bad at. Exclamation marks and smileys. Nothing reads as polished.

**What none of the five does: list dealbreakers.** No profile has a section or a list under that name. The
word appears in two of them, both times to say that something is _not_ one. What members write instead is
finer and more useful: how much each thing matters.

## The three differences, and what proves each

1. **Profiles are long.** A reader does not believe "long" until they see one or read a number. Proof: the
   live average, and an example profile on the home page that is as long as a real one.
2. **Members say how much each thing matters, and what is awkward about them.** What has to match, what would
   be nice, what does not matter; and the facts another app leaves for the third month. Proof: those two
   sections in the example profile.
3. **Whether it would work is discussed first.** Proof: the example conversation, which already does this.

The three belong to one story: the profile is long enough to say how much each thing matters, and the first
exchange is about exactly those points. The home animation should show that chain.

**This is also what the score asks.** Each compatibility question takes three answers: your own, the ones you
would accept, and how much the question matters. Members do in prose what the questions do in structure. "How
much it matters" is the idea the product and its members already share, and no other app is built on it.

For reference, not for the site: on Hinge a profile's written part is three prompt answers of at most 150
characters each (third-party guides, November 2026), so 450 characters at most. Our minimum bio before a
member can write to anyone is 500 (`MIN_BIO_CHARS_TO_MESSAGE`). **Our minimum is longer than their maximum.**
On Hinge a "dealbreaker" is a private filter setting, which is one more reason not to build our difference on
that word. We never name another app on the site; "three short answers" says it.

## What only Martin can confirm

- [x] **The live average.** Production does not return `averageFreeTextChars` yet (this branch is not
      deployed), so the real figure is unknown to me. If it is under about 250 words, "long" needs a
      different proof than the average (for example the median of profiles with a photo, or the longest
      quarter).
- [x] **The floor.** `MIN_PROFILE_WORDS_SHOWN` is 50. A figure of 60 words would argue against us. Raise
      the floor to the smallest number we would be proud to print (suggested: 200).

## Review

### Home (`/`)

Role: show Compass in use and get one click, in thirty seconds. It shows, it does not explain. So the
differences belong in the animation first and in very few words.

- **The example profile undersells.** Nora's profile is 183 words, below the shortest of the five real ones.
- **It is missing the top of a real profile:** no tags, no "Looking for" row, no "Status" row. The fit is a
  pill beside her name, where a real profile has a "Compatibility" row with a link.
- **It is tidier than a real one.** Four short titled paragraphs, no list, no doubt, no joke, nothing
  awkward about her, no way in at the end. "What won't work" is one flat sentence, where real members grade
  what they need.
- **The first screen looks like any app.** The hero shows a photo, a name, a headline and tags. Nothing on it
  says that this member wrote several hundred words.
- **The lead uses the borrowed word.** "Members discuss early whether your values go together" is the
  sentence Hinge could print. The second sentence ("they tell you kindly instead of going quiet") is ours.
- **Caption 2 asserts.** "Profiles are long. People read them." gives no number.
- **Caption 4 is vague.** "The key questions come first" does not say which questions.
- **What already works:** the three hero facts (search, a paragraph, no ads), the conversation itself, the
  closing line "Most couples get to this months later", and the words figure in "Who you'd be joining".

### About (`/about`)

Role: the letter for the sceptic. It must not re-pitch what home showed.

- The opening already says the right thing in one sentence ("Members write long profiles and ask each other
  plainly whether the lives they want would fit"). "Long" has no number.
- "Who's here" gives members, activity and the reply rate, but not how much members write, which is the one
  figure that describes them.
- Nothing else to change. The founder's paragraph on swiping and "digging for the bio behind each one" is the
  right contrast and is his to tell.

### How it works (`/how-it-works`)

Role: the manual. This is the page that owns the explanation.

- "Writing a profile" lists the fields and says a first version takes twenty minutes. It does not say how
  long profiles are, nor what members tend to put in them.
- The score part explains the three answers per question, but nothing connects them to what members write.
- "Dealbreakers" here names the four differences that rule a pair out (gender, kind of connection,
  monogamy, wanting children). With the word kept off the home page, it means one thing on the whole site.

### Other pages

- **`/tips-bio` is closer to real profiles than onboarding is.** It already says "where you need to agree
  with someone and where you are happy to differ", which is what members do, and it advises against a long
  list of things you do not want, which members also avoid. Two gaps: its sample bio is about 130 words,
  under half the shortest real one, and it has no section on saying the awkward things first.
- **Onboarding is the outlier.** "List your dealbreakers" asks for something members do not write. Its title
  "It's all about depth" is the borrowed word; the paragraph under it is concrete and good.
- **`/faq`, "Why is Compass different".** The first bullet is adjectives ("radically different", "highly
  educated", "don't play games"). The intro line ("tailored to surface shared values and form deep bonds")
  is the borrowed vocabulary.
- **Site description and footer** (`OG_DESCRIPTION`): "Search long profiles by shared values" is fine. It
  could carry a number once the figure is known.
- **Bio field placeholder:** "Tell us all the details about yourself and what you're looking for!" asks for
  neither how much things matter nor what a reader should know first.

## Proposed changes

### 1. Home animation: a profile that looks like a real one

Add a pause after opening Nora profile. Once her profile is opened, it should go down her profile once after a fee tens of px of scroll so that the user gets time to view the top of her profile.

- [x] **Nora's profile grows from 183 to about 300 words**, inside the range of the five. The three sections
      Sam's message answers stay word for word (a unit test holds his message against her text, and they
      are translated). What is added is modelled on the patterns above and lifted from nobody.

  **Top of the profile**, as on a real one, drawn with the real components:
  - Bristol, 31, woman · Nora · the headline in quotation marks (unchanged)
  - Tags: Nurse · Vegan · Giving 10% · Runner
  - Looking for: Relationship · 28 to 40 _(genders left out, so Sam stays without a stated gender; to
    decide)_

  **About me** (unchanged)

  **Why I'm vegan** (unchanged; "Why I give" on the Impact page)

  **What you should know first** (new; a list, as three of the five write theirs)
  - I work shifts, two weekends a month included, until my master's is done in June. After that my evenings
    are mine again.
  - I need an hour alone after a shift before I'm good company. It is never about you.
  - A tenth of what I earn goes out every month, and that is not up for discussion. I'm not saving for a big
    house.
  - I'm slow at texting and much better on the phone. If I take a day to answer, I'm on nights.
  - I cry at films, including bad ones. Especially bad ones!

  **What I'm looking for** (unchanged)

  **What has to match, and what doesn't** (new; replaces "What won't work")
  - Has to match: you don't eat animals, or you are on your way. You are not certain you don't want children.
    You tell me what bothers you before it gets unbearable. _(On the Vegan page, where everyone is vegan, the
    first becomes "You don't smoke.")_
  - I'd love it, but I'll live: you would leave the city too. You give time or money to something. You run,
    or at least walk uphill without complaining.
  - Doesn't matter at all: your religion, what you earn, a cause different from mine, your taste in music
    (mine is terrible).

  _As built (2026-11-28): these three are sections of their own, "What has to match", "What I'd prefer" and
  "What can differ", the first two as lists. The wording on the page is in
  `web/components/home/how-it-goes-story.ts`, which Martin has edited since._

  **If you write** (new; a way in, as four of the five end theirs)

  > Tell me what you last changed your mind about, or what you would plant first in a garden. I don't like to write for weeks. Let's have a short call after a few messages :)

- [x] **The conversation stays as it is,** and now reads as an answer to her profile. Sam asks about the
      city, which she graded "I'd love it, but I'll live", so her answer "Two years is longer than I had in
      mind, but I can do it for the right person" follows from her own words. She asks about children, which
      she put under "has to match", and his profile says "unsure". Their last lines arrange a call, which she
      asked for. Nothing to rewrite.
- [x] **Marked passages:** the two already marked, plus "you would leave the city too".
- [x] **Scroll:** the profile is about twice as tall, so step 2 gets a longer share of the scroll, or the
      text simply moves faster. Faster is acceptable: the length is the message. To decide on screen.

### 2. Home wording

- [x] **Lead** (also the second half of the Vegan and Impact leads, which share the sentence):
  - Now: "Members discuss early whether your values go together. When it doesn't fit, they tell you kindly
    instead of going quiet."
  - Proposed: "Members write at length about who they are and what has to match. They discuss early whether your values go together. When it doesn't fit, they tell you kindly instead of going quiet."
- [x] **Caption 4:** "The key questions come first." becomes "Whether it would work comes first."

### 3. About

- [x] **Opening, second paragraph:** "Members write long profiles ({words} words on average) and ask each
      other plainly whether the lives they want would fit. It is free, with no ads and no paid tier."

### 4. How it works

- [x] **"Writing a profile", added after the list of fields:** "Profiles run to {words} words on average.
      Members tend to say how much each thing matters to them: what has to match, what they would like, and
      what they do not mind. Many also say first what a partner would otherwise find out late: their hours,
      their doubts, where they plan to live."
- [x] **The score part, one sentence:** "It is the same question members answer in their own words on their
      profile: not only what you want, but how much it matters."

### 5. Other pages

- [x] **`/tips-bio`:**
  - Give "where you need to agree and where you are happy to differ" a section of its own, "Say how much it
    matters", with the three grades (has to match, would like, does not matter).
  - Add a section "Say the awkward things first": hours, time alone, doubts about children or place, how you
    like to be contacted.
  - Change "Three or four paragraphs is plenty" to say that 300 to 700 words is normal here.
  - Lengthen the sample bio to about 350 words, with both new sections in it.
- [x] **Onboarding, step 4:** "Say early what you're looking for and list your dealbreakers." becomes "Say
      early what you're looking for: what has to match, and where you're happy to differ." The colon makes
      the two halves the content of "looking for", not a second and third item beside it, and the sentence
      ends on what stays open instead of trailing off on "what doesn't".
- [x] **Onboarding title:** "It's all about depth" becomes "We write in paragraphs" (the first words of its
      own text, which then starts at "Expect questions like …").
- [x] **`/faq`, first bullet of "Why is Compass different":** "Profiles are long ({words} words on average)
      and say what has to match and where the writer is happy to differ. A first message has to be a
      paragraph about what the person wrote. So the first conversation is usually about whether your lives
      would fit."
- [x] **`/faq`, intro:** "Compass is a free, open directory of long written profiles, for finding a life
      partner and close friends."
- [x] **Bio placeholder:** "Who you are, what has to match, where you're happy to differ, and what someone
      should know first." ("What you're looking for" is left out: the "Looking for" row above the bio already
      holds it.)

### 6. Site description, footer and share messages

_Status of 2026-11-29: every item below is in the code in English, French and German except the card image and the "Later" item._
_Later the same day: the card image is in the code too (media-creator `OgCard`), waiting for its upload._

These are the sentences that travel without the page: a search result, a link preview, a message a member
sends a friend. Their reader has not seen the home page, so each one has to carry the difference by itself.
Today most of them still carry the pitch the home page dropped: "find your people", "searchable by values,
interests, and demographics", "no ads, no swiping, no dubious algorithm". All three are claims another app
could print.

#### Where each string is written

**Sent or posted by a member**

| String                                         | Key and file                                                                                      | Where it goes                                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| The message to a friend ("Hi! Reaching out …") | `about.share.text`, `web/components/widgets/share-compass-button.tsx:79`                          | OS share sheet and "Copy message", from `/referrals`, the share prompt, the soft gate after onboarding and the screen before deleting an account |
| Its subject line                               | `about.share.title`, same file, line 57                                                           | The title of the OS share sheet, which a mail app uses as the subject                                                                            |
| The post about Compass                         | `about.share.post_text`, `common/src/socials.ts:248`                                              | X and LinkedIn composers, from the same four places and from the share email                                                                     |
| The message with a profile                     | `share_profile.share.text`, typed twice: `share-profile-button.tsx:65` and `photos-modal.tsx:106` | OS share sheet from the profile header, the profile card, the export dialog and the soft gate                                                    |
| Its subject line                               | `share_profile.share.title`, same two files                                                       | As above                                                                                                                                         |
| The post about a profile                       | `share_profile.post.text`, `common/src/socials.ts:171`                                            | X and LinkedIn from a profile, and "Post your profile" in the share email (`backend/email/emails/share-compass.tsx:95`)                          |
| Facebook                                       | No text: `getFacebookShare…Url` in `common/src/socials.ts`                                        | Facebook forbids a prefilled text, so the post is the link preview alone: the site description and the card image below                          |

**Read by a search engine or shown as a link preview**

| String                          | Key and file                                                                                                   | Where it goes                                                                                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The site description            | `OG_DESCRIPTION`, `common/src/constants.ts:137`                                                                | Default `description`, `og:description` and `twitter:description` (`web/pages/_app.tsx`), home, About and FAQ in English, a profile with no headline and no bio, the `Organization` JSON-LD |
| The home title                  | `home.seo.title`, `web/pages/index.tsx:44`                                                                     | The link of the search result, and the title of a preview of `/`                                                                                                                            |
| The default title               | `'Compass'`, `web/pages/_app.tsx:294`; every other page is "{title}, Compass" through `web/components/SEO.tsx` | Pages without `<SEO>`                                                                                                                                                                       |
| The card image and its alt text | `media-creator/src/scenes/OgCard.tsx:20-23`, `OG_CARD.alt` in `common/src/hosting/constants.ts:50`             | The picture of every link preview that is not a profile                                                                                                                                     |
| The space pages                 | `vegan.seo.*`, `impact.seo.*`, `web/components/spaces/space-page.tsx:48-58`                                    | Search result and preview of `/vegan` and `/impact`                                                                                                                                         |
| About, FAQ                      | `about.seo.description`, `faq.seo.description`                                                                 | English falls back to the site description; French and German say only "About Compass" and "Frequent questions about Compass"                                                               |
| The soft gate                   | `onboarding.soft-gate.seo.description`, `web/pages/onboarding/soft-gate.tsx:67`                                | "transparent connections without algorithms", and a title that renders as "… - Compass, Compass"                                                                                            |

**On the site**

| String     | Key and file                                              | Where it goes                                           |
| ---------- | --------------------------------------------------------- | ------------------------------------------------------- |
| The footer | `footer.tagline.v3`, `web/components/site-footer.tsx:254` | Under every page of the website, for visitor and member |

**The same family, not reviewed here:** the welcome email (`email.welcome.intro.v2`), the share email
(`email.share.opening.v2`, `email.share.circle`), the unfinished sign-up email, the press boilerplate
(`press.boilerplate.text.v2`, which already reads as this file asks and is the best model we have), the
one-line description in `CLAUDE.md`, `AGENTS.md`, `.windsurf/` and `.github/copilot-instructions.md` ("deep,
authentic 1-on-1 connections"), the intro video in `media-creator/` ("Don't swipe. Search.", "Find your
people."). The store frames were redrawn on 2026-11-29
and the store listing text rewritten on 2026-11-30, both from this file (`docs/app-store-listing.md`);
neither is uploaded yet. `README.md` was in this list until 2026-11-29: it now opens on the home headline and
the pitch sentence, and its role is in [`page-roles.md`](page-roles.md). The last line of the home page
("Find your people now") was in it until 2026-12-01: it now reads "Your turn to say what you want", the
headline's words handed to the reader, beside the button that lets them.

#### What is wrong today

- **The card image is the old home page.** It reads "Free directory · No ads · No algorithms / Don't Swipe.
  Search. / Find your people based on your values and interests." Its own comment says the copy is the home
  page's, and the home page no longer says any of it. The picture is most of a link preview, and on Facebook
  it is all of it, so this outweighs every sentence below.
- **The message to a friend defines Compass by what it lacks,** and what it has ("searchable by values,
  interests, and demographics") is a list of filters. "Demographics" is our word, not a member's. None of
  the three differences is in it.
- **Its second paragraph is the case for sharing, addressed to the wrong person.** "Even if a friend isn't
  who you're looking for, they bring their world with them" is written for the sender, then sent to the
  friend, who cannot tell who "a friend" and "you" are. It asks someone who has not yet looked to pass it
  on. The case for sharing belongs to `/referrals` (`page-roles.md`).
- **"Reaching out" is office language** in a message between friends.
- **A profile share is two thirds about Compass and says nothing about the profile.** "Worth seeing" is the
  word for a photo; here a profile is read.
- **One profile string serves two senders.** "A profile worth seeing on Compass" is also what a member posts
  about their own profile from the share email and the soft gate, where it is self-praise in the third
  person.
- **The footer's first sentence is from an earlier headline.** The comment above it says "the home page's
  one sentence"; the home page's sentence is now "Find a partner and close friends who say what they want."
  "What matters" is the vague word. On the home page the footer repeats the hero in other words, which
  `ui-guidelines.md` lists as a defect ("slight repetitions").
- **Three pages share one description in English** (home, About, FAQ), so a search engine sees About as a
  copy of home, and About's own role (who is behind it, will it last) is in no snippet.
- **"The Vegan space" and "The Impact space" are titles for a member,** not for someone searching for a
  vegan partner.
- **The languages have drifted.** `about.share.post_text` has no French or German, so those members post in
  English. The German message to a friend says "Sie" ("um Ihre Leute zu finden") while the profile share
  says "du". The subject is "Compass: Find your people" in English and "Something you should like" in
  French and German. French and German say "no algorithm" where English says "no dubious algorithm". The
  home title is "partner and close friends" in English and "partner or close friends" in the other two.
- **Comments point at a block that is gone.** `share-compass-button.tsx` and `socials.ts` describe "the
  /about closing block" and "/about's ShareStrip"; About has no share button now, and
  `about.share.reframe.v2`, `about.share.benefit.*`, `about.share.headline` and `about.share.kicker` are
  translated but used nowhere.
- **The space pages have no preview image of their own.** A link to `/vegan` or `/impact` shows the
  general card. Still open, with the card image below.
- **The space pages were missing from the sitemap,** and so was `/spaces`. Fixed on 2026-11-29 in
  `web/scripts/build-sitemap.mjs`; `/vegan/home` and `/impact/home` stay out, since their canonical address
  is the space's own.
- **`page-roles.md` does not list these places.** "Free, no ads, no investors" is also stated by the site
  description, the footer, both share texts and the welcome email, and the row names none of them.

#### Proposed wording

One sentence of substance is shared by all of them, so they cannot drift again: **long written profiles,
what has to match, a first message of a paragraph, to find a life partner and close friends.** It is the
home lead and the three hero facts, shortened.

- [x] **Card image:** render `og-card-v2.jpg` with the home headline ("Find a partner and close friends who
      say what they want.") and one line under it ("Long written profiles. First messages of a paragraph.
      Free, no ads, no investors."), then update `OG_CARD.url` and `OG_CARD.alt`. A new file name, because
      WhatsApp and X keep the old picture by URL. Martin renders and uploads it.
      Shipped 2026-11-29 in navy and gold on light grey as three cards (`og-card-v2.jpg`, and `og-card-vegan-v1.jpg` and
      `og-card-impact-v1.jpg` for the space pages, which now pass their own card), with `OG_CARD` and
      `OG_SPACE_CARDS` pointing at them; the upload to R2 is still to do.
- [x] **Site description** (`OG_DESCRIPTION`, 152 characters, under the 155 to 160 a search result shows):
  - Now: "The free directory to find a life partner and close friends. Search long profiles by shared
    values. No ads, no investors."
  - Proposed: "The free directory to find a life partner and close friends. Members write long profiles, and
    a first message must be a paragraph. No ads, no investors."
  - Or, keeping the search (158): "The free directory to find a life partner and close friends. Search long
    written profiles yourself. A first message must be a paragraph. No ads, no investors."
- [x] **Home description, with the number** (`home.seo.description`; the home page already has the stats
      when it is built, and falls back to the site description under the floor): "The free directory to
      find a life partner and close friends. Profiles run to {words} words on average, and a first message
      must be a paragraph. No ads, no investors." In a list of ten results, a number is what the others do
      not have.
- [x] **Home title:** keep "Find a partner and close friends by shared values". A title has to hold the
      words people type, and "by shared values" names the search here, which the rule above allows. To
      decide: the word "dating" is in no title and no description, so a search for "dating by values" has
      less to match. Align French and German on "and".
- [x] **About description:** "Who runs Compass, who is on it, what it costs and who pays, who decides, and
      what it does not do well yet. A letter from its founder."
- [x] **FAQ description:** "Short answers about Compass: who it is for, how the compatibility score works,
      whether it is free, who started it, and how your data is kept."
- [x] **Vegan page:** title "Find a vegan partner and close friends"; description "Long written profiles
      from vegans looking for a life partner and close friends. Every member of this space is vegan. Free,
      with no ads and no investors."
- [x] **Impact page:** title "Find a partner and close friends who take doing good seriously" (the headline); description
      "Long written profiles from people who give their work or money to others, looking for a life partner
      and close friends. Free, with no ads and no investors." To decide: whether the title should name
      effective altruism, which is what people search for. Shipped with "their work, money or time", the
      three paths of `spaces.md` §5.1, so the description does not leave out members who give their time;
      the title does not name effective altruism.
- [x] **Soft gate:** title "Your profile is live"; description "Your profile is live on Compass. Invite the
      people you would like to find there."
- [x] **Footer** (152 characters as shipped, down from 167, and it adds a fact the hero does not state):
  - Now: "For people who talk about what matters first. The free directory to find a life partner and close
    friends. Search long profiles by shared values. No ads, no investors."
  - Shipped (Martin kept the first sentence, and left out "The code and the accounts are public"): "For
    people who talk about what matters first. A free directory of long written profiles, to find a life
    partner and close friends. No ads, no investors."
- [x] **Message to a friend** (`about.share.text`, 437 characters, 479 today; "du" in German):

  > Hi! I think you'd like Compass. It's a free site to find a life partner and close friends, without
  > swiping: people write long profiles about who they are and what has to match, and you search them
  > yourself. A first message has to be a paragraph about what the other person wrote.
  >
  > No ads, no investors, run by volunteers. The more people write a profile, the better the search gets for
  > both of us, so pass it on if someone comes to mind.

  The second paragraph keeps the mutual line the code comment asks for, in one sentence the friend can
  follow. To decide: "I think you'd like" or "I'm on Compass" (the button is also on the screen before
  deleting an account, where the second is about to be false).

- [x] **Its subject:** "Compass, a site I think you'd like", which is what French and German already say.
- [x] **The same message for a space,** when the link opens one (`/referrals` already names the button
      "Share the Vegan space" and then sends the general text): "Hi! I think you'd like the Vegan space on
      Compass, a free site to find a life partner and close friends. Everyone in the space is vegan. People
      write long profiles about who they are and what has to match, and a first message has to be a
      paragraph about what the other person wrote."
- [x] **Post about Compass** (`about.share.post_text`, 169 characters, which leaves a member about 70 on X
      for their own words; to translate): "Compass: long written profiles to find a life partner and close
      friends. You search them yourself, and a first message has to be a paragraph. Free, no ads, no
      investors."
- [x] **Message with someone's profile** (`share_profile.share.text`, read from one place instead of typed
      twice): "Thought you'd want to read this profile on Compass. People there write at length about who
      they are and what has to match, to find a life partner and close friends. It's free, with no ads."
      Subject: "A profile worth reading on Compass".
- [x] **Post about someone's profile** (`share_profile.post.text`): "A profile worth reading on Compass,
      where people write at length about who they are and what has to match, to find a life partner and
      close friends. Free, no ads."
- [x] **Post about your own profile** (new key, for the share email, the soft gate and the export dialog):
      "I wrote down who I am, what I'm looking for and what has to match. It's on Compass, a free directory
      of long profiles to find a life partner and close friends."
- [ ] **Later, if wanted:** a profile share that carries the object, "{name} wrote {words} words about who
      they are and what they are looking for", from that profile's own count.
- [x] **`page-roles.md`:** add the site description, the footer, the share texts and the welcome email to
      the row "Free, no ads, no investors, no paid tier", and a row for the pitch sentence itself.
- [x] **Housekeeping:** correct the two comments that mention the About share block, and remove the unused
      `about.share.*` keys from `fr.json` and `de.json`.

#### 2026-12-12: "a page" where these strings said "long"

A reader from outside the project, commenting on a flyer, said two of our words do not land. "Long" has "a
connotation of being potentially boring", and she would write "detailed". "No investors" means little to
someone who does not think about what an app is paid for. Her vocabulary was "swiping", "paywalls" and
"app"; ours was "feed", "paid tier", "investors" and "directory".

"Detailed" is a word any app can print, so it is not the fix. The rule at the top of this file is: say the
number, or show the object. The strings of this section did neither. Their reader has not seen a profile,
and to that reader "long" names the effort and not what it buys.

- **The pitch sentence is now:** a page about who they are and what has to match, a first message of a
  paragraph, to find a life partner and close friends. A page and a paragraph are both units of writing, and
  a reader can picture each. The average was 460 words that day, 800 in the Vegan and Impact spaces, so "a
  page" is true everywhere and modest in the spaces.
- **Where a string can read the figure, it prints the figure.** The home description already did. The space
  page descriptions do now, with the space's own average.
- **"Long" stays where the profile or the number stands beside it:** the home caption "Profiles are long.
  People read them." (over a profile that is), About's opening (with the average), `/how-it-works`.
- **"No investors" left the short places.** The hero's third fact is "Truly free. No ads, no paywall.", and
  the footer, the message to a friend and the link cards say "no paywall" too. The descriptions and the
  posts end on "no ads". It stays where a sentence gives its reason: home's block 4 ("We earn nothing by
  keeping you here"), About, `/values`, the README and the store listings.
- **"No swiping" replaced "No feed"** in the hero's first fact, the store listing and store frame 4.
  `tagline.md` still warns against a line built on "no swiping" alone; here the second half follows at once.

Changed with it, in English, French and German: the site description and the home description, the footer,
the message to a friend and the post (general and per space), the post about one's own profile, the space
page descriptions, the FAQ's first line and the first point of "Why is Compass different", the README's
opening, the four link cards (one version up each) and the store listing (short description, opening line,
App Store subtitle, the search heading, frames 1 and 4).

To render and upload, by Martin: the four link cards (`npm run still:og`, then `npm run upload:media`,
before the change is merged: the build fails on a card missing from the bucket), store frames 1 and 4, and
the listing text in the two consoles.

Left as they were: the unfinished sign-up email, whose English says "long written profiles" (it is a
notice, not a pitch, and its wording has its own constraints), and the alternate title "Compass: Long
Profiles" in the listing's table of options.

#### 2026-12-24: the headline says what Compass is paid for

The home headline was "Find a partner and close friends who say what they want." That is close to "know what
you want", which the table at the top of this file lists as a claim any app can print. The argument of
[`user-acquisition.md`](user-acquisition.md) §10.1 (what an app is paid for decides what it builds) stood only
in block 4, below the fold.

- **Headline:** "Find a partner and close friends where nobody profits while you look." It keeps the offer,
  friends included. Another app prints the same intent in a slogan; what it cannot print is the next line.
- **Lead, the proof first:** "No ads, no subscription. We are a non-profit funded by donations, so nothing is
  built to keep you scrolling. Members write at length about who they are and discuss early whether your
  values go together." The sentence on a kind no left this lead to hold its length; the space pages keep it.
  Martin's draft said "funded by donations from successful matches". "From successful matches" was left out:
  `/financials` lists gifts and not why they were made, and block 4 says on the same page that the founder
  pays what donations do not cover. It goes back in the day the accounts can show it.
- **Third fact:** "Free. If you find someone, pay it forward." in place of "Truly free. No ads, no
  paywall.", which the lead now says. It is the headline's other half: when Compass does ask for money. It
  is an invitation, which is true whoever gives. Martin's draft, "Successful matches pay it forward", states
  that they do, and the accounts cannot show it. What backs the invitation is the leaving screen: a member
  who says they found someone here is asked for a gift (`DonateBeforeDelete`,
  [`money-pages.md`](money-pages.md)). It is not the only ask (`/donate`, the email footer, the share
  prompt), so the fact does not say "only". It is the one place of the hero that still says "free", and it
  is on the space pages and the flyer too. Tried first and replaced the same day: "Every filter is free.
  Nothing to buy." Considered and not taken: the kind no ("A no comes with a kind word"), which the space
  leads already say, and "Members vote on what gets built", true and of little use to someone deciding in
  thirty seconds.
- **Later the same day, Martin's:** "No ads, no subscription" left the lead for the facts, and the lead
  names Compass: "Compass is a non-profit funded by donations, so nothing is built to keep you scrolling.
  Members write at length about who they are and discuss early whether your values go together." The three
  facts are now "Truly free. No ads, no subscription." (first, as the proof the headline asks for), "No
  swiping. Search everyone with any filter." and "First messages must be a paragraph." The invitation to
  pay it forward is out of the hero. The search fact says what the search covers, which an app that deals a
  daily handful cannot print. Tried and dropped: "freely" (it said "free" again under the line above),
  "without restrictions" (abstract, untrue with hidden fields and the limits on new accounts, and two lines
  on a phone), "every profile with every filter" (the repeated word). The flyer prints the same three in its
  own order, the free one last.
- **Block 4:** the heading is "We earn nothing while you're still looking", with one line under it, "An app
  paid by subscription earns from every month you stay single. One paid by ads earns from every hour you
  scroll." It is about a way of earning money and names no app. Home was "our side only" until now
  ([`page-roles.md`](page-roles.md), the row on what an app is paid for). The first fact is the proof:
  "Donations are our only income", then "No ads, no subscription, no profit-hungry investors. Our financials
  and code are public."
- **The underline** is under "nobody profits" alone. The marked words cannot wrap, and the whole clause is
  wider than a phone's column.
- **The layout followed.** The second line is now the wider one (16.19 times the font size, the first is
  13.81), so the main page gives the hero its own line width (`headlineLine`), and on a phone the photo lost
  three points of height and the two gaps a step each, which keeps the button above the bottom bar.

Changed with it: the French copies, the README's headline, the default link card (`og-card-v4.jpg`, on three
lines beside the dial), the flyer through the hero's own strings, `page-roles.md`.

To do, by Martin: upload the card (`npm run upload:media` in `media-creator`, before the change is merged:
the build fails on a card missing from the bucket).

Left as they were, and now behind the page: store frame 1 and the feature graphic, which carry the old
headline as an image (`media-creator/scripts/render-store.mjs`), the IzzyOnDroid summary
([`apk-distribution.md`](apk-distribution.md)), and the closing line of the home page, "Your turn to say what
you want", which no longer echoes the headline and still follows the story above it.
