# Roadmap: spaces and the home and about redesign

**Status: order agreed, the checklist below still open.** This doc only tracks the order and
the progress. What each step contains lives in [`spaces.md`](spaces.md) and in phase 6 of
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

## Decided

- **About is built together with the home page** (steps 4 and 7).
- **Three languages at launch:** English, French and German. The copy below is reviewed in English first, then
  translated.
- **The about page proposal of phase 6 is accepted,** its ten parts and their order.
- **A space-only member with a public profile stays visible to search engines.** That is what `public` means
  (`spaces.md` §6).
- **"Direct" and "they talk about the fit early" hold** across the conversations Martin has read.
- **Spotlight consent:** 10 members in total, and at least 5 per space. That fills the hero rotation, a member
  row of five and the closing quote on each page, with the same members appearing in more than one placement.
  More consenting members would let the placements differ.

## Still to do before the step it gates

- [x] Write the code that measures the reply rate of first messages, as defined in phase 6. It is
      `firstMessageReplies` in the `/stats` response (`backend/api/src/stats.ts`), left out when fewer than 20
      conversations fall in the window.
- [ ] Read its value once this is deployed, before the "Who's here" copy is final.
- [ ] Review the copy drafts below.
- [ ] Ask the members for the hero rotation, the member row and the closing quote.

To check in the code, when the step starts:

- [ ] How sign-up carries a value such as the referral through the sign-in redirect (for `?space=`).
- [ ] Whether the conversation view shows an avatar beside one's own messages (Sam has no portrait).
- [ ] Every place a profile can surface, against the list in `spaces.md` §6.
- [ ] The data model sketch of `spaces.md` §11.

## Copy drafts, for review

English, as plain text, before any layout. `{braces}` mark a value read live. `[Square brackets]` mark a fact or
a sentence only Martin can supply. Tick a block when its wording is agreed.

### 1. Main home page

The hero and the animation are drafted in phase 6. What follows is the rest.

- [ ] **Animation, closing line under the stage:** "Most couples get to this months later." (as edited in phase 6)

- [ ] **Block 3, Who's here**
  - Heading: "Who you would be joining."
  - Under the four figures:
    - "{members} members in {countries} countries"
    - "{secular}% atheist or agnostic"
    - "{plantBased}% vegetarian or vegan"
    - "{replyRate}% of first messages get a reply"
  - Under the member row: "Members of Compass, shown with their permission."
  - Link: "The full breakdown"

- [ ] **Block 4, Why you can rely on it**
  - Heading: "We earn nothing by keeping you here."
  - "Nothing is hidden." / "No ads, no investors, no paid tier. You say what matters to you and how much, and
    people are ranked for you on that alone. The scoring code and the accounts are public."
  - "It will still be here." / "Running Compass costs about $100 a month. The founder pays it himself, whatever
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
  - Second card: "The Impact space" / "For people who give their work, their money or their time to others." /
    link "Visit the Impact space"
  - Link under the cards: "All spaces"

- [ ] **Block 6, Last call**
  - Line beside the member's quote: "Write what you would want read."
  - Button: "Write your profile"

### 2. The Vegan landing page (`/vegan`)

- [ ] **Hero**
  - Headline: "For people who can't ignore the suffering of animals."
  - Under it: "Here you don't have to explain it. Everyone in this space is vegan. They read your profile before
    they write, and you talk early about whether the lives you each want fit. For a life partner or close friends."
  - Three facts beside the button: "Only vegans can join." "You decide whether non-vegans can find you." "No
    ads, no investors."
  - Button: "Write your profile"

- [ ] **Animation variant**
  - Step 1 caption: "Everyone you find here is vegan."
  - Frame 1a: the same filter chips, and the count reads "9 vegans" from the start. No keyword is typed.
  - Steps 2 to 4 and the closing line are those of the main page.

- [ ] **Other blocks**
  - Who's here, heading: "The vegans you would be joining."
  - Figures: "{veganMembers} vegans in {veganCountries} countries" / "{veganRelationship}% looking for a
    relationship"
  - The "how this space stays vegan" block: `spaces.md` §9.3.
  - Last call, line beside the quote: "Dinner without the debate."

### 3. The Impact landing page (`/impact`)

- [ ] **Hero**
  - Headline: "For people who give their work, their money or their time to others."
  - Under it: "You built your life around doing some good, and you want someone who did too. Members here read
    your profile before they write, and you talk early about whether the lives you each want fit. For a life partner or close friends."
  - Three facts beside the button: "Each member has said how they act on it." "Verified members showed proof to
    a person." "You decide who can find you."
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
  - Who's here, heading: "The people you would be joining."
  - Figures: "{impactMembers} members" / "{work} through their work, {giving} through giving, {time} through
    their time, {preparing} preparing" / "{verified} verified"
  - The trust block: `spaces.md` §9.3, under a new title, "Who is in this space, and how we know."
  - Last call, line beside the quote: "Someone as set on it as you are."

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
  - "The Impact space" / "For people who give their work, their money or their time to others." / "The rule:
    you confirm that helping others is central to your life, and say how."
  - Status on a card: "You're in" with the link "Manage" / "You can join" with the button "Join the Vegan
    space" / "Not open to you yet" followed by the rule.

- [ ] **Bottom**
  - Heading: "How a space comes to exist."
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
  - Notice: "You're now in the Impact space, for people who give their work, their money or their time to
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
  - "Compass has a Vegan space, reserved for vegans. Join it?"
  - Under it: "Joining changes nothing about who can find you."
  - Buttons: "Join" / "Not now"

- [ ] **Prompt when a member picks a qualifying cause or kind of work**
  - "Compass has a space for people who give their work, their money or their time to others."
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
  - Heading: "Who can find me"
  - "Everyone on Compass" / "You appear in every search, and anyone can write to you."
  - "Only my spaces" / "You appear only to members of your spaces, and only they can write to you. Your profile
    page stays readable by its link, according to its visibility."
  - If the profile is public and "Only my spaces" is chosen: "Your profile is public, so search engines can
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
  - After sending: "Sent. We answer within [N] days."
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

Parts 1, 3 to 7 and 10 are written when step 7 starts, from the outline in phase 6. The three below need Martin
first.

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
  - whether "a day or two" is the honest time to answer;
  - whether any identity or photo check exists;
  - the number of countries.
