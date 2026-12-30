# The covid-conscious space, and the Disabled and Chronically ill ticks

**Status: ready. Built on 2026-12-10 from the design Martin settled that day, live since then, and
announced on 2026-12-13 with release 2.2.0, from when members share it online. What is still open is
in §12.** It replaces the proposal of
2026-12-06 that stood in this file (as `covid-cautious-space.md`); what changed is in §8. The rules for
what may become a space are in [`spaces.md`](spaces.md) §2.

## 1. Why

A member who is covid-conscious and chronically ill asked for a filter or a space for either group. What
she described, and what it means for the goal of more life partnerships:

- **Covid precautions are a requirement.** Most people who take them only want a partner who takes them
  too, or who is willing to. A partner who does not brings the risk home.
- **Chronic illness or disability is not.** Most are open to a partner who is not ill. Their difficulty is
  the other side: finding people _willing_ to date someone who is.
- **The default assumptions of a dating app exclude them:** travel, sport, hiking. They want a place where
  limits are understood without explaining.
- **Refresh Connections, the app for covid-conscious people, has closed** (its site says it is no longer
  available). Its users have no replacement.

This is one member's account.

## 2. Three groups, not one

- **4%** of US adults wear a mask in stores all or most of the time; 80% rarely or never do (Pew, October 2024).
- **28.7%** of US adults report a functional disability (CDC, 2022).
- So **at most 1 in 7** disabled adults is covid-conscious, even if every regular masker were disabled.
- No survey gives the reverse. Our estimate, not a measurement: most covid-conscious people are so because
  of their own health or that of someone they live with, and a minority are healthy people avoiding long
  COVID or acting out of care for others.

Covid-conscious therefore sits mostly inside chronically ill, and most of chronically ill sits outside
covid-conscious.

**Disabled and chronically ill are not the same either,** which is why they are two ticks (§3):

- **Disability is about function:** something limits what a person can do. **Chronic illness is about
  health:** a lasting medical condition. Neither contains the other.
- **Disabled, not ill:** deaf, blind, a wheelchair user after an injury. Needs are stable and known.
- **Ill, not disabled:** a condition that is managed and does not limit daily life.
- **Both:** ME/CFS, long COVID, MS, many autoimmune conditions. Needs fluctuate (energy, cancelled plans),
  the condition is mostly invisible, and this is where covid-consciousness concentrates.
- **They are two identities.** Many chronically ill people do not call themselves disabled, and a member
  who is both ticks both.

## 3. What the profile form gets

Four ticks, each a boolean, and nothing else. The fourth was added on 2026-12-11 (§4.1):

| Tick                          | Column                | Under it                        |
| ----------------------------- | --------------------- | ------------------------------- |
| **Disabled**                  | `has_disability`      | Nothing.                        |
| **Chronically ill**           | `has_chronic_illness` | Nothing.                        |
| **Covid-conscious**           | `covid_conscious`     | The questions of §4, the space. |
| **Open to COVID precautions** | `covid_open`          | Nothing (§4.1).                 |

- **A tick is the member's own word for themselves.** There is no list of conditions and no question
  about severity. Anything more specific stays in the free-text `accessibility_notes`, unchanged.
- **The columns are `has_disability` and `has_chronic_illness`,** not `is_disabled`: `profiles.disabled`
  already exists and means a paused profile.
- **Unticked and never answered are the same thing.** The form does not ask "are you disabled?" with a
  yes and a no: a blank says nothing about the member.
- **Each tick is a profile field of its own** in `common/src/profiles/visibility.ts`, with its own
  audience ([`profile-visibility.md`](profile-visibility.md)).
- **They start like every other field,** at the profile-wide visibility the member set, which is
  `public` for a new member (Martin, 2026-12-10). No field is pre-narrowed, these included: a member who
  wants a tick kept to members narrows it with its chip.
- **All three sit in one section of the form, "Health and accessibility"** (Martin, 2026-12-10). It is
  the Accessibility section, renamed, and moved from the end of the form to right below Lifestyle. In
  it, in this order (the order is a suggestion): Disabled, Chronically ill, Covid-conscious with its
  questions, then the free-text notes.
- **A member who signs up from the space's page is asked this section first** (§6).

## 4. Covid-conscious: the tick, its questions and the section on the profile

The tick works like `vegan` in the diet field ([`spaces.md`](spaces.md) §4, §7.2).

**Ticking it shows, right there:**

- **The offer to join the space,** as for a vegan: "Join the Covid-conscious space when I save my profile",
  ticked when it appears, for the member to untick (`spaces.md` §7.2, items 1 and 6).
- **Its questions,** all optional, shown to anyone who ticked, in the space or not:

| Question                                | Answer            | Column                    |
| --------------------------------------- | ----------------- | ------------------------- |
| **Indoors, I mask**                     | One of two.       | `covid_precautions`       |
| **I also**                              | Several of three. | `covid_precautions`       |
| **Other precautions**                   | Free text.        | `covid_precautions_other` |
| **Why I'm covid-conscious**             | Free text.        | `covid_details`           |
| **What I need in a partner or friends** | Free text.        | `covid_partner_needs`     |

The precautions are two lead-ins and the endings a member picks (Martin, 2026-12-12), all stored in the
one column, with the short form the profile and a card in the space print:

| Lead-in             | In the form                                  | On the profile and the card  | Stored                |
| ------------------- | -------------------------------------------- | ---------------------------- | --------------------- |
| **Indoors, I mask** | In all public places                         | Masks indoors                | `respirator_indoors`  |
| (pick one)          | In some public places or situations          | Masks indoors in some places | `mask_crowded`        |
| **I also**          | Mask outdoors in crowds                      | Masks in outdoor crowds      | `mask_outdoor_crowds` |
| (tick any)          | Don't eat indoors at restaurants             | No indoor dining             | `no_indoor_dining`    |
|                     | Clean the air at home (filters, ventilation) | Clean air at home            | `clean_air`           |

Under the first group, one line of help: "Some places or situations: for example public transport,
healthcare, shops."

**Why two groups** (a covid-conscious member's review of the form, 2026-12-11, then Martin, 2026-12-12).
They were one list of four tick boxes, two of them about masks: "I wear a respirator (N95, FFP2) in indoor
public places" and "I mask in some places: transport, healthcare, crowds". One named a kind of mask and
the other did not, so the reader could not tell whether the question was the mask, the place or both, nor
whether to tick one or the two.

- **"Indoors, I mask" is one question with one answer,** so it is the pills of the form's other single
  choices, and pressing the chosen one again clears it. Both answers are bounded by "indoors" and
  "public", so "all" holds "some" and nobody is both. An answer that is not bounded the same way cannot
  sit beside them: the first rewording had "all indoor public places" against "some places: transport,
  healthcare, crowds", and someone who masks in every indoor public place and also in outdoor crowds had
  no accurate answer.
- **"I also" holds what is independent** of that answer and of each other, as tick boxes. Masking
  outdoors in crowds is there for that reason, and it is a new stored value.
- **The shape says which is which:** pills for one answer, boxes for several. A single list of boxes in
  which ticking one mask line unticked the other was tried for a day and dropped.
- **The stored values of the first group are the first wording's,** since members had ticked them, and
  the meaning moved little: whoever ticked "respirator in indoor public places" masks in indoor public
  places. A profile saved under that wording may hold both: it reads as "in all public places" alone
  (`covidMaskIndoors`, `shownCovidPrecautions`), and the next save of the answer leaves one
  (`withCovidMaskIndoors`).
- **The kind of mask goes in "Other precautions".** It matters to most members of the space, and it is
  one of several things the ticks leave out.

**"Other precautions" is a free text right under them** (same review). Its help line names what the
ticks leave out, from what members of another covid-conscious app wrote about: "Anything the list leaves
out: the masks you wear, testing, the places you avoid, what the people you live or work with do." Those
stay out of the list on purpose, with vaccines, meeting outdoors and staying home when sick: a member says
them in their own words. Adding an item to the list later is a new value and no migration; removing one is
not, since members will have ticked it.

### 4.1 "Open to COVID precautions"

A fourth tick, right under "Covid-conscious" (a member's review of the form, then Martin, 2026-12-11).
It is for the member who takes no precautions today and would for a partner or a friend, whom the
review asked about and whom a covid-conscious member may be glad to meet.

- **Label and line:** "Open to COVID precautions", and under it "You would take precautions for a partner
  or a close friend. Members of the Covid-conscious space can add you to their search."
- **Not the opposite of "Covid-conscious".** A covid-conscious member who would take more, for someone
  more careful than they are, ticks both. Nothing unticks anything, and the Covid-conscious tick alone
  decides who is in the space.
- **One tick, worded by the Covid-conscious tick** (Martin, 2026-12-12). "Covid-conscious · Open to
  precautions" read as a contradiction, since a covid-conscious member takes some already. With
  "Covid-conscious" ticked, the same box is labelled "Open to more precautions", its line is "You would
  take more precautions for a partner or a close friend who is more careful than you.", and the sentence
  about the space's search is left out: that member already meets the space's rule. Still one column,
  `covid_open`.
- **It could not be a fifth item of the precautions list:** the list shows only under the
  "Covid-conscious" tick, which says "You take precautions", so the people it is for would never see it.
- **It does not open the Covid-conscious space** (Martin, 2026-12-12, after asking the reviewer). The
  space is for people who take precautions now, as the Vegan space is for vegans and not for people
  willing to become vegan for a partner. For one day (2026-12-11) either tick met the rule and the
  space's pages said "or is open to them"; that was undone before it shipped.
- **The members of the space can add these people to their search** (§5.1). That is what the tick does
  beyond being read on the profile, and why its line says so.
- **No questions under it.** The precautions, the why and the partner needs stay under "Covid-conscious".
- **On the profile:** the Details row "COVID" reads "Open to precautions", or "Covid-conscious · Open to
  more precautions" with both. No section under the bio.
- **On a card in the space's directory,** when the searcher asked for them: "Open to precautions" where
  a covid-conscious member's precautions are, so the reader sees at once which of the two someone is.
- **A field of its own** (`covid_open` in `common/src/profiles/visibility.ts`), with its own audience.
  A member who keeps it from members is not added to anyone's search.
- **No filter in the general directory.** The Covid-conscious filter is unchanged: "yes" is whoever
  ticked "Covid-conscious".

**On the profile page, every covid-conscious answer goes in a section of its own in the reading column,
below "About me",** like the vegan and Impact sections (`spaces.md` §8.1, "On the profile page"):

- **Shown when** the tick is set and at least one of the four answers is filled, for a member in the
  space or not.
- **Heading** in the first person: "Why I'm covid-conscious" with the member's words, "Being
  covid-conscious" without them.
- **Under it:** the member's words at the bio's size, then quiet labelled lines, each only when filled:
  "Precautions" with the ticked items, "Other precautions" with what they wrote (labelled "Precautions"
  when nothing is ticked), and "What I need in a partner or friends" with their words.
- **The Details rail has one row,** "Covid-conscious", so the tick is read even with no answer filled.
  None of the answers is repeated there.
- **On their own profile** the section has the bio's pencil, and a quiet "Add why you're
  covid-conscious" button when the words are missing, as the vegan section has.
- **Visibility:** the four columns share the audience of the `covid_conscious` field, as the vegan
  columns share the diet's. Sent blank to a reader they are hidden from, and the section is not drawn.
- **Unticking keeps the four columns,** and they are read only while the tick is set, as with the vegan
  columns.

The words are built in `web/lib/spaces/profile-sections.ts` and laid out in
`web/components/profile/space-sections.tsx`, so the profile export gets the section too.

## 5. Filters

Three, in the general filter panel, each with three choices (Martin, 2026-12-10):

| Filter              | Choices                                      |
| ------------------- | -------------------------------------------- |
| **Disabled**        | Disabled, Not disabled, Either (default)     |
| **Chronically ill** | Chronically ill, Not chronically ill, Either |
| **Covid-conscious** | Covid-conscious, Not covid-conscious, Either |

Rules:

- **Built like the Smoker filter** (`smoker-filter.tsx`): yes, no, or either, and "either" sends nothing.
- **The Covid-conscious filter reads the tick,** so it finds a covid-conscious member whether or not they
  joined the space.
- **"Not" means the member did not tick,** not that they said no: the form has no "no" to give (§3). So
  "Not disabled" also holds members who never opened that part of the form.
- **A member who hides the tick from members is treated as not having ticked:** they pass "Not" and do
  not pass the yes choice (`fieldWhere`, as `is_smoker` does it).
- **It filters people out by disability,** which the proposal of 2026-12-06 ruled out and the comment
  above `accessibility_notes` (`optional-profile-form.tsx`) names as what that free-text field must not
  enable. The ticks are a member's own choice to say it, and the free text stays unfilterable.
- **Saved with a search and counted among the active filters,** like the others.
- **Inside the space directory the Covid-conscious filter is gone,** as diet is in the vegan space:
  everyone there passes it.
- **Not in the compatibility score.** No dealbreaker and no factor: what a member needs in a partner is
  free text, which the score cannot read.

### 5.1 "Include people open to precautions", in the space

The one filter that adds people (Martin, 2026-12-12). The space's directory lists its members, who all
take precautions. A member willing to meet someone who would take them, or more of them, for a partner
turns this on, and the directory also lists the people outside the space who ticked "Open to COVID precautions"
(§4.1).

- **Where:** at the top of the filter panel of the Covid-conscious space, right under "Two-way search"
  and in its shape (`IncludeCovidOpenToggle`, on `SearchModeToggle`). Both say who the search is among
  before any filter narrows it. Name: "Include people open to precautions". Line under it: "They would
  take precautions for a partner or close friends", what the tick says to someone who is not
  covid-conscious, in the third person: those are the people the switch adds from outside.
- **Off by default,** so the directory is what the space promises until the member asks for more.
- **Who is added:** profiles with `covid_open` set and shown to members, in the space or not. Every
  other filter of the search applies to them as to the members.
- **Each is marked.** Their card says "Open to precautions" where a member's precautions are, and they
  carry no space label, so nobody is taken for a member.
- **The reach rule still holds** (`spaces.md` §6). A member who chose "only my spaces" is not shown
  anyone outside their spaces, and nobody outside can find them, so the switch would add no one: it is
  not offered to them.
- **Saved with a search and counted among the active filters,** as "With people open to precautions".
  An alert from that search includes them too. It is dropped with the space scope when the member is no
  longer in the space (`scopeSearchToSearcher`), and it means nothing outside that directory.
- **On the server:** `include_covid_open` on `get-profiles`, read only with `space: 'covid-conscious'`.
  The space clause becomes "in the space and meets its rule, or shows the tick to members".

## 6. The space

A third entry in `SPACES` (`common/src/spaces.ts`): slug `covid-conscious`, at `/covid-conscious`, named
"Covid-conscious space", `verifiable: false`, `hasPaths: false`. It is modelled on the Vegan space
throughout.

- **Rule:** the profile has the Covid-conscious tick. Checked on the server when the profile is saved and
  when the directory is read; no moderator is involved. "Open to COVID precautions" does not meet it
  (§4.1): the space's pages say every member takes precautions, and that stays true.
- **What the tick says,** wherever the rule is put in words (the form, the onboarding question, the
  rules block of §6.1, the report reason): the member takes precautions "against COVID and other
  airborne illness" (Martin, 2026-12-10). COVID stays first, as what sets these members apart; the rest
  covers those who mask against flu, RSV and whatever comes next. The name stays "covid-conscious".
- **Entry by practice, not by health.** Healthy people who take precautions belong. Neither the Disabled
  nor the Chronically ill tick is asked for.
- **Unticking removes you,** with the warning before saving and the choice a space-only member makes on
  leaving their last space (`spaces.md` §4).
- **Not verifiable.** Nothing proves a precaution. No badge; a public rule backed by reports.
- **Reports:** a reason of its own, "Is not covid-conscious", shown inside the space about a member who
  says they are (the tick as the reader sees it, or membership of the space). Not about someone listed
  there by "Open to COVID precautions" (§5.1): they never said they take precautions. Upheld: removed
  from the space, 3 months before rejoining, profile untouched.
- **Being in the space tells its members that you are covid-conscious,** whatever the tick's audience.
  Nobody is placed in it without choosing.
- **From the landing page:** "Are you covid-conscious?" Yes sets the tick. No leads to the honest screen
  of `spaces.md` §7: this part of Compass is for covid-conscious people, and they are welcome on the rest.
- **Then the Health and accessibility section is asked first,** before the general profile questions,
  as the vegan fields are (`spaces.md` §7, step 2). The questions of §4 lead, under a title of
  their own ("Your precautions"); the Disabled and Chronically ill ticks and the notes follow on the
  same screen. All optional, with a visible "skip for now".
- **Asked once.** Later in the same sign-up the form does not show the section again. When the member
  edits their profile afterwards, it is the ordinary section, below Lifestyle.
- **Cards in the space** carry one line under the headline: the precautions. The member's "why" stands
  in for the bio only when there is no bio.
- **No space for disability or chronic illness, and no merged space.** Requiring both traits shuts out
  healthy covid-conscious people; accepting either admits the majority who take no precautions, who are
  the people a covid-conscious member cannot safely date.

Against the three tests of `spaces.md` §2, as judged today:

| Test             | Covid-conscious | Chronic illness / disability |
| ---------------- | --------------- | ---------------------------- |
| **Requirement**  | Yes             | No for most                  |
| **Belonging**    | Yes             | Partly: too varied           |
| **Self-concept** | Mostly yes      | Split                        |

A caution: a member in several small groups at once (vegan, queer, covid-conscious) can reduce their pool
to nobody by choosing "only my spaces".

**The space opens near empty.** The column is new, so no existing member has the tick and nobody is
moved. Counts stay off the pages below `MIN_SPACE_COUNT_SHOWN`. It fills from the prompt of §4 and from
the outreach of §9.

### 6.1 The landing page: draft wording

**A draft, to review with covid-conscious members before it is live** (§10). The page is the home page's
seven blocks with this space's words ([`page-roles.md`](page-roles.md), "Space pages"), set in
`web/components/home/home-content.ts` like the two others.

| Block                    | What changes for this space                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hero, headline**       | "Find a partner and close friends who still take COVID seriously." The marked words: "still take COVID seriously".                                                                                                                                                                                                                                                   |
| **Hero, lead**           | "Here nobody asks you to take your mask off, or why you still wear one. Members write at length about who they are, their precautions included, and discuss early whether your lives go together. When it doesn't fit, they tell you kindly instead of going quiet."                                                                                                 |
| **Hero, profile**        | A real member of the space, with their consent: "A member of the Covid-conscious space, shown with their permission."                                                                                                                                                                                                                                                |
| **The story**            | First caption: "Everyone you find here takes precautions against COVID." Nora's changing section becomes "Why I'm covid-conscious", and Sam's message answers it. The exchange ends as on the other pages, on a first video call, which is how these members often meet first.                                                                                       |
| **Who you'd be joining** | The space's own numbers, each left out under its floor, so the block opens with the member row alone. "Members of the Covid-conscious space, shown with their permission."                                                                                                                                                                                           |
| **The three fears**      | The shared facts, unchanged. "It will vanish" is the fear this audience has lived, and the existing fact answers it.                                                                                                                                                                                                                                                 |
| **Rules block**          | Below.                                                                                                                                                                                                                                                                                                                                                               |
| **Last line**            | "Nobody here asks when you'll stop masking."                                                                                                                                                                                                                                                                                                                         |
| **Search engines**       | Title: "Find a covid-conscious partner and close friends". Description: "Covid-conscious people write a page about who they are, to find a life partner and close friends. Every member of this space takes precautions against COVID. Free, with no ads." (with the space's average number of words in place of "a page" once it is published; reworded 2026-12-12) |

The rules block, in the place of the list of spaces (`spaces.md` §9.3):

> **How this space stays covid-conscious**
>
> **Only covid-conscious people get in.** Your profile has to say you take precautions against COVID and
> other airborne illness. If you change that, you leave the space.
>
> **Precautions are on the profile.** Members say which ones they take and what they need in a partner,
> so you know before you write.
>
> **Members keep it honest.** We cannot check what anyone does day to day. If someone here takes no
> precautions, any member can report it.
>
> **You decide who can find you.** Meet only covid-conscious people, or stay open to everyone on Compass.

Rules for the wording:

- **Describe the members, not the people outside.** "Who still take COVID seriously" says who is here.
  Nothing about people who "moved on" or "stopped caring".
- **Promise no safety.** Never "safe", "verified" or "covid-safe": nothing is checked, and the page says
  so. It names an entry rule and reports, as the vegan page does.
- **No health claims.** The page does not say what a precaution prevents or what COVID does. Its readers
  know, and Compass is not a medical source.
- **Practice, not illness.** Nothing says or implies that a member is ill or has to be. Disabled and
  Chronically ill are ticks of the profile, for all of Compass, and are not this page's subject.
- **Refresh is not named.** The page describes Compass. That its users have no replacement is said in
  the outreach (§9), by a person, where it can be answered.
- **This register belongs on the space's pages only.** The spaces section of the main home page and
  `/spaces` stay neutral: "A space for covid-conscious people."
- **Spelling:** "COVID" for the illness, "covid-conscious" for the people and "Covid-conscious space"
  for the name.

**Before the page is live it needs real members:** the hero and the member row show members of the space
who consented (`profile_spotlights`), and there are none on the first day. The member who asked for the
space is the first to ask; without at least one, the page is not announced.

## 7. Existing members

- **Nobody is moved by a script:** there is no data to move on.
- **They meet the tick in the profile form,** and the offer to join with it.
- The ticks and the space were announced with release 2.2.0, on 2026-12-13 (§10).

## 8. What changed from the proposal of 2026-12-06

Decided by Martin on 2026-12-10:

- **The space is built now.** The proposal opened it only after a survey brought 100 emails; that bar is
  dropped, and the survey becomes research done alongside (§9).
- **The name is "covid-conscious",** not "covid-cautious".
- **Entry is the tick on the profile, as in the Vegan space,** not a confirmed statement as in Impact.
- **What a member needs in a partner is free text.** The proposal had three choices (already does the
  same, willing to adopt mine, no need) and a candidate dealbreaker in the score. Neither is built.
- **Disabled and Chronically ill are two ticks a member sets about themselves, with a filter each.** The
  proposal had no such tick, and a tick for the other side instead: "open to a partner with a chronic
  illness or disability". That one is not built. Each filter can also be set to "not" (§5), where the
  proposal allowed filtering in only.
- **No pace-of-life fields** (energy, travel, how active a week looks).

## 9. Research and outreach

No longer a gate. The questions still settle the list of precautions and the wording of the landing
page, and the communities are where the space is announced.

| Question                                                                       | Decides                               |
| ------------------------------------------------------------------------------ | ------------------------------------- |
| What are you looking for: life partner, dating, friends, community?            | Whether the space yields partnerships |
| Why do you take precautions (several allowed)? Do you have a chronic illness?  | The overlap of §2                     |
| Where do you live? Would you start long-distance or relocate?                  | Whether a thin group can form couples |
| Age, gender, who you are looking for                                           | Whether the mix allows pairs          |
| What would make you trust that members are cautious? What must a profile show? | The precautions list and the card     |
| Where are you looking since Refresh closed, and what did it get right?         | What to copy                          |

**Where:** r/cc4cc first, then r/COVIDConnections and r/COVID_Cautious_Chat, wherever Refresh users
regrouped, the Facebook group "Still Coviding… Dating Edition", and r/ZeroCovidCommunity with its
moderators' approval. Not r/covidlonghaulers or r/chronicillness, which are support communities. Sizes and
rules of these are not checked.

## 10. Open

- **The wording of the landing page** (§6.1), a draft.
- **How Disabled and Chronically ill read on the profile.** Suggested: plain words at the top of the
  Accessibility card (`ProfileAccessibility`), renamed "Health and accessibility" like the form's
  section, above the notes, and the card is drawn when a tick or the notes are there. Not a row of the
  Details rail, for the reason the card exists: it is not a demographic attribute. **The card sits
  right below Details** (Martin, 2026-12-10), ahead of Interests, where it was the last section of the
  rail, after Links: it is among the first things a covid-conscious reader checks. The profile export
  keeps it after links and online communities.
- **A line on the privacy page** naming the three ticks as health data the member chooses to give.
- **The "My filters" preset.** Suggested: none of the three is part of it.
- ~~Whether to announce the ticks and the space to existing members, and where.~~ Decided by Martin
  on 2026-12-13: the space is ready. It is a highlight of release 2.2.0 (`/news`, Discord, Mastodon,
  the store notes), and members share it online from then on.
- **How many current members would belong.** Not measured.
- **Whether the Refresh founder would point former users to the space.**

## 11. When implementing

- **The six columns** follow [`profile-fields.md`](profile-fields.md): a migration on `profiles`
  (`has_disability`, `has_chronic_illness`, `covid_conscious` boolean; `covid_precautions` text[] with a GIN
  index; `covid_details`, `covid_partner_needs` text), the precaution choices beside the vegan ones in
  `common/src/spaces.ts`, `zod-types.ts`, the form, the seed data and the translations.
- **Visibility:** three fields in `PROFILE_FIELDS`: `disability`, `chronic_illness`, and `covid_conscious`
  holding its four companion columns, all in the `accessibility` section. Each needs a name in
  `useFieldNames`.
- **The form section:** `accessibility` moves to right after `lifestyle` in `PROFILE_SECTIONS`, which is
  the form's order, and its `<Category>` block moves with it in `optional-profile-form.tsx`. The key
  stays; the title gets a new translation key, since fr and de resolve ahead of the English fallback.
  The comment there on Socials coming before Accessibility no longer describes the order: reword it.
- **Sign-up from the space** shows that section as the space's own step
  (`web/components/spaces/space-onboarding.tsx`, `space-fields.tsx`), and hides it later in the form.
- **Filters** per [`filters.md`](filters.md) and steps 5 to 10 of `profile-fields.md`, each a
  yes / no / either dropdown modelled on `smoker-filter.tsx` and its `is_smoker` clause in
  `get-profiles.ts` (§5). The two free texts join `textFields` and the precautions `arrayChoiceFields`
  of the keyword search.
- **Leave `accessibility_notes` free text and unfilterable.** The comment above it says no filter by
  disability exists; reword it to say that the ticks beside it are filterable and the notes are not.
- **The space** follows [`spaces.md`](spaces.md): `SPACE_SLUGS` and `SPACES`, `meetsSpaceRule` and a
  `saysCovidConscious` beside `saysVegan`, the server check on save and on read, the report reason, the
  landing page and onboarding (§7, §9), the wording blocks (§9.2, §9.3), `/stats?space=`, the invite
  link of `/referrals`.
- **Slugs to reserve** against usernames: `covid-conscious`, `covid-cautious`, `covidconscious`.
- **The forum** has one category per space behind a check constraint ([`forum.md`](forum.md)): a
  category for this space is a migration too.
- **Wording** of the landing page is drafted with covid-conscious members, as the vegan one was written
  in a vegan's voice (`spaces.md` §9.2), and checked against [`page-roles.md`](page-roles.md).

## 12. As built, and what is left

Built as §3 to §6.1 describe. Where the code differs from them, or adds to them:

- **The story of the landing page** keeps the made-up people of the other pages. Nora's changing
  section is "Why I'm covid-conscious" (two winters on a respiratory ward), and Sam's message answers
  it (`SAM_MESSAGE_COVID_EN`, held to the first-message rules by `how-it-goes-story.test.ts`).
- **The main home page lists the space only once it holds enough members for its count to be shown**
  (`MIN_SPACE_COUNT_SHOWN`), so the page has no door to a near-empty room. `/spaces` lists it from the
  first day, and the heading there and on the home page reads "Three spaces" once it is shown.
- **One save can join and leave.** `update-profile` takes `space_join` as one slug or a list, joins each
  space whose rule the saved profile meets, and takes a member out of each space whose answer that save
  unticks. The form's offer is `CovidSpaceNotes`, the same component as the diet's.
- **Saved as null, not false:** unticking a tick writes null. The filters read false and null alike.
- **A card in the space** leads with the precautions in their short form; the profile's section and the
  export read the same words (`covidPrecautionShortLabels`).
- **Its own share image** (2026-12-10): a link to `/covid-conscious` previews with the page's
  headline, as the two other spaces do. `OG_SPACE_CARDS['covid-conscious']` points at
  `og-card-covid-conscious-v1.jpg`, the `OgCardCovidConscious` still of media-creator. The line under
  the headline is the page's first caption, "Everyone here takes precautions against COVID."
- **The email to a member a moderator adds** says what happened and does not speak for Martin, unlike
  the two others, which are his own account of why he made the space.
- **French** says "covid-conscient·e"; the space is "Espace Covid-conscient". To check with a member
  who speaks it.

Left to do. None of it held the announcement of 2026-12-13:

- **A real member in the hero and the row** (§6.1): until one consents, the landing page opens on its
  text alone.
- ~~`web/public/sitemap.xml` does not list `/covid-conscious` yet.~~ Listed since the announcement
  (2026-12-13), in `web/scripts/build-sitemap.mjs`, which writes the file at build.
- **The wording** of the page, the precautions and the two translations, read by covid-conscious
  members.
- **A line on the privacy page** about the three ticks (§10).
- **The seed data of the end-to-end tests** (`tests/e2e`) has no member with the new fields.

## Sources

- [Pew, Americans' views on COVID-19 risk (February 2025)](https://www.pewresearch.org/politics/2025/02/12/americans-views-on-covid-19-risk-and-the-countrys-response-to-health-emergencies/)
- [CDC, Disability and Health Data Now](https://www.cdc.gov/disability-and-health/articles-documents/disability-and-health-data-now.html)
- [Refresh Connections](https://www.refreshconnections.com/)
