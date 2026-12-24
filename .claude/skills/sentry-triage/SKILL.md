---
name: sentry-triage
description: Morning read of Sentry. Lists the issues that are new, regressed or escalating since the last run, grouped by cause and by the tier docs/sentry.md gives them (drop, keep without email, keep and look at), and reports. Changes nothing in Sentry, in the code or in the docs. Runs each morning as a scheduled task on Martin's computer; run it by hand to see what is new now.
---

# Sentry triage

Read what reached Sentry since the last run and say what deserves attention. This is a report: nothing is
changed in Sentry, in the code or in the docs.

Work from the repository root. Read [`docs/sentry.md`](../../../docs/sentry.md) first, all of it: the three
tiers (§1), the table of known errors (§2), how to place a new error (§2, "A new error that is not in the
table"), how to read Sentry from here (§4) and the traps when reading events (§6).

## 1. Preconditions

- **Sentry tools.** Load the Sentry MCP tools you need in one ToolSearch call (`search_issues`,
  `get_issue_details`, `search_issue_events`, `get_issue_tag_values`, `get_issue_breadcrumbs`). If they are
  not available, or Sentry asks for a sign-in, say so and stop: do not look for another way in.
- **The window.** `martin/routines/sentry-triage-last` holds the time the previous run read up to (one ISO
  timestamp). Read from that time to now. If the file is missing, read the last 24 hours. If it is more
  than 7 days old, read the last 7 days and say that the days before were not read.

The organization is `compass-0l` and the project is `compass`.

## 2. What to find

In the window:

- issues **first seen** in it;
- issues that **regressed** in it (resolved, then seen again);
- archived issues that are **escalating** (a "keep, no email" issue that spiked);
- issues already known as "keep and look at" whose events or members rose sharply compared with the days
  before.

## 3. How to read them

- **Group by cause, not by issue.** Several issues are usually one cause (§6 of the doc). Report one entry
  per cause, with the issue ids under it.
- **Give each group its tier.** Use the table of §2. For an error that is not in the table, open it
  (`get_issue_details`, and the events' spread if it matters) before saying anything about its cause, then
  go through the doc's questions in order: is the name ours (search the repo), is it an expected
  condition, does one event mean anything. Search the web for the exact message before calling something a
  browser or extension error.
- **Count carefully.** Events and members for the window, not the lifetime totals: the two tools do not
  return the same number (§6). Say which app versions and platforms are affected when the events show it.
- **For a "keep and look at" group,** read the code the stack trace points at and say what you think
  happens, how sure you are, and what would confirm it.

## 4. What not to do

- Nothing in Sentry: do not resolve, archive, assign, merge, comment on or link an issue, and do not touch
  alert rules, monitors or settings. Reading only.
- Nothing in the code or the docs: do not add a pattern to `SENTRY_IGNORE_ERRORS`, do not fix the bug, do
  not add a row to the table of `docs/sentry.md`. Propose each of these in the report, with the exact
  pattern, row or change, for Martin to decide.
- Do not commit, stage, push, create branches or stash, and do not run servers, tests or anything that
  touches a database.

## 5. When you finish

1. Write the time you read up to into `martin/routines/sentry-triage-last` (create `martin/routines/` if
   it is missing; the folder is ignored by git).
2. Save the report as `martin/routines/reports/sentry-triage-<YYYY-MM-DD>.md` and end with the same
   report:
   - the window read;
   - **Look at**: each cause that may be a bug of ours or a member who could not do something, most
     members affected first, with events, members, versions, what you think happens and the next step;
   - **Spikes**: "keep, no email" issues that escalated, with how far above normal;
   - **Proposed drops**: errors that pass the strict test for Drop, each with the pattern you would add;
   - **Proposed rows** for the table of known errors, for anything new;
   - or one line, "Nothing new in Sentry since <time>", if that is the case.
