# Spaces: homes inside Compass, starting with Vegan and Impact

**Status: built on the branch `spaces-and-home`, not merged.** The word is **space**, in the interface and in the code. This doc
supersedes the "how exclusive?" options of [`altruists-only.md`](altruists-only.md): instead of making the
whole of Compass exclusive, it makes exclusive places inside it.

## 1. What a space is

A space is a part of Compass reserved for people who share one identity, with its own landing page, its own
directory and its own onboarding. The first two are:

- **Vegans**, at `/vegan`.
- **Impact**, at `/impact`: people who give their work, their money or their time to others.

A third was added on 2026-12-10: **Covid-conscious**, at `/covid-conscious`, for people who take
precautions against COVID and other airborne illness. It is modelled on the Vegan space throughout (a
rule read from the profile, no badge, a report reason of its own), and everything specific to it is in
[`covid-conscious-space.md`](covid-conscious-space.md). Where this doc says "the Vegan space" about
joining by an answer of the profile, leaving by unticking it, or the rule being checked on every read,
the same holds for it (`RULE_SPACE_SLUGS` in `common/src/spaces.ts`).

**The primary goal is sign-ups.** A vegan who lands on the vegan page should think "this was made for me",
join, and tell vegan friends. A space is first a marketing tool, and second a search scope. Every design
choice below is judged on that.

Three promises a space makes to its members:

1. **Everyone here is one of us.** Entry has a rule, and the rule is enforced.
2. **I decide whether the rest of Compass can find me.** A member who only wants to meet people in the space
   cannot be found in search or written to from outside it. Who may read their profile page stays a separate
   choice, the profile visibility they already have.
3. **It feels like home.** The page talks about what members have in common, not about the filter that got
   them there.

## 2. What may become a space

A space exists only for an identity that passes all three tests:

| Test             | Question                                                                | Vegans | Impact                    | Same age | Wants kids |
| ---------------- | ----------------------------------------------------------------------- | ------ | ------------------------- | -------- | ---------- |
| **Requirement**  | Would a large share of them only date inside the group?                 | Likely | Unknown, to measure (§10) | Yes      | Yes        |
| **Belonging**    | Do two random members expect to get along, because of this trait alone? | Yes    | Yes                       | No       | No         |
| **Self-concept** | Would they name it when asked "who are you?"                            | Yes    | Yes                       | No       | No         |

Wanting kids is a real dealbreaker, but people who want kids have nothing else in common, so it stays a
filter. That is the line between the two tools:

- **Filters and dealbreakers** remove people who cannot work. The result is still heterogeneous.
- **Spaces** gather people who already feel alike. The result is a place.

**A guideline for Martin, not a rule in the code:** create a space only when more than 100 existing
members could belong to it. A space that opens empty breaks promise 3 on the first visit. Nothing enforces
the number.

Each new space splits a small membership further, so the default answer to "should X be a space?" is no.

**Anyone can propose a space,** from the `/spaces` page (§9.1). A proposal names the identity and says how
it passes the three tests above. There is no minimum to propose one; Martin decides,
with the guideline above in mind.

## 3. Membership

- A member can be in **several spaces**, as long as they are eligible for each. A vegan who works at a
  charity can be in both.
- Membership has a **source**: `landing` (registered by the onboarding of a space page), `moved` (existing
  member placed in the space by Martin), `invited` (existing member who accepted the prompt), or `self`
  (joined later from settings).
- A member of at least one space has one setting, **who can find me**:
  - **Only my spaces.** Listed in the directories of their spaces and in no other search or list, and
    reachable only by members of those spaces. Their profile page stays readable by its link, according to
    its visibility (§6).
  - **Everyone on Compass.** Also shown in the general directory. This is the default.
- The setting is **one per member, not one per space**, for the first version. Consequence to accept: a
  space-only member of both spaces is visible to non-vegan members of the Impact space. Someone for whom veganism is a
  requirement can stay out of the Impact space, or filter on diet inside it. Per-space settings can come
  later if members ask.
- **The setting covers every kind of connection.** A space-only member is not findable from outside for
  friendship or collaboration either, not only for dating.
- Leaving a space is always possible, from settings, with immediate effect.
- **A member's spaces are shown on their profile and card,** as a label per space ("Vegan space",
  "Impact space"). The Verified badge, where it applies, sits inside that space's label on the profile
  (so it reads as "verified in this space", not as a check of the person at large) and beside the
  name on a card inside the space. Members of the same space always
  see it. For everyone else it is a profile field like the others, with its own audience in the
  visibility settings ([`profile-visibility.md`](profile-visibility.md)), `member` by default. A member
  who came from a landing page sees only their own spaces named this way, never a list of all spaces.
- **Being in the Vegan space tells its members that you are vegan,** whatever your diet field's own
  audience: the label above, and the space's directory, which lists only vegans. A member who joins
  chooses that. Nobody is therefore placed in it without choosing (by the move of §10 or by a
  moderator) while their diet is kept from members (`connected` or `only_me`); they can join themselves.

## 4. The vegan space

**Rule:** `profiles.diet` contains `vegan` and does not contain `omnivore`. Other values beside `vegan` are
fine: some members tick both vegan and vegetarian, and they belong.

- The check runs on the server whenever the profile is saved and whenever the space directory is read. No
  moderator is involved.
- **Unticking removes you.** When a member of the space edits their diet so the rule fails, the form shows
  what happens before saving: "You will leave the vegan space." If they were space-only and this was their
  last space, they must also pick between "show me to everyone on Compass" and "pause my profile". Never a
  silent change.
- **Every vegan is welcome,** whatever their reason: animals, the environment, health. The reason is
  never a gate. A "why I'm vegan" prompt is offered in the profile form and shown on cards in the space,
  as something members share with each other, not as a test.
- **Not verifiable.** Nothing a member could send proves a diet. A membership card or an activist profile
  shows an affiliation, not what someone eats, and most vegans have neither. So the vegan space is marked
  as not verifiable: there is no Verified badge in it and no way to request one, unlike the Impact space
  (§5.2). What it offers instead is a rule that is public, the same for everyone, and backed by reports.
  The copy calls this the entry rule and never says "verified vegans".
- **Reports.** The report dialog gets a reason, "Is not vegan", shown only inside the space, and only
  about a member who says they are vegan: vegan is ticked in the diet the reporter is shown, or the member
  is in the space (`saysVegan` in `common/src/spaces.ts`). Nobody is reported as not vegan who never said
  they were. A moderator who upholds it removes the member from the space and blocks rejoining for 3
  months; the profile itself is untouched. The member is told that they do not meet the entry criteria of
  the space, and that they can contact Compass at any time if this seems unfair.

## 5. The Impact space

**The name.** The space is called "Impact", not "altruists". Almost nobody says "I'm an altruist" of
themselves, the word awards a moral rank, and it leans towards one community. "Impact" is the word these
members use for their own work. On the page the people are described by what they do ("for people who give
their work, their money or their time to others"), never with a noun. [`altruists-only.md`](altruists-only.md)
keeps its older wording.

### 5.1 Who it is for

From `altruists-only.md` §1: the trait is not a label but a disposition, **compassion acted on, at a real
personal cost, and seen as core to who they are**. A member qualifies when at least one of these has been
true for about a year, or is their current committed path. The fourth path is for people who intend to do a
lot of good and cannot yet: the cost they pay today is the preparation.

| Path          | Qualifies                                                                                                                                                             | Does not qualify alone                           |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Work**      | A job or career chosen for its benefit to others: non-profit, charity, impact research or policy, public-interest work, advocacy.                                     | A helping-sector job taken for ordinary reasons. |
| **Giving**    | A standing commitment to give a meaningful share of income (a 10% pledge is the reference point).                                                                     | Occasional donations.                            |
| **Time**      | Sustained unpaid work: organising a group, regular volunteering of several hours a week, running a project.                                                           | A one-off event or a past gap year.              |
| **Preparing** | Working towards one of the above while unable to do it yet: studying for an impactful career, changing career, building the skills or learning how to have an impact. | An intention with no step taken towards it.      |

- **Nurses, teachers, carers:** the job title neither qualifies nor disqualifies. What counts is that it
  was chosen for others and costs something. They self-assess against the statement below.
- **Effective altruists** qualify through one of the four paths, like everyone else. Following the ideas
  without acting on them is not enough.
- **Students, career changers and people still learning belong.** Not being able to do much good yet
  (no income to give, no impactful job yet) does not exclude anyone. What the Preparing path asks for is a
  step already taken: a course of study chosen for it, applications to impactful roles, a career plan
  being worked on, serious reading or training on how to help. The line is between intending and
  wishing, and the member draws it themselves.
- **Veganism alone does not qualify.** It has its own space, and keeping the two apart keeps each promise
  sharp. A vegan who also meets a path above joins both.
- **Caring about causes** (the `causes` field) is not enough. It marks who to invite, not who qualifies.

**Joining, for now, is self-declared.** The member confirms one statement:

> Helping others is a central part of my life. I act on it through my work, my giving or my time, or I am
> preparing to.

and picks which paths apply. The picked paths are shown on their card in the space. No moderator is
involved. Reports work as in the vegan space, with the reason "Does not belong in this space", the same
message to a removed member and the same 3 months before rejoining.

### 5.2 Verification

Optional, and applied for from the space or from settings. Only a space marked as verifiable offers it:
the Impact space is, the vegan space is not (§4).

**From the space** means from "How this space works" in the directory's header (2026-12-03): under
"Verified means we checked", a member who is not verified has the link "Get verified", which closes the
explanation and opens the request form, the same one as in settings. While a request is waiting the
link gives way to "Verification requested"; a verified member has neither. The same block on the
landing page, read by visitors, carries no link.

A LinkedIn profile checks a job, not a disposition, and donors and volunteers are as central as non-profit
staff. So each path has its own evidence, and the member submits **private evidence** with a line of
context: their LinkedIn profile, another link, or files, at least one of the three.

| Path          | Accepted evidence                                                                                               | Sent as     |
| ------------- | --------------------------------------------------------------------------------------------------------------- | ----------- |
| **Work**      | A LinkedIn profile, an employer's staff page, a personal site.                                                  | Link        |
| **Giving**    | A public pledge listing, or donation receipts for the last year adding up to over 10% of income.                | Link, files |
| **Time**      | A forum or organisation profile, a page naming them as organiser or volunteer.                                  | Link        |
| **Preparing** | Enrolment in a degree, fellowship or career programme aimed at impact, or a public profile describing the plan. | Link        |

- **LinkedIn is the main way a request is checked, and the form pushes for it** (Martin, 2026-12-09).
  So the form asks for it first, in a field of its own ("Your LinkedIn profile", with "The main
  way we verify. If you have a profile, add it, whatever else you send."), filled in from the member's
  own profile when they list LinkedIn there. A request sent without it stops once on "Send without your
  LinkedIn profile?", whose main button goes back to the field ("Add my LinkedIn profile") and whose
  quiet one sends ("Send without it"). It stays optional: a donor or a volunteer may have none,
  and the other evidence of the table stands on its own. The field takes an address on linkedin.com,
  with or without `https://` (`toLinkedinUrl` in `common/src/space-verification.ts`); a LinkedIn address
  pasted into "Another link" is sent as the LinkedIn profile. It is stored apart from the other link
  (`linkedin_url`), shown first in the moderator's queue, and deleted on decision like the rest.
- **Preparing is the hardest path to check,** since an intention leaves less trace than a job. Members
  on it are full members of the space without the badge, and many will stay unverified until they move to
  another path. That is expected, and not a mark against them.
- **Donation receipts.** The member uploads the receipts (or one annual tax statement of gifts) and states
  their income for that year. Receipts do not show income, so the 10% is checked against the stated
  figure; a document showing income is welcome and not required. Everything except the name, the amounts
  and the dates may be blacked out.
- A moderator checks that the evidence is theirs (the name, and the photo for a link, match the profile)
  and supports a path, then approves or declines. A decline comes with a reason and can be re-applied to.
- **Approved members get a "Verified" badge,** shown on their profile for every viewer, and on their card
  inside the space only. The card in the general directory does not carry it. Its
  tooltip says what it means: "Compass checked that this member's work, giving, volunteering or preparation
  matches what they say." It says nothing about character.
- **Privacy.** The LinkedIn profile, the other link, the uploaded files and the stated income are visible to moderators only, never to
  members, never in the API response for the profile. Files go to private storage, not the public media
  bucket. All of it is deleted once the request is decided; only the decision, its date, the path and the
  moderator are kept.
- **Filter.** "Verified only" sits in the filter panel of the space directory, next to the other filters,
  and works like them: it is saved with a search and counted among the active filters.
  It is one switch row under the space's name, below Location, built like "Has photos", with one quiet line
  of explanation under its name;
  not a card at the top beside "Two-way search", which gave it the weight of a mode of the search and
  promoted hiding members who are not verified.
- **Later.** If verified members become the majority, the space can require verification for new members.
  That is a separate decision.

Moderation load: every request is manual and Martin is the only moderator today. An admin queue page
(`web/pages/admin/`) lists pending requests, oldest first. If the queue passes a week's wait, appoint a
second moderator before promoting verification further.

**Verifying without a request.** A moderator can also verify a member directly, from the admin page or
from the member's profile, with no request and no evidence submitted: for someone Martin knows, or whose
profile already shows it.

- The moderator ticks which of the four paths the member fulfils (Work, Giving, Time, Preparing), one or
  several, and may add a private note on what it is based on.
- The ticked paths become the member's verified paths. They are shown on the card in the space, and added
  to any the member picked themselves.
- The result is the same badge as a request-based verification. The record keeps who verified, when, and
  that it was `manual`.
- If the member is not yet in the Impact space, verifying adds them to it with source `moved`, under the
  rules of §10 (notice and email, visibility unchanged).
- A moderator can remove a verification, or change its paths, the same way.

### 5.3 Only verified members can write to me first

A member of the Impact space can ask that **only verified members start a conversation with them**
(2026-12-09). It is their own switch, in the Impact block of the settings ("Only verified members can
write to me first"), off by default. It exists in a space that verifies and nowhere else: in the Vegan
space it would ask for a badge that does not exist.

- **Who it stops.** Whoever writes first and does not hold the Impact space's Verified badge: a member of
  the space without the badge, and a member outside the space, who has no way to the badge without
  joining it. A group conversation that includes the member counts as a first message to them.
- **Who it does not stop.** Verified members; an administrator, as with the rule of §6; and whoever
  already has a conversation with the member, since the rule is for a new conversation only.
- **One way.** The member who asks for it can still write first to whoever they like, verified or not,
  and that person can answer. They do not have to be verified themselves to ask for it.
- **It says nothing about finding.** The member stays in the directories and searches they were in, and
  their profile reads as before. Likes and declared interests are not stopped either: the rule is about
  who may send words.
- **What the sender reads.** The message button is always visible, whoever the reader is: in the
  profile's top bar, in its Connect section and on a directory card. The rule is said once the composer
  is open (Martin, 2026-12-09; the first version took the button away and wrote the rule in its place
  on the profile).
  In the place of the editor: "{name} only takes first messages from verified members of the Impact
  space.", then their own way past it. In the space and not verified: "Once you are verified, you can
  write to {name}." and "Get verified", which opens the request form of §5.2. A request already waiting:
  that it is waiting, and that they can write once it is approved. Outside the space: that verification
  is for members of the Impact space, with a link to its page. A reader the rule does not stop gets
  the editor. The composer of the inbox ("New message") says it after "Create", when the API refuses.
- **Where it is enforced.** `assertVerifiedWhereAsked` (`backend/api/src/helpers/blocks.ts`), called by
  `create-private-user-message-channel` after the lookup of an existing conversation, refuses with 403
  tagged `VERIFIED_SENDERS_ONLY_CODE`. The test is one query, `verifiedSendersOnlyAmong`
  (`backend/shared/src/spaces.ts`): a recipient with the switch on, in a space where the sender has no
  active membership with a verified path. The profile endpoints run the same query to set
  `needs_verification_to_write` on the profile they send, which is what makes the composer draw the
  notice (`web/components/spaces/verified-senders-notice.tsx`) before a word is written.
- **Stored on the membership** (`space_members.verified_senders_only`), not on the profile: it means
  something only while the member is in the space, and goes with the row when they leave. A member a
  moderator removed keeps the row and the value, which is not read until they are back.
- **An installed app from before this change** shows the message button and learns of the rule on
  sending, from the API's sentence in English.

Left open: whether the member who asks should have to be verified first, and whether their profile
should say so to every reader and not only to those it stops.

## 6. Who finds, writes to and sees whom

Three separate questions, with three answers. A member is "open" unless they chose "only my spaces".

| Question                                | Decided by                                                    |
| --------------------------------------- | ------------------------------------------------------------- |
| **Can A find B** (search, directories)? | Spaces: they share a space, or both are open.                 |
| **Can A write to B?**                   | Spaces, the same rule.                                        |
| **Can A see B's profile page?**         | B's profile visibility, as today. Spaces change nothing here. |

So a vegan who only wants to meet vegans can still share their profile link publicly, and a non-vegan
member or a visitor who opens it sees what the profile's visibility allows
([`profile-visibility.md`](profile-visibility.md)). They cannot find that profile by searching, and
cannot write to it.

**Finding and writing** follow one symmetric rule: you can find and write to whoever can find and write to
you.

| Viewer ↓ / Target →            | Target is space-only, shared space | Target is space-only, no shared space | Target is open |
| ------------------------------ | ---------------------------------- | ------------------------------------- | -------------- |
| **Space-only member**          | Finds, can write                   | Neither                               | Neither        |
| **Open member of a space**     | Finds, can write                   | Neither                               | Finds, writes  |
| **Member of no space**         | n/a                                | Neither                               | Finds, writes  |
| **Signed out, search engines** | n/a                                | Not listed                            | As today       |

**Seeing a profile page** by its URL ignores the table: the `public` / `member` setting and the per-field
audiences apply to every viewer, whatever their spaces. This holds both ways, so a space-only member who
is sent a link to an outside profile can read it too.

**On a profile the viewer may read but not write to,** the message button is still there, in the top
bar and in the Connect section (Martin, 2026-12-09), and the composer it opens holds one line in the
place of the editor: "This member is only open to messages from people in their space." The button used
to be replaced by that line on the page itself; it is now always visible to a signed-in reader, and the
gate is said where they try to write, as for a member who takes first messages from verified members
only (§5.3). The other ways to reach someone (likes, circle requests) are refused by the API as before.

The finding and writing checks live in the API, since the browser's Supabase client is anonymous and
anything it can read is public. Surfaces where a space-only member must not appear to someone outside
their spaces:

- the directory and every search, including saved searches and their email alerts. A saved search
  is replayed long after it was saved, so the alert job drops its space scope (and "verified only")
  when its creator is not in that space at the time of the run, the rule `get-profiles` answers 403
  for (`backend/api/src/helpers/search-scope.ts`); a search with nothing else to narrow it is skipped;
- the feed, stats pages, "new members near you" emails, and any "similar members" list;
- the Postgres functions the web client calls directly.

**The referral leaderboard is the exception** (Martin, 2026-12-09): `/leaderboard` ranks and names a
space-only member like anyone else, to every reader, signed in or not. It is credit for the people they
brought, and it gives an outsider nothing the rules above withhold: they still cannot write to that
member, and the profile the row links to still follows its own visibility, so a members-only profile
shows a visitor no photo on the board and no content on the page. Before this the board showed such a
member to nobody but themselves.

Endpoints that must refuse across the line: starting a conversation, likes, circle requests.

Edge rules:

- **Verified senders only.** A member of the Impact space can narrow "can A write to B?" further, to
  verified members, for a first message (§5.3). It is one way and changes nothing about finding.
- **Search engines.** A space-only member who sets their profile to `public` is indexable by search
  engines, as any public profile is today. That is what `public` means, and it is their choice; the
  setting screen says so. Compass's own search and lists never show them outside their spaces.
- **Existing conversations survive.** A member who becomes space-only keeps the threads they already have;
  no new ones can be opened from outside.
- **Blocks, bans and disabled profiles** override everything, as today.

## 7. Joining from a space landing page

The visitor should feel the platform is for them from the first screen to the directory. That comes from
emphasis, not concealment: the space pages never mention the rest of Compass unprompted and their
navigation stays inside the space, but nothing false is said, the question in step 4 is asked plainly, and
the about and FAQ pages describe the whole of Compass. Compass's main claim is transparency, and a member
who later found a hidden general directory would feel misled.

1. **Landing page** (`/vegan`, `/impact`): a variant of the home page written for that group (§9). Its
   sign-up button links to sign-up with the space as a parameter (`/register?space=vegan`), and the value
   is kept through the sign-in redirect until the profile is created.
2. **Sign-up and onboarding name the space and explain it,** so the member can rest assured that Compass
   has a place for them and is not a general app with a vegan-flavoured front page. The space is called by
   its name ("the vegan space") from the first onboarding screen. Early on, one confirming step:
   - Vegan: "Are you vegan?" Yes ticks the diet field. No leads to an honest screen: this part of Compass is
     for vegans, and they are welcome on the rest.
   - Impact: the statement and paths of §5.1.

   **The space fields get their own onboarding step, early and prominent.** Right after the confirmation,
   before the general profile questions, one screen asks the fields of §8.1 under a title of its own
   ("Your veganism": since when, why, activism, how far it goes; for Impact: since when, why, giving).
   They are what the space is about and what the card will show, so they are not left to the lifestyle
   section at the end of the form. All stay optional, with a visible "skip for now".

   **Diet is asked once.** Later in the same sign-up, the lifestyle section of the profile form shows
   neither the diet picker nor the vegan fields again: diet is already set to vegan, and the fields were
   answered in their own step.

   **When they edit their profile later, the diet field is the ordinary one,** with vegan ticked and the
   vegan fields under it. It has to be there: it is their own data, it lets them add another value beside
   vegan, and unticking it is how the rule of §4 lets them leave, with the warning before saving.

3. **The system registers them in the space,** and one onboarding screen tells them so. There is no "join"
   button for them to find. The screen says, in a few lines:
   - **that they are in:** "You're in the vegan space";
   - **who is there:** only vegans, with the real count when it is worth showing;
   - **how it stays that way:** the entry rule, and that members can report someone who does not belong (for
     the Impact space: the statement every member confirmed, and the Verified badge);
   - **that they decide who can find them,** which leads into the next question.

   It describes their space and does not list the others. The same explanation stays reachable afterwards,
   from the header of the space directory.

4. **One question, asked plainly:** "Are you also open to meeting people who are not vegan?" (or "who do
   not live this way"). Two answers: "Yes, show me to everyone on Compass", which is preselected, and "No, only
   vegans". The answer sets "who can find me" and is recorded as data (§10).
5. **Redirect to the space directory.** Members who answered yes get a quiet link there to the full
   directory. Members who answered no see no such link; the setting is in their preferences.
6. **Emails** to members whose source is `landing` use the space's name and link back to the space
   directory.

### 7.1 A space-only member never reaches the general directory

A member who is in one space and chose "only my space" gets that space's directory wherever the general
one would appear, **whatever URL they enter**:

- **The root URL (`/`)** renders or redirects to their space directory. This is the case that matters most:
  it is what they type, bookmark, and what the app opens on.
- **Every other route to the general directory** does the same: the logo, "People", the link in an email, a
  saved search, a shared URL with search parameters, the back button after signing in.
- **A profile URL of someone outside the space** opens according to that profile's visibility, without a
  way to write (§6). It is a single page reached by its link, not a way into the general directory.
- **It is decided on the server,** from the member's spaces and their "who can find me" setting, not by
  hiding a link. The general directory endpoint returns nothing to them even when called directly.
- **It holds from the first signed-in page load,** with no flash of the general directory before a
  redirect.

A space-only member of two spaces lands on the one they joined first, with a switch between the two in the
header. Signed out, the root URL is the general home page for everyone, since the visitor is not known yet;
on a device where a space member has signed in before, it opens their space's landing page instead.

**Since 2026-11-29 the root always holds all the people the member can find,** and the first sentence above
no longer holds for a member of two spaces. Their root is "People": everyone in at least one of their
spaces, which is what the server already returned to them from the general list. A line under the title
says so, "Anyone who is in at least one of your spaces.", with a link to the setting. Each space keeps its
own directory at its own address, reached from the row of scopes (§7.2). Nothing changes on the server, and
nothing for a space-only member of one space: all they can find is that space, so its directory is still
what the root draws.

The signed-out redirect to a remembered space waits until the visitor is known to be signed out. It used to
fire while the sign-in state was still loading, which on some devices sent a signed-in member from `/` to
their space's page.

The only way out is the member's own choice: switching "who can find me" to "everyone on Compass" in
settings brings the general directory back.

The about, FAQ and settings pages remain the ordinary ones.

### 7.2 Navigation, and members who signed up without a space

**Sidebar.** There is no generic "Spaces" item: most members are in no space, and a list of spaces is not
what a member from a landing page should see. A member gets one item per space they are in, named after
it:

| Member                        | Sidebar                                               |
| ----------------------------- | ----------------------------------------------------- |
| In no space, not eligible     | "People" (general directory), as today                |
| In no space, eligible for one | "People", plus "Vegan space" leading to a join screen |
| Open member of a space        | "People" and "Vegan space"                            |
| Space-only member, one space  | "Vegan space" only, in the place of "People"          |
| Space-only member, two spaces | "Vegan space" and "Impact space"                      |

**On the page: a row of scopes.** The sidebar's "People", "Vegan space" and "Impact space" read as three
separate groups, when People already holds the members of the member's spaces, those found only there
included. So the People page and each space's directory carry a row of pills for the other directories
the member can switch to: "Vegan space · Impact space" on the People page, "Everyone · Impact space" in the
Vegan space (`DirectoryScope`, 2026-11-29). The current directory is not in the row, since the title beside
it names it. It lists the member's own
spaces only, has no "Everyone" for a space-only member, and is not shown when there is one scope. It sits
at the right of the directory's title, centred on it; on a phone it wraps under the title. The People page
has a title ("People") only when the row is shown, so the pills are in the same place on every directory.

**Since 2026-12-07 the row holds every scope, the current one filled,** and the two sentences above on
leaving it out no longer hold. With one pill alone at the top right of the People page, a member of the
Vegan space read "Vegan space" as a label saying where they were: it is the same outlined name that sits
under a member's name on a profile. They took the general directory for the space and reported someone in
it. The row is now identical on every directory ("Everyone · Vegan space · Impact space", in that order)
and only the filled pill moves, so it shows where the member is and where they can go. The filled pill is
not a link. On a phone the row stands alone at the left, and the title beside it is kept for screen readers
only, since the top-right corner is where a label sits; from `sm` up the title is shown with the row at its
right, as before. A member found only in one space has no row and keeps the title at every width.

The same report had a second cause: on a phone the profile page had no Back button (it was hidden under
`sm`), so the member left a profile opened from the space by pressing "People", which is the general
directory. The button is now shown at every width (`profile-info.tsx`). On a phone it is an outlined icon
button like the others in the profile's bar, not the bare chevron of wider screens, which was the faintest
thing in the row. The member's name, which fades into that bar on scrolling, is drawn only where the
buttons leave it room for a few letters.

**The space items of the sidebar are switched off for now** (`SPACES_IN_NAVIGATION` in `page-base.tsx`,
2026-11-29): the row above does their job, and the table at the top of this section describes them as they
were and would be again. While they are off, "People" stays lit on the directories of the member's spaces.
One item remains: a member who is in one space and found only inside it has that space where "People"
would be, since it is all of Compass to them. Everyone else has "People", a space-only member of two spaces
included. In the row of scopes that member's root pill reads "People", not "Everyone".

**In the bottom bar of a phone that item reads "Vegans"** (`spaceBarName`, 2026-12-07), not "Vegan space":
an item there is a fifth of the screen wide, and the two words took two lines beside four items of one. It
names the people the item leads to, as "People" does for the general directory. The sidebar keeps "Vegan
space", and the Impact space keeps its name in both. The Covid-conscious space reads "CC" there
(2026-12-19): "Covid-conscious" broke at its hyphen and took two lines too.

**Learning about a space after a general sign-up.** A vegan who joined from the main home page would
otherwise never meet the vegans who are only findable inside the space. They are told at the moments when
it is relevant, in this order of strength:

1. **When they become eligible.** Ticking vegan (without omnivore) in onboarding or in the profile form
   shows, right there: "Compass has a vegan space. Join it?" One tap, visibility unchanged. For the Impact space,
   picking a qualifying cause or kind of work shows the softer "There is a space for people who live this
   way", leading to the statement of §5.1.
2. **With the number they are missing.** In the general directory, an eligible member who has not joined
   sees one line: "38 vegans on Compass only meet other vegans. Join the vegan space to see them." It is
   the honest reason to join, and it appears again in the empty state and when they filter on diet. It
   gives a count and no names, and is not shown when the count is small.
3. **The sidebar item** of the table above.
4. **Settings,** in the "Spaces" section, which always lists the spaces they are eligible for.
5. **The section of the main home page,** before sign-up.

Three more, added 2026-11-29 after a review found that a general sign-up could finish without hearing of a
space, the Impact space above all:

6. **During sign-up itself.** Item 1 used to be switched off there, since there is no account to join
   with. The vegan prompt is now a tick under the diet field ("Join the Vegan space when my profile is
   created", ticked as soon as it is shown, for the member to untick), and the Impact prompt under the causes field opens the statement of §5.1
   in a dialog. The answers travel with the profile (`alsoJoin` of `create-user-and-profile`) and the
   memberships are created with the account, source `invited`, with who can find the member unchanged.
   The profile form does the same while the vegan tick is not saved yet ("Join the Vegan space when I save
   my profile", sent as `space_join` with `update-profile`). It had a "Join" button at that moment, which
   the server could only refuse because it reads the saved profile; the member was then asked again in the
   directory. The button remains for a member whose saved profile already says vegan.
7. **The space label on a profile is a link** to that space's page. Meeting a member is how most people
   come across a space, and the label was plain text.
8. **The welcome email** says in one sentence that the three spaces exist, with a link to `/spaces`. It is
   left out for a member who joined a space while signing up.
9. **A member of a space can invite to it** from `/referrals` (2026-11-29). "Invite to" offers Compass and
   each space they are in; picking a space turns the link into that space's page with their referrer
   (`/vegan?referrer=<username>`), and the QR code and the share button follow. The visitor signs up from
   the space's landing page, so into the space, and is credited to the member like any other referral.
   Under the field, "See the page they will land on" opens that landing page as a visitor gets it
   (`/vegan/home`, `/impact/home`, or `/home` for Compass), which the link itself would not show a member
   (2026-12-03). It is there while the field holds the link we wrote, not once the member has edited it.
   Only the member's own spaces are offered. The field shows the link without `https://` and can be
   edited; a QR code is drawn only while it holds a Compass address (production, dev or a local machine,
   see `compassUrl` in `web/lib/util/compass-url.ts`), so nobody gets a code with the Compass mark that
   opens another site.

Limits: the directory line can be dismissed and does not come back, and there is one email at most.
Joining stays the member's own act; nobody is enrolled by a prompt. The nearest thing to an exception is the
box shown when someone ticks vegan, which is ticked when it appears (Martin, 2026-11-29): it is in front of
them, says what it does, and takes effect only when they create or save the profile.

The same eligibility prompt applies to a member who came from a landing page and later qualifies for the
other space. It names one space that fits them, which is not the same as showing them a list.

## 8. The space directory

The same components as the general directory, scoped to the space, with changes that make it feel like a
place rather than a filtered list:

- **A header that names the place and the people:** the space's name, one line of what members share
- **Cards lead with what the space is about** (§8.1). The headline stays, then a line of the space's own
  fields, then the bio excerpt. Vegan: years vegan and the reasons. Impact: paths and since when. The
  member's own "why" text stands in for the bio only when there is no bio. Verified badge right of their name.
- **Filters that no longer make sense are gone** (diet inside the vegan space), and space-specific ones
  appear in the same filter panel, next to the others: cause area, and "Verified only" in the Impact
  space (§5.2).
- **Space fields in the profile form** (§8.1), asked only to the people they concern.
- **An empty state that is honest:** how many members the space has worldwide, an alert for new members
  nearby, and, for open members only, the people in the general directory who come closest.
- **Same visual system.** A space gets its own words and at most one accent or illustration within
  [`ui-guidelines.md`](ui-guidelines.md), not its own theme.
- **A banner that says the space is growing** (since 2026-12-16), the counterpart of the early-growth
  banner of the People directory, in words about the space alone (`SpaceGrowthText`). Before that a
  space had no such banner, so a member who signed up from a space's page never read it. It says:
  - **when the space opened:** `openedOn` in `SPACES` (`common/src/spaces.ts`), the day of the release
    that brought it. A new space gets its date there;
  - **that it is very new,** for its first 60 days (`NEW_SPACE_DAYS`), and that finding few people
    there is normal. With fewer members than a space shows (`MIN_SPACE_COUNT_SHOWN`), it says "almost
    no one" and gives no count;
  - **its own figures,** read from `stats` with the space (`spaceGrowthFigures` in
    `common/src/stats.ts`): the exact member count, and from day 60 how many joined in the last 30
    days, rounded down to the ten. In the first 30 days everyone in the space joined inside that
    window, the members placed in it on the first day included, so the figure would repeat the
    count;
  - **the same advice:** build a strong profile now and be visible as the space grows.

  It is closed for 7 days at a time, per directory. A member who just signed up reads it first, and
  the search advice ("search with intention") once it is closed; in the People directory the order
  is the reverse.

Beyond the first version:

- **Events per space: the likely follow-up.** Only once we reach a critical mass. Meeting in person among people who share the value is how
  many deep connections start, and it gives a member a reason to return when no new profile is nearby.
  Compass already has events, so this may be as light as tagging an event with a space.
- **Space-specific compatibility questions: a candidate.**

### 8.1 Space fields on the profile

Each space adds a few fields to the profile. They are asked only to the people they concern, are all
optional, show on the profile page, and become filters in the space directory.

**Vegan fields,** shown in the profile form to anyone whose diet passes the rule of §4:

| Field               | Answer                                                                                                          | Why it is asked                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Vegan since**     | A year                                                                                                          | Shown as "vegan for 6 years".                                                     |
| **Why I'm vegan**   | Several of: animal ethics, environment, health, religion or culture. Plus an optional line of text.             | Says what the person values, and predicts how they act when it gets inconvenient. |
| **Activism**        | One of: quietly vegan, involved in the community, full-time advocate.                                           | A real difference in personality, on which people often hold strong preferences.  |
| **How far it goes** | Several of: food, clothing and materials, entertainment using animals, cosmetics and products tested on animals | Whether it stops at the plate or shapes the household.                            |

**Impact fields,** shown to members of the Impact space:

| Field                               | Answer                                                                                            | Why it is asked                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Paths**                           | Several of: work, giving, time, preparing (§5.1). Already picked on joining.                      | What they actually do.                                                            |
| **Since**                           | A year                                                                                            | Shown as "for 4 years".                                                           |
| **Why I take doing good seriously** | Free text: the story behind their compassion, what changed their views, what they gave up for it. | What makes two members recognise each other, and what a first message can answer. |
| **Giving**                          | One of: under 5%, 5 to 10%, over 10% of income.                                                   | Money is shared in a couple, and a pledge is a household decision.                |

Cause areas are not a new field: the existing `causes` field is reused.

**On the profile page** (2026-12-05), the why of each space has a section of its own in the reading
column, right after "About me" and before the photo rows, so a phone reads bio, then these, then
Details. Until then every vegan answer was comma-joined into the grey line under the Diet row, the
member's own words last and in the smallest text. The words are built in
`web/lib/spaces/profile-sections.ts` and shared with the profile export; the page lays them out in
`web/components/profile/space-sections.tsx`.

- **Vegan** is shown when the diet passes the rule of §4 and at least one of reasons, own words
  (`diet_details`), activism or scope is filled. Its heading is first person and carries the duration:
  "Why I've been vegan for 6 years" ("for a year", "Why I went vegan this year", "Why I'm vegan" with no
  year). With no reasons and no own words, it states the duration instead ("Vegan for 6 years", or
  "Being vegan"). Under it: the reasons as one sentence, the member's words at the bio's size (plain text,
  line breaks kept), then two quiet labelled lines, each only when filled: "Applies to" with the ticked
  scope items in one word each ("Food", "Clothing", "Cosmetics", "Entertainment"; the form keeps the long
  labels), and "Activism".
- **The reasons read as one sentence** (2026-12-05), "For the animals, the environment, and my health",
  not a run of labels that each start with "For". `veganReasonsSentence` in `web/lib/spaces/labels.ts`
  puts one fragment per reason ("the animals", "my health", "religion or culture") into a whole-sentence
  template ("For {reasons}"), joined by `Intl.ListFormat` in the reader's language; every English variant
  gets the serial comma. French: "Pour les animaux, l’environnement et des raisons religieuses ou
  culturelles". The profile,
  the export and the Vegan space card read the same sentence; the form's tick boxes and the search
  filter keep "For the animals".
- **Impact** is shown when any of the member's words (`impact_details`), paths, years (`impact_since`) or
  giving (`impact_giving`) is there. Its heading is "Why I take doing good seriously, and how" with the
  words and at least one line below, "Why I take doing good seriously" with the words alone, and "How I do
  good" with the lines alone. Under it: the words, then quiet labelled lines built like the vegan ones,
  each only when filled: "Through" with the paths ("Work · Giving", the words the cards use), "How long"
  ("for 4 years", "since this year") and "Giving" in the first person ("Less than 5% of my income", "5 to
  10% of my income", "More than 10% of my income"; the form keeps its options). The Impact fields have
  no row in the Details rail: before this change they were not on the page at all, only a "Helping
  others" row in the export's details, which is gone too.
- **The Details rail keeps the diet**, and how long only when there is no vegan section (the year
  alone is filled): "Vegan" / "for 6 years" (with another value beside vegan, "Vegan for 6 years").
  With a section the row is "Vegan" alone, since the section's heading says how long.
- **On their own profile** each section has the bio's pencil at its top right, a link to the same
  field of the profile form as the button below.
- **Photos has the same heading as the sections above it** (`SectionHeading`), so every section of the
  column sits the same distance from the one before it (the 56px gap and the heading's 24px) and from
  its own content (20px). It had an `h2` without margins, 24px closer to the section above.
- **Unticking vegan keeps the vegan columns**: the save does not clear them. So the section and the Diet
  row read them only for a diet that passes the rule; another diet shows its quoted `diet_details` alone,
  as before.
- **On their own profile**, a member with a vegan diet and no own words, or in the Impact space with no
  why, gets a quiet button under the section's heading, as the endorsements' empty state ("Add why you're
  vegan", "Add your own words" under a section that has reasons, "Add why you take doing good seriously",
  under the lines when the Impact section has them). It opens `/profile#diet-details` or
  `/profile#impact-details`, which scrolls to the field and focuses it. Not in a "view as" preview.
- **Visibility** needs nothing of its own: the vegan columns share the diet's audience and the Impact ones
  the `impact` field's, and the API sends them blank to a reader (or a preview) they are hidden from. The
  Impact paths come with the membership on the profile (`spaces`), which the API redacts as its own
  field. With nothing left the section is not drawn.

**On the card,** inside the space, the headline stays, a line of the space's own fields comes under it,
and the bio excerpt follows. The member's own words about the space (the vegan "why" text, the Impact
"why") take the excerpt's place only when there is no bio to show (2026-12-06). Before, they replaced
the bio whenever they were set, and a single line such as "It just makes sense!" hid a bio that said
far more about the person; the full text is on the profile, in the space's section (above).

The headline is shown whole on every card, here and in the general directory (2026-12-06; it was cut at
three lines, and sometimes at one). A card aims for six lines of text: the headline takes what it needs,
the space's line counts for one, and the excerpt gets the rest, up to five lines. With fewer than two
lines left the card has no excerpt. The line:

- Vegan: years vegan, and the reasons.
  The years and the reasons sentence are one line joined by a dot, "Vegan for 6 years · For the animals
  and religion or culture" (2026-12-05); it was "Vegan for 6 years, For the animals, Religion or culture".
- Impact: the paths and since when.
  The paths are drawn as marks, one per path: an icon and one word ("Work", "Giving", "Volunteering",
  "Preparing"), then "· for 4 years" (2026-12-03). They were one line of text, "Work" or "Work, time",
  which above the bio read as its heading, and "Time" alone said nothing to a reader who did not know
  the four paths; the time path is therefore "Volunteering" wherever it is read of someone else, and
  stays "Through my time" where the member picks it. No pill outline: the card already ends with its
  keywords as outlined pills. The icons take the text's colour, not the gold. Hovering a path says what
  it means, in the words of the tick box; a tap opens the profile, as anywhere on the card. A member
  with no path picked has no such line, years or not.

Outside the space, in the general directory, the card is the ordinary one with its bio.

## 9. Pages

- **Main home page:** one section listing the spaces, so a vegan or someone working for impact who lands on the general
  page finds their door. It links to `/spaces`, the full list (§9.1). These two are the only places where
  spaces are presented side by side.
- **One landing page per space,** derived from the home page: same structure and components, with the
  hero profile, the example exchange, the numbers and the wording rewritten for the group. Each is a
  static, indexable page with its own title and description (+ OG card and SEO), which also makes it the target for outreach
  links and search. It shows real member counts only where they flatter. Every number on it is over
  the space's own members, the share of first messages answered included (the conversations between
  two members of the space, [`reply-rates.md`](reply-rates.md)). Its "The full breakdown"
  link goes to the numbers of that space, `/stats?space=<slug>`. Everyone it shows is a member of the
  space: the profiles come from the space's own spotlights. The hero's member is drawn at random each
  day and is not shown again in the row, which is drawn among the others (among everyone when fewer than
  four others consent). The words beside its last sign-up button are always a testimonial, never a
  profile again: the highest ranked of those a moderator has set to the space at `/admin/testimonials`
  ("Also shown on"), and the highest ranked of all when none is set to it, in which case the person
  quoted may not be a member of the space.
- **`/stats` per space:** a row of pills (All of Compass, then each space) filters the whole page to
  one space's members (`stats` endpoint, `space` prop). Every count is then over the members: their
  profiles, the day they joined the space (the growth chart), and what they do (prompts and answers
  they wrote, proposals and ballots, conversations between two members of the space). Upcoming events
  stay Compass-wide. The page shows the numbers whatever their size, under the same respondent floor
  per field as the Compass-wide page. Both scopes count the same people: a member is a profile that is
  neither paused (`profiles.disabled`) nor banned (`users.is_banned_from_posting`), and a member of a
  space is one with an active membership who passes its rule. Incomplete profiles and profiles not
  looking for matches count; an account with no profile row does not. Activity totals are what those
  members did. The definition is `MEMBER_SQL` in `backend/api/src/helpers/members.ts` and `membersOf` in
  `backend/api/src/stats.ts`; the milestone post in Discord's #general counts by the same rule. The growth
  chart's second line ("with a complete profile") is the search's own test, `shownInSearchSql`.
- **Reserve the slugs** (`vegan`, `vegans`, `impact`, `spaces`) against usernames, since
  profiles live at `/[username]`.

Both are recorded in phase 6 of [`ui-redesign-plan.md`](ui-redesign-plan.md).

### 9.1 URLs

**Each space has one top-level path,** which is both its landing page and its directory, the way `/` is
both the home page and the general directory today:

| Who opens `/vegan`          | Gets                                             |
| --------------------------- | ------------------------------------------------ |
| Signed out                  | The vegan landing page                           |
| Member of the vegan space   | The vegan directory                              |
| Signed in, not in the space | The landing page, with a join prompt if eligible |

The join prompt stands in the hero, under the lead, where a visitor has "Write your profile" (2026-11-29).
It was a box above the page, which on a phone pushed the photo off the top of the first screen. The Impact
statement opens in a dialog from it.

| Who opens `/`                 | Gets                                                      |
| ----------------------------- | --------------------------------------------------------- |
| Signed out                    | The general home page                                     |
| Member of no space            | The general directory, as today                           |
| Open member of a space        | The general directory, as today                           |
| Space-only member, one space  | Their space directory (§7.1)                              |
| Space-only member, two spaces | "People": everyone in at least one of their spaces (§7.1) |

So an open vegan has two grids, `/` and `/vegan`, and a vegan-only member has one, reached from both.

**`/vegan/home` and `/impact/home` show the landing page to everyone,** signed in or not, member or not, the
way `/home` shows the general home page to a signed-in member. No directory and no join prompt: it is for
seeing what a visitor sees. One link leads to it, "See the page they will land on" under the invite link of
`/referrals` (§7.2, item 9), since a member who opens their own invite link gets the directory. Nothing else
links to it: a member has the rules, the numbers and the people in the directory, and the page's one button
does nothing for them. Its canonical address is the space's own (`/vegan`), so search engines keep one page.

Why top-level and not `/spaces/vegan`: the plural in the URL tells the visitor there are other spaces.

**The list of spaces is a page of its own, `/spaces`**. The section of the main home page (`/#spaces`) shows the same spaces in short and links to it.

The two places have different jobs:

- **Settings manages a member's own spaces,** in a "Spaces" block of the Privacy section: who can find me,
  the spaces they are in with a way to leave each, and the verification request. Everything about their own
  membership is there, so a member who came from a landing page never has to open the list of all spaces to
  change it. It does not offer the spaces they are not in (it did until 2026-11-29, with a join button): an
  "All spaces" link leads to them. A member of no space sees no setting, only a row that says to join a
  space first, with a link to `/spaces`.
- **`/spaces` is for discovering and joining.** Its cards carry the join button, and for a space the
  member is already in, a "Manage" link back to settings. It holds no settings of its own.

The page:

- **A public, indexable page,** opening with what a space is in two lines and the three promises of §1.
- **One card per space:** its name, one line on who it is for, the entry rule in a sentence, the member
  count where it flatters, and a link to its landing page.
- **For a signed-in member, a status on each card:** "You're in", "You can join" with the button, or the
  rule they do not meet.
- **At the bottom, how a space comes to exist** (the tests of §2), and a form to propose one (§2).

It is linked from the home section and from settings, not from the navigation of a member who came from a
landing page.

### 9.2 Wording for the vegan landing page

The page speaks about the reason, not the diet. It should sound like something a vegan would say to another
vegan, so the visitor recognises their own motive in the first screen. Terms and lines to build the copy
from:

- "For people who can't ignore the suffering of animals."
- "Suffering for the sake of someone's taste on the plate."
- "You stopped looking away."
- "Nobody here will ask where you get your protein."
- "Dinner without the debate."

Rules for using them:

- **This register belongs on the vegan pages only:** the landing page, the space onboarding and the space
  directory header. The readers there are vegans, and plain words about animal suffering are what make it
  home.
- **The spaces section of the main home page stays neutral** ("A space for vegans"). Non-vegans read that
  page, and a line about their plate would read as an accusation from Compass itself.
- **Describe the members, not the people outside.** "Who can't ignore the suffering of animals" says who is
  here. The plate line is the strongest and the most pointed, so it is used once, not as a refrain.
- **Lead with the animals, not with nutrition or recipes.** That is the motive most members share and the
  one no general app speaks to. Nothing on the page says or implies that a vegan for other reasons is less
  welcome (§4).
- Final copy follows the rules in [`ui-guidelines.md`](ui-guidelines.md) and is written in English first,
  like the rest of phase 6.

### 9.3 The "how this space stays vegan" block

On a space landing page this block takes the place of the list of spaces (phase 6 layout, block 5). The
exact text, in English, for `/vegan`:

> **How this space stays vegan**
>
> **Only vegans get in.** To be here, your profile has to say you are vegan. If you change that, you leave
> the space.
>
> **Members keep it honest.** We cannot check what anyone eats. If someone here
> is not vegan, any member can report it.
>
> **You decide who can find you.** Meet only vegans, or stay open to everyone on Compass.

And for `/impact`:

> **How this space stays true**
>
> **Everyone here made the same commitment.** To join, each member confirms that helping others is a central part
> of their life, and says how: through their work, their giving, their time, or by preparing to.
>
> **Verified means our moderators checked.** A member with the Verified badge showed us proof, in private. Members without it are welcome too; you can choose to see only verified members.
>
> **Members keep it honest.** If someone does't seem committed to help others, any member can report it.
>
> **You decide who can find you.** Meet only people in this space, or stay open to everyone on Compass.

Notes on the wording:

- It says what is true and no more. "We cannot check what anyone eats" is the honest counterpart of not
  calling vegans "verified" (§4), and on a platform that sells transparency it reads as a strength.
- "Stay open to everyone on Compass" is the one place the page mentions the rest, plainly and without
  describing it (§7).
- The 3 months before a removed member can rejoin is not on the page. It is told to the person concerned.

## 10. Existing members

They know the general directory, so nothing is hidden from them. Martin sorts them into two groups by
hand, per space.

**Obvious ones: moved by Martin.**

- Vegans whose diet already passes the rule of §4 (write migration to move them automatically), and members whose profile plainly shows a path of §5.1
  (their work, a pledge, sustained volunteering, studies or a career change aimed at impact).
- **Except vegans who keep their diet from other members** (`connected` or `only_me`, §3): being in the
  space would tell its members what they chose not to show. The move script leaves them out and lists
  them in its dry run; they are told of the space by the prompts of §7.2 and join themselves.
- They are added to the space with source `moved`, and told in an in-app notice and one email: "You are now
  in the vegan space", what it is, and how to leave in one tap.
- **"Who can find me" stays "everyone on Compass".** Being moved changes nothing about who sees them or
  what they see: they gain the space directory, and keep the general one.
- **Martin picks the paths of a member moved into the Impact space** when adding them (below), so their card in the space
  shows paths from the first day. The notice tells them which were picked, and they can change them.
- **The two move scripts tell members more quietly** (2026-11-30): the notice in the app and a push to
  their browsers and phones, no email. Many members are placed at once, and a push respects the
  member's own choice to turn pushes off. `EMAIL=1` adds the email back. Adding by hand from the admin
  page sends the notice, the email and the push, so the members Martin adds one by one are told at
  least as well as the ones a script moves.
- **The first run of the vegan script reached no phone** (2026-11-30): the members were moved and hold
  their notice, but the script runner had no Firebase app against prod, so every push to a phone
  failed (browser pushes do not go through Firebase and were sent). The runner is fixed, both move
  scripts now stop before moving anyone when Firebase is not ready, and
  `backend/scripts/2026-11-30-push-space-added-notice.ts` sends the push again to the members who
  hold the notice: phones only by default, and not safe to run twice, since nothing records a push.
- **Members whose profile mentions effective altruism are moved by a script too**
  (`backend/scripts/2026-11-30-move-effective-altruists-to-impact-space.ts`), on Martin's decision,
  as the people most likely to be on a path of §5.1. A mention is not a path: the script reads only
  what the member shows to other members, its dry run prints the words around each mention so that
  Martin can leave out who should not be moved, and it adds them with no paths, which they pick
  themselves afterwards. Members who only write "EA" (in capitals, as a word of its own) are moved
  too, on Martin's decision (2026-11-30, reversing the first version, which only listed them): the
  dry run prints them apart, marked "EA only", as the abbreviation has other meanings.

**The tool for it: adding a member to a space by hand.** An admin page, also reachable from a member's
profile, lets a moderator add any member to any space:

- **Impact space:** the moderator ticks which of the four paths apply (work, giving, time, preparing).
  They are stored as the member's paths, exactly as if the member had picked them on joining.
- **Vegan space:** nothing to pick. Existing vegans are moved by the migration above; the page serves for
  later cases. The member's diet must already pass the rule of §4, since the rule is checked on every read
  and would remove them again; the page says so when it does not. Their diet must also be shown to
  members (§3): a member who keeps it narrower is refused with the reason, and has to join themselves.
- **Adding is not verifying.** It gives membership and no badge. Verification stays the separate action of
  §5.2, offered on the same page as a second tick for the Impact space.
- The page also removes a member from a space, and shows the source and date of each membership.
- **Opened from a profile** (`/admin/spaces?user=<username>`, the "Spaces (admin)" link), the page starts
  with that member: one row per space, in it or not, with everything a moderator can do there. Not in the
  space: add. In it: edit paths and verification (Impact), remove for three months, delete the
  membership. Removed: put back (an addition that lifts the block; the form opens with the paths and
  verification the row still holds, and the member is told as for any addition), or delete the
  membership, which lifts the block without putting them back. A verification request of theirs still
  waiting is shown there too. The form stays on that member after a save.
- **Removing tells the member unless the moderator says otherwise.** The dialog that confirms a removal
  has a tick, "Send the notice", on every time it opens. Unticked, the member leaves the space and is
  blocked for three months as usual, and no notice is written; the dialog's sentence says "They are not
  told" instead of "and are told why".
- **Not possible from the page, or at all:** a reason of the moderator's own in the removal notice, a
  block of another length than three months, changing a member's "who can find me" or pausing them on
  removal (a member taken out of their last space is always shown to everyone again), and reading who
  removed someone and when, which is not recorded.
- Every addition sends the notice and email above, and never changes "who can find me".

**Uncertain ones: asked.**

- Likely but not clear cases (qualifying `causes` or interests only, a helping-sector job, vegetarian
  leaning vegan): Martin will DM them.

To measure before launch, from the database:

- members eligible per space, in total and per gender;

To measure after, per space:

- share answering "only my space" at onboarding: this is the "requirement" figure of `altruists-only.md` §5;

## 11. Build order

1. **Membership and the scoped directory:** the table, the vegan rule, the Impact statement, the space
   directory with its header and cards.
2. **Who finds and writes to whom** (§6), with tests on every surface listed there. Nothing is announced
   before this holds, because the landing page promises it.
3. **Landing pages, the `/spaces` page and space onboarding** (§7, §9). Sign-ups start here.
4. **Existing members** (§10): vegans moved by migration, the rest added by Martin, the uncertain ones asked.
5. **Impact verification** (§5.2) and the admin queue.

No count gates the start: both spaces will hold more than 100 members (§2).

Data model sketch, to settle at step 1:

- Spaces are defined in code (`common/src/spaces.ts`): slug, eligibility rule, `verifiable`
  (true for Impact, false for Vegan), copy keys. Two rows do not
  need a table.
- `space_members`: `user_id`, `space`, `source`, `joined_at`, `paths` (Impact, picked by the
  member), `verified_paths`, `verified_at`, `verified_by`, `verified_via` (`request` or `manual`),
  `verification_note`, `removed_until`, `verified_senders_only` (§5.3).
- `space_verification_requests`: `user_id`, `space`, `linkedin_url`, `evidence_url`, `evidence_files`,
  `stated_income`, `note`, `status`, `decided_at`,
  `decided_by`, `reason`. Not readable by the anonymous client. The evidence
  columns are cleared and the files deleted on decision.
- `profiles.discoverable_outside_spaces` boolean, default true.
- The space fields of §8.1 are columns on `profiles`, like `political_details` and the other profile
  fields. Vegan: `vegan_since` (smallint, a year), `vegan_reasons` (text[]), `diet_details` (text),
  `vegan_activism` (text), `vegan_scope` (text[]). Impact: `impact_since` (smallint),
  `impact_details` (text), `impact_giving`
  (text). Reasons:
  - they describe the person, not the membership, so they survive leaving a space and can be filled in by
    a vegan who never joins it;
  - each one is covered by a field in `common/src/profiles/visibility.ts` and gets a per-field audience,
    the profile form, the profile page and the redaction in the API without new machinery (the vegan
    columns join the existing `diet` field and share its audience; the Impact ones form a new
    `impact` field);
  - they can be filtered on and added to the profile search text.

  `space_members` keeps only what is about the membership: source, paths, verification.
