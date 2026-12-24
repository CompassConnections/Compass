---
name: elsewhere-check
description: Weekly upkeep of /elsewhere, the members-only list of other places to meet people. Checks that each listed place still exists and is alive, flags invites about to expire, and suggests new places that meet the listing rules, drawing on the outreach method notes. Reports; changes no file in the repository. Runs weekly as a scheduled task on Martin's computer; run it by hand to check now.
---

# Elsewhere check

Keep the list of `/elsewhere` honest: every place on it should still exist and still be worth sending a
member to. Then suggest places that could be added. This is a report: the list is not edited.

Work from the repository root. Read [`docs/elsewhere.md`](../../../docs/elsewhere.md) first (why the page
exists, what gets a place listed in §3, the upkeep, what is not built in §7), then the list itself,
`ELSEWHERE_PLACES` in `common/src/elsewhere.ts`, with its `TODO(Martin)` notes.

## 1. Check each listed place

Read public pages only. Never sign in, join, post, react or message anyone, and do not use Martin's
browser profile for this.

- **Reddit**: the community's public JSON (`https://www.reddit.com/r/<name>/about.json`, and
  `/new.json?limit=10`) says whether it exists, is private, banned or quarantined, how many members it
  has, and when the last posts were made. Send a descriptive User-Agent; if Reddit refuses the request,
  fall back to opening the page, and say "could not check" if that fails too.
- **Discord**: an invite's public record
  (`https://discord.com/api/v10/invites/<code>?with_counts=true&with_expiration=true`) says whether it is
  valid, when it expires and how many members the server has.
- **Facebook**: a group cannot be read without an account. Say "could not check", and repeat the
  `TODO(Martin)` if the entry still links to Facebook's search.
- **Websites and blogs**: the page answers, and still is what the entry's sentence says it is. For a
  recurring thread (the ACX classifieds), search for the newest one and say if the link points at an older
  one.

For each place, decide: **alive**, **changed** (moved, renamed, replaced by a newer thread, gone private,
now run by a company or charging), **dead** (gone, banned, no post for three months), **expiring** (an
invite that ends within 21 days) or **could not check**. Give the evidence: the status, the member count,
the date of the last post.

A place that is alive but has turned into spam, scams or empty posts no longer meets the rule of §3: say
so, with what you saw.

## 2. Suggest new places

At most five a run, and only ones worth Martin's time.

**The rules a place must meet** are those of `docs/elsewhere.md` §3: run by its own community and not by a
company selling subscriptions or advertising, free to join, and about meeting people who share something
with Compass members. A general dating forum does not qualify.

**Where to look:**

- `martin/outreach/Outreach Methodology.md`, if it exists (a local file, ignored by git): its "Types of
  Channel" list says which shared identities work for Compass, and its "Channels" table names communities
  Martin already knows. A channel there is a place to post about Compass, which is a different thing: it
  becomes a suggestion only if members could meet a partner or a close friend there.
- The categories of the list (vegan, long written profiles, childfree), where a category is thin.
- What `docs/elsewhere.md` §7 says is missing, above all a category for the Covid-conscious space, which
  has no place listed.
- The spaces (`docs/spaces.md`, `docs/covid-conscious-space.md`) and who the members are.

Search the web for candidates, then check each one the same way as a listed place: it exists, it is
active, its rules allow personal introductions, and nothing about it breaks the listing rules. Keep what
you send to outside services generic: community names and search terms, nothing from Martin's notes about
people, members or plans.

**Do not repeat yourself.** `martin/routines/elsewhere-suggested.md` holds every place suggested so far,
with the date. Do not suggest one again unless something about it changed, and add this run's suggestions
to it. Create the file if it is missing.

For each suggestion give what an entry needs, in the list's own style: the name, the link, the platform,
the category (an existing one, or a new one you propose), one short sentence saying what sets the place
apart, then the evidence (members, how recent the posts are) and why it meets the rules.

## 3. What not to do

- Do not edit `common/src/elsewhere.ts`, the translations, the docs or any other file of the repository,
  the `checked` dates included: say in the report which dates could be set to today.
- Do not edit the outreach notes.
- Do not commit, stage, push, create branches or stash.

## 4. When you finish

Save the report as `martin/routines/reports/elsewhere-check-<YYYY-MM-DD>.md` (create the folders if they
are missing; `martin/` is ignored by git) and end with the same report:

- **Act on**: places that are dead, changed or expiring, with the evidence and what to do (remove, replace
  the link, renew the invite);
- **Could not check**, with why;
- **Alive**: a one-line count, and the ids whose `checked` date could be set to today;
- **Suggestions**, best first;
- the `TODO(Martin)` notes still open in the list.
