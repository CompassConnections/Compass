---
name: flaky-tests
description: Weekly read of the failed CI and E2E runs on GitHub. Sorts each failing test into flaky, really broken or infrastructure, finds the likely race behind the flaky ones by reading the test and the code it drives, and proposes the fix. Reports; changes no file and reruns nothing. Runs weekly as a scheduled task on Martin's computer; run it by hand to look at the recent failures now.
---

# Flaky tests

Playwright retries are off on purpose (`playwright.config.ts`: retries slow the pipeline and hide real
bugs), so one flaky test fails a whole E2E run. Find the tests that fail without a reason in the commit,
and say why. This is a report: no test or code is changed.

Work from the repository root. `docs/testing.md` describes the test setup.

## 1. Preconditions

`gh auth status` must succeed. If the GitHub CLI is not signed in, say so and stop.

## 2. Collect the failures

1. The window is the last 8 days, or since the date of the previous report (the newest
   `martin/routines/reports/flaky-tests-*.md`) if that is longer ago, up to 30 days.
2. List the runs of the two test workflows in the window, with their result, commit and date:

   ```bash
   gh run list --workflow "E2E Tests" --limit 100 --json databaseId,conclusion,headSha,createdAt,event,displayTitle
   gh run list --workflow "CI" --limit 100 --json databaseId,conclusion,headSha,createdAt,event,displayTitle
   ```

3. For each failed run, read what failed: `gh run view <id> --log-failed`. The log is long: save it to a
   scratch file and search it for the failing test's title, file, error and the shard, instead of reading
   it whole.
4. No failed run in the window: say so in one line and stop.

## 3. Sort each failing test

- **Flaky**: it failed on a commit that did not touch what it tests, and passed on a rerun of the same
  commit or on the next commit without a fix in between. Typical marks: a timeout waiting for an element
  or a response, an element detached or not yet visible, a different result in one shard only, a test
  that depends on what another test left behind.
- **Really broken**: it fails on every run from one commit until a commit that fixes it, or the assertion
  is about behaviour that commit changed. Name the commit that broke it and the one that fixed it, or say
  it is still broken.
- **Infrastructure**: the test did not get to run or the stack did not start: an image pull refused, the
  Firebase emulators or Supabase failing to start, the runner, a 15-minute job timeout with no test at
  fault.

When the evidence does not decide, say "unclear" and what would decide it.

## 4. Find the cause of the flaky ones

For each flaky test, read the test and the code it drives, and look for the race: an action taken before
the page is ready, a fixed wait, an assertion on something that updates after a request or a WebSocket
message, data shared with another test or left by the seed, a dependence on the time or on the order of
results. A flaky test is often a real race in the app that a member can hit too: say whether the fix
belongs in the test or in the app.

Propose the fix as a precise change (`file:line`, what to wait for or assert instead). Do not propose
turning retries on, raising a timeout without a reason, or skipping the test.

`martin/routines/flaky-tests-history.md` holds, for each test seen flaky, the dates it failed. Add this
run's failures to it (create it if missing). A test that keeps coming back goes to the top of the report.

## 5. What not to do

- Do not run the E2E suite, here or on a second stack: it wipes the local Supabase stack, and the ports it
  needs may belong to servers Martin is running.
- Do not rerun or trigger workflows on GitHub, and do not cancel any.
- A single unit test file may be run a few times to see whether it fails sometimes
  (`yarn --cwd=<workspace> test path/to/file`), if it needs no database or service. Never the whole suite.
- Do not edit any test, code, config or workflow. Do not commit, stage, push, create branches or stash.

## 6. When you finish

Save the report as `martin/routines/reports/flaky-tests-<YYYY-MM-DD>.md` (create the folders if they are
missing; `martin/` is ignored by git) and end with the same report:

- the window, and how many runs failed out of how many, per workflow;
- **Flaky**, most frequent first: the test, how often it failed (this window and in the history), the
  error, the likely cause, and the fix;
- **Really broken**: the test, the commit that broke it, whether it is fixed;
- **Infrastructure**: what failed and how often, and a fix to the workflow if there is an obvious one;
- **Unclear**, with what would decide it.
