---
name: bundle-size
description: Weekly measure of how much JavaScript each page loads. Builds the web, records the first-load size of every route with web/scripts/bundle-sizes.mjs, compares it with the previous measure, and reports which routes grew, by how much and because of which change. Reports; changes no code. Runs weekly as a scheduled task on Martin's computer; run it by hand to measure now.
---

# Bundle size

The same build serves the website and ships inside the Android and iOS apps, so what a page loads is what
a phone downloads or parses. Measure it every week, and say what made it grow. This is a report: no code
is changed.

Work from the repository root.

## 1. Build

1. **Do not break a server that is running.** A dev server (`next dev`) writes to `web/.next/dev`, and the
   build writes to the rest of `web/.next`, so the two can run together. A production server
   (`next start`) serves from the build itself: if `pgrep -af "next start"` finds one running from this
   repository, do not build. Never stop a server you did not start.
2. If you cannot build, use the build that is there only if `web/.next/BUILD_ID` is newer than the last
   commit that touched `web/` or `common/`; otherwise report "not measured: `next start` is running" and
   stop.
3. Build:

   ```bash
   NEXT_PUBLIC_FIREBASE_ENV=DEV yarn --cwd=web build
   ```

   It takes several minutes: run it in the background and wait for it. It also fetches the media and
   writes the sitemap into `web/public/`, both ignored by git.

4. If the build fails, the failure is the finding: report the error and the commit it started with, and
   stop. Do not fix it.

## 2. Measure

```bash
node web/scripts/bundle-sizes.mjs > martin/routines/bundle-size/<YYYY-MM-DD>.json
```

(Create `martin/routines/bundle-size/` if it is missing; `martin/` is ignored by git.) The file holds the
commit, the time of the build, `shared` (what `_app` loads on every page) and, for each route, its own
chunks and its first load (shared + own), in bytes, raw and gzipped.

## 3. Compare

Compare with the most recent earlier file in the same folder.

- **Shared** grew or shrank: this moves every page, so it comes first.
- **Routes** whose own size grew by more than 10 kB gzipped or 5%, whichever is larger; routes that
  shrank by as much; new routes and removed ones.
- Ignore differences under 1 kB: chunks move around between builds.

For each growth, find the cause. The chunks have hashed names, so read the changes, not the chunks:

- `git log <previous commit>..HEAD` on the page's file and the components it imports, and on
  `web/pages/_app.tsx` and what it imports for the shared part;
- a new dependency, or a new import of a heavy one (`git diff <previous commit>..HEAD -- '*package.json'`),
  and whether it is imported whole where one function would do;
- an import that became static where it was `dynamic()` or lazy, or a component that moved into `_app` or
  into a layout every page uses;
- data or text imported as a module (a large JSON, the translations, a list).

Say how sure you are of each cause, and what the remedy would be: load it on demand, import the part that
is used, move it out of what every page loads, or accept it because the feature needs it.

**On the first run** there is nothing to compare with: record the baseline, and report the shared size,
the ten heaviest routes, and the two or three things that look worth a closer look in what every page
loads.

## 4. What not to do

- Do not edit any code, config or dependency, and do not add a bundle analyser to the project.
- Do not commit, stage, push, create branches or stash.
- Do not start or stop a server, and do not deploy anything.

## 5. When you finish

Save the report as `martin/routines/reports/bundle-size-<YYYY-MM-DD>.md` and end with the same report:

- the commit measured and the one compared with;
- the shared size, then and now;
- **Grew**, largest first: the route, before and after (gzipped and raw), the cause, how sure, the remedy;
- **Shrank**, in one line each;
- new and removed routes;
- or one line, "No route moved by more than the threshold", with the shared size.
