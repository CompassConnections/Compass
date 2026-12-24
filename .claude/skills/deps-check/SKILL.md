---
name: deps-check
description: Weekly check of dependency advisories. Runs yarn audit on the production dependencies, compares the result with the advisories already noted in martin/vulnerabilities.md, and reports only what is new, what is now fixed and what the fix would be. Changes no file. Runs weekly as a scheduled task on Martin's computer; run it by hand to check now.
---

# Dependency advisories

Say which security advisories against the dependencies are new since the ones already noted. This is a
report: no dependency is upgraded and no file is edited.

Work from the repository root. The package manager is yarn 1.

## 1. What is already known

Read the "Dependencies" section of `martin/vulnerabilities.md` (a local file, ignored by git): the table of
advisories that reach production code, with installed and fixed versions, and the status notes under it.
If the file is missing, say so and treat every advisory as new.

Read the previous report, the newest `martin/routines/reports/deps-check-*.md`, if there is one.

## 2. Run the audit

```bash
yarn audit --groups dependencies --json > <scratch file>
```

- The command exits with a non-zero code when it finds advisories: that is expected, not a failure.
- The output is one JSON object per line and can be large. Do not read it whole: write a short script that
  keeps the `auditAdvisory` lines and reduces them to unique advisories (package, severity, title, the
  vulnerable and patched version ranges, the advisory's address, and the paths that pull the package in).
- Also run `yarn audit --summary` for the totals, development tooling included.
- If the audit cannot reach the registry, say so and stop.

Keep the scratch files out of the repository (the session's scratch directory, or `martin/routines/`).

## 3. Compare

For each advisory against a production dependency, decide which of these it is:

- **New**: the package is not in the table of `martin/vulnerabilities.md`, or it is in the table but this
  advisory is fixed only in a version later than the "Fixed in" the table gives.
- **Still open**: in the table, and the installed version is still below the fix.
- **Fixed**: in the table, and the installed version (read `yarn.lock`, or `yarn why <package>`) is now at
  or above the fix.

For each new advisory, work out what matters here, as the table does:

- the installed version and the first fixed version;
- what pulls it in: a direct dependency of which workspace, or through which package;
- whether the vulnerable code is reached in production and by whose input: a member's (the API, the
  WebSocket server, profile import, rich text), only trusted services, or only the build;
- the smallest change that fixes it: which package to bump and to what, and whether a `resolutions` pin
  stands in the way.

Advisories that only touch development tooling (`firebase-tools`, `jest`, `eslint` and the like) are
reported as a count, unless one is critical and runs on untrusted input.

## 4. What not to do

- Do not run `yarn upgrade`, `yarn add`, `yarn install` or anything that changes `package.json`,
  `yarn.lock` or `node_modules`.
- Do not edit `martin/vulnerabilities.md`, the code or the docs.
- Do not commit, stage, push, create branches or stash.

## 5. When you finish

Save the report as `martin/routines/reports/deps-check-<YYYY-MM-DD>.md` (create the folders if they are
missing; `martin/` is ignored by git) and end with the same report:

- the totals of the audit, production and development;
- **New**, most exposed first: package, installed, fixed in, pulled in by, why it matters here, the fix.
  Mark the ones the previous report already listed as "reported before, still not in the notes";
- **Now fixed**: rows of the table whose installed version reached the fix, for Martin to strike;
- **Still open**: a one-line count, with the names;
- or one line, "No new advisories against production dependencies", if that is the case.
