---
name: pages-check
description: Weekly check that the public pages (home, about, how-it-works, the space pages, FAQ, help and the other info pages) still agree with each other and with the facts and roles in docs/page-roles.md. Reports contradictions, figures typed where a constant exists, and content that belongs on another page. Changes no file. Runs weekly as a scheduled task on Martin's computer; run it by hand to check now.
---

# Public pages check

Check that the public pages still say the same things, and that each still does its own job. This is a
report: no page, translation or doc is edited.

Work from the repository root. Read [`docs/page-roles.md`](../../../docs/page-roles.md) first, all of it:
the role of each page and what it must not hold, the table "Facts that several pages state", "Choosing
which numbers a page shows" and "Reviewing one of these pages". It is the reference for everything below.

## 1. The facts

Go through the table "Facts that several pages state" row by row. For each fact:

1. Find every place the row names, and search for others the row does not name: the pages under
   `web/pages/`, the components they render, and the English text, which is the inline fallback of
   `t('key', 'English fallback')`.
2. Find the source of truth in the code: the constant, the limit or the query the row points at. Read its
   value at HEAD.
3. Check that every place says the same thing as the code and as the others. Where a constant exists, the
   page should read it: a figure typed by hand is a finding even when it is right today.
4. Check the translations in `common/messages/` (`fr.json`, `de.json`) for the same fact: a figure or a
   limit that differs from the English text is a finding. Do not judge the wording of a translation.

The table also covers the repository's `README.md` and the store listings, where the doc says so.

A fact that pages state and the table does not list (several pages give the same figure or promise, and it
has no row) is worth a line in the report: it is a row to add.

## 2. The roles

A full review of every page each week is not the aim. Look at what moved:

1. List the public pages whose text changed since the last run: `git log --since="8 days ago" --stat` on
   `web/pages/`, `web/components/` and `common/messages/`, or since the date of the previous report
   (the newest `martin/routines/reports/pages-check-*.md`) if there is one.
2. For each of those pages, state its role in one line, from the doc, then check what was added against it:
   content the doc says the page must not hold, a paragraph, a list or faces that another page already
   carries (the same fact at a different depth is the design; the same paragraph twice is a defect), and a
   promise that exceeds or contradicts `/privacy` or `/terms`.
3. Before asking a page to add something, check that another page does not own it: the finding is then
   "link to it".

Copy and layout are out of scope: they belong to `docs/ui-guidelines.md` and the `ui-check` skill.

## 3. What not to do

- Do not edit any file: no page, component, translation, constant or doc. Each finding comes with the
  change you would make, for Martin to decide.
- Do not commit, stage, push, create branches or stash.
- Do not run servers, tests or anything that touches a database. Read the source; do not open the live
  site.

## 4. When you finish

Save the report as `martin/routines/reports/pages-check-<YYYY-MM-DD>.md` (create the folders if they are
missing; `martin/` is ignored by git) and end with the same report. Mark each finding **new** or **still
open** by comparing with the previous report.

1. **Contradictions**, first, since they outrank everything else: the fact, each place with `file:line`
   and what it says, what the code says, and the change.
2. **Figures typed by hand** where a constant exists.
3. **Translations** that state a different figure or limit.
4. **Roles**: for each changed page, its role in one line, then what does not fit it.
5. **Rows to add** to the table of facts.
6. Or one line, "The public pages agree with each other and with docs/page-roles.md", if that is the case.
