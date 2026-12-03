---
name: ui-check
description: Visual check loop for UI changes in web/. Screenshots the changed page in the real, signed-in app through the Playwright MCP browser, has the independent ui-reviewer agent judge the screenshots against docs/ui-guidelines.md, fixes what it reports and repeats. Run after any change to how something looks (components, pages, styles, tokens), before calling the change done.
---

# UI check loop

Edit, screenshot, review, fix, up to three rounds. The reviewer is a separate agent on purpose: whoever
wrote a change tends to approve it.

## 1. Preconditions

- **Dev server**: `curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/` must print `200`. If it
  does not, ask Martin to run `yarn dev`; a second `next dev` fails on `.next/dev/lock`.
- **Browser tools**: load the Playwright MCP tools in one ToolSearch call
  (`select:mcp__playwright__browser_navigate,mcp__playwright__browser_take_screenshot,mcp__playwright__browser_resize,mcp__playwright__browser_emulate_media,mcp__playwright__browser_evaluate,mcp__playwright__browser_snapshot,mcp__playwright__browser_click,mcp__playwright__browser_hover,mcp__playwright__browser_type,mcp__playwright__browser_press_key`).
  If they are not available, say so and stop: do not fall back to a throwaway page under `web/pages/`.
- **Signed in**: the browser keeps its own profile, so a login survives between sessions. Navigate to the
  page; if it lands on `/signin`, ask Martin to sign in in the Playwright window and wait. Never type
  credentials yourself.

## 2. Check the copy first

Run `node scripts/check-ui-copy.mjs` from the repo root. It checks the lines the change adds for the text
rules that are plain string matches: em dashes, arrows and emojis (errors), title case and filler words
(warnings to judge). Fix the errors before taking any screenshot; it is instant, and a reviewer should not
spend a round on a dash.

## 3. Decide what to shoot

From the diff (`git diff --stat`), list the routes where the change is visible and the states that matter.
Shoot the real page, not a mock. For each route:

- **Widths, both, every time**: phone `390x844` and desktop `1280x800` (`browser_resize`). Every state below is
  shot at both. A round with only one width is not a round: most layout defects show at one width only.
- **Themes**: light and dark. The theme is read when the page loads, so switching needs a reload: call
  `browser_emulate_media` with `colorScheme`, reload, then confirm with `browser_evaluate` that `<html>` has (or
  lacks) the `dark` class before shooting. Name each file by the theme you confirmed, not the one you asked for.
- **States**: the resting state, plus whichever of these the change touches: hover, keyboard focus (Tab to
  it, do not click), open menu or dialog, filled, empty, error, long text (French, the longer of the two
  locales the check covers).
- **Locales**: English and French only. Do not shoot German and do not ask the reviewer to judge it: German
  is translated and kept in step in `common/messages/de.json`, but it is not part of the visual check.

Dismiss the cookie banner first ("No thanks") so it does not cover the thing you are shooting.

## 4. Capture

Save to `.playwright-mcp/ui-check/` (the only place the browser may write, and it is git-ignored), named
`<round>-<route>-<width>-<theme>-<state>.png`. Prefer an element screenshot of the changed area plus one of
the whole viewport for context.

Many shots are quicker as one `browser_run_code_unsafe` script that loops over widths and states than as
separate calls. Scroll the changed element to the centre of the viewport first, so a sticky header or the
floating Save button does not cover it. Hovering and focusing are safe on a form; do not type into fields or
press Save on a real account unless the change needs it.

**Prove the screenshot shows the change.** Before trusting a shot, confirm with `browser_evaluate` that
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
