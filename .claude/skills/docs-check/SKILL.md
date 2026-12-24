---
name: docs-check
description: Keeps the documentation in step with the code. Checks the commits since the last run against docs/, the CLAUDE.md files and the comments and docstrings in the code, corrects what those commits made stale, and leaves the edits uncommitted with a summary. Runs each morning as a scheduled task on Martin's computer; run it by hand to check the recent commits now.
---

# Docs check

Keep the documentation in step with the code: the docs, and the comments and docstrings inside the code.
A scheduled task on Martin's computer runs this every morning; it can also be run by hand. Either way the
result is the same: uncommitted edits in the working tree and a summary, for Martin to review.

Work from the repository root. Start by reading the root `CLAUDE.md`: it holds the project's rules and, in
its "Docs" section, the index that says which doc covers which topic.

## 1. Before anything else

Run `git status --porcelain` and keep the list of files that have uncommitted changes or are untracked.
These are Martin's work in progress. Take the list before you edit anything, so that your own edits are
not in it.

## 2. What to check

1. **Find the commits to check.** The file `martin/routines/docs-check-last` holds the commit hash the
   previous run stopped at (`martin/` is ignored by git).
   - If it exists and that commit is in the history of the checked-out branch, the commits to check are
     `git log <hash>..HEAD`.
   - If it is missing, or the hash is not in the history, check the commits of the last 48 hours
     (`git log --since="48 hours ago"`).
   - If there are no commits to check, write the current HEAD hash to the marker file, say "No new
     commits, nothing to check" and stop.
2. **Read each commit** (`git show --stat`, then the diff where it matters). Skip commits that cannot make
   a doc or a comment wrong: version and build bumps, translation-only changes, formatting, and commits
   that only touch docs. Look only at committed code: ignore uncommitted changes to source files in the
   working tree.
3. **Docs.** For each remaining commit, find the docs that describe what it changed: the files under
   `docs/`, the root `CLAUDE.md`, and the `CLAUDE.md` of each workspace (`web/`, `backend/api/`,
   `backend/shared/`, `backend/email/`, `backend/scripts/`, `backend/supabase/`, `common/`, `supabase/`,
   `android/`, `ios/`). Use the Docs index in the root `CLAUDE.md` and a search for the names the commit
   touched (endpoints, tables, columns, components, env variables, commands, file paths, limits and
   numbers).
4. **Comments and docstrings.** For each remaining commit, look at two places:
   - the code the commit changed: the comments and docstrings on and inside the functions, components,
     types, queries and blocks it touched, and the comment at the top of each file it touched;
   - comments elsewhere in the repository that name something the commit renamed, removed or changed the
     meaning of (search for the old name, path, endpoint, table, column, flag or number).

   Do not sweep the rest of the codebase.

5. **Compare** what those docs and comments say with the code as it is now at HEAD. Read the code to
   confirm before you call a passage wrong. A doc or comment is stale when it states something the code no
   longer does, names a file, function, parameter, flag, table, endpoint or command that no longer exists
   or was renamed, gives a number or limit that changed, or (for a doc or a docstring) leaves out a
   behaviour the commit added to something it already describes.

## 3. What to change in docs

- Edit files under `docs/` and the `CLAUDE.md` files listed above.
- Change only what is wrong or missing, in the smallest edit that makes it right. Keep each doc's own
  structure, tone and level of detail. Do not rewrite passages that are still correct, do not reorder
  sections, and do not remove comments or commented-out text.
- Keep the root `CLAUDE.md` lean: per-package details go in the package's own `CLAUDE.md`, longer prose in
  `docs/`.
- If a commit added a file under `docs/` that the Docs index of the root `CLAUDE.md` does not list, add it
  to the index in the style of the entries around it.
- If a commit adds a substantial feature that no doc covers, do not write a new doc. Name it in the
  summary as a doc worth writing.
- If a doc already has uncommitted changes in the working tree (from an earlier run or from Martin), keep
  them and build on them. Never revert or overwrite them.

## 4. What to change in source files

- Edit a source file only to correct the text of a comment or docstring that is stale. Nothing else in a
  source file may change: no code, no imports, no strings, no whitespace or formatting outside the comment
  you correct.
- Edit a source file only if it was **not** in the list taken in step 1 (no uncommitted changes, not
  untracked). If a stale comment is in a file from that list, do not edit the file: report the comment in
  the summary with the file, the line and the correction you would make.
- Correct, do not delete. Rewrite the stale part so it is true; keep the rest of the comment, its style
  and its line width. Do not remove a comment, and never touch commented-out code: it is not a comment to
  fix.
- Do not add comments or docstrings where there were none, and do not expand a comment beyond what is
  needed to make it true.
- Leave `TODO`, `FIXME` and similar notes as they are. If a commit seems to have done what one asks for,
  say so in the summary.
- Never edit: anything under `supabase/migrations/`, generated files (`common/src/supabase/schema.ts` and
  others marked as generated), translation JSON under `common/messages/`, lockfiles, `CHANGELOG.md`,
  anything under `martin/` (the marker of §7 apart), `vulnerability-notes.md`, `node_modules` or build
  output. You may read
  `martin/` to tell work that is planned from work that is built: neither a doc nor a comment may describe
  planned work as built.
- When you have finished editing, run `git diff` on every source file you edited and read it. Every
  changed line must be comment or docstring text. If any other line changed, put that file back exactly as
  it was (it had no uncommitted changes before the run, so `git checkout -- <that file>` is allowed for
  it, and only for it) and report the comment in the summary instead.

## 5. When you are not sure

If you are not sure a passage or a comment is wrong, do not edit it. List it in the summary as a question,
with the file, the passage and what in the code made you doubt it.

## 6. What not to do

- Do not commit, stage, push, create branches or stash. Leave the edits uncommitted in the working tree
  for Martin to review.
- Do not run tests, linters, formatters, dev servers, migrations, seed scripts or anything that touches a
  database or an outside service. This check only reads code and edits documentation and comments.
- Do not touch any file in a way this skill does not allow, whatever its state.

## 7. When you finish

1. Write the hash of the HEAD you checked up to into `martin/routines/docs-check-last` (the hash alone,
   one line; create `martin/routines/` if it is missing).
2. End with a short summary:
   - the range of commits checked and how many;
   - docs edited: for each, the file, what was wrong, and the commit that made it wrong;
   - comments and docstrings edited: for each, the file and line, what was wrong, and the commit that made
     it wrong;
   - stale comments not edited because the file had uncommitted changes, with the correction you would
     make;
   - questions: passages and comments you doubted but did not edit;
   - docs worth writing, if any;
   - or, if nothing needed changing, one line saying so.

   Say that the edits are uncommitted, and that `git diff -- docs '*CLAUDE.md'` shows the doc edits while
   `git diff` shows everything, Martin's own uncommitted work included.
