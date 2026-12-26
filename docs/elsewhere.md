# Elsewhere: other places to meet people

`/elsewhere` lists a few communities outside Compass where a member could find a partner or a close
friend: subreddits, Discord servers, Facebook groups, a directory of date-me docs. Built 2026-12-13.

## 1. Why it exists

Compass is still small, so a search often finds few people or none. Until now the member was offered two
ways out, both about Compass: loosen the search, or be told when someone joins. The page adds a third that
helps them today.

It can exist because nothing is earned from a member who stays
([`user-acquisition.md`](user-acquisition.md) §10). A platform that sends its members elsewhere is a claim
a subscription app cannot copy.

It is **a help first, and an ask second**. The list comes before anything Compass wants, and no row asks
for anything. Under the list, once, the page invites a member who likes Compass to say so in these groups
(§5).

## 2. Who sees it, and from where

- **Members only.** A signed-out visitor is sent to sign in and the list is not rendered. On a public page
  "look elsewhere" would be the first sentence a visitor reads about a platform they have not tried, and it
  works against the space pages, whose role is to make the visitor feel the platform is for them
  ([`page-roles.md`](page-roles.md)). The page is `noindex` and out of the sitemap.
- **Reached from a thin search, not from the navigation** (`ElsewhereLine`, in `profile-grid.tsx`): the last
  line of the empty state, and of the end-of-results block when the search found fewer than ten people
  (`FEW_RESULTS`). It comes after the filters to drop and the alert, which may still find someone on Compass.
- **In a space, the line leads to that space's category** (`elsewhereHref`): `/elsewhere#vegan` from the
  Vegan space, `/elsewhere#long-profiles` from the Impact space, `/elsewhere#covid-conscious` from the
  Covid-conscious space. A space with no category would show no line.

## 3. The list

Typed by hand in [`common/src/elsewhere.ts`](../common/src/elsewhere.ts) (`ELSEWHERE_PLACES`), one entry per
place: name, link, platform, category, one short sentence, and the day it was last checked. The sentence is
the English fallback of the key `elsewhere.place.<id>`.

Categories: **Vegan**, **Long written profiles** (date-me docs and the ACX classifieds, both from the
rationalist and effective altruist communities), **Childfree** and **Covid-conscious** (the Facebook group
Still Coviding, Dating Edition, added 2026-12-24, and r/cc4cc, added 2026-12-26).

**The list has a second reader: the sign-up question.** "Where did you hear about Compass?" suggests the
places of this list on the platform the new member tapped (`heardAboutSuggestions` in
`common/src/heard-about.ts`; [`user-acquisition.md`](user-acquisition.md) §4.9). Only the name is shown
there, so a place added here needs nothing more to be suggested. When the new member signs up from a space,
the places of that space's category come first in the list.

**What gets a place listed:**

- it is run by its own community, not by a company selling subscriptions or advertising (listing one would
  contradict §1);
- it is free to join;
- it is about meeting people who share something with our members. General dating forums are left out:
  the same scams and empty posts as anywhere.
- it is made for meeting someone. A general community, where people talk about a subject and meeting is
  a side effect, is not listed: Martin took Vegan World (Discord) and So...Are we still COVIDing? (Facebook) off the list on 2026-12-26.
  Both are still suggested by the sign-up question (`EXTRA_SUGGESTIONS` in `common/src/heard-about.ts`).

**Listing is not vouching.** Compass does not moderate these places, and the page says so once, above the
list, with a link to `/safety`.

**Upkeep.** Links rot: a Discord invite expires, a group dies or turns sour, the ACX thread is replaced by a
new one a few times a year. One entry carries a `TODO(Martin)` in the file: the invite of Vegan Dating Lounge
expires on 2027-01-08. A Facebook group cannot be read without an account, so the weekly check cannot tell
whether one is still active: someone has to open it.

## 4. A member's own profile

At the top of the page, under the caution, one note says that a member who introduces themselves in one of
these places can post the link to their Compass profile instead of writing a new presentation, **where links
are allowed**: it reads better than a long post, and it stays up to date where a pasted copy does not. Then:

- if their profile is **public**, the page offers its link to copy;
- if it is **members-only**, it says the link would show the sign-in page to the people who open it, and
  points to the profile form. It does not push: public or not is the member's choice
  ([`profile-visibility.md`](profile-visibility.md)).

The note was first under the Date Me Directory alone, the one place that takes such a link by design; Martin
moved it to the top and made it general the same day.

The link is bare, without `?referrer=`. Who signed up from that place is recorded anyway, by the referring
site (`signup_sources`, [`user-acquisition.md`](user-acquisition.md) §4.9).

## 5. The ask: share your experience there

Added the same day, at Martin's request. After the categories, one section invites the member to write about
Compass in these groups, **where the moderators allow it**:

- **Their own experience, then a question to the group**: what was missing in the other apps, what they
  found on Compass, what is still lacking, and what the group thinks. This is the shape
  [`user-acquisition.md`](user-acquisition.md) §10.4 describes, and a post by a member of the group
  convinces where one by us reads as promotion (§4.2 there).
- **The condition is in the sentence, and a second one repeats it**: read the rules or ask a moderator
  first, and post once. A link dropped against a group's rules gets the member banned and Compass marked as
  spam.
- **The button leads to `/referrals`**, where the member's invitation link is, so whoever joins is credited to
  them.

It is said once, under the list, not on each row: the page is still about where the member can meet someone.

## 6. What is measured

Three events: `elsewhere line click` (with the space, or `general`), `elsewhere place click` (with the
place's id) and `elsewhere share click` (the button to the invitation link). They say whether members use the
page, which places they open, and whether the ask is taken up. Sign-ups from a post are read as any other:
the referrer on the link, and the referring site (`signup_sources`).

## 7. Not built

- **A form to suggest a place.** The page ends with a link to `/contact`. The form on `/referrals` asks a
  different question (where Compass could be posted) and stays as it is.
- **The line in the empty-room and city-number emails.**
- **Places by location** (a city's vegan group), which would need the member's location and far more upkeep.
