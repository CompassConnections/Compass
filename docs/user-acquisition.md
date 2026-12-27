# User acquisition: the options

One place for every way Compass can bring in members worth having, and for what it can offer the people who
help. Details stay in the documents that own them; this file gives each option a few lines and a link.
What to say once someone is listening, the arguments for using Compass at all, is in §10.

## 1. The goal

**Valuable sign-ups.** A valuable member:

- has a **complete profile**: at least the 500-character bio needed to write to anyone, and in practice
  the long profile the pitch promises ([`positioning.md`](positioning.md));
- **engages**: writes a first message, answers the ones received, comes back.

**Secondary: revenue.** Compass costs less than $100 a month and donations are its only income
([`money-pages.md`](money-pages.md)). Money matters here for what it buys in growth (outreach, a prize, a
paid post), so the options that bring some are listed too.

**The two sides.** The whole document is one trade:

| What Compass needs from members                               | What Compass can offer in return           |
| ------------------------------------------------------------- | ------------------------------------------ |
| People: an invitation, a post in a group, a profile passed on | A better pool for themselves (§5.1), money |
| Words: a testimonial, a store review, consent to be shown     | Recognition (§5.2)                         |
| Money: a gift                                                 | A voice in decisions (§5.3)                |
| Work: code, translation, moderation, matchmaking              | Visibility (§5.4, §6), money (§5.5, §7)    |

## 2. What every option has to respect

- **Say only what is true here.** A claim another app could print is not an asset: say the number, show the
  page, or name the rule the code enforces ([`positioning.md`](positioning.md)). Numbers are read from
  `/stats` on the day, not remembered. No invented social proof, and a paid post is disclosed as paid.
- **Consent before showing anyone.** Profiles are members-only by default
  ([`profile-visibility.md`](profile-visibility.md)). A profile is shown or linked outside Compass only if
  the member made it public, and named in a post only if they agreed.
- **No spam.** No scraped lists, no bulk mail, no automated DMs. One person writes to one person.

## 3. What a member can do for Compass

Roughly by value, with the asks that cost a member least at the bottom.

| Ask                                                  | State    | Where it lands                                                        |
| ---------------------------------------------------- | -------- | --------------------------------------------------------------------- |
| Invite someone who belongs here                      | live     | `/referrals`: a link, a QR code, a ready message                      |
| Post about Compass in a group they are part of       | live     | Same link; a post by a member convinces, one by us reads as promotion |
| Pass on two or three profiles they found interesting | live     | The share button on a profile, credited like an invitation            |
| Tell us which groups would like Compass              | live     | Asked one to one                                                      |
| Write a testimonial                                  | live     | `/testimonials`, published unedited, can be anonymous                 |
| Agree to be shown on the home page or a space page   | live     | `profile_spotlights`, with consent                                    |
| Rate the app in the store                            | built    | [`app-store-reviews.md`](app-store-reviews.md)                        |
| Give money                                           | live     | `/donate`                                                             |
| Give work: code, translation, moderation, feedback   | live     | `/contribute`, the repository                                         |
| Introduce two members to each other                  | proposed | [`bounties.md`](bounties.md), §7                                      |

## 4. Where new people come from

### 4.1 Members bringing members (live)

The channel that has worked. Members posting in their own circles is what grew the first thousand.

- **The tools:** `/referrals` (the link `?referrer=<username>`, editable, with a QR code and a prefilled
  message, and a version that leads to a space the member belongs to), a notification the moment someone
  joins through it, `/leaderboard`, and `/constellation` (who they brought, and who those people brought).
  The QR code can be downloaded as a PNG ("Download the QR code", about 1800px a side) by a member who
  makes a flyer or a poster: it carries their `?referrer=`, so whoever scans the flyer is credited to
  them. Drawn in `web/lib/util/qr-paint.ts` from the same layout as the code on the page.
  For a member who would not lay one out, `/flyer` ("Make a flyer or a poster", under that button) makes
  the whole sheet: the page's own headline or the question of §10.1, an optional note in their words and
  their name, the code, as a PDF or an image, in the language they choose
  ([`invite-flyers.md`](invite-flyers.md)).
- **The asks made in the product:** a short video of Martin asking to share or to give, shown after a
  member has just felt Compass work ([`share-prompt.md`](share-prompt.md)), and emails that give a member
  the honest number of people near them (`send-city-number-emails`, `send-empty-room-emails`): the reason
  to bring someone, stated as a figure.
- **The asks made by hand:** Martin writes to new and active members one to one. He welcomes them, asks
  what is missing for them, and only then asks for one of the things in §3, starting with the one that
  costs them least. The honest argument is the one members report themselves: the person they are looking
  for is often in the circle of someone they bring.

### 4.2 Communities that share an identity (live, by hand)

The places that convert are those where people already have something in common, not places about dating.
The membership leans secular, plant-based, effective-altruist and rationalist-adjacent, analytical,
long-form writers and readers, open to distance, open source and privacy-minded (`/stats`).

- **Identity forums, not dating forums.** Vegan, EA, rationalist, personality-type, childfree, secular,
  open-source and privacy communities on Reddit, Discord, Facebook and Slack. Generic dating forums ban
  self-promotion and bring people who leave an empty profile.
- **A member of the group posts, where possible.** A moderator's or a member's word carries a credibility
  the founder's post does not.
- **Send people to the page made for them:** `/vegan`, `/impact`, a few public profiles for people who
  already write dating documents, the repository and `/financials` for the open-source crowd.
- **What the post says:** the arguments, the objections and the shape that worked are in §10.
- **Newsletters, podcasts and channels** on relationships, veganism or effective altruism: a mention by a
  host their audience trusts converts far better than an advertisement.

### 4.3 One launch each (idea, mostly not done)

Show HN, Product Hunt, AlternativeTo and the open-source-alternative directories, F-Droid
([`fdroid.md`](fdroid.md)) and IzzyOnDroid ([`apk-distribution.md`](apk-distribution.md)). One-time, but
they keep bringing people through search. Caveat for the technical ones: they skew male, so they are best
paired with a push in a community that does not.

### 4.4 Press (tried)

Belgian, French-language coverage so far (`/press`). The angles that are news: a friendship and
partnership platform with public accounts, no salary and a members' vote. `/press` has a paragraph a
journalist can copy.

### 4.5 People who already publish a dating profile (by hand, small)

Some people publish a long public dating document with an address to write to. Compass is a searchable
directory of exactly that, so a personal note to its author is relevant to them. One person at a time, by
hand, only where the person invites contact, never from a scraped list.

### 4.6 Search and the stores (partly live)

- **Store listings** in three languages ([`app-store-listing.md`](app-store-listing.md)) and the review
  prompt above. Reviews are what the listings lack most.
- **Public profiles** are indexable, but there is no sitemap of them yet (`web/scripts/build-sitemap.mjs`
  explains why). A sitemap of the profiles whose owner chose public is an **idea**.
- **A public comparison of dating platforms** (`/compare`), with our own row read live: an **idea**
  ([`feature-ideas.md`](feature-ideas.md) §4.2). "Which app should I use?" is what people search for.
- **Writing:** `/blog` and `/news`.

### 4.7 Paid reach (tried, did not work, yet)

- **Advertising on X:** $50, no sign-up.
- **Paid posts by small accounts** (ten requests at $15 each, for an honest post disclosed as paid): nobody
  accepted.

Conclusion so far: money spent on strangers' attention does nothing at this size. Money spent on members
who bring people they know (§5.5, §7) is untested.

### 4.8 In person (idea)

Meetups, or a table at an event of one of the communities above. `/events` exists and has had nothing
upcoming, so this starts with one event that happens, not with promoting the page.

Its cheapest form is live since 2026-12-22: a flyer on a café board, a campus wall or a meetup table, made
on `/flyer` as one poster or four handouts to cut ([`invite-flyers.md`](invite-flyers.md)). Nothing is
known yet about what one brings; §4.9 says how it is read.

### 4.9 What is measured, and what is not

Three things are recorded at sign-up:

| What                         | Where                                           | How it gets there                                               |
| ---------------------------- | ----------------------------------------------- | --------------------------------------------------------------- |
| Who invited them             | `profiles.referred_by_user_id`                  | `?referrer=<username>` on the link                              |
| Where they say they heard    | `place_suggestions` (source `signup`)           | The optional question on the name step, read on `/admin/places` |
| Where the link was, and tags | `signup_sources` ([schema](database-schema.md)) | The four `utm_*` tags below and the referring site's host       |

**The third is automatic** (`common/src/signup-source.ts`). The browser reads the tags and the referring
host on the page the visitor lands on and sends them with the sign-up. The first source seen is kept, on the
device (`localStorage`) until the account exists, so someone who comes back another day is still counted.
It is written without asking and is listed on `/privacy`: it holds no identifier and reaches us only if the
visitor signs up. The apps from the stores give no referring site. A link that
carries Facebook's `fbclid` and names no referring page is recorded as coming from `facebook.com`: the
Facebook apps often send no referrer, and the tag says the same thing. Its value, which identifies the
click, is not kept.

**Tag the links we post ourselves:** `https://www.compassmeet.com/impact?utm_source=eaforum`. `utm_source` is
the place (`eaforum`, `lesswrong`, `reddit-vegan`); `utm_campaign` only to tell two posts in the same place
apart. Members' referral links stay as they are: the link says who, and the sign-up question asks where.

**In a place that holds many groups, name the group in `utm_content`:**
`https://www.compassmeet.com/vegan?utm_source=facebook&utm_content=vegan-date`. Facebook, Reddit and Discord
give their domain alone as the referring site, never the group or the post, so the tag is the only way to
know it without asking. `utm_content` is saved since 2026-12-25 (it was dropped before). When it names a
group of `/elsewhere` (its id in `common/src/elsewhere.ts`, with or without the platform in front:
`facebook-vegan-date` or `vegan-date`), the sign-up question opens with that group already picked.

**The question is asked in steps** (`common/src/heard-about.ts`, 2026-12-25). As one line of free text, it got
"Facebook" from most people: a complete answer to "where did you hear about us?", and no help in knowing
which group or post brings members. Now:

1. **The channel**, as a row of pills: a friend, Facebook, Reddit, Discord, Instagram, a search engine or AI, a
   website or newsletter, a flyer, elsewhere.
2. **The place**, worded for the channel ("Which group or page?", "Which subreddit?", "Who told you about
   it?"). Under Facebook, Reddit, Discord and a website, the places of [`/elsewhere`](elsewhere.md) on that
   platform are suggested in a list, followed by "Another one", which opens a field to type it, and "I don't
   remember". A group added to `/elsewhere` is suggested here. A few places where Compass is posted without
   being a place to meet people (r/vegan and Vegan World on Discord, and for the Covid-conscious space
   r/covidlonghaulers, r/ChronicIllness, r/ZeroCovidCommunity, r/LongCovid, r/mecfs and the Facebook group
   So...Are we still COVIDing?) are suggested too, from
   `EXTRA_SUGGESTIONS` in the same file. Someone who signs up from a space sees that space's places first (the
   category `ELSEWHERE_CATEGORY_OF_SPACE` gives it): the covid-conscious groups before the vegan ones
   from the Covid-conscious space. The others follow, and none is removed.
3. **The post**, under Facebook and Reddit, once a group or a subreddit is named: its link or a few words.

Every step is optional and appears only once the one before it is answered, so someone who skips the
question sees one row of pills and nothing more. The three answers are stored apart (`channel`, `place` and
`note` of `place_suggestions`), so they can be counted.

**The channel is preselected when the link already says it** (`guessHeardAbout`): from `utm_source`, else
from the referring site (`facebook.com`, the Reddit app, a search engine or an AI assistant), and `utm_medium=flyer` for a
flyer. The visitor can change it, since the last click is not always where they first heard of Compass. A
preselection they do not touch is not stored as their answer: `signup_sources` holds it already, and it
would record our guess as their word.

Members by channel and group, over 90 days:

```sql
select
  ps.channel,
  ps.place,
  count(*) as members,
  count(ps.note) as said_which_post
from
  place_suggestions ps
where
  ps.source = 'signup'
  and ps.created_time >= now () - interval '90 days'
group by
  1,
  2
order by
  3 desc;
```

**One exception: the flyers of `/flyer`.** Paper has no referring site, and someone who scans a code often
skips the question. So the code of a flyer always carries `utm_medium=flyer`, and `utm_source` when its
maker says where it will hang ("A vegan café in Brussels" becomes `a-vegan-cafe-in-brussels`). The query
that reads them is in [`invite-flyers.md`](invite-flyers.md) §7.

**Reading it.** For one member, an admin opens "…" on their profile and clicks **Private info**: under
"Sign-up source" are who referred them, what they answered (channel, place and post), the referring host
and the four tags
(`get-private-user-admin`). Across members there is no page yet; it is read in SQL. Members by source, with
those who went on to write the 500 characters needed to message anyone:

```sql
select
  coalesce(s.utm_source, s.referring_host, '(none)') as source,
  count(*) as members,
  count(*) filter (
    where
      p.bio_length >= 500
  ) as with_bio
from
  users u
  join profiles p on p.user_id = u.id
  left join signup_sources s on s.user_id = u.id
where
  u.created_time >= now () - interval '90 days'
group by
  1
order by
  2 desc;
```

How many members each month's joiners brought within 90 days of joining (the last three months read low,
their window being still open):

```sql
select
  date_trunc('month', u.created_time)::date as joined,
  count(distinct u.id) as members,
  count(r.user_id) as brought,
  count(r.user_id) filter (where r.bio_length >= 500) as brought_with_bio,
  round(count(r.user_id) filter (where r.bio_length >= 500)::numeric / count(distinct u.id), 2) as rate
from users u
left join (
  select rp.user_id, rp.referred_by_user_id, rp.bio_length, ru.created_time
  from profiles rp
  join users ru on ru.id = rp.user_id
) r on r.referred_by_user_id = u.id
  and r.created_time < u.created_time + interval '90 days'
group by 1
order by 1;
```

A rate above one is not the bar: at 0.3, every member from a post or the press becomes about 1.4 members
(1 / (1 − 0.3)). It undercounts, since someone told by a friend who types the address has no referrer.

**Not measured yet:** the sources next to "had a first conversation" and "got a reply", and a page that
shows the totals without SQL.

## 5. What Compass can offer in return

The list to draw from when designing any ask. Most of it is live and costs nothing.

### 5.1 A better pool for themselves

The only reward that needs no design, and the one to say first.

| Incentive                                                                   | State | Note                                                               |
| --------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------ |
| "Your person may be in the circle you bring"                                | live  | Said in the ask; members report it happening                       |
| The number of members near them, and what one more changes                  | live  | The city-number email                                              |
| A saved search that emails them the day someone who fits joins              | live  | The honest answer to "nobody near me yet"                          |
| A city or a space filling up in front of them, with a count and a threshold | idea  | [`feature-ideas.md`](feature-ideas.md) §4.1, without the gate      |
| An invitation that carries a note, "why I thought of you"                   | idea  | [`reputation.md`](reputation.md): a gift to the invited person too |

### 5.2 Recognition

| Incentive                                                                    | State    | Note                                                                          |
| ---------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| A notification when someone joins through their link                         | live     |                                                                               |
| Their constellation, and their place on the leaderboard                      | live     | `/constellation`, `/leaderboard`                                              |
| A personal thank-you from Martin                                             | live     | By hand, with who came and what they did                                      |
| The heart on their profile and their name on the supporter list              | live     | For a gift in the past year; one switch to hide both                          |
| Being shown on the home page or a space page                                 | live     | Offered to members with a complete, public profile                            |
| A score that counts the people who are here because of them, at every remove | proposed | [`reputation.md`](reputation.md), "Ranking"                                   |
| Badges by level on the profile and its card                                  | proposed | [`reputation.md`](reputation.md); a badge is also a trust signal for a reader |

### 5.3 A voice

| Incentive                                           | State    | Note                                                                                     |
| --------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| Voting membership for 5 hours of work or $20 a year | ended    | Removed from [`/constitution`](../web/public/md/constitution.md) on 2026-12-26           |
| Voting rights or proposal rights tied to inviting   | proposed | [`reputation.md`](reputation.md). Against the constitution, Article III (equal standing) |

### 5.4 Visibility

| Incentive                                           | State | Note                             |
| --------------------------------------------------- | ----- | -------------------------------- |
| A priority place in the search results for a period | idea  | §6. **Needs a vote**             |
| A filter for "people others vouch for"              | idea  | [`reputation.md`](reputation.md) |

### 5.5 Money

| Incentive                                              | State    | Note                                                 |
| ------------------------------------------------------ | -------- | ---------------------------------------------------- |
| A small reward for each new member who stays           | proposed | Paid by the bounty fund, §7. **Needs a vote**        |
| A payout for an introduction both people accept        | proposed | §7. **Needs a vote**                                 |
| A prize for the member who brought the most in a month | idea     | Cheap to try by hand; counts completed profiles only |

## 6. Idea: a priority place in the grid

**State: idea, nothing decided or built.** A member who has helped Compass is shown ahead of the others in
search results for a while. What they gave is either **people** (referrals) or **money** (a gift).

Not to be confused with `profile_spotlights`, the members shown on the home page with their consent: that
is a different thing with the same word, so this one needs another name in the code ("priority" here).

**Why it could work.** It is the one reward that grows in value with Compass: being seen first matters
more as the grid gets longer. It pays the people who bring members in the currency they came for.

**What it runs into.**

- **A published promise.** "A donation buys no advantage whatsoever (not visibility…)" is on `/values`
  today. A priority place for a gift is exactly that. The referral version is not a purchase, but it is
  still an advantage in visibility, and "you search, nothing is fed to you" is one of the three things
  only Compass can say. Either version **needs a vote**, and the money version needs `/values`, `/faq` and
  the "free, no paid tier" line rewritten wherever they appear.
- **The gender balance.** On every dating app, paid visibility ends as men paying to be seen by women.
  With three men for one woman here, the first people to take a priority place would be men, and a woman's
  results would open on promoted profiles. That is the experience Compass was built against.
- **It is worth little today.** With about a thousand members, a search with a few filters returns a page
  or two. Everyone in it is already seen.
- **Farming.** A reward for referrals invites fake or empty accounts. Only a referred member who completed
  a profile and was still active some weeks later should count.
- **A gift that buys something is a sale.** Donations go to the founder personally today, without a
  receipt ([`money-pages.md`](money-pages.md)). Money against a service may be income, with VAT, and is a
  question for an accountant before anything is built ([`asbl.md`](asbl.md)).

**Ways to build it, from the least to the most in conflict with the promises:**

1. **A sort the reader chooses.** "Members who brought others first", next to the existing sorts (newest,
   compatibility, last online). Nothing is imposed on anyone, so no promise is touched.
2. **A labelled row above the results, earned by referrals only.** One or two profiles at most, drawn in
   turn from those who match the reader's own filters, marked with the reason ("brought 3 members"). Never
   someone the filters would exclude, and never a change to the compatibility score.
3. **The same row, also open to supporters.** The heart badge already exists; this turns it into an
   advantage. Needs the vote and the rewrite above.
4. **A place that is sold** at a price. The furthest from what Compass says it is.

**If it is tried:** option 1 or 2, after a vote, with a complete profile and recent activity as a
condition, a fixed duration, and criteria to stop set in advance (members who write to a prioritised
profile reply less, or more members name it as a reason to distrust the results than new members came
through it).

**Where it would live in the code.** The grid orders by `created_time` by default, or by compatibility or
last online (`backend/api/src/get-profiles.ts`). The same query already reads each member's gifts of the
past year for the heart badge (`donor_past_year_cents`), and referral counts come from the constellation
(`common/src/referrals.ts`).

## 7. Proposal: bounties

**State: proposed, in full in [`bounties.md`](bounties.md). Nothing is built.**

A member may post a **bounty**: a reward for whoever introduces them to someone they turn out to want to
meet. Nothing is paid unless both people accept the introduction. The bounty is split between the
matchmaker, the member who brought the dater to Compass, and a fund that pays a small reward for every new
member. Compass keeps nothing, and everything free today stays free.

- **Why it belongs in this file:** it gives the people who know many single people a reason to bring them,
  which is the acquisition problem stated in one sentence.
- **What it pays for:** finding someone the search would not have surfaced. An introduction of a member the
  dater would have found anyway earns little or nothing.
- **The path:** a survey and a vote of all members first; then a trial in a play currency with no cash
  value; real money only for a cohort that opts in, with criteria to stop set in advance.

## 8. Revenue options

Secondary to §1, and listed because growth needs a budget.

| Option                                                            | State    | Note                                                           |
| ----------------------------------------------------------------- | -------- | -------------------------------------------------------------- |
| Donations                                                         | live     | `/donate`. Asked in the share video, on `/contribute`, by hand |
| Supporting membership, $20 a year for a vote                      | ended    | Removed from the constitution on 2026-12-26                    |
| A named goal ("$150 pays a month of X")                           | idea     | A gift that funds one visible thing is easier to ask for       |
| Grants, and tax receipts once Compass is a registered association | idea     | [`asbl.md`](asbl.md)                                           |
| A priority place for supporters                                   | idea     | §6, option 3. **Needs a vote**                                 |
| Bounties                                                          | proposed | §7. Brings members, not income: Compass keeps none of it       |
| Advertising, subscriptions, a paid tier, selling data             | no       | Ruled out by `/values`. The reason is §10.1                    |

## 9. What has been tried

| What                                         | Result                                                                                   |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Members posting on X and in their own groups | The main source of members so far                                                        |
| A post in a vegan dating community           | Converted; the Vegan space now gives such a post its own page ([`spaces.md`](spaces.md)) |
| One-to-one messages from Martin to members   | Ongoing; produces referrals, testimonials and feedback                                   |
| Press in Belgium                             | Five pieces; helps with French speakers and with journalists                             |
| $50 of advertising on X                      | No sign-up                                                                               |
| Ten paid-post requests to small accounts     | None accepted; the bounty idea came out of the replies                                   |

Add a line here when something is tried, with the number of completed profiles it brought.

## 10. Why someone should use Compass

The arguments to give when the question is "why this one, and not the apps I already have?". They come from
two places: what Martin tells a member who offers to post, and what members wrote in their own posts. The
quotes below are from two public Reddit posts by members, in
[r/VeganDating](https://www.reddit.com/r/VeganDating/comments/1ycxf9r/vegan_beans_the_universe_finally_stopped_trolling/)
(30 sign-ups) and
[r/covidlonghaulers](https://www.reddit.com/r/covidlonghaulers/comments/1ydv52e/rip_refresh_connections_now_what_what_is_our_next/).
§2 applies to every line: a claim is worth making when a page, a number or a rule in the code backs it.

### 10.1 The argument to repeat: incentives

**It is all about incentives.** What an app is paid for rules every decision under the hood, by design:
what is shown first, what sits behind a paywall, what a notification says, which change to the product is
kept. Each is judged on the number the company earns from.

**Few people see it, which is why it has to be repeated.** A reader who has spent a year on the apps blames
themselves ("it felt like the problem was me") or bad luck. The post is there to show them the mechanism.

> When do the dating apps earn money: when you find someone, or while you're still looking?

**The rule:** a company serves its users only as far as the thing it sells is the thing they came for. The
further what brings in the money is from the user's goal, the more the app earns from the user not reaching
it.

- **Advertising and subscriptions are far from the goal.** They pay for every month a member stays, and a
  member who finds a partner leaves. So what they reward is time spent in the app and near-misses: close
  enough to keep someone excited and hopeful, not close enough to start a relationship and go.
- **Two models escape this.**
  1. **Being paid for the result itself**, such as a bounty for a marriage. The interests match, but it is
     hard to implement. Some companies like keeper.ai are doing it.
  2. **A non-profit with no advertising and no subscription.** That is Compass. TODO: clarify what would make it impossible for Compass to add profit-making mechanisms misaligned with user goals. Maybe a rule in the non-profit mission to not do so, including ads and subscriptions.
- **Anything else burns people's time, money and mental health.**
- **Compass is under the same rule, by design too.** Donations are the only income, a gift buys nothing,
  nobody is paid, and members vote. Nothing is earned from a member who stays, so nothing in the product is
  built to make them stay.

How to use it:

- **Repeat it, in every post.** It is the one argument under all the others: free filters, no feed and long
  profiles are what a platform builds when nothing is earned by keeping members single.
- **Say it about the model, not about a named app.** What a way of earning money rewards can be reasoned
  from the model itself. What a given company does inside its product we cannot show.
- **Show our side of it.** `/financials` lists every expense and every gift, donations are the only income,
  nobody draws a salary, `/values` rules out advertising and paid tiers, and the code is public, the
  compatibility score included.
- **Bounties (§7) are the first model**, proposed in a form where Compass keeps nothing.

How to explain it to the public:

- **Skip the word.** "Incentive" sounds like economics. Give a question to ask of any app: when does it earn
  money, when I find someone, or while I am still looking?
- **Start from a case they already believe:** the salesperson on commission who recommends the dearer
  model, the gym that earns most from members who never come. Then: an app paid by the month is paid for
  the months you are single.
- **Nobody has to be a villain.** No one decides to keep members single. A change is tried, kept if revenue
  goes up, and that is repeated for years.
- **It takes the blame off the reader:** it is not you, and it is not bad luck.
- **"My friend met her husband on an app."** An app has to work sometimes, or nobody would sign up. What it
  is paid for is just enough hope.

Members say the same thing in fewer words:

- "What are the chances the app even shows me a good match when it makes money keeping me there instead?"
- "No 'people who actually match you' getting hidden behind a subscription while you swipe into a void."
- "After months of apps that felt like a slot machine."
- "I don't feel like I'm the product."

### 10.2 What was missing elsewhere, and what members found here

| Missing in other apps                                 | Here                                                                                              | In a member's words                                                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| A tag says little: "vegan" is one checkbox            | Free text. A member says what they want in a vegan partner, and what the word means for them      | "A tag can't tell me if someone would still cook meat for their family or if they want a nomadic lifestyle or even where they want to settle" |
| Bios that say almost nothing, so months of chat first | Profiles of a page or two, with prompts to start from. You know who someone is before writing     | "Most bios barely say anything […] Chatting for years just to single one out? No thanks"                                                      |
| The feeling of asking for too much                    | Saying exactly what has to match is what every profile does                                       | "It's not too much to want someone who shares my actual values"                                                                               |
| Filters and likely matches behind a paywall           | Every filter is free, and there is nothing to buy                                                 | "An abundance of filters all freely available without paywalls"                                                                               |
| Swiping, "online now" pressure, junk profiles         | Search and read. Effort comes before anything comes back, which is why the people here are trying | "Everyone there was genuinely trying"; "a refreshing relative absence of the spam and junk profiles"                                          |
| No say in what the app becomes                        | Members propose features and vote.                                                                | "I can even suggest features and vote on them"; "the developer seems very receptive to feedback"                                              |
| Dating only                                           | Close friends too, so a partnered person has a reason to join                                     | "Even if you're happily partnered, it's worth a look"                                                                                         |

The first row is the one to lead with in a group built on an identity: everyone there has already met the
tag that told them nothing. The space in the sixth row is [`covid-conscious-space.md`](covid-conscious-space.md).

### 10.3 The objections, answered before anyone raises them

| Objection                            | Answer                                                                                                                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Just pay, the apps filter by diet"  | A filter gives the tag, not the reasons, the life wanted or the place (first row above)                                                                                                      |
| "Another profile to fill in"         | Keep the reluctance, every reader has it. Then: that is the design. Prompts guide the bio, it can be dictated, and the effort is what keeps empty profiles out                               |
| "Too good to be true"                | Say it first ("I know how that sounds"), then the accounts: `/financials`, donations only, nobody paid                                                                                       |
| "There is nobody near me"            | Say it first, with the number read from `/stats` that day. Many members are open to distance, a saved search emails the day someone fits, and a few joiners from one group make a local pool |
| "I don't want my profile on the web" | A profile can be members-only ([`profile-visibility.md`](profile-visibility.md))                                                                                                             |
| "Has it worked for you?"             | Only what happened. "Before, there was no hope. Now there's hope" is true and convinces; an invented match is neither                                                                        |

### 10.4 How a member makes the case

- **From their own experience:** what was missing in the other apps, and what was refreshing here. A list
  of features is our job on the site; a member's story is what a group reads to the end.
- **The story first, Compass halfway.** In the post that brought 30 sign-ups, the first half is only the
  author's dating life, so the reader has recognised themselves before the link appears. The founder's own
  post of facts for r/vegan was removed by moderation.
- **Concrete details of their own.** Nobody remembers "the apps are tiring". Another member's jokes are not
  reused: the same lines in a second post look coordinated.
- **The argument of §10.1 once, in their words.**
- **The limit, stated:** a small pool, and effort before anything comes back.
- **End on "us":** "We've all been complaining for years […] Let's actually use it this time" asks a group to act together,
  which is what a small local pool needs.
- **The link made for the group** (§4.2), and two or three public profiles whose owners agreed (§2).
