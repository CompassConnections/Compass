# Roadmap: spaces and the home and about redesign

**Status: steps 2 to 5, 7 and 8 are built on the branch `spaces-and-home`, not merged.** Step 1 (the copy)
is used as drafted below and still waits for review; step 6 has its tools and has not been run. See
"Where the build stands". This doc only tracks the order and the progress. What each step contains lives in [`spaces.md`](spaces.md) and in phase 6 of
[`ui-redesign-plan.md`](ui-redesign-plan.md).

## Why this order

- **The space landing pages are derivations of the new home page.** Building them on today's home page means
  building them twice, so the home page comes first.
- **The spaces backend does not touch the home page.** It is the slowest and riskiest part, so it is built
  while the home page copy is being written and reviewed.
- **Nothing is announced until "who finds and writes to whom" holds,** because the landing pages promise it.
- **No measurement gates the start.** Both first spaces will hold more than 100 members: vegans are moved
  automatically by their diet, and Martin adds the rest by hand.

## Steps

Tick a step when it is merged, and note the date.

| #   | Step                                                                    | Source                  | Depends on | Done |
| --- | ----------------------------------------------------------------------- | ----------------------- | ---------- | ---- |
| 1   | Copy for home, on paper                                                 | Phase 6, "How" 2        |            | [ ]  |
| 2   | Membership and the scoped space directory                               | `spaces.md` §11.1       |            | [ ]  |
| 3   | Who finds and writes to whom, on every surface                          | `spaces.md` §6, §11.2   | 2          | [ ]  |
| 4   | New home page, sections taking their content as props                   | Phase 6, "How" 3 to 5   | 1          | [ ]  |
| 5   | Space landing pages, `/spaces` page, space onboarding                   | `spaces.md` §7, §9      | 3, 4       | [ ]  |
| 6   | Move the obvious existing members, ask the rest, then personal messages | `spaces.md` §10         | 5          | [ ]  |
| 7   | About page redesign, built together with step 4                         | Phase 6                 | 1          | [ ]  |
| 8   | Impact verification and the admin queue                                 | `spaces.md` §5.2, §11.5 | 2          | [ ]  |

Steps 1 and 2 to 3 run in parallel. Sign-ups from the spaces start at step 5.

Notes on single steps:

- **Step 4** includes the home page section that lists the spaces. It can only link to the landing pages once
  step 5 is live, so it ships hidden or goes in with step 5.
- **Step 7** is built together with step 4, so the about page describes spaces before the announcement of
  step 6 reaches members who will read it.
- **Step 8** is last because joining the Impact space does not need it.

## Where the build stands

Built on the branch `spaces-and-home` (2026-11-26). Nothing is merged, so no box above is ticked.

| #   | State                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | The drafts below are in the code as English fallbacks. Not reviewed, not translated.                                                                                                             |
| 2   | Built: three migrations, `common/src/spaces.ts`, the membership endpoints, the space directory with its header and cards.                                                                        |
| 3   | Built, with `backend/api/tests/integration/spaces.integration.test.ts` covering each surface.                                                                                                    |
| 4   | Built: `web/components/home/`. The page is served from the server with its members and numbers.                                                                                                  |
| 5   | Built: `/vegan`, `/impact`, `/spaces`, the space steps of sign-up, the settings block, the join prompts.                                                                                         |
| 6   | Tools only: `backend/scripts/2026-11-26-move-vegans-to-space.ts` (dry run by default), the notice, the email, and adding by hand from `/admin/spaces`. To be run by Martin after step 5 is live. |
| 7   | Built: `web/pages/about.tsx` and `web/components/about/`, shortened on 2026-11-27 to seven parts; the manual moved to `/how-it-works` (`web/components/how-it-works/`).                          |
| 8   | Built: the request form, the admin queue at `/admin/spaces`, `space-verification.integration.test.ts`.                                                                                           |

**Where the build differs from the plan, or stops short of it:**

- **The space fields are not filters yet** (reasons, activism, giving, paths). "Verified only" is one, in the
  filter panel of the Impact directory; the diet filter is gone from the Vegan one; and a search saved inside
  a space carries the space, so its alerts stay there.
- **The empty state of a space directory** gives the space's worldwide count. It does not yet offer the
  nearest people outside the space to open members.
- **The hero profile is the member's spotlight** (photo, name, place, headline, their quoted passage and
  tags), not their live profile rendered whole: the spotlight is what their consent covers.
- **The page is rebuilt hourly,** and the browser drops a member who withdrew consent since. No rebuild is
  triggered at the moment consent changes.
- **The portraits of Nora, Inès and Maud are generated and in R2** (2026-11-26), fetched at build time and
  switched on with `STORY_PORTRAITS_READY` in `web/components/home/how-it-goes-story.ts`. See the H1 note in
  `marketing-visuals.md`.
- **The animation's stills are not in the screenshot checks** as a named step, though `/`, `/vegan` and
  `/impact` are in `web/scripts/ui-screenshots.mjs`, which captures with reduced motion and so captures them.
- **The join prompt on ticking vegan** shows in the profile form, not during sign-up, where there is no
  account yet. The Impact prompt shows to any member who has picked causes.
- **"Is not vegan" and "Does not belong in this space"** are offered to a member of the space on any report,
  not only when the person reported is in it too.
- **The email to a member who may be eligible** is not built: `spaces.md` §10 has Martin write to them.
- **Surfaces left as they are,** because the member put themselves there or a lookup needs their id: event
  attendees, comments and endorsements they wrote, their own referral lists, testimonials, spotlights, and
  the `get_display_users` lookup by id.
- **French and German** are not written for any new key, and the dead `home.*` and `about.*` keys are still
  in the message files. Both wait for the copy review.

**The dev seed** (`./scripts/dev_db_seed.sh`, `yarn test:db:seed`) fills everything these pages read:
`tests/e2e/utils/seed-community.ts` adds a background membership so every number clears its floor, puts
members in both spaces (some findable only inside, some verified, one verification request waiting), gives
twelve personas a live spotlight, and seeds answered first messages for the reply rate. The four vegan
personas of `space-personas.ts` have no portraits yet and show the default avatar.

## Decided

- **About is built together with the home page** (steps 4 and 7).
- **Three languages at launch:** English, French and German. The copy below is reviewed in English first, then
  translated.
- **The about page proposal of phase 6 was accepted,** its ten parts and their order. Changed 2026-11-27, with
  Martin: About is a short letter in seven headed parts (why, how it works, who is here, costs, who
  decides, if something goes wrong, limits), and the manual (how it works exactly, what you control, where it
  runs) is `/how-it-works`. The current outline is in phase 6 of `ui-redesign-plan.md`.
- **A space-only member with a public profile stays visible to search engines.** That is what `public` means
  (`spaces.md` §6).
- **"Direct" and "they talk about the fit early" hold** across the conversations Martin has read.
- **Space onboarding, step 4:** "Yes, show me to everyone on Compass" is the preselected answer.
- **The cost of running Compass** is stated as "less than $100 a month".
- **The named contact** on the home page is Martin, the founder, at `hello@compassmeet.com`.
- **A report and a data request are answered within a business day** (2026-11-27). Home says it in "We earn
  nothing by keeping you here" and About in "If something goes wrong" and in the limits list; the two pages
  must give the same delay. Before, About gave none, and its limits list said an answer waited when Martin
  was away, which contradicted the home page.
- **Verification requests** are answered within a day; the admin queue warns past that.
- **The about page states** that Compass has no legal entity yet and is being prepared as a Belgian ASBL.
  (It gave no number of days for reading a report or answering a data request until 2026-11-27; see the line
  above.)
- **The about page's worked example of the score** uses the live prompt "How far would you move for the right
  partner?".
- **Spotlight consent:** 10 members in total, and at least 5 per space. That fills the hero rotation, a member
  row of five and the closing quote on each page, with the same members appearing in more than one placement.
  More consenting members would let the placements differ. The row on About takes members the home page
  does not show that day first (`pickAboutRow`), so the two pages share nobody once 12 members consent.

## Still to do before the step it gates

- [x] Write the code that measures the reply rate of first messages, as defined in phase 6. It is
      `firstMessageReplies` in the `/stats` response (`backend/api/src/stats.ts`), left out when fewer than 20
      conversations fall in the window.
- [ ] Read its value once this is deployed, before the "Who's here" copy is final.
- [ ] Review the copy drafts below.
- [ ] Ask the members for the hero rotation, the member row and the closing quote.

To check in the code, when the step starts:

- [x] How sign-up carries a value such as the referral through the sign-in redirect (for `?space=`). In
      localStorage, like the referral: a new account's redirect drops the path. `setSignupSpace` in
      `web/lib/util/signup.ts`.
- [x] Whether the conversation view shows an avatar beside one's own messages (Sam has no portrait). It
      does not (`web/components/chat/chat-message.tsx`).
- [x] Every place a profile can surface, against the list in `spaces.md` §6. The rule is in
      `backend/shared/src/spaces.ts`; what was left alone is listed above.
- [x] The data model sketch of `spaces.md` §11. Followed, with `onboarding_open_to_all` added to
      `space_members` and a `space_proposals` table.

## Copy drafts, for review

English, as plain text, before any layout. `{braces}` mark a value read live. `[Square brackets]` mark a fact or
a sentence only Martin can supply. Tick a block when its wording is agreed.

### 1. Main home page

The hero and the animation are drafted in phase 6. What follows is the rest.

- [ ] **Animation, closing line under the stage:** "Most couples get to this months later." (as edited in phase 6)

- [ ] **Block 3, Who's here**
  - Heading: "Who you would be joining."
  - Under the four figures:
    - "{members} members"
    - "{words} words per profile, on average" (in place of "{secular}% atheist or agnostic" since 2026-11-27)
    - "{plantBased}% vegetarian or vegan"
    - "{replyRate}% of first messages get a reply"
  - Under the member row: "Members of Compass, shown with their permission."
  - Link: "The full breakdown"

- [ ] **Block 4, Why you can rely on it**
  - Heading: "We earn nothing by keeping you here."
  - "Nothing is hidden." / "No ads, no investors, no paid tier. You say what matters to you and how much, and
    people are ranked for you on that alone. The scoring code and the accounts are public."
  - "It will still be here." / "Running Compass costs less than $100 a month. The founder pays it himself, whatever
    donations come in."
  - "People are here, and they answer." / "{members} members, {activeMembers} of them here in the last month.
    Where nobody near you fits yet, save your search and we email you the day someone does."
  - "A person answers for it." / "Reports and data requests are read by [name], not by a queue. Write to
    [address]."
  - Links: "How the score works", "The books", "The full account"

- [ ] **Block 5, Spaces**
  - Heading: "Two spaces inside Compass."
  - Under it: "A space is reserved for people who share one way of living. Its members can choose to be found
    only by each other."
  - First card: "The Vegan space" / "For people who can't ignore the suffering of animals." / link "Visit the
    Vegan space"
  - Second card: "The Impact space" / "for people who give their work or money to others." /
    link "Visit the Impact space"
  - Under each card's line, three or four square photos of members of that space who consented to be shown
    (spotlights, members not already shown higher on the page first), then one count line: "{members} vegans
    in {countries} countries" and "{members} members, {verified} verified". The photos need at least three
    consenting members of the space and the count at least 30 members (`MIN_SPACE_COUNT_SHOWN`); below its
    floor each is left out, and the title, line and link stand alone. Faces, not icons or illustrations:
    Compass has no illustration style, and stock pictures would imply members who are not there.
  - Link under the cards: "All spaces"

- [ ] **Block 6, Last call**
  - Line beside the member's quote: "Find your people now" (was "Write what you would want read.", which
    read two ways and repeated "Write" from the button under it).
  - Button: "Write your profile"
  - On the main page the quote is a testimonial where a moderator has cut one for it, and a passage of a
    member's profile otherwise. The space pages always quote a member of the space. See "The words beside the
    last button" in [`ui-redesign-plan.md`](ui-redesign-plan.md).
  - [ ] Ask the author of the one testimonial there is to approve the cut before it goes on the home page,
        then paste it into "Home page excerpt" at `/admin/testimonials`. The cut proposed (his sentences,
        one omission marked): "Reading the typical profile on other apps feels like I'm reading placeholder
        text that could be true of anyone. The experience here on Compass is very different. […] We're not
        all looking for the same things and we're not all compatible, but there's a lot more effort going in
        than I've seen elsewhere."

### 2. The Vegan landing page (`/vegan`)

- [ ] **Hero**
  - Headline: "For people who can't ignore the suffering of animals."
  - Under it: "Here you don't have to explain it. Everyone in this space is vegan. Members write at length about
    who they are and what has to match. They discuss early whether your values go together. When it doesn't fit,
    they tell you kindly instead of going quiet." (The part after "vegan." is the main page's lead, as in the code
    since 2026-11-28; see [`positioning.md`](positioning.md).)
  - Three facts beside the button: the same three as on the main page (see the hero text in
    [`ui-redesign-plan.md`](ui-redesign-plan.md)), from the one definition in `home-content.ts`. They replaced
    "Only vegans can join." "You decide whether non-vegans can find you." "No ads, no investors.", which the
    rules block further down the page says.
  - Button: "Write your profile"

- [ ] **Animation variant**
  - Step 1 caption: "Everyone you find here is vegan."
  - Frame 1a: the same filter chips, and the count reads "9 vegans" from the start. No keyword is typed.
  - Steps 2 to 4 and the closing line are those of the main page.

- [ ] **Other blocks**
  - Who's here, heading: "The vegans you would be joining."
  - Figures: "{veganMembers} vegans" / "{words} words per profile, on average" (in place of
    "{veganRelationship}% looking for a relationship" since 2026-11-27)
  - The "how this space stays vegan" block: `spaces.md` §9.3.
  - Last call, line beside the quote: "Dinner without the debate"

### 3. The Impact landing page (`/impact`)

- [ ] **Hero**
  - Headline: "for people who give their work or money to others."
  - Under it: "You built your life around helping others, and you want someone who did too. Members write at
    length about who they are and what has to match. They discuss early whether your values go together. When it
    doesn't fit, they tell you kindly instead of going quiet." (As in the code since 2026-11-28; the part after
    the first sentence is the main page's lead.)
  - Three facts beside the button: the same three as on the main page, from the one definition in
    `home-content.ts`. They replaced "Each member has said how they act on it." "Verified members showed proof
    to a person." "You decide who can find you.", which the rules block further down the page says.
  - Button: "Write your profile"

- [ ] **Lines to build the rest of the page from** (the counterpart of `spaces.md` §9.2)
  - "Giving a tenth of your income needs no explaining here."
  - "You should not have to choose between the work and the person."
  - "Still studying, or changing career to get there? You belong here too."
  - "Someone as set on it as you are."

- [ ] **Rules for the Impact wording**
  - Describe what members do, never what they are. No "altruist", "good people" or "changemakers".
  - No moral rank. The page describes a way of living and makes no claim that it is better.
  - No community is named. Effective altruists, charity workers and volunteers all recognise themselves in
    "work, money or time".
  - One line always includes the people who are preparing.

- [ ] **Animation variant**
  - Step 1 caption: "Everyone you find here lives this way."
  - Frame 1a: the same filter chips plus "Verified only"; the count reads "12 members".
  - Nora's card shows "Work, giving" and the Verified badge under her headline.
  - Steps 2 to 4 and the closing line are those of the main page.

- [ ] **Other blocks**
  - Who's here, heading: "The people you would be joining"
  - Figures: "{impactMembers} members" / "{work} through their work, {giving} through giving, {time} through
    their time, {preparing} preparing" / "{verified} verified"
  - The trust block: `spaces.md` §9.3, under a new title, "Who is in this space, and how we know."
  - Last call, line beside the quote: "Payday without the argument" (the counterpart of the Vegan page's
    "Dinner without the debate": an ordinary moment, and the friction that is gone from it. It was "Someone
    as set on it as you are" in this draft and "Find your do-gooder" in the code, which named what members
    are, against the wording rules above.)

### 4. The `/spaces` page

- [ ] **Top**
  - Title: "Spaces"
  - Text: "A space is a part of Compass reserved for people who share one way of living. To be in a space you
    have to meet its rule, and its members can choose to be found only by each other."
  - Three lines: "Everyone in a space meets its rule." "You decide whether the rest of Compass can find you."
    "You can leave whenever you like."

- [ ] **Cards**
  - "The Vegan space" / "For people who can't ignore the suffering of animals." / "The rule: your profile says
    you are vegan."
  - "The Impact space" / "for people who give their work or money to others." / "The rule:
    you confirm that helping others is central to your life, and say how."
  - Status on a card: "You're in" with the link "Manage" / "You can join" with the button "Join the Vegan
    space" / "Not open to you yet" followed by the rule.

- [ ] **Bottom**
  - Heading: "How a space comes to exist"
  - Text: "A space is for an identity people name when asked who they are, that most of them look for in a
    partner, and that makes two strangers expect to get along. Age, or wanting children, do not qualify. Those
    are filters, and they stay in the search."
  - Button: "Propose a space"
  - Form: "Who is it for?" / "Why would they mostly want to meet each other?" / button "Send"
  - After sending: "Thank you. Martin reads every proposal and will answer you."

### 5. Space onboarding

- [ ] **Vegan, step 1**
  - Question: "Are you vegan?"
  - Under it: "The Vegan space is reserved for vegans."
  - Answers: "Yes" / "No"

- [ ] **Vegan, after "No"**
  - Title: "This space is for vegans."
  - Text: "You are welcome on the rest of Compass, where people of every diet meet."
  - Button: "Continue to Compass"

- [ ] **Vegan, step 2**
  - Title: "Your veganism"
  - Under it: "Other vegans will see this on your card. Answer what you like."
  - Fields: those of block 8 below.
  - Buttons: "Continue" / "Skip for now"

- [ ] **Vegan, step 3**
  - Title: "You're in the Vegan space."
  - "Everyone here is vegan. {veganMembers} members so far."
  - "The space has one rule: your profile says you are vegan. If someone here is not, any member can report
    it."
  - "One question is left: who can find you."
  - Button: "Continue"

- [ ] **Vegan, step 4**
  - Question: "Are you also open to meeting people who are not vegan?"
  - First answer, preselected: "Yes, show me to everyone on Compass" / "Vegans and non-vegans can find you and
    write to you."
  - Second answer: "No, only vegans" / "Only members of the Vegan space can find you in a search or write to
    you. Your profile page stays readable by its link."
  - Under the answers: "You can change this in your settings."

- [ ] **Impact, step 1**
  - Title: "Is this you?"
  - Statement: "Helping others is a central part of my life. I act on it through my work, my giving or my time,
    or I am preparing to."
  - Question: "How do you act on it?"
  - Choices, several allowed:
    - "Through my work" / "A job or career chosen for what it does for others."
    - "Through my giving" / "A standing commitment to give a share of what I earn."
    - "Through my time" / "Regular unpaid work: volunteering, organising, running a project."
    - "I'm preparing to" / "Studying, changing career or learning how to help, and not there yet."
  - Buttons: "Yes, this is me" / "Not really"

- [ ] **Impact, after "Not really"**
  - Title: "This space may not be yours."
  - Text: "It is for people who have built their life around helping others. You are welcome on the rest of
    Compass, and you can join this space later from your settings."
  - Button: "Continue to Compass"

- [ ] **Impact, step 2**
  - Title: "Your path"
  - Under it: "Other members will see this on your card. Answer what you like."
  - Fields: those of block 8 below.
  - Buttons: "Continue" / "Skip for now"

- [ ] **Impact, step 3**
  - Title: "You're in the Impact space."
  - "Each member here has made the same commitment. {impactMembers} members so far."
  - "Some carry a Verified badge: they showed proof to a person. You can ask for yours whenever you like."
  - "One question is left: who can find you."
  - Button: "Continue"

- [ ] **Impact, step 4**
  - Question: "Are you also open to meeting people outside this space?"
  - First answer, preselected: "Yes, show me to everyone on Compass" / "Members inside and outside the space
    can find you and write to you."
  - Second answer: "No, only people in this space" / "Only members of the Impact space can find you in a search
    or write to you. Your profile page stays readable by its link."
  - Under the answers: "You can change this in your settings."

### 6. Notices, emails and prompts

- [ ] **Notice to a member moved into the Vegan space**
  - "You're now in the Vegan space, a part of Compass reserved for vegans. Nothing else changes: everyone can
    still find you."
  - Buttons: "See the space" / "Leave"

- [ ] **Email to a member moved into the Vegan space**
  - Subject: "You're in the new Vegan space on Compass"
  - Body: "Hi {name}, Compass now has a Vegan space: a directory where every member is vegan. Your profile says
    you are, so I added you. Nothing else has changed. Everyone on Compass can still find you and write to you,
    and you can still search everyone. If you would rather meet only vegans, you can choose that in your
    settings. If you would rather not be in the space, leaving takes one tap. Martin"
  - Buttons: "See the Vegan space" / "Leave the space"

- [ ] **Notice and email to a member moved into the Impact space**
  - Notice: "You're now in the Impact space, for people who give their work or money to
    others. I added you with: {paths}. Change them if I got it wrong."
  - Subject: "You're in the new Impact space on Compass"
  - Body: "Hi {name}, Compass now has an Impact space, for people who have built their life around helping
    others. From your profile, that is you, so I added you, with: {paths}. Correct me if I read it wrong.
    Nothing else has changed: everyone on Compass can still find you and write to you. You can choose to meet
    only people in the space, ask for the Verified badge, or leave, all from your settings. Martin"
  - Buttons: "See the Impact space" / "Leave the space"

- [ ] **Email to a member who may be eligible**
  - Subject: "There is now a Vegan space on Compass"
  - Body: "Hi {name}, Compass now has a Vegan space, a directory where every member is vegan. I was not sure it
    fits you, so I am asking instead of adding you. If it does, joining takes one tap and changes nothing about
    who can find you. Martin"
  - Button: "Join the Vegan space"
  - The Impact version replaces the second sentence with: "It is for people who give their work, their money
    or their time to others."

- [ ] **Prompt when a member ticks vegan**
  - "Compass has a space reserved for vegans. Join it?"
  - Under it: "Non-vegans can still find you. You can change that in your settings."
  - Buttons: "Join" / "Not now"

- [ ] **Prompt when a member picks a qualifying cause or kind of work**
  - "Compass has a space for people who give their work or money to others."
  - Button: "See if it fits you"

- [ ] **Line in the general directory, for an eligible member who has not joined**
  - "{spaceOnlyVegans} vegans on Compass only meet other vegans. Join the Vegan space to find them."
  - Buttons: "Join" / "Dismiss"

- [ ] **Warning when unticking vegan**
  - "If you save this, you will leave the Vegan space."
  - If they chose to be found only in their space, and this is their last one: "You chose to be found only by
    members of your space. Choose what happens next." / "Show me to everyone on Compass" / "Pause my profile"

- [ ] **On a profile the viewer can read and not write to**
  - "This member is only open to messages from people in their space."

- [ ] **Report reasons, inside a space**
  - "Is not vegan" / "Does not belong in this space"

- [ ] **Message to a member removed from a space**
  - "You have been removed from the Vegan space, because your profile does not meet its rule. You can join
    again in 3 months. If this seems unfair to you, write to us and a person will read it."

### 7. The "Spaces" block of settings

- [ ] **Who can find me**
  - A switch, not two cards (Martin, 2026-11-28): on the cards the chosen one was marked only by a brighter
    edge. The onboarding keeps the two cards, where the question is asked for the first time.
  - Label: "Only my spaces can find me"
  - Under it: "When this is on, only members of your spaces can find you and write to you, and you find only
    them. Anyone with the link to your profile can still open it, as far as its visibility allows."
  - Turning it on asks first: "Hide from the rest of Compass?" / "Members outside your spaces will no longer
    find you or be able to write to you, and you will no longer find them. The conversations you already have
    stay. You can turn this off at any time." / "Hide". Turning it off asks nothing. Both show "Saved".
  - If the profile is public and the switch is on: "Your profile is public, so search engines can
    still list it. Make it members-only if you do not want that."

- [ ] **My spaces**
  - Heading: "My spaces"
  - Row: "Vegan space" / "Joined {date}" / "Leave"
  - Row: "Impact space" / "Verified on {date}", or the link "Get verified" / "Leave"
  - Heading: "Spaces you can join", with the button "Join"
  - Link: "All spaces"
  - On leaving: "Leave the Vegan space? Members who only meet vegans will no longer find you." / "Leave" /
    "Stay"

- [ ] **Get verified**
  - Title: "Get verified"
  - Text: "Show us, in private, one proof of what you do: a link, or your donation receipts for the last year. A
    person looks at it and deletes it once the decision is made. Nobody else sees it."
  - Fields: "Which path does it show?" / "A link" / "Or upload receipts" / "Your income that year, if you are
    showing receipts" / "A line of context"
  - Button: "Send"
  - After sending: "Sent. We answer within a day."
  - Badge tooltip: "Compass checked that this member's work, giving, volunteering or preparation matches what
    they say."

### 8. Labels of the new profile fields

- [ ] **Vegan**
  - "Vegan since" (a year). On the card: "Vegan for {n} years"
  - "Why I'm vegan": "For the animals" / "For the environment" / "For my health" / "Religion or culture"
  - Text field under it: "In your own words"
  - "Activism": "Quietly vegan" / "Involved in the community" / "Full-time advocate"
  - "How far it goes": "Food" / "Clothing and materials" / "Cosmetics and products tested on animals" /
    "Entertainment that uses animals"

- [ ] **Impact**
  - "How I act on it": "Through my work" / "Through my giving" / "Through my time" / "I'm preparing to"
  - "Since" (a year)
  - "Why I live this way". Under the field: "What started it? What changed your mind? What did you give up for
    it?"
  - "Giving": "Less than 5% of my income" / "5 to 10%" / "More than 10%"

### 9. About page

Parts 1, 3 to 7 and 10 of the first outline are written when step 7 starts, from the outline in phase 6. The
three below need Martin first. Since 2026-11-27 the page has seven headed parts: "Why I started it" is part 2,
"If something goes wrong" part 7 and the limits list part 8 (see phase 6 of `ui-redesign-plan.md`); the
numbers below are those of the first outline.

- [ ] **Part 2, Why I started it.** A draft to rewrite, built only from what the current page already says:

  > I'm Martin Braquet, an engineer and researcher from Belgium. I have lived in several countries in Europe,
  > in the United States and in India, and in each of them the people I ended up closest to were the hardest to
  > find. I started Compass in [year] so that people like them could be searched for, and read, before a
  > first word is exchanged. I still write most of the code and read the reports myself.

- [ ] **Part 8, If something goes wrong.** The wording, with the facts to fill in:

  > A report is read by [name], usually within [N] days. If it is upheld, the person is warned, removed from a
  > space, or banned, and you are told which. You can ask for a copy of your data, or for its deletion, and get
  > it within [N] days. To reach a person, write to [address]. Compass is [its legal status today, in one plain
  >
  > > sentence].

- [ ] **Part 9, What Compass is not good at yet.** The list is drafted in phase 6. To check before it is used:
  - the current split between men and women;
  - whether "a day or two" is the honest time to answer (decided 2026-11-27: a business day for a report or
    a data request, and no time given for anything else);
  - whether any identity or photo check exists;
  - the number of countries.
