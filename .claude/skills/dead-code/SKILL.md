---
name: dead-code
description: Monthly report of code nothing uses any more - files, exports, dependencies, translation keys and API endpoints - found with knip and then checked by hand against what a tool cannot see (old store builds, scripts run by hand, dynamic references). Reports; deletes and changes nothing. Runs monthly as a scheduled task on Martin's computer; run it by hand to get the list now.
---

# Dead code report

List what nothing uses any more, so Martin can pick what to delete. This is a report: nothing is deleted,
and no file is changed.

Work from the repository root. Read the root `CLAUDE.md` first.

## 1. Run the tool

```bash
npx --yes knip@6 --no-exit-code --no-progress --reporter json > <scratch file> 2> <scratch error file>
```

It takes a few minutes. Keep the scratch files out of the repository.

- **The output does not start with the JSON.** The config files knip loads print to the same stream
  (`{ isAppBuild: false }` from `web/next.config.ts`). The report is the line that starts with `{"`: parse
  from there.
- **Expected noise on the error stream**: knip cannot load `common/jest.config.ts`, and prints a Sentry
  deprecation notice. Neither stops the run. Say so in the report if a different error appears, since the
  result for that workspace is then less reliable.
- The JSON holds `issues`, one entry per file, with lists by kind: `files` (the file itself is unused),
  `exports`, `types`, `dependencies`, `devDependencies`, `unlisted`, `duplicates`. Do not read it whole:
  write a short script that counts and lists each kind.
- There is no knip configuration in the repository, so the tool guesses the entry points. Expect many
  false findings; §2 is the real work. Do not add a configuration file.

## 2. Check each candidate before listing it

A tool sees imports. It does not see the following, and each one keeps code alive here:

- **Old store builds.** An API endpoint, a notification type or a route the current web no longer calls
  may still be called by an installed app (`docs/app-updates.md`). An endpoint with no caller in `web/` is
  reported under its own heading, with the app version that last called it if `git log` shows it, never
  as plainly unused.
- **Files run by hand or by name**: `backend/scripts/`, `scripts/`, `web/scripts/`, anything named in a
  `package.json` script, a GitHub workflow, a Dockerfile, the Capacitor, Firebase, Supabase or Vercel
  configuration, or a doc that tells Martin to run it.
- **References by string**: handlers registered in the map of `backend/api/src/app.ts`, dynamic imports,
  Next.js pages and API routes (every file under `web/pages/` is an entry point), email templates,
  migrations, test fixtures and seeds.
- **Config files of tools** (`.lintstagedrc.mjs`, the ESLint, Jest, Playwright and PostCSS configs): used
  by the tool that reads them, not dead.
- **Parked on purpose**: `web/pages_unused/`, files with a `.bak` suffix, and anything under `martin/`.
- **Commented-out code is not dead code.** The project keeps it on purpose; do not list it.
- **Generated files** (`common/src/supabase/schema.ts`): their unused exports are not findings.

For each candidate that survives, search the whole repository for its name (`git grep`), outside imports
too. Give each finding a confidence: **sure** (no reference of any kind, and none of the cases above),
**likely** (one doubt, named), or leave it out.

Two checks knip does not do:

- **Translation keys**: keys in `common/messages/fr.json` and `de.json` that no `t('key', ...)` call uses
  any more. Keys built at runtime (`elsewhere.place.<id>` and the like) are in use: check for the prefix
  before listing a key.
- **Unused dependencies**: for each one knip lists, check it is not used by a script, a config, a type
  reference or a peer requirement before calling it unused.

## 3. What not to do

- Do not delete, move or edit any file, and do not remove a dependency.
- Do not install anything into the project: `npx` runs knip from its own cache. No change to
  `package.json`, `yarn.lock` or `node_modules`.
- Do not commit, stage, push, create branches or stash.

## 4. When you finish

Save the report as `martin/routines/reports/dead-code-<YYYY-MM>.md` (create the folders if they are
missing; `martin/` is ignored by git) and end with the same report. Mark what is **new** since the
previous report, so a list that was already read is not read again.

- the totals knip gave, and how many survived the checks;
- **Unused files**, sure ones first, grouped by workspace, each with when it was last changed;
- **Unused exports and types**, grouped by file (a file where every export is unused goes under files);
- **Unused dependencies**, by workspace;
- **Unused translation keys**;
- **Endpoints the web no longer calls**, with what is known about old app builds;
- what you left out and why, in two or three lines, so the gaps of the report are known.
