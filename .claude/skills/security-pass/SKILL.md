---
name: security-pass
description: Weekly security review of the commits since the last pass, starting from vulnerability-notes.md, the local file of open findings. Re-checks the open findings those commits touch, looks for new ones, and updates that file; it fixes nothing in the code. Runs each Monday as a scheduled task on Martin's computer; run it by hand to review the recent commits now.
---

# Weekly security pass

Review what was committed since the last pass, and keep the local list of open findings true. The only
file this pass edits is `vulnerability-notes.md`; the code is not changed.

Work from the repository root. Read the root `CLAUDE.md` first (the "Security reviews" rule, the database
and admin rules).

**The repository is public.** Findings go into `vulnerability-notes.md` (kept out of git through
`.git/info/exclude`) and into your report, nowhere else: never into a commit, a tracked file, an issue, a
pull request or any outside service.

## 1. Where to start

0. Read `docs/threat-model.md`: what is protected and in what order (§1), who attacks (§2), where the
   lines are (§3), what is accepted on purpose (§4) and the changes that cancel an acceptance (§5). Rank a
   finding by §1, and do not report a line of §4 unless a commit broke its reason. If a commit trips one of
   §5, that is a finding.
1. Read `vulnerability-notes.md` at the repository root: the open findings from the last review. If it is
   missing (a fresh clone), say so and create it at the end with the same shape as described in §4.
2. Read `martin/vulnerabilities.md` if it exists: findings of outside reviews kept for later, with the
   dependency advisories. Do not edit it.
3. Find the commits to review. `martin/routines/security-pass-last` holds the commit hash the previous pass
   stopped at.
   - If it exists and the commit is in the history of the checked-out branch: `git log <hash>..HEAD`.
   - Otherwise: the commits of the last 7 days.
   - No commits: re-check nothing, write the marker, say "No new commits since the last pass" and stop.

Review committed code only. Uncommitted changes in the working tree are work in progress; mention them
only where an open finding says its fix is "in the working tree, not committed".

## 2. What to look for in the commits

Read each commit's diff, then the code around it. The questions that matter in this codebase:

- **Who may call it.** A new or changed API endpoint: is `authed` right in `common/src/api/schema.ts`, and
  does the handler check that the caller owns or may see what it reads or writes? Admin actions are for
  accounts in `adminIds` only, with no local bypass.
- **What it returns.** Profile fields go through the redaction described in `docs/profile-visibility.md`;
  blocks through the module of `docs/blocks.md`; the demo account stays hidden (`docs/demo-account.md`).
  A new query that lists or counts members must respect all three.
- **The browser's database access.** The Supabase client in the browser is anonymous, so anything readable
  by `anon` is public. A migration that adds a table, a column, a view, a function or a policy: what can
  `anon` now read or write?
- **WebSockets.** A new topic or broadcast: who may subscribe (`docs/websocket-auth.md`)?
- **Limits.** A new route, above all one that calls a paid API or sends email: its rate-limit class and
  quota (`docs/rate-limiting.md`).
- **Input.** Zod validation of every prop; SQL built with the helpers, never by concatenation; member text
  rendered as rich text or HTML; a URL supplied by a member that the server then fetches (`safeFetch`);
  file uploads; redirects built from input.
- **Secrets and configuration.** Keys or tokens in the diff, new environment variables, CI workflow
  changes, new dependencies and what they are given access to.
- **Messages, reports and moderation.** Who can read a conversation, a report, a moderation note or a
  hold.

Confirm a finding by reading the code path end to end before writing it down. Do not probe a running
service: no requests to prod or dev, no test accounts, no exploit attempts.

## 3. Re-check the open findings

For each open finding in `vulnerability-notes.md` that the reviewed commits touch (the same files, the same
feature, or a commit that says it fixes it): read the code as it is at HEAD and decide whether it is fixed,
partly fixed or unchanged. A finding marked "left open by decision" stays as it is unless the code changed.

## 4. Update `vulnerability-notes.md`

- Remove what is fixed, and say in your report what was removed and which commit fixed it.
- Correct what changed (a fix that is now committed, a finding that is narrower than before).
- Add what you found, in the file's own style: severity (high, medium, low), one bold sentence saying what
  is wrong, then where (`file:line`), how it could be used, and the fix you would make.
- Update the "Last review" line with today's date and the range of commits reviewed.
- Keep the rest of the file as it is: its headings, its history paragraphs and the findings you did not
  re-check.

## 5. What not to do

- Do not edit any other file: no code fix, no doc change, no change to `martin/vulnerabilities.md`.
- Do not commit, stage, push, create branches or stash.
- Do not run servers, tests, migrations, seed scripts or anything that touches a database or an outside
  service.

## 6. When you finish

1. Write the hash of the HEAD you reviewed up to into `martin/routines/security-pass-last` (create
   `martin/routines/` if it is missing; the folder is ignored by git).
2. Save the report as `martin/routines/reports/security-pass-<YYYY-MM-DD>.md` and end with the same report:
   - the range of commits reviewed and how many;
   - new findings, most severe first, each with where, how it could be used and the fix;
   - findings removed as fixed, with the commit;
   - findings in `martin/vulnerabilities.md` that the week's commits seem to have fixed, for Martin to
     remove himself;
   - what you could not judge and why;
   - or one line saying nothing new was found.
