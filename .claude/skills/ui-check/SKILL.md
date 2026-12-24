---
name: ui-check
description: Visual check loop for UI changes in web/. Screenshots the changed page in the real, signed-in app with headless Playwright, has the independent ui-reviewer agent judge the screenshots against docs/ui-guidelines.md, fixes what it reports and repeats. Run after any change to how something looks (components, pages, styles, tokens), before calling the change done.
---

# UI check loop

Edit, screenshot, review, fix, up to three rounds. The reviewer is a separate agent on purpose: whoever
wrote a change tends to approve it.

## Which browser

- **Headless Playwright, from a script: every screenshot that is judged.** Exact sizes, both themes and both
  languages in one run, and the test accounts signed in without touching Martin's sessions. Section 4 has the
  script.
- **The Playwright window (MCP): only to click through a flow**, to find out how to reach a state. It renders
  at 110% zoom: a phone set to 390 is laid out at 355, and shots of a scrolled page come out shifted or
  clipped. Never judge a screenshot from it.
- **The built-in browser of the desktop app: to look at a page together with Martin** and get feedback.
  Its size follows the app window, so it does not replace the check.

## 1. Preconditions

- **Dev server**: `curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/` must print `200`. If it
  does not, ask Martin to run `yarn dev`; a second `next dev` fails on `.next/dev/lock`.
- **Test accounts**: `node scripts/two-accounts.mjs` must print two `ok` lines. It signs in as the member
  (Alex Morel) and the administrator (Test Admin) in a headless browser, the way the script of section 4
  does. If it fails on a sign-in, the account is not seeded on this database; run the seed command it
  prints (dev data is yours to change, a re-seed included; never prod).
- **Never type Martin's own credentials**, in any browser. The check signs in as the seeded accounts only.
- If headless Playwright cannot run, say so and stop: do not fall back to a throwaway page under `web/pages/`.

### Admin screens, and anything an admin does to a member

An `/admin` page, a control only an administrator sees (the ban bar on a profile, the moderation notes,
a report), or the member's side of an admin action (the ban wall, a held message) is checked in the
browser like any other change. Alex Morel is an ordinary member:
an `/admin` page shows them "Not authorized", locally too, since there is no local bypass any more. So:

- **The administrator is a second account**, Test Admin (`admin@compass.showcase`). Its accounts,
  passwords and seeding are in `docs/testing.md`, "Test accounts". It is a seeded test account, so
  signing in as it yourself is fine; the credentials rule above is about Martin's own.
- **Both at once, in one script**: `openTwoAccounts()` returns `member` and `admin`, each signed in in a
  context of its own. Drive both from the script of section 4.
- **Shoot both sides** of an action: the admin's screen before and after, and the member's screen
  after. Do not mock an admin endpoint to fill the page: the point is the real answer for a real
  administrator.
- **Undo it**: lift the ban, release the hold, delete the test report. Alex Morel is the account every
  other check signs in as; a ban left on it breaks them all. Say in the report what was changed and
  put back.

## 2. Check the copy first

Run `node scripts/check-ui-copy.mjs` from the repo root. It checks the lines the change adds for the text
rules that are plain string matches: em dashes, arrows and emojis (errors), title case and filler words
(warnings to judge). Fix the errors before taking any screenshot; it is instant, and a reviewer should not
spend a round on a dash.

## 3. Decide what to shoot

From the diff (`git diff --stat`), list the routes where the change is visible and the states that matter.
Shoot the real page, not a mock. For each route:

- **Widths, both, every time**: phone `390x844` and desktop `1280x800` (`page.setViewportSize`). Every state below is
  shot at both. A round with only one width is not a round: most layout defects show at one width only.
- **Themes**: light and dark. The theme is read when the page loads, so switching needs a reload: call
  `page.emulateMedia` with `colorScheme`, reload, then confirm with `page.evaluate` that `<html>` has (or
  lacks) the `dark` class before shooting. Name each file by the theme you confirmed, not the one you asked for.
- **States**: the resting state, plus whichever of these the change touches: hover, keyboard focus (Tab to
  it, do not click), open menu or dialog, filled, empty, error, long text (French, the longer of the two
  locales the check covers).
- **Locales**: English and French, the two languages of the interface. The `lang` cookie sets it.

Dismiss the cookie banner first ("No thanks") so it does not cover the thing you are shooting.

## 4. Capture

Save to `.playwright-mcp/ui-check/` (git-ignored), named
`<round>-<route>-<width>-<theme>-<state>.png`. Prefer an element screenshot of the changed area plus one of
the whole viewport for context.

Write one script that loops over the widths, themes and languages, and save it beside the shots, for example
`.playwright-mcp/ui-check/shoot.mjs`:

```js
import {MEMBER, openTwoAccounts} from '../../scripts/two-accounts.mjs'

const {member, close} = await openTwoAccounts()
const round = 1
const route = 'settings'
try {
  await member.goto(`${member.base}/${route}`)
  const noThanks = member.getByRole('button', {name: 'No thanks'})
  await noThanks.click({timeout: 5_000}).catch(() => {}) // already answered
  for (const lang of ['en', 'fr'])
    for (const colorScheme of ['light', 'dark'])
      for (const [width, height] of [
        [390, 844],
        [1280, 800],
      ]) {
        await member.context().addCookies([{name: 'lang', value: lang, url: member.base}])
        await member.setViewportSize({width, height})
        await member.emulateMedia({colorScheme})
        await member.goto(`${member.base}/${route}`)
        // The page is drawn signed out, in English and with a spinner first. The link to the member's
        // own profile comes after the language and the sign-in.
        await member.locator(`nav a[href="/${MEMBER.username}"]:visible`).first().waitFor()
        await member.waitForFunction(() =>
          [...document.querySelectorAll('[role=status]')].every((e) => !e.getClientRects().length),
        )
        // Wait here for something only the new code renders.
        const seen = await member.evaluate(() => ({
          width: window.innerWidth,
          dark: document.documentElement.classList.contains('dark'),
        }))
        if (seen.width !== width || seen.dark !== (colorScheme === 'dark'))
          throw new Error(`Asked for ${width} ${colorScheme}, got ${JSON.stringify(seen)}`)
        const path = `.playwright-mcp/ui-check/${round}-${route}-${width}-${colorScheme}-${lang}.png`
        await member.screenshot({path})
      }
} finally {
  await close()
}
```

Run it from the repo root, then open the shots before sending them to the reviewer: a spinner, a skeleton or
the wrong language means the script has to wait for something more.

For an admin page, drive `admin` the same way: wait for the link to `ADMIN.username`, and answer the cookie
banner there too, since each account has its own. For a page as a visitor sees it, take `browser` from
`openTwoAccounts()` and open `browser.newContext({viewport, colorScheme})`: never sign an account out. The
pages of the helper have a pixel ratio of 1; to look closely at a detail, take an element screenshot.

Scroll the changed element to the centre of the viewport first, so a sticky header or the floating Save
button does not cover it. Hovering and focusing are safe on a form; do not type into fields or press Save
unless the change needs it, and put back what you changed.

**Prove the screenshot shows the change.** Before trusting a shot, confirm with `page.evaluate` that
something specific to the new code is in the DOM (a class, a test id, a text). A stale page looks exactly
like a change that did not work.

## 5. Review

Spawn the `ui-reviewer` agent with:

- what was asked for, in Martin's words where you have them;
- the route and what each screenshot shows, saying that both widths are there;
- the screenshot paths;
- the changed files;
- for a public page (home, about, how-it-works, a space page, an info page): that its role is in
  `docs/page-roles.md`, which the reviewer reads before judging. Read it yourself first too: a fix that makes
  the page do another page's job is not a fix;
- the result of the copy check (clean, or the warnings you left in and why).

Do not tell it what you think of the result, and do not describe the change as working. It returns
`VERDICT: pass` or `VERDICT: fail`, defects, judgement calls, a "looks generated" line for the section 7
checklist, and what it could not verify.

## 6. Fix and repeat

- Fix every defect. If you disagree with one, check it against `docs/ui-guidelines.md`; if the guideline
  backs you, say so in the report instead of silently skipping it.
- Re-shoot only what changed, and review again with a fresh `ui-reviewer` (do not continue the old one: it
  has seen the previous round).
- Stop at a pass or after three rounds, whichever comes first.
- Judgement calls are Martin's. Do not act on them; list them.

## 7. Report

Tell Martin: the verdict and how many rounds it took, what was fixed along the way, the judgement calls left
open, what was not verified, and the paths of the final screenshots. If the loop ended on a fail, say so
plainly and list what is still wrong.
