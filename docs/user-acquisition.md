# User acquisition: the options

One place for every way Compass can bring in members worth having, and for what it can offer the people who
help. Details stay in the documents that own them; this file gives each option a few lines and a link.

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

### 4.9 What is measured, and what is not

Three things are recorded at sign-up:

| What                         | Where                                           | How it gets there                                                        |
| ---------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| Who invited them             | `profiles.referred_by_user_id`                  | `?referrer=<username>` on the link                                       |
| Where they say they heard    | `place_suggestions` (source `signup`)           | The optional question on the name step, read on `/admin/places`          |
| Where the link was, and tags | `signup_sources` ([schema](database-schema.md)) | `utm_source`, `utm_medium`, `utm_campaign` and the referring site's host |

**The third is automatic** (`common/src/signup-source.ts`). The browser reads the tags and the referring
host on the page the visitor lands on and sends them with the sign-up. The first source seen is kept, on the
device (`localStorage`) until the account exists, so someone who comes back another day is still counted.
It is written without asking and is listed on `/privacy`: it holds no identifier and reaches us only if the
visitor signs up. The apps from the stores give no referring site.

**Tag the links we post ourselves:** `https://www.compassmeet.com/impact?utm_source=eaforum`. `utm_source` is
the place (`eaforum`, `lesswrong`, `reddit-vegan`); `utm_campaign` only to tell two posts in the same place
apart. Members' referral links stay as they are: the link says who, and the sign-up question asks where.

**Reading it.** For one member, an admin opens "…" on their profile and clicks **Private info**: under
"Sign-up source" are who referred them, what they answered, the referring host and the three tags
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
| Voting membership for 5 hours of work or $20 a year | live     | [`/constitution`](../web/public/md/constitution.md), Article II. Outreach counts as work |
| Voting rights or proposal rights tied to inviting   | proposed | [`reputation.md`](reputation.md). Changes the constitution, so **needs a vote**          |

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
| Supporting membership, $20 a year for a vote                      | live     | The constitution. Hardly promoted today                        |
| A named goal ("$150 pays a month of X")                           | idea     | A gift that funds one visible thing is easier to ask for       |
| Grants, and tax receipts once Compass is a registered association | idea     | [`asbl.md`](asbl.md)                                           |
| A priority place for supporters                                   | idea     | §6, option 3. **Needs a vote**                                 |
| Bounties                                                          | proposed | §7. Brings members, not income: Compass keeps none of it       |
| Advertising, subscriptions, a paid tier, selling data             | no       | Ruled out by `/values`                                         |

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
