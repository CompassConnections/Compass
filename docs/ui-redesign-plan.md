# UI redesign plan

Status: **draft for Martin to edit**. Nothing here is implemented yet.

Two goals, done together:

1. **One source of truth for every visual value** (colour, type size, radius, shadow, spacing, motion), so the look of
   the app is changed in one file instead of 392 components.
2. **A new look**: navy primary, gold secondary, pill-shaped controls, hairlines instead of shadows, modelled on
   <https://hungryminds.com/en-gb/products/the-book>.

The order below is chosen so that goal 1 lands with **no visible change**, and goal 2 then becomes mostly a change of
values. That keeps every step reviewable: until phase 4, any pixel that moves is a bug.

---

## 0. Decisions needed before starting

Edit the answers in place. My recommendation is first in each row.

| #   | Question                                   | Recommendation                                                                                                                                                                                                                                                                                                  |
| --- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Upgrade to Tailwind 4, and when?           | **Yes, first, as its own PR** (section 2).                                                                                                                                                                                                                                                                      |
| D2  | Drop browsers older than Safari 16.4?      | Yes. Tailwind 4 needs Safari 16.4+, Chrome 111+, Firefox 128+. Older browsers get a broken page, not a degraded one. The iOS app targets **iOS 15.0** today (`ios/App/Podfile`), so the target must rise to 16.4. Check analytics for the share of iOS 15–16.3 users first. If that share matters, stay on 3.4. |
| D3  | What does "besides text" cover?            | Keep Compass's **copy and typefaces** (Atkinson Hyperlegible Next body, Newsreader headings), and take colour, shape, borders and spacing from the reference. The reference's display faces (Castellar, Velour Raw, Arno Pro, Millionaire) are commercial anyway.                                               |
| D4  | Uppercase button labels, as the reference? | **No.** German and French labels get long, and uppercase hurts legibility at Atkinson's size. Keep sentence case, weight 500.                                                                                                                                                                                   |
| D5  | Primary button in dark mode                | **White fill, navy label** (7.2:1).                                                                                                                                                                                                                                                                             |
| D6  | Keep the warm cream surfaces anywhere?     | **No.** The reference uses neutral `#F5F5F5` and white.                                                                                                                                                                                                                                                         |
| D7  | Ship the new look all at once, or by page? | **All at once**, behind a `data-theme` attribute while it is being built (phase 4), then flipped.                                                                                                                                                                                                               |

---

## 1. Where the code is today

Measured in `web/components` and `web/pages` (392 `.tsx` files).

| Area              | Today                                                                                                                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colour primitives | Good. 107 custom properties in `web/styles/globals.css` (`:root` and `.dark`), mapped in `web/tailwind.config.js`.                                                                                       |
| Colour roles      | Missing, apart from `cta`. Components name ramp steps directly: `ink-NNN` 1,623 times, `primary-NNN` 980, `canvas-NNN` 860. Another 304 usages are raw or legacy ramps (`gray`, `red`, `teal`, `blue`…). |
| Dark mode         | Ramps invert under `.dark`, plus 159 explicit `dark:` overrides.                                                                                                                                         |
| Type size         | A named scale exists (`caption`, `body`, `lead`, `title`, `headline`, `display`) but is barely used: `text-sm` 558, `text-xs` 217, arbitrary `text-[Npx]` 103.                                           |
| Radius            | No tokens. Nine radii in use: `rounded-full` 238, `rounded-xl` 134, `rounded-lg` 112, `rounded` 97, `rounded-md` 62, `rounded-2xl` 40, `rounded-3xl` 14, plus 12 arbitrary.                              |
| Shadow            | No tokens. `shadow` 82, `shadow-sm` 26, `shadow-lg` 15, `shadow-md` 7.                                                                                                                                   |
| Local variables   | `components/home/home-loading-animation.tsx` (`--cl-*`) and `components/referrals/constellation.tsx` (`--cn-*`) re-declare the palette as hex copies.                                                    |
| Literals          | About 112 hex literals and 196 inline `style={{}}`.                                                                                                                                                      |
| Button            | `components/buttons/button.tsx` has 20 colour variants (`blue`, `sky-outline`, `indigo`, `gradient-pink`, `gold`…), several of which no longer match their names.                                        |
| Outside `web/`    | Brand hexes are hardcoded in `backend/email/emails/utils.tsx` (12), `backend/email/emails/welcome.tsx`, `android/app/src/main/res/values/colors.xml` and the native loading page.                        |
| Safety net        | No screenshot tests exist.                                                                                                                                                                               |

---

## 2. Tailwind 4: upgrade first

**Recommendation: upgrade before the token work, in a PR that changes nothing visible.** Reasons:

- **Tokens are written once.** In Tailwind 4 a token is declared in CSS (`@theme { --color-surface: … }`) and the
  utility exists automatically. In 3.4 each token needs a CSS variable _and_ a line in `tailwind.config.js`. Building
  the token layer on 3.4 means writing it twice and porting it later.
- **The upgrade renames the exact classes this plan rewrites.** Version 4 shifts the radius and shadow scales down a
  step: `rounded` becomes `rounded-sm` (97 usages), `shadow` becomes `shadow-sm` (82), `shadow-sm` becomes `shadow-xs`
  (26), `outline-none` becomes `outline-hidden` (64), `bg-gradient-to-*` becomes `bg-linear-to-*` (32). Running that
  codemod on the old classes is safe. Running it after we have introduced our own radius and shadow names is where
  mistakes hide.
- **It is only verifiable while the look is stable.** "Nothing moved" is a cheap test today and impossible mid-redesign.

The case against: D2. If iOS 15–16.3 users matter, skip this section. Phases 3 onward work unchanged on 3.4; only the
syntax of phase 3 differs (variables in `globals.css` plus config entries, as today).

### What the upgrade touches here

Run `npx @tailwindcss/upgrade` in `web/` (Node 20+; the repo is on 22), then check each item. Confirm the details
against the official upgrade guide at the time, since I am listing these from memory of it.

| Item                                       | Change                                                                                                                                                                                                                     |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `web/postcss.config.js`                    | `tailwindcss` and `autoprefixer` are replaced by `@tailwindcss/postcss`.                                                                                                                                                   |
| `globals.css` header                       | `@tailwind base/components/utilities` becomes `@import 'tailwindcss'`.                                                                                                                                                     |
| `tailwind.config.js`                       | Keep it for this PR via `@config`. It is dissolved into `@theme` in phase 3.                                                                                                                                               |
| `darkMode: ['class']`                      | Becomes `@custom-variant dark (&:where(.dark, .dark *));`.                                                                                                                                                                 |
| Custom `screens` (`xxs`, `xs`, `3xl`)      | Become `--breakpoint-*` variables.                                                                                                                                                                                         |
| Plugins                                    | `@tailwindcss/forms` 0.4.0 must move to 0.5.x. Typography stays. `@tailwindcss/container-queries` is removed: container queries are built in.                                                                              |
| `addUtilities` block (`scrollbar-hide`, …) | Becomes `@utility` rules in CSS.                                                                                                                                                                                           |
| `future.hoverOnlyWhenSupported`            | Delete: it is the default.                                                                                                                                                                                                 |
| `prettier-plugin-tailwindcss` 0.2.8        | Needs a current version to understand v4.                                                                                                                                                                                  |
| `rgb(var(--x) / <alpha-value>)` colours    | Keep working through `@config`. In phase 3 they become whole colours, and `bg-surface/50` is computed with `color-mix`. The two files with local triplets (`--cl-*`, `--cn-*`) need the same conversion.                   |
| Changed defaults the codemod cannot see    | Border colour defaults to `currentColor` (was `gray-200`), `ring` is 1px (was 3px), placeholder colour and button cursor change. The codemod adds a compatibility layer for borders; the rest shows up in the screenshots. |
| ESLint `text-primary-[3-6]00` rule         | Unaffected (it matches class strings).                                                                                                                                                                                     |
| iOS deployment target                      | 15.0 to 16.4 in `ios/App/Podfile` and the Xcode project. Android `minSdk 24` can stay: its WebView updates through the Play Store.                                                                                         |

---

## 3. Token architecture

Three layers. Components only ever use the second and third.

1. **Primitives**: raw ramps named by hue (`navy-900`, `gold-500`, `grey-100`). No meaning. Never used in a component.
2. **Roles**: what a value is _for_. Dark mode is a re-pointing of roles, so components need no `dark:` variants.
3. **Component tokens**: only where one component must differ from its role.

All of it lives in one file, `web/styles/tokens.css`, imported by `globals.css`.

### Colour roles

Utility names are chosen so they read naturally: `bg-surface`, `text-fg-muted`, `border-line`.

| Role              | Use                                          | Light             | Dark                    |
| ----------------- | -------------------------------------------- | ----------------- | ----------------------- |
| `page`            | Page background                              | `#F5F5F5`         | `#001026` navy          |
| `surface`         | Cards, sheets, inputs                        | `#FFFFFF`         | navy, one step lighter  |
| `surface-sunken`  | Tiles, wells, skeletons                      | `#ECECEC`         | navy, one step darker   |
| `surface-inverse` | Sidebar, footer, feature bands               | `#001026`         | navy, two steps lighter |
| `fg`              | Text                                         | `#001026`         | off-white               |
| `fg-muted`        | Secondary text (must hold 4.5:1)             | navy at ~65%      | off-white at ~70%       |
| `fg-subtle`       | Placeholders, disabled. Never readable text  | navy at ~45%      | off-white at ~45%       |
| `fg-inverse`      | Text on `surface-inverse` and `primary`      | `#FFFFFF`         | `#001026`               |
| `primary`         | Main action fill                             | `#001026`         | white (D5)              |
| `primary-hover`   |                                              | navy, lighter     | off-white               |
| `accent`          | Highlights, badges, the one emphasised thing | gold `#BE995B`    | gold `#BE995B`          |
| `accent-soft`     | Tinted background                            | gold at 8%        | gold at 12%             |
| `accent-fg`       | Gold used _as text_ on a light surface       | bronze ~`#7D5F2B` | gold `#C5AD81`          |
| `line`            | Hairline borders, dividers                   | navy at 12%       | white at 14%            |
| `line-strong`     | Control outlines, selected state             | `#001026`         | off-white               |
| `danger`          | Destructive fill and text                    | `#B41D1C`         | lighter red             |
| `success`         | Positive state                               | to pick           | to pick                 |
| `warning`         | Caution state                                | to pick           | to pick                 |
| `focus`           | Focus ring                                   | gold `#BE995B`    | gold `#C5AD81`          |

Contrast, checked:

- White on navy `#001026`: about 18:1.
- Navy on gold `#BE995B`: 7.2:1. Gold buttons take a **navy** label, never white.
- Gold `#BE995B` on white: 2.7:1. **Gold is never text on a light surface.** That is what `accent-fg` is for. The
  proposed bronze is about 5.9:1 on white and 5.4:1 on `#F5F5F5`; re-measure once the exact value is chosen.

Every value marked "~" or "to pick" gets fixed during phase 4 with a contrast check, in both themes.

### Radius roles

The reference uses full pills for every control and large radii (32–42px) for media, with square structural edges.

| Token             | Value    | Use                                                                 |
| ----------------- | -------- | ------------------------------------------------------------------- |
| `rounded-control` | `9999px` | Buttons, chips, toggles, single-line inputs, selects                |
| `rounded-field`   | `1rem`   | Multi-line controls (textarea, editor, chat bubble): pills break    |
| `rounded-card`    | `1.5rem` | Cards, sheets, popovers, modals                                     |
| `rounded-media`   | `2rem`   | Photos and image tiles                                              |
| `rounded-none`    | `0`      | Structural containers: page sections, sidebar, table rows, dividers |

`rounded-full` stays for avatars and dots. Everything else in Tailwind's radius scale is removed from the theme, so
`rounded-xl` stops compiling.

### Elevation

The reference has shadows on two elements in the whole page. Separation comes from surface contrast (`surface` on
`page`) and `line` hairlines.

| Token            | Value                            | Use                              |
| ---------------- | -------------------------------- | -------------------------------- |
| `shadow-overlay` | `0 4px 32px rgb(0 16 38 / 0.12)` | Things that float: menus, modals |
| `shadow-none`    |                                  | Everything else, including cards |

The 130 existing shadow usages mostly become a `border-line` or nothing.

### Type

Keep the existing named scale and make it the only one: `caption`, `body`, `lead`, `title`, `headline`, `display`. Add
one step, `small` (0.875rem), because `text-sm` is 558 usages of dense interface text that `caption` (12.8px) is too
small for and `body` too large. Then remove Tailwind's `xs`…`9xl` from the theme.

The reference sets almost everything at weight 400, including headings and buttons. Adopt that restraint: 400 for text,
500 for controls and labels, 600 reserved for genuine emphasis.

### Spacing, motion, layers

- **Spacing**: keep Tailwind's 4px scale. Add roles only for the recurring ones: `page-gutter`, `section-gap`,
  `card-padding`, `control-height-sm/md/lg`.
- **Motion**: `duration-fast` (150ms), `duration-base` (300ms, the reference's value), one `ease-standard`. The 20
  bespoke keyframe animations in the config are audited: delete the unused ones.
- **Z-index**: named layers (`z-nav`, `z-dropdown`, `z-modal`, `z-toast`) replace bare numbers.

---

## 4. Design direction

What to take from the reference, and what not to.

**Take**

- **Two colours and neutrals.** Navy does the work (text, primary actions, outlines). Gold is the accent and appears
  sparingly: one highlighted element per view, not a tint on everything.
- **Pill controls.** Filled navy for the primary action, 1px navy outline for secondary, bare text for tertiary.
- **Selected state by outline and a check icon**, not by a colour fill (the language and edition pickers).
- **Hairlines, not shadows.**
- **Large, calm media** with generous radius on flat grey tiles.
- **Navy bands** as the one dramatic surface (sidebar, footer, a feature section).

**Do not take**

- **The dimensions.** That page is a product showcase with 66px controls and 40px radii. Compass has dense screens
  (filters, chat, settings, profile forms). Take the language, scale it to an app: 36/44/52px control heights.
- **The textures and illustration.** They belong to that brand.
- **The commercial display faces** (D3).
- **Light-only.** The reference has no dark theme. Ours is designed from the navy bands: navy page, gold primary.

**Consequences worth knowing**

- `docs/ui-guidelines.md` used to say the warm, earthy palette was deliberate and must not be swapped for cooler
  colours. It now states this direction and lists, per role, the class to write until the tokens exist. Its legacy
  palette table is replaced in phase 6.
- Amber was the single brand colour. It now splits in two: actions go navy, highlights go gold. So `primary-NNN` (980
  usages) cannot be renamed mechanically. Each use is either an action or a decoration, and that needs a look.
- Buttons shrink from 20 colour variants to five: `primary`, `secondary` (outline), `accent` (gold), `ghost`, `danger`.
- Logo, favicon, Open Graph images and store listing art are amber and brown today. They need a decision of their own.

---

## 5. Phases

Each phase is one or more PRs. Phases 1–3 must produce **no visual change**.

### Phase 0: safety net

- A headless Playwright script (run from `node_modules`, since Claude-in-Chrome cannot reach localhost) that captures
  about 25 key screens in light and dark, at mobile and desktop widths, and diffs them against a stored baseline.
- Screens: home (signed out and in), profile view and edit, browse with filters open, chat list and thread, sign-up
  steps, settings, stats, referrals, compatibility questions, notifications, a modal, a dropdown, an empty state, an
  error state.
- Record the baseline on `main`.

**Status: partly done.** `web/scripts/ui-screenshots.mjs` captures 40 signed-out pages in light and dark, at desktop
and phone widths, and compares two sets:

```bash
yarn --cwd=web ui-screenshots capture before
yarn --cwd=web ui-screenshots capture after
yarn --cwd=web ui-screenshots compare before after
```

Signed-in screens (chat, filters, settings, profile editing) are not covered and still need a look by hand.

### Phase 1: Tailwind 4 (if D1 and D2 are yes)

Section 2. Exit test: screenshot diff is empty, `yarn --cwd=web build`, `lint`, `typecheck` and `test` pass, the
Android and iOS shells render.

**Status: done.** The iOS deployment target is raised to 16.4 (D2 decided:
yes). Still open: a look at the signed-in screens, `pod install`, and a build of the Android and iOS shells.

What the upgrade tool did not handle, and will bite again in later phases:

- **Unlayered CSS beats every utility.** Tailwind 4 puts utilities in a real cascade layer. All custom rules in
  `globals.css` now sit inside `@layer utilities` so they keep their old precedence. New custom CSS goes inside a
  layer too.
- **Custom rules come after responsive variants now.** Tailwind 3 emitted `lg:pb-0` after custom CSS; Tailwind 4
  emits it before. A custom single-class rule paired with a responsive utility for the same property must state the
  breakpoint itself (see `.pb-page-base`).
- **`hidden` no longer beats every display utility.** Display utilities are emitted alphabetically, so a bare
  `hidden` loses to `inline`, `inline-block`, `inline-flex` and `table` on the same element. Use `max-lg:hidden`
  instead of `hidden lg:inline-flex` when the base class already sets one of those.
- **`leading-*` outranks the line height a size utility carries**, including a responsive or important one
  (`sm:text-xl`, `text-lg!`). Where the old rendering depended on the size winning, the line height is now written
  with it (`sm:text-xl/7`, `text-lg/7!`).
- **`bg-opacity-*` and `ring-opacity-*` are gone.** The opacity goes on the colour (`ring-ink-1000/5`).
- **`@container` works now.** The plugin was never loaded under Tailwind 3, so the two existing `@container`
  classes did nothing until this upgrade.
- **`@apply` cannot take a plain custom class.** The one use (`select`) is written out.

### Phase 2: tokens, pointing at today's values

- Create `web/styles/tokens.css` with the three layers of section 3.
- Roles point at the **current** warm palette (`surface` = today's `canvas-50`, `fg` = `ink-900`, `primary` = `cta`…),
  and radius and shadow roles at today's most common values. Nothing changes on screen.
- Dissolve `tailwind.config.js` into `@theme`.
- Point `--cl-*` and `--cn-*` at the global tokens.

Exit test: screenshot diff is empty.

**Status: done.** Verified by compiling the stylesheet before and after and comparing every rule, not by
screenshots: the same selectors come out with the same declarations, apart from how colours are written.

Notes for the later phases:

- Colour variables hold whole colours now (`rgb(247 244 239)`), not channel triplets. `rgb(var(--color-x))` is
  wrong; write `var(--color-x)`, and `color-mix(in srgb, var(--color-x) 50%, transparent)` for transparency.
- The role is `primary`; the amber ramp is still `primary-50`…`950`. Both exist until phase 3 removes the ramp.
- `--color-yes-*` and `--color-no-*` are renamed `--color-teal-*` and `--color-scarlet-*`, after their utilities.
- `bg-green-200` renders in the light theme for the first time (4 usages). Its value was a hex in a slot that
  expected a triplet, so it produced nothing; it is now the pale green that was intended.
- Dropped from the old config because nothing used them: 20 keyframe animations, `ease-bouncy`, `grid-cols-15/16`,
  and the `h-screen` overrides (their value was invalid CSS, so they already fell back to Tailwind's `100vh`).
- Not created yet: spacing roles and z-index layers. Nothing uses them, and their values are better chosen when
  phase 3 reaches the components that need them.

### Phase 3: move components onto roles

Shared primitives first, because they carry most of the surface area:

1. `buttons/button.tsx` (collapse the variants), `widgets/input.tsx`, `select.tsx`, `checkbox.tsx`, `short-toggle.tsx`,
   `choices-toggle-group.tsx`, `radio-toggle-group.tsx`, `slider.tsx`.
2. `widgets/card.tsx`, `surface.tsx`, `container.tsx`, `table.tsx`, `alert-box.tsx`, `info-box.tsx`, modals, dropdowns,
   tooltips.
3. Page shell: `page-base`, sidebar, bottom nav, header.
4. Feature folders, one PR each: profile, chat, filters, home, sign-up, settings, stats, referrals, the rest.

Method per folder:

- A codemod handles the unambiguous cases: `text-ink-900` to `text-fg`, `bg-canvas-50` to `bg-surface`,
  `border-canvas-200` to `border-line`, `text-sm` to `text-small`, and so on, from a mapping table kept in the PR.
- The ambiguous ones are done by hand: every `primary-NNN`, every radius, every shadow, every `dark:` override
  (most disappear), every hex literal and inline colour.
- Small deviations from the baseline are acceptable here when two near-identical values collapse into one role. Each
  is listed in the PR.

Then lock it:

- Remove the old ramps and Tailwind's default colour, radius, shadow and font-size scales from the theme.
- Lint rule: no arbitrary values for colour, font size or radius, and no hex literals in `.tsx`. Exceptions are
  disabled per line with a reason, as the existing `text-primary` rule does.

### Phase 4: the new look

- Add the new values as a second theme under `[data-theme='navy']` in `tokens.css`, with a dev-only switch. Both
  themes run side by side on the same build.
- Tune in the browser: navy and gold values, the status colours, both dark and light, every contrast pair.
- Change the shapes: pill controls, card and media radii, hairlines for shadows.
- Fix what tokens cannot express: layouts that assumed a square button, chips that wrap, inputs with icons inside a
  pill, focus rings on pills.
- When it holds across the phase 0 screens, make it the default and delete the old theme. New baseline.

### Phase 5: page by page

Tokens change the paint, not the composition. Go through the phase 0 screens against section 7 of
`docs/ui-guidelines.md` (the "looks generated" list): uniform card grids, decorative gradients, eyebrow labels,
shadow under everything, one radius everywhere, arrows on every link. Home and profile first, since they are what a
visitor judges.

Also outside `web/`:

- Email templates (`backend/email/emails/utils.tsx`, `welcome.tsx`).
- Android `colors.xml`, splash and status bar; the iOS launch screen and loading page; `theme-color` and the manifest.
- Charts on the stats page: a navy and gold categorical palette, checked for colour-blind separation.
- Logo, favicon, Open Graph images.

### Phase 6: close out

- Finish `docs/ui-guidelines.md`: the direction and roles are already there. Replace the "class to write today"
  column with the real role utilities, and the legacy palette table with the new palette and its contrast figures.
- Update the styling line in `web/CLAUDE.md` (`bg-surface`, `text-fg` instead of `bg-canvas-50`, `text-ink-900`).
- Delete this plan, or reduce it to a short record of the decisions.

---

## 6. Risks

| Risk                                                     | Mitigation                                                                                          |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Tailwind 4 breaks older iOS users                        | D2, decided on analytics before phase 1.                                                            |
| Silent default changes in v4 (border colour, ring width) | Phase 0 screenshots, taken before the upgrade.                                                      |
| The `primary` split is judged wrongly in bulk            | Done by hand per folder in phase 3, reviewed on screenshots.                                        |
| Pills on controls that wrap or grow                      | `rounded-field` for anything multi-line. Check German and French, which run longer.                 |
| Gold used as text fails contrast                         | `accent-fg` role, and a lint rule against `text-accent`, like today's `text-primary-[3-6]00` rule.  |
| Long-lived branch conflicts with ongoing feature work    | Phases 1–3 merge to `main` continuously, since they change nothing visible. Only phase 4 is a flip. |
| Dark theme treated as an afterthought                    | Every phase 0 screen is captured in both themes, and phase 4 tunes both together.                   |
