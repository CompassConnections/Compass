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
| `fg-inverse`      | Text on `surface-inverse` and dark fills     | `#FFFFFF`         | `#FFFFFF`               |
| `fg-on-primary`   | The label on a `primary` fill                | `#FFFFFF`         | `#001026`               |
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
  palette table is replaced in phase 7.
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

**Status: done**, apart from the larger text sizes and shadows listed at the end of this section.

**Read this before renaming any class.** Tailwind 4 emits utilities in alphabetical order, and when an element
carries two classes for the same property, the one later in the stylesheet wins. Two consequences:

- **A rename can flip an override.** A component has `bg-canvas-50` and a caller passes `bg-primary-100`: the caller
  wins, because "primary" sorts after "canvas". Rename the component's class to `bg-surface` and the component wins
  instead, because "surface" sorts after "primary". Nothing in the diff shows it.
- **Some overrides already stopped working at the Tailwind upgrade.** Tailwind 3 ordered by the theme (`text-sm`
  before `text-lg`); Tailwind 4 orders by name (`text-lg` before `text-sm`). A caller passing `text-lg` to a
  component that sets `text-sm` gets small text today.

The fix is `cn()` in `web/lib/util/cn.ts` (clsx plus tailwind-merge): the later argument wins and the earlier
conflicting class is removed, so the stylesheet order stops mattering. The method for every shared component is
therefore:

1. Replace `clsx(own classes, className)` with `cn(own classes, className)`.
2. List what callers pass in `className`, and for each conflicting class work out who wins today. Where the caller's
   class has never taken effect, remove it (it becomes live under `cn()` and would change the screen).
3. Only then rename the component's own classes to roles.

Leaf markup with one static class string and no `className` prop needs none of this: rename freely, as long as the
string does not itself hold two classes for the same property.

`Button` (`components/buttons/button.tsx`), done this way:

- Variants renamed at all 111 call sites: `indigo` and `cta` are `primary`, `gray-outline` is `secondary`,
  `gray-white` is `ghost`, `red` is `danger`, `red-outline` is `danger-outline`, and the old tinted `primary` is
  `accent`.
- Removed, unused: `green-outline`, `sky-outline`, `yellow`, `gradient`, `gold`.
- `green`, `gray`, `blue`, `indigo-outline`, `yellow-outline` and `gradient-pink` are gone: their 21 uses are
  `secondary` now (Martin's decision). This is a visible change on those buttons, and it leaves the default confirm
  button in `ConfirmationButton` as an outline next to a ghost "Cancel".
- Deviations: the 19 former `cta` buttons go from an 8px to a 6px radius, the same as every other button. Four caller
  classes that never took effect are removed (`flex` on two buttons, `rounded-lg` and `px-3` on one each).

`Input`, `Select`, `Checkbox`, `ShortToggle` and `ChoicesToggleGroup`, done the same way:

- All merge with `cn()` and use roles where a role has today's value. Their `rounded-xl`, `border-canvas-300` and
  amber hover and focus borders stay as they are: no role has those values yet.
- Three search inputs get their `shadow-md` back, and an `Input` with `error` gets red text again as well as a red
  border. Both worked under Tailwind 3 and stopped at the upgrade.
- 21 caller classes that never took effect are removed, so the screen stays as it is. They record what someone
  meant, so they are listed here in case the intent is wanted back:
  - `components/filters/location-filter.tsx`: `h-8 rounded-none bg-canvas-0 px-1` (a compact, borderless field).
  - `h-10` on the inputs in `search-as-member-filter.tsx`, `multi-checkbox.tsx` and three admin search boxes.
  - Fixed widths on plain inputs, which render full width: `w-52` (three fields) and `w-20` in
    `optional-profile-form.tsx`, and `w-72`, `w-64`, `w-24`, `w-20` on four admin inputs, one of them with `h-8`.
  - On `Select`: `rounded-md` on the two age selects, and `text-ink-500` in `filters/search.tsx`.
- `Slider` is untouched: it merges nothing a caller overrides, and none of its colours has a role.

From here on components may change how they render when that is what it takes to sit on a general token (Martin's
call). What moved:

- **One radius for buttons and inputs**: `rounded-control`, now 8px. Buttons were 6px, inputs and selects 12px.
  Chips and toggles stay `rounded-full` until the redesign makes the token fully round.
- **Control borders** are `line` (was a slightly darker tan), with `accent` on hover and `focus` when focused.
  Inputs and selects lose their faint shadow.
- **Text in controls** is `fg`: typed input text and the `secondary` button's label were a step lighter.
- **Disabled** text is `fg-subtle`; a disabled `ghost` button is half opacity.
- **`secondary` hover** is `surface-sunken`. **`accent`** buttons are the `accent-soft` tint, not tan.
- **Checkbox** outline is `line-strong`. **Switch** off-track is `line-strong` at a quarter strength, the knob is
  `surface` in both themes, and the warning switch uses `warning`.
- **Floating surfaces** share one recipe, `overlay` in `components/widgets/surface.tsx`
  (`bg-surface rounded-card shadow-overlay ring-1 ring-line`): the three dropdown menus, the question-mark
  popover. The modal panel and the `surface` card recipe use `rounded-card` too (12px; they were 12px and 16px).
- **Tooltips** are the inverse surface with light text, in both themes. They were an amber-tinted box with a border.
- **`Card`** is a hairline with no hover shadow. **`Table`** text is `fg`.
- **The shell** (sidebar, mobile drawer, footer) is `surface-inverse` with `fg-inverse` text; hover is that text at a
  tenth strength, the current page is `accent`. Sidebar text was a hardcoded cream (`#f3e4ce`) and is now white. The
  bottom nav gets a visible hairline (its border was white on cream).
- **New role, `fg-on-primary`**: the label on a `primary` fill. Separate from `fg-inverse` because in the redesign's
  dark theme the primary button is white with a navy label while the navy bands keep light text.
- Deleted, unused: `Container`, `AlertBox`, `InfoBox`, `RadioToggleGroup`, `useThemeColors`, the `green` and `red`
  pill colours, and the `.sidebar-text` and `.body-bg` rules.

Not mapped, on purpose: the amber glow under a selected pill (it has to change together with `MultiCheckbox`), and
the orange banner in `page-base.tsx`.

`yarn --cwd=web ui-screenshots conflicts` lists every rendered element that carries two classes for the same
property. Run it after moving a component: it catches the override flips described above. Ten such elements exist on
the signed-out pages today, none from this work.

A trap when checking overrides: an `Input` with `searchIcon` puts the caller's `className` on a wrapper, not on the
`<input>`. A width that looks dead against the input's `w-full` is live there.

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

**The profile form** (`optional-profile-form.tsx`, `required-profile-form.tsx` and the controls they use), standardised
on purpose rather than kept as it was:

- **One typeface.** A base rule forced the system UI font onto every `button`, `input` and `label` in the app, so a
  `<label>` pill sat in Roboto beside a `<div>` pill in the body face, and an input's placeholder did not match the
  textarea under it. The rule is gone: controls inherit the body face. This affects the whole app, not only the form.
- **One field spec**, in `components/widgets/form-field.ts`: `fieldLabel` (14px medium, the strongest line),
  `fieldHelp` (14px muted; the global `.guidance` class matches it), `fieldSubLabel` (12.8px, for "Min", "Feet",
  "Details"), and three `fieldWidth`s: `short` for a number, `medium` for a choice or a search, `full` for text.
  Labels were lighter than the help text under them.
- **One pill**, in `components/widgets/pill.ts`, used by both `ChoicesToggleGroup` and `MultiCheckbox`. They had
  drifted: different fonts, backgrounds and focus rings. The amber glow under a selected pill is gone from both.
- **Section headings** are real headings (`font-heading text-lead`), sentence case. They were 10px tracked-out
  uppercase labels in the accent colour.
- **Textareas** share `fieldTextarea`, matching `Input`. The "Add" button beside a search field is as tall as the field.
- The sizes that are left in the form are `text-lead` (section), `text-small` (labels, help, pills) and
  `text-caption` (sub-labels).

It was checked on a temporary page that mounts the form without signing in. `/profile` itself, with real data, has
not been looked at.

**The rest of `components/` and `pages/`**, in one pass:

- **Every class merge is `cn()`.** `clsx` is gone from `components/`, `pages/` and `hooks/` (252 files). Where a
  component put the caller's `className` before its own classes (71 places, `Row` and `Col` among them) it now comes
  last, so the caller wins. Thirteen rendered elements had two classes for the same property; the later one now wins
  on each, and none carries a conflict any more.
- **About 3,400 ramp-step classes renamed to roles**, by a script, in 251 files:

  | Was                                                 | Now                                            |
  | --------------------------------------------------- | ---------------------------------------------- |
  | `text-ink-800`…`1000`, `text-primary-900`           | `text-fg`                                      |
  | `text-ink-600`, `700`                               | `text-fg-muted`                                |
  | `text-ink-400`, `500`                               | `text-fg-subtle`                               |
  | `text-primary-700`, `800`                           | `text-accent-fg`                               |
  | `bg-canvas-0`, `50` / `100` / `25`, `200`, `300`    | `bg-surface` / `bg-page` / `bg-surface-sunken` |
  | `bg-canvas-900`, `950`                              | `bg-surface-inverse`                           |
  | `bg-primary-50`, `100` / `500`, `600`               | `bg-accent-soft` / `bg-accent`                 |
  | `bg-cta`, `bg-cta-hover`                            | `bg-primary`, `bg-primary-hover`               |
  | `border-canvas-200`, `300`, `border-ink-200`, `300` | `border-line`                                  |
  | `border-primary-300`…`500`                          | `border-accent`                                |
  | `ring-primary-300`…`500`                            | `ring-focus`                                   |
  | `text-sm`, `text-xs`, `text-base`                   | `text-small`, `text-caption`, `text-body`      |
  | `rounded-xl`, `rounded-2xl`                         | `rounded-card`                                 |

- **Muted text is darker, on purpose.** `fg-muted` is the old `ink-700` (6.3:1) and `fg-subtle` the old `ink-600`
  (4.9:1), so text that was `ink-500` (3.2:1, failing AA, 440 uses) now passes. All three text levels clear AA.
- Smaller shifts that come with it: `text-xs` is 12.8px (was 12px), `text-base` has the body line height (1.6, was
  1.5), `rounded-2xl` corners are 12px (were 16px), control borders one shade lighter, links no longer darken on
  hover (`primary-800` and `primary-700` are the same role).
- **Still raw**, because no role fits or the use needs a look: `text-ink-300` (30), `bg-ink-*` (about 45),
  `border-primary-200` and `ring-primary-200` (43), `text-primary-300`…`500` on dark surfaces (22), `text-white`,
  and the `cta-soft` sign-up colours. `rounded-lg` and `rounded-md` are untouched: they are a mix of controls,
  thumbnails and small panels, and each needs deciding before `rounded-control` becomes fully round.

Checked signed in (browse, own profile, profile edit, messages, notifications, settings, compatibility, referrals,
vote, events) at desktop and phone width: before and after are the same layout, with the text and border shifts above.

**The last raw classes** (another 865 in 194 files), mapped by judgment, and the lock:

- **Status colours got full sets**: `danger` / `danger-fg` / `danger-soft`, `success` / `success-fg` /
  `success-soft`, `warning` / `warning-fg` / `warning-soft`. The fill is for backgrounds, borders and icons, `-fg` is
  the text colour that clears AA, `-soft` is the fill at low strength. Every `red-*`, `green-*`, `yellow-*`,
  `amber-*` and `orange-*` class went to one of these.
- **`teal` and `scarlet`** were the grey "yes" and "no" ramps. They are `success` and `danger` now, which is what
  the names always claimed. Anything that used them turns from grey to green or red.
- **Other hues are gone**: `blue` (links) is `accent-fg`; the pink, purple and blue gender icons are `fg-muted`;
  `gray`, `stone` and `neutral` are the surface, text and line roles.
- **`text-white`** is `fg-on-primary` where the same element has the primary fill, `fg-inverse` elsewhere.
  Translucent white on the dark bands (`border-white/10`) is `fg-inverse` at that strength.
- **Soft amber borders** (`border-primary-200`, `ring-primary-200`) are `accent` at 30%.
- **Radius**: `rounded-lg` and `rounded-md` are `rounded-field` (8px today; it stays modest when `control` goes
  fully round, so hand-rolled boxes do not turn into pills). `rounded-sm` and `rounded-xs` are a new
  `rounded-detail` (4px) for checkboxes, tags and focus outlines. `rounded-3xl` is `rounded-media` (24px).
- **Variables**: inline `var(--color-primary-500)` and friends point at roles. The member heatmap has its own
  five-step `--color-ramp-1`…`5`, since a chart needs steps of a colour, not a role.
- **Left raw on purpose**: solid `white` and `black` (photo scrims, the QR code, the Google and Apple buttons, the
  logo), and the `cta-soft` colours of the sign-up button, which is a component token.

**Locked.** `web/eslint.config.mjs` now fails on a palette-step colour (`text-ink-600`, `bg-red-500`), an off-scale
radius (`rounded-lg`) or an off-scale text size (`text-sm`, `text-xs`, `text-base`). It passes on the whole of
`web/`. Not locked yet: larger text sizes (`text-lg`…`text-6xl`, about 150 uses, and arbitrary `text-[Npx]`), shadows,
and arbitrary colour values.

**Then the arbitrary values**, which the passes above had missed because they only matched named classes:

- Every text size is on the named scale: `text-lg` and `text-xl` are `text-lead`, `text-2xl` is `text-title`,
  `text-3xl` and `text-4xl` are `text-headline`, larger is `text-display`; `text-[11px]` and the like go to the
  nearest step (up to 12px `caption`, to 14.5px `small`, to 17.5px `body`, to 22px `lead`). 229 uses.
- Arbitrary radii (`rounded-[3px]`) are roles. Two hex colours are roles.
- 155 fixed sizes in square brackets (`h-[1.1rem]`, `w-[18px]`, `w-[200px]`) are on the spacing scale (`h-4.5`,
  `w-50`). 112 were exact; 43 moved by a pixel or less to land on the 2px grid.
- The lint rule covers all of these now.

**Then the last hand-written values:**

- **Shadows**: one shadow is left, `shadow-overlay`, for things that float. The card recipe (`surface`) is a
  hairline with no shadow, and `surfaceHover` changes only the edge colour. 14 coloured glows under buttons, pills and
  leaderboard avatars are gone, as are the dark-mode inset highlights that paired with the card shadows.
- **Fluid text**: the 31 `text-[clamp(...)]` sizes are scale steps. A new step, `text-page-title` (31→49px), sits
  between `headline` and `display` for the h1 of a content page; `display` is a hero size.
- **Inline styles**: literal font sizes moved to scale classes (29 places); the profile name and headline use
  `text-display` and `text-title`. Chart colours are role variables, so the charts follow the theme (they were
  light-mode literals in both).
- **Icon sizes** are named: `size-icon-xs` (14px), `size-icon-sm` (16px), `size-icon` (20px), `size-icon-lg` (24px).
  455 `h-N w-N` pairs became `size-…`; those from 12px to 28px took the nearest icon size, larger ones `size-N`.
- **The eyebrow class is `microcaps`**, not `font-microcaps`. `cn()` reads any `font-…` class as a font family, so
  `font-dm-sans` next to it silently removed it. A custom class must not start with a Tailwind prefix
  (`font-`, `text-`, `bg-`, `p-`, …).
- Lint also rejects `shadow-[…]` and `text-[clamp…]` now.

Left by hand, each with a reason: computed values in square brackets (`calc()`, `var()`, percentages); two
`em`-relative text sizes (inline code, footnote marks); the seven gradient pairs that colour generated avatars in
`profile-avatar.tsx`; the loading and constellation animations' own variables; a drawing of a phone and its shadow;
recharts axis ticks, which take numbers; Open Graph images, which are rendered without CSS variables; and the
`theme-color` meta tags in `_document.tsx`, which must be literals and should be updated with the palette in phase 4.

**Classes that came alive at the Tailwind upgrade.** Tailwind 4 accepts any number on the spacing scale, so classes
that did nothing under Tailwind 3 started applying. There were 24: `w-50` (12), `w-34`, `w-42`, `w-18`, `w-13`,
`h-13`, `h-15`, `w-100`, `-mt-0.75` and `bottom-50`. The last one pushed the modal's close button off the screen and
is removed. The widths look intended and are left on.

Phase 3 is done. The primitives in `tokens.css` are now referenced only by the roles, so phase 4
can replace them freely.

### Phase 4: the new look

**Status: done.** The new theme is the only one. `web/styles/tokens.css` holds roles and scales and nothing else:
about 45 values for light and 35 for dark. The warm palette, its ramps and the `?ui-theme` switch are deleted.

Decided:

- **Light**: `#F5F5F5` page, white cards, navy text and primary buttons. The sidebar, footer and dark bands are the
  reference's footer slate, `#272E3A` (Martin).
- **Dark**: page `rgb(10 10 12)`, near-black rather than navy, with neutral greys (Martin). Cards `#15161A`. The
  sunken role is _lighter_ than a card (`#23242A`), because it is mostly hover rows, loading bars and chips.
- **Primary button**: navy with a white label; white with a near-black label in dark. On hover it turns gold with a
  dark label in both themes (8.8:1), over 300ms. The reference keeps a white label on gold, which is 2.2:1.
  `fg-on-primary-hover` is the role for that label.
- **Sign-up button**: the one gold fill at rest.
- **Shape**: controls are pills, fields 16px, cards 24px, media 32px.
- **Focus**: navy in light, gold in dark and on any dark band.
- **A dark band is a small dark theme.** Inside `.bg-surface-inverse` the ordinary roles (`fg-muted`, `line`,
  `accent-fg`, `primary`…) resolve to values that work on the band, and a light surface nested inside one (the menu
  that opens from the sidebar) gets the light values back. Components need no "on dark" variants.
- `success` and `warning` have no counterpart on the reference and are my picks.

Checked with an audit that visits 37 pages (8 signed in, 29 public) at desktop and phone width in each mode and
flags text below WCAG AA against its real background, and pill-shaped elements whose label wraps. Light: one real
contrast failure (accent links in the footer, fixed by the dark-band rule), one stat bar whose labels assumed a dark
fill (fixed), two buttons wrapping at phone width (fixed). Dark: the same stat bar, nothing else.

Outside `web/`, done: the email palette and its dark-mode overrides (navy pill button, white in dark clients), the
native status bar, the `theme-color` tags, the manifest, the Android notification colour, the profile share image.
Not done: the app icon, the splash images and the favicons are image assets; they contain no brand colour I could
find in the SVGs, but the PNGs were not inspected.

### Phase 5: page by page

Tokens change the paint, not the composition. Go through the phase 0 screens against section 7 of
`docs/ui-guidelines.md` (the "looks generated" list): uniform card grids, decorative gradients, eyebrow labels,
shadow under everything, one radius everywhere, arrows on every link.

Also outside `web/`:

- Email templates (`backend/email/emails/utils.tsx`, `welcome.tsx`).
- Android `colors.xml`, splash and status bar; the iOS launch screen and loading page; `theme-color` and the manifest.
- Charts on the stats page: a navy and gold categorical palette, checked for colour-blind separation.
- Logo, favicon, Open Graph images.

#### Phase 5 backlog: found in the full-page audit (2026-11-23)

All 41 signed-in pages were screenshotted and every button, field and heading measured. The control and
heading inconsistencies are fixed (one field recipe in `form-field.ts`, one heading set in `headings.ts`, three
control heights; see `docs/ui-guidelines.md`). What is left, not started unless marked:

1. **Markdown pages onto the doc layout.** Done. Constitution is on `DocPage` with the table of contents, like
   Privacy, Terms and Safety. Financials, Support, Members and Security are on `GuidePage`: the same header and
   typography, no table of contents, because a handful of short sections does not need one. Security moved from
   JSX and `t()` keys to `public/md/security.md` with French and German siblings. The bold lead-ins on the
   bulleted lists in Financials, Support and the Constitution's decision thresholds are gone; the Constitution's
   numbered clause names stay bold, since they are what a clause is cited by.
2. **Stats hero.** Dropped. The premise no longer holds: the FAQ's closing block and the home page's closing
   band use the same navy surface, so it is the app's device for the one feature statement on a page, not a
   one-off. The stats redesign also cut the band from five numbers to three and made the rest of the page plain
   surfaces with bars in one colour, so the band is the only strong block there; a row of plain figures would
   put the member count at the same weight as the charts under it.
3. **Icon-tile card grids.** Done. Download is a hero, three rows between hairlines and one closing section,
   with no icon tiles, no nested cards and no entrance animations. Organization is the native apps' stand-in
   for the footer, so it is built from the footer's link data (`FOOTER_COLUMNS`), as groups of plain links.
   Help had already been rebuilt without the tile grid, and there is no Social page any more (the channels are a
   section of Contact).
4. **Short pages end abruptly.** Done. `PageBase` gives `main` a minimum height of one screen whenever the
   footer is shown, so the footer starts below the fold on every page, not only the five listed. Not in the
   native apps, which have no footer.
5. **Contact page.** Done before this pass: it has an intro, labelled fields and a visible send button.
6. **Donate.** Done. The embedded Open Collective form is gone. The page is a short intro with the spent and
   donated figures from `FINANCIALS`, one button that opens Open Collective in a new tab, and links to Support
   and Financials.
7. **Constellation page.** Done. The sky is a night sky in both themes (navy in light, near-black in dark) with
   gold lines and white stars, the title and captions take the dark band's light text, and the gold glow at the
   centre is turned down so it no longer hazes the navy.
8. **Stray control heights.** Done except the home hero buttons (52px), which wait for the phase 6 redesign of
   that page. "New Message" was 38px because the `accent` button colour set its own `py-2`; that is removed,
   which also covers the other `accent` button (the option picker's). The connection chips and "Write public
   endorsement" are 36px; "Share Compass" and "Message {name}" are 48px. The importance and status tags (26 to
   28px) are tags, not buttons, and are fine.
   Found on the way: the hide, save and message buttons on a profile card were 24px, two of them stretched to
   36px tall. All three now take one shape, `compactIconButton` (28px), and float over the end of the name on
   desktop so they no longer shorten it.
9. **Heading exceptions.** Done. The proposal page's title and the constellation overlay title are on
   `screenTitle`. Settings was redesigned around the heading problem: the six cards with icon circles are three
   plain sections (Appearance, Privacy, Account) under `sectionTitle` headings with rows between hairlines, the
   section index is gone, units are a pill choice like the theme, row actions are `quiet` buttons, and deleting
   the account is the last row of Account. The Notifications tab follows the same sections. Switches are ink
   when on, app-wide.
10. **Unused translations.** Done. 204 more keys that nothing in the code referenced, as a literal or through a
    built key such as `profile.language.${code}`, are removed from `fr.json` and `de.json`.

### Phase 6: redesign the home and about pages

Status: not started. Martin brings the creative ideas; this section records what is already decided.

Phases 1 to 5 changed how every page is painted. They did not change what the two pages that matter most say or
how they are built. Home and about decide whether a visitor signs up, so they get a redesign of their own: layout,
visuals and wording together, not another token pass. The aim is a page that catches a visitor and that no other
product could have written.

**Positioning to lean into**:

The list has two halves that are one value at two levels: the platform says what it does, and the members say

what they mean.

Must have, about the members:

- **Direct.** Leads the list. Members say what they are looking for and what will not work, often in the second
  message, and take a clear no without drama. Their own word for it is "forthright".
- **They talk about the fit itself, early.** Members
  ask each other outright whether their values, the way they live and what they want from life would go
  together: children, where to live, how they spend money and time, what kind of relationship. Most people find
  this out over months, as it unfolds. Here it is one of the first conversations, so a mismatch is cheap and what follows starts on known ground.
- **They read before they write.** A first message answers what the profile says.
- **Sincere and truth-seeking.** Their own words. They admit what they do not know and define vague terms ("what
  would being friends look like to you?").
- **Warm while blunt.** Candour is offered as a kindness. The page must not read colder than the members are.
- **Ethically motivated.**
- **Intellectually curious.**
- **Open about the kind of connection.** Friend or partner, and a no to one regularly becomes a yes
  to another.

What members are leaving behind (a concern most of them voice):

- **On other apps they cannot find anyone to talk to.** What they describe is every profile saying the same
  four subjects and nothing about what the person thinks, so there is no one to recognise and nothing to answer.
  The feeling behind it is being out of place, more than looking down on anyone.
- **On the page this is shown, never said.** No "normies", no list of what other people talk about, no line about
  other apps. Children, travel, hobbies are fine subjects, and plenty of members have them. The
  difference to show is that a profile here goes past them: what the person believes, what they changed their
  mind about, what they will not compromise on.
- **What it asks of the pages:**
  - the members in the hero rotation and in "Who's here" are picked for profiles that say something only that
    person would say;
  - the made-up profiles of the animation do the same, and none of their headlines is a list of hobbies;
  - "Who's here" names the unusual make-up of the membership in numbers, which tells this visitor they would
    not be the odd one out.

Must have, about the platform:

- **A transparent algorithm.** You set the weights and can read the source.
- **Evidence-based.** Open scoring, live numbers, published books. Used for the platform, not as an adjective for
  the people.

Shown as numbers in "Who's here", never as adjectives (most of our members are):

- Secular
- Vegan
- Impact / altruist
- Neurodivergent

> Compass is a place to find a partner, a friend or a collaborator, for people who would rather hear the truth
> early than be flattered. You write a long profile, and the people who write to you have read it: a first
> message has to answer what you wrote. Then members do something unusual. They ask each other, plainly and
> early, whether their values and the lives they want would fit, instead of finding out over months. Often the
> answer is no, said kindly, and a no to dating regularly becomes a yes to friendship.

**Fears the pages must answer.** Compass presents itself as a project (donations, volunteers, no investors), which
is what makes "no ads, no hidden algorithm" believable. The same framing raises three doubts in a visitor who is
deciding whether to spend an hour on a profile. Home and about must answer each one in plain words, with a fact
and not a reassurance:

- **Fear that it will vanish.** Nobody wants to invest hours in a profile on something that looks like one
  person's side project that may be abandoned next year. The answer to give: Compass will not vanish. Hosting
  costs less than $100 a month, which is low, and the founder covers it from his own pocket, for good, whatever
  donations come in. Say the figure: a number is what makes the promise checkable.
- **Fear that it is empty.** "Small volunteer project" can read as "nobody is here", which is the real obstacle to
  joining a directory. The answer to give is still open (see below): it has to be true for the visitor's own area,
  and the empty-room email already admits that in some places it is not.
- **Fear that nobody is accountable.** If something goes wrong (harassment, a data request), is there anyone to
  answer? The answer to give: a named person, how to reach them, and what happens to a report. The exact wording is
  open (see below).

**Decided:**

- **The home clips go.** `search-demo-*.mp4` in the hero (and `search-alert-*.mp4`) are screen recordings. They
  were recorded in the old cream theme, weigh megabytes, cannot follow the theme or the language, and go stale with
  every UI change.
- **In the hero, a profile instead of the clip.** A real member's profile, rendered with the real profile
  components, not a screenshot. It stays sharp at any size, follows light and dark, and cannot drift from the
  product because it is the product.
  - **One member per day, the same for every visitor.** The page is static and rebuilt on a timer; the member
    is drawn at random among the spotlighted ones, with a draw that holds for the day (until 2026-12-09 each day
    took the next one in turn). No single person becomes the face of Compass, and nothing rotates in front of
    the reader.
  - **Not shown again in "Who's here".** The row is drawn at random among the other members, as long as at least
    four of them consent; with fewer, it is drawn among everyone, the hero included, rather than left out
    (`pickHomeMembers` in `web/lib/home/home-data.ts`).
  - **Chosen on the server, never in the browser.** A member picked at load would either flash in after the
    text or shift the layout, and would be missing from the HTML a search engine reads. Picked at build, the
    profile is in the served page from the first byte.
  - **Not a carousel.** Sliding heroes are a known bad practice: visitors rarely see past the first slide and
    the movement pulls the eye from the button.
  - A member who withdraws consent or leaves is gone at the next rebuild, and a rebuild is triggered when
    consent changes so it does not wait a day.
  - On a space landing page the turn is taken among members of that space only.
- **Below the hero, a coded animation driven by scroll** takes over what the clip was showing and carries the
  positioning. It must read as a still picture with `prefers-reduced-motion` or without JavaScript.
  **It is built from the real components, never from copies,** so it cannot drift from what a signed-in member
  sees:
  - the result card, the profile sections, the filter chips, the message composer with its counter and the
    conversation bubbles are the ones the app renders, given made-up data as props;
  - a component that fetches its own data is first split into the part that fetches and the part that draws,
    and both the app and the animation use the part that draws. This refactor is part of the work, and is the
    first thing to scope when the build starts;
  - the 200-character minimum and the check on Sam's message come from the same constant and the same function
    the composer uses (`common/src/moderation/first-message.ts`), and a unit test fails if Sam's message would
    be refused by the current rules;
  - the animation's four stills are in the screenshot checks, so a change to a shared component shows up there;
  - only the motion between the steps is written for the page.

  It walks through four steps, in this order:
  1. **Search.** A query and a few filters narrow the results.
  2. **View a profile.** One result opens, long enough to show there is something to read.
  3. **Message them.** A first message that answers specific points of that profile, at least 200 characters like
     a real one.
  4. **Get a response.** A reply that is direct and warm: it says plainly what the person is and is not looking
     for, asks about the one point where their lives might not fit, and proposes what the connection could be.

- **The example exchange is written for the page.** Both people are made up. It is modelled on how members write,
  and never lifted from real private messages.
- **The proposal screenshot on the about page goes too.** Either rebuilt in code from the vote components, or
  removed if the section works without it.
- **The wording is rewritten**, in English first, then French and German. It follows the copy rules in
  `docs/ui-guidelines.md` (no em dashes, no near-repetitions, no slogans that any product could use).
- **The main home page has a section listing the spaces** (Vegan and Impact to start, see
  [`spaces.md`](spaces.md)), so a visitor from one of those groups who lands on the general page finds the
  door made for them. Each entry links to that space's landing page. This is where "vegan" and "impact" may
  appear as labels: the rest of the main page stays broad, and "Who's here" keeps them as numbers.
- **Each space gets its own landing page** (`/vegan`, `/impact`), a derivation of the home page: same
  structure and components, with the hero profile, the example exchange, the numbers and the wording rewritten
  for that group. A visitor who arrives there should feel the platform is for them, so the page does not present
  the other spaces or the general directory, and its sign-up button carries the space into onboarding. The home
  page is therefore built so that its sections take their content as props, not as hard-coded copy.
- **The photographs are of real members who agreed, never stock.** Stock faces are the dating-site cliché and
  imply members who are not there. They come from the existing spotlights (`profile_spotlights`, with the
  member's `spotlight_consent`, whose wording already covers these pages), read live, so a member who withdraws consent or leaves disappears from the page.
  Where they go:
  1. **The hero,** as the profile above, a different member each day.
  2. **"Who's here":** a row of four to six member cards (photo, first name, city, headline) beside the numbers.
     On the main home page the row is mixed; on a space landing page it shows only
     members of that space.
  3. **Beside the last sign-up button:** one member, with their photo and a quote of their own.
  4. **Not in the scroll animation.** Its messages are written for the page, and a real face beside an invented
     message puts words in a real person's mouth. The people in it are made up, with AI-generated
     portraits (below), and the block says so.

  A placement is shown with whoever consents, however few (the floors, `MIN_MEMBER_ROW` and
  `MIN_SPACE_FACES` in `web/lib/home/home-data.ts`, are 0 since 2026-12-14; a row needed four members and a
  space three until then). A line under the row says they are
  members, shown with their permission.

**Page layout.** Seven blocks, in this order (six until 2026-12-24, when 2b was added). Numbers, names and wording in the
sketch are placeholders, except the hero text, which is the one decided below.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ 1. HERO                                                              │
│                                        ┌──────────────────────────┐  │
│  Find a partner and close friends       │ [photo]  Name, 31        │  │
│  who talk about fit before they        │          Lisbon          │  │
│  get attached.                         │ Headline in their words  │  │
│                                        │ ──────────────────────── │  │
│  Members read your profile before…     │ Bio, first lines…        │  │
│                                        │ Interests · Causes       │  │
│  [Write your profile]                  └──────────────────────────┘  │
│                                         A real member, with their OK │
├──────────────────────────────────────────────────────────────────────┤
│ 2. HOW IT GOES (scroll animation; made-up people, AI portraits)      │
│                                                                      │
│  1 Search          ┌──────────────────────────────────────────────┐  │
│  2 Read a profile  │  one stage, whose content changes per step:  │  │
│  3 Write           │  filters → profile → 200-char message →      │  │
│  4 Get a reply     │  direct, warm reply                          │  │
│                    └──────────────────────────────────────────────┘  │
├──────────────────────────────────────────────────────────────────────┤
│ 3. WHO'S HERE                                                        │
│                                                                      │
│   1,040 members      44% veg or vegan      62% secular               │
│                                                                      │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                        │
│  │photo │ │photo │ │photo │ │photo │ │photo │                        │
│  │Ana   │ │Tom   │ │Mira  │ │Jo    │ │Sam   │                        │
│  │Berlin│ │Lyon  │ │Leeds │ │Ghent │ │Turin │                        │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘                        │
│   Members of Compass, shown with their permission.                   │
├──────────────────────────────────────────────────────────────────────┤
│ 4. WHY YOU CAN RELY ON IT (four facts, one line each)                │
│                                                                      │
│  We earn nothing by keeping you here.                                │
│                                                                      │
│  Nothing is hidden   It will still   People are here   A person      │
│  no ads, open code   be here         and they answer   answers for it│
│                      $100 a month    [number]         [named contact]│
│                                                     The full account │
├──────────────────────────────────────────────────────────────────────┤
│ 5. SPACES                                                            │
│  ┌───────────────────────────┐  ┌───────────────────────────┐        │
│  │ The Vegan space           │  │ The Impact space          │        │
│  │ one line, count           │  │ one line, count           │        │
│  │ Visit the Vegan space     │  │ Visit the Impact space    │        │
│  └───────────────────────────┘  └───────────────────────────┘        │
│                                                        All spaces    │
├──────────────────────────────────────────────────────────────────────┤
│ 6. LAST CALL                                                         │
│                                                                      │
│  [photo]  "A quote in a member's own words."        [Write your      │
│           Name, city                                  profile]       │
└──────────────────────────────────────────────────────────────────────┘
```

**The hero text (decided).**

- Headline: "Find a partner and close friends who talk about fit before they get attached." (changed 2026-11-26
  from "For people who talk about what matters first.", which was abstract, read two ways, and left what
  Compass is for to the last words of the text under it). It names both kinds of connection, since "a
  relationship" alone reads as dating, and "fit" is the early conversation that sets members apart. It is set at
  `text-hero` (31 to 61px), one step under `display`, because the sentence is twice as long as the old one.
- Under it: "Members read your profile before they write, then ask plainly whether your values and the lives you
  want go together. When they don't, they say so kindly, and a no to dating often turns into a friendship." It
  defines "fit" in words that hold for friends as well as partners, shows the members as direct and warm, and
  ends on the friendship turn so a nervous visitor does not read the headline as a promise of rejection. It
  says nothing about months or the hard questions, which the animation's closing line and step 4 caption carry.
  It does not open with "Compass is": the page title and the meta description carry the name for search.
- Three facts beside the button, the same on the main page and on every space's page: "No feed, you search
  people yourself." "First messages must be a paragraph." "Free. No ads, no investors." They are about how
  Compass works, which no space changes, and are written once (`shared.facts` in `home-content.ts`) so the
  pages cannot drift apart. (Changed 2026-11-26: "open directory" was our term, not a visitor's, and "free" was
  missing. Changed 2026-11-27: "everyone" to "people", "200 characters at least" to "a paragraph", and the
  space pages' own three facts dropped for these. Changed 2026-12-12, after a reader from outside the project
  said which of our words she would not use: the first is now "No swiping. You search people yourself." and
  the third "Truly free. No ads, no paywall."; "no investors" stays in block 4, which gives its reason.)
- Button: "Write your profile".
- Page title (what a search result shows as its link): "Find a partner and close friends by shared values |
  Compass", translated. The site-wide default was "Compass" alone, a common word nobody finds us by.

**The numbers in "Who's here" (confirmed).** Three or four per page, each one a sentence a visitor could repeat.

| Page      | Numbers                                                                                                                                                                                                                                                              |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Main home | Members and countries. Words per profile, on average. Share who are vegetarian or vegan. The share of first messages that get a reply.                                                                                                                               |
| `/vegan`  | Vegans on Compass and their countries. Words per profile, on average (it replaced the share looking for a relationship). The share of first messages that get a reply. Once the new fields fill up: median years vegan, and the share who are vegan for the animals. |
| `/impact` | Members of the space. Words per profile, on average. How many a search for effective altruism finds. How they split across the four paths (work, giving, time, preparing). How many are verified. The share of first messages that get a reply.                      |

- **"X% of first messages get a reply" is the behaviour number on the main page.** The positioning is about how
  members write to each other, and this figure proves it better than any demographic. Definition: of the
  conversations opened between 7 days (14 until 2026-11-28) and 3 months ago, the share in which the person written to has sent at
  least one message. The 14 days keep recent, still unanswered messages from pulling it down; the 3 months keep
  the figure about Compass as it is now. Conversations in which either person has since been banned are left
  out. It is added to `/stats`
  (it is not there yet), computed on the server like the other counts, and its real value is checked before the
  copy is written around it.
- **"X words per profile, on average" replaced the share who are atheist or agnostic on the main page**
  (2026-11-27). A belief named an absence, not a practice: it gave a secular visitor little to recognise, was
  close to ordinary for a European one, and told the other 40% they were the odd one out, on a page meant to
  stay broad. How much members write is what they have in common, like the reply rate. The religion split stays
  on `/stats` and on the about page.
  - **What is counted:** everything a member wrote in their own words: the bio, the headline, and the free line
    under religion, politics, gender, orientation, neurotype, diet and impact, plus the accessibility and
    online communities notes (`FREE_TEXT_PROFILE_FIELDS` in `common/src/stats.ts`), and what they wrote in
    their own words under their answers to compatibility prompts (`compatibility_answers.explanation`, added
    2026-11-28). Not what is picked from a list, and not the short labels that are names (job title, company,
    university).
  - **How:** lengths are stored in characters, so the average is taken in characters and divided by six
    characters a word, which errs towards fewer words than were written. Shown to the nearest ten.
  - **Over whom:** the profiles a search lists, which are the ones a member would read: a bio of 500
    characters or a headline, shown to members. An account that signed up and wrote nothing is left out, so the
    figure describes profiles, not sign-ups; it is therefore not an average over everyone the member count
    counts. The rule is the search's own (`shownInSearchSql` in `backend/api/src/get-profiles.ts`), used by both.
    Below 50 words the number is left out.
  - **On the space pages too,** over the space's own members: it replaced the share looking for a relationship
    on `/vegan`, and stands beside the member count on `/impact`.
- **Already available** from `/stats`: members, countries, secular share, vegetarian or vegan share, what people
  look for. The path split and the verified count exist once the Impact space does.
- **Not available at launch:** years vegan and reasons, since those fields are new and empty. The vegan page
  starts with two or three numbers and gains the others when enough members have answered.
- **Every share is of the members who answered that field.** The page does not need to say so.
- **A number is hidden, not shown small.** Each one has a floor (for example fewer than 50 answers, or a count
  that reads as empty), below which the page drops it. All are read live, never pasted in.
- **Left out on purpose:** education level, which can read as a boast, and MBTI.

**Links to the about page from home.** Home has one button, sign-up, repeated in the hero and in block 6.
About is linked, quietly, in three places and never as a second button:

- "About" in the sidebar, and in the bottom bar on a phone, where it already is today. The page adds no top
  navigation bar: the sketch above is the content area beside the existing sidebar;
- one text link at the end of block 4, after the four facts ("The full account"), which is where a doubt is
  raised and a visitor wants more;
- the footer.

Not in the hero: a second choice beside the button lowers sign-ups, and the visitor who needs about will find
it in the sidebar. The about page itself ends with the same sign-up button, so sending someone there does
not lose them.

**How much room the hero profile takes.** Starting sizes, to adjust on real screenshots:

| Screen  | Layout                                                                       | Profile                                                                          |
| ------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Desktop | Two columns: profile as wide as the card, text the rest (page up to 1440 px) | 420 to 480 px wide, at most 560 px tall, so the whole hero fits the first screen |
| Tablet  | Two columns down to about 900 px, then stacked                               | As desktop, narrower (360 px minimum)                                            |
| Phone   | Stacked: profile first, text and button under                                | Full width less the gutters; a 3:2 photo, name, place and headline, no tags      |

- **On a phone the profile comes first, above the headline** (changed 2026-11-26; the text and button used
  to come first, which left the first screen without a face). The first screen opens on a member's photo,
  name and headline, and the sentence starts beneath it. The price, accepted: the sign-up button is one
  scroll down on a phone. On a desktop the sentence and the button still come first, in the left column.
- **It is an excerpt, never the whole profile.** Photo, name and place, headline, four or five lines of the
  bio, one row of interests and causes. The bio fades out at the foot of the card, which says there is more
  without making the hero taller.
- **The photo does not dominate.** A portrait at full card width would take the whole phone screen, so it is
  cropped to at most 40% of the card's height (or shown small beside the name on a phone). The words are what
  the page sells.
- **The card keeps one size whichever member is shown,** so the daily change never shifts the layout.

Why six and in this order:

- **The open algorithm is not a block of its own.** The hero and the animation already say "200 characters" and
  "no ads, no investors". A separate strip repeated both at the same depth, so its content is the first of the
  four facts of block 4, under the line "We earn nothing by keeping you here."
- **Spaces come after the reliability facts.** They matter only to a vegan or impact-minded visitor, and placed
  mid-page they interrupted everyone else between "who is here" and "can I rely on it".

What each block is for:

| #   | Block                  | Job                                                                               | People shown                    |
| --- | ---------------------- | --------------------------------------------------------------------------------- | ------------------------------- |
| 1   | Hero                   | The one sentence, its proof, and a real profile to recognise                      | One real member, rotating       |
| 2   | How it goes            | Search, read, write, get a reply: the positioning shown in use                    | Made up, AI-generated portraits |
| 2b  | What members say       | Two short testimonials: real members right after the made-up ones                 | Two real members                |
| 3   | Who's here             | Numbers, then faces                                                               | Four to six real members        |
| 4   | Why you can rely on it | The incentive, then one fact against each fear: vanish, empty, nobody accountable | None                            |
| 5   | Spaces                 | A door for the vegan or impact-minded visitor on the general page                 | Three or four real members each |
| 6   | Last call              | A member's own words beside the sign-up button                                    | One real member                 |

**The words beside the last button (block 6).** Always a testimonial, the highest ranked of those cut for the
page (featured first, then newest). By block 6 the page has shown members' own profiles three times (hero,
member row, space faces). What it has not shown is a member saying how Compass compares with the other sites,
which is the doubt left beside the button. A testimonial that names something that happened (a message, a
reply, a meeting) is the strongest; one that only praises should not be used.

Until 2026-12-09 the block quoted a passage of a member's profile where no testimonial had been cut. That
showed a profile a fourth time, and on a page with few members the same person as higher up. With no
testimonial cut at all, the line and the button now stand alone.

On a space's page the testimonial is one of the space where there is one: "Also shown on" at
`/admin/testimonials` sets the space (`testimonials.home_space`), and the page takes the highest ranked of the
testimonials set to it. Nothing checks the setting against the member's spaces, because the author of a parting
testimonial has no account left to check. With none set to the space, the page takes the highest ranked of
all, so the person quoted there is then not always a member of the space (since 2026-12-09; before, it quoted
a profile of the space instead). A testimonial set to a space stays in line for the main page as well: the
setting adds a page and takes none away (since 2026-12-06; before, a space's page never showed a testimonial).

A testimonial is published whole on the wall, and the slot holds about sixty words, so a moderator cuts an
excerpt at `/admin/testimonials` ("Home page excerpt", stored in `testimonials.home_excerpt`). The rules:

- **Only the member's own words, in their order.** `[…]` marks where something between two passages is left
  out. The form and the API both refuse anything else (`getTestimonialExcerptError` in
  `common/src/testimonials/testimonials.ts`), so a cut can shorten a testimonial and never reword it.
- **The whole text one click away.** The block links to the testimonial's card on `/testimonials` ("Read it
  in full"), so the reservations a cut leaves out are not hidden.
- **The member is asked first.** Their words are being shortened and set beside a sign-up button, which is
  more than appearing on the wall. This is a step for the moderator; nothing in the product enforces it.
- **Which one is shown:** the first approved testimonial with an excerpt, in the wall's order (featured first,
  then newest); on a space's page, the first of those set to that space. Taking it down, or emptying the
  excerpt, removes it from the home page within a minute. So does taking the space off, for the space's page.

**The two testimonials under the story (block 2b).** Added on 2026-12-24 (Martin). The closing quote is about
90% of the way down the page, and until then the only exchange shown is between made-up people. They are the
next two of the same list, in the same order, with an excerpt of at most 200 characters
(`MAX_STORY_EXCERPT_LENGTH`), leaving out the closing one and the member in the hero. With fewer than two the
block is absent. So a moderator places them by cutting short excerpts and ranking them under the closing one:
"featured" first is the last block, the next two short ones are here.

**The scroll animation, frame by frame (block 2).** Everyone in it is made up: Sam, who is searching, Nora, and the two other
women on the result cards.

_Their faces_ are AI-generated portraits, made like the showcase set in `web/public/images/showcase/` (fully
synthetic, no real person depicted, generated by `scripts/generate-showcase-portraits.ts`):

- **New portraits, not existing ones under new names.** None of the current showcase personas fits the story
  (none is vegan, none is Nora). Nora, Inès and Maud are added as entries to the script and generated in the
  same style, so a face never appears in two places with two biographies.
- **Nora needs several:** the pinned photo for her card and the conversation, and two or three more for her
  profile in step 2.
- **Sam has no portrait.** The story is seen from Sam's side, and a conversation shows no avatar beside one's
  own messages (to confirm against the real message component). Sam's gender is therefore stated nowhere, so
  more visitors can read themselves into the searcher
- The files are served to visitors, so unlike the capture-only showcase set they must be committed or fetched at
  build time, not left to the seed.

_Which story it tells._ Nora is interested, and says so, and in the same message raises the one point where
their lives might not fit. They settle enough of it to book a call. This was chosen over the two alternatives:

- **A kind no that becomes a friendship** is true to the members, but as the one story on a sign-up page it
  tells a visitor looking for a partner that this is where they get turned down. The friendship turn is carried
  elsewhere: the working explanation, and the member quote of block 6.
- **A smooth romantic yes** is what every dating product shows, and shows none of what is particular here.

The chosen path shows directness, the fit conversation and warmth, and still ends well.

**Step 1: Search.** Caption beside the stage: "Search for what matters to you."

- Frame 1a. The search bar is empty, placeholder "Search profiles". Filters already set as chips:
  "Relationship", "Women", "27 to 36", "Within 60 miles of Bristol". Result count: "214 people". The story is
  set in the UK since 2026-11-27 (Bristol, Bath and Cardiff; it was Lyon, Grenoble and Geneva), and the distance is
  in miles, as an English reader's own filter shows it.
- Frame 1b. "vegan" is typed into the search bar, letter by letter. The count drops to "9 people".
- Frame 1c. Three cards settle in:
  - "Nora, 31 · Bristol" / "Nurse, giving a tenth of what I earn. Vegan since a summer on a dairy farm. Looking for an honest life partner."
  - "Inès, 29 · Bath" / "Research assistant at an NGO that brings clean water to countries in sub-Saharan Africa. Vegan, and usually on a bike."
  - "Maud, 34 · Cardiff" / "Animal advocacy is my job, effective altruism my community. Vegan for ten years. Looking for a partner, in no hurry."

  The two cards Sam does not open say what their owner does about the world, like Nora's: one works for a
  clean water NGO, the other in animal advocacy and effective altruism. (They were a maths teacher and a seed
  librarian. Their portraits were made for those, and have to be generated again:
  `npx tsx scripts/generate-showcase-portraits.ts --only ines --force`, then the same for `maud`, then uploaded.)

**Step 2: Read a profile.** Caption: "Profiles are long. People read them."

- Frame 2a. Nora's card opens into her profile. Header: "Nora, 31 · Bristol", headline as above, and "An 84% fit
  for you" (not "compatible": `ui-guidelines.md` §5).
- Frame 2b. The page scrolls slowly through her text, long enough to show there is something to read:
  - "About me. I'm a nurse, finishing a master's in public health in the evenings, because I want to work on what
    keeps people out of hospital in the first place. I give a tenth of what I earn to malaria prevention, and
    have done since my first pay. I read non-fiction, mostly psychology, because I want to get better at being close to people. I run in the hills on Sundays."
  - "Why I'm vegan. I spent a summer on my uncle's dairy farm when I was twenty-two. I liked him, and I liked
    the cows, and by August I could not put the two together any more."
  - "What I'm looking for. One person, for the long run, who is as set on doing some good with their life as I
    am. It does not have to be the same cause. I want to leave the city within a year, for somewhere with a
    garden. I'm fairly sure I want children."
  - "What won't work. Someone who ignores discomfort until it gets unbearable." (Replaced on 2026-11-28 by
    "What has to match, and what doesn't", in three graded groups, and joined by "What you should know first"
    and "If you write", with tags, a "Looking for" row and her other photos under the bio: the profile as it
    stands is in `how-it-goes-story.ts`, and why in [`positioning.md`](positioning.md), "Proposed changes".)
- Frame 2c. Two lines are highlighted as if marked by the reader: the dairy farm sentence, and "leave the city
  within a year". Since 2026-11-28 a third, "you would leave the city too", and each is marked as the reading
  passes it; the profile then goes back up to the graded section as the message box rises.

**Step 3: Write.** Caption: "A first message answers what they wrote."

- Frame 3a. The message box opens under her profile.
- Frame 3b. Sam's message is typed, and the counter passes 200 and turns to a tick:

  > Hi Nora. I stopped eating animals after
  > reading Animal Liberation and what you wrote about the summer on your uncle's dairy farm moved me.
  > I also read that you want to leave the city within a year. I would love that too, but my work keeps me in
  > Bristol for two more. Would that be a problem for you?

- Frame 3c. The message is sent and appears as the first bubble of a conversation.

**On the Impact page** (`/impact`), the passage Sam answers is the space's own, and nothing else in the
story changes. "Why I'm vegan" gives way to:

- "Why I give. I spent three months of my training at a clinic in Burkina Faso. Most of the children on the
  ward had malaria, and a bed net costs less than my lunch." The first sentence is the one highlighted.

and Sam's message opens differently:

> Hi Nora. I started giving a tenth two years ago, after reading The Life You Can Save, and what you wrote
> about your three months at the clinic in Burkina Faso moved me. I also read that you want to leave the
> city within a year. I would love that too, but my work keeps me in Bristol for two more. Would that be a
> problem for you?

The main and vegan pages keep the dairy farm. The fit conversation that follows (leaving the city,
children, the call) is the same on all three.

**Step 4: Get a reply.** Caption: "The hard questions come first." (Now "Whether it would work comes first.",
2026-11-28.)

- Frame 4a. Nora's reply:

  > Thank you for taking the time to read my profile. Two years is longer than I had in mind, but I can do it for the
  > right person. And I really like that you asked straight away. I'm also fairly sure I want
  > children, and your profile says you are unsure. I don't need an answer today, but is the
  > question open for you? If it is, I'd like to talk properly!

- Frame 4b. Sam: "It is open, and I'd love to talk it through! Thursday at 8?"
- Frame 4c. Nora: "Thursday works! Here is the link: meet.google.com/xxx-xxxx-xxx"
- Frame 4d. The conversation holds, with one closing line under the stage: "Most couples get to this months later."

Rules for building it:

- **The link is visibly a placeholder** (`xxx-xxxx-xxx`), so it can never be someone's real room. It is plain
  text, not clickable, and uses no Google logo.
- **Sam's message is over 200 characters,** like a real first message, and the counter shows the same rule the
  product enforces.
- **The transitions are smooth: one continuous scene, never a cut between four slides.**
  - Each step grows out of the one before. The search results stay while Nora's card expands into her profile;
    the message box rises from the foot of that profile; the sent message becomes the first bubble of the
    conversation.
  - Progress follows the scroll and eases, so it neither jumps when a step boundary is crossed nor lags behind
    the finger. Scrolling back up plays it in reverse.
  - Typed text appears at a steady, readable pace once its frame is reached, and is complete if the reader
    scrolls past quickly. Nothing is ever left half typed.
  - Only position, scale and opacity are animated, so it holds 60 frames a second on a mid-range phone. No
    layout shift: the stage keeps one size from the first frame to the last.
  - The step list beside the stage moves its highlight with the same easing.
- **Without motion or JavaScript,** the block is four still pictures, one per step, each showing its last frame.
- **On a space landing page** the same four steps run with that space's people. On `/vegan` both are vegan
  already, so step 1 has no keyword search: frame 1b is dropped, the search bar stays empty, and the filters
  alone lead from the count to the three cards. The rest of the story holds.
- The words above are a draft in English. They are reviewed as text, then translated, before any layout.

**On a phone** everything stacks in the same order (except in the hero, where the profile comes above the text): the member
row scrolling sideways, the step list of the animation above its stage, the two space cards and the three facts
one under the other.

**A space landing page** (`/vegan`, `/impact`) is the same seven blocks with different content:

| Block       | On the space page                                                                             |
| ----------- | --------------------------------------------------------------------------------------------- |
| Hero        | The space's wording (see [`spaces.md`](spaces.md)); the draw holds only members of that space |
| How it goes | The made-up exchange is between two members of the space                                      |
| Who's here  | The space's numbers, and only its members in the row                                          |
| Spaces      | Replaced by "how this space stays vegan"; exact text in [`spaces.md`](spaces.md) §9.3         |
| Last call   | A testimonial, of the space where it has one; the button carries the space into sign-up       |

Block 4 is the same on every page.

**The about page (accepted).**

_Its job._ Home makes a visitor want to join in thirty seconds. About is for the one who clicked "About" to
check before giving an hour to a profile: what is this exactly, who answers for it, will it last. It is read
by the sceptical, and it is where the three fears get their full answers. (It was planned as the long version;
since 2026-11-27 it is a short letter, and the long account of how Compass works is `/how-it-works`.)

_What is there today_ (`web/pages/about.tsx`, 1,500 lines, seventeen blocks):

| Today                                                                          | Verdict                                                                                                     |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Header, stat band                                                              | Keep the sentence, drop the band. The numbers go into the text where they prove something.                  |
| How it works (four steps, four statistics)                                     | Keep the content. It is the best part. Lose the step-and-stat grid.                                         |
| "Who Compass is for" (house rules)                                             | Move. This is the positioning, and home now carries it.                                                     |
| Saved-search spotlight (three steps and a phone clip)                          | Fold into how it works, as one paragraph and one real email. The clip goes with the other recordings.       |
| Four feature cards (keyword search, personality, free, public good)            | Cut. Icon, title, one line, four times: the most generated-looking block, and each claim is made elsewhere. |
| Who's here (five bars)                                                         | Keep and extend, with the unflattering numbers too.                                                         |
| Testimonials teaser                                                            | Move to home, where the member quote of block 6 does this job.                                              |
| "Your profile is a web page, and you can turn it off"                          | Keep and extend: it is out of date. Per-field audiences, "My circle" and export exist now.                  |
| Mission and Vision statements                                                  | Cut as blocks. Any organisation has them. One sentence of each survives inside the founder's text.          |
| Vote evidence, repository activity                                             | Keep. Real ballots and real commits are what no template can produce.                                       |
| Founder, costs, platforms                                                      | Keep. The founder moves to the top.                                                                         |
| Press                                                                          | Keep, one line.                                                                                             |
| Help cards (suggest, develop, Discord, donate), share strip with benefit cards | Reduce to a short list of links. The share pitch belongs on `/referrals`.                                   |

_What home no longer says and about must._ The new home has six blocks and drops four subjects it carries
today:

- **What a profile contains** (the thirteen field chips, "twenty minutes", every field optional).
- **How the compatibility score works** (your answer, the answers you accept, how much it matters; the link to
  the source).
- **"Compass is early"**, the honest statement of size. Home keeps one fact against the "empty" fear; the full
  account is here.
- **Press.**

_What exists in the product and is on neither page:_

- per-field visibility and "My circle" ([`profile-visibility.md`](profile-visibility.md));
- saving your own profile as PDF, Word, Markdown, text or JSON ([`profile-export.md`](profile-export.md));
- spaces, once built ([`spaces.md`](spaces.md));
- blocking, hiding and reporting, and what happens to a report;
- deleting an account;
- the public API and the three languages (one clause today).

Events stay off the page until there are some.

_The page, as a letter with evidence._ One column of prose in the first person, signed and dated, with real
artefacts set beside it. As first accepted it had ten parts, of deliberately unequal length: what Compass is;
why I started it; how it works, exactly; what you control; who is here, honestly; who decides; what it costs
and who pays; if something goes wrong; what Compass is not good at yet; where it runs, press, and how to help.

(changed 2026-11-27: About is a short letter in seven headed parts, and the manual is its own page,
`/how-it-works`. Built to the ten parts, the page was about 2,900 words with 9 headed parts and 11
sub-headings, and no faces. "How it works, exactly" and "What you control" held 47% of the words, so the
answers to the three fears (is anyone here, will it last, who answers for it) came after a product manual,
and several facts were said two or three times: the thin spread and the saved search in three parts, the
gender split in two, "I write most of the code" in two, data download and deletion in two. Martin reviewed it
and found it too long, with too few pictures. Now the page is about 1,300 words of prose, the founder's
portrait is a static file (a profile photo can change or be hidden; the portrait on this page should not), and
"Who is here" carries a row of members who agreed to be shown, the home page's row. The scoring code block
went, replaced by a sentence linking to the source file and to `/compatibility-score`; the rules table went,
and each rule's reason is now given once, in the part of `/how-it-works` that describes the rule.)
The portrait file, `web/public/images/about/martin-braquet.jpg`, is kept out of git like the home portraits:
`npm run upload:media` puts it in R2 and `web/scripts/fetch-media.mjs` fetches it at build time (2026-11-29).

The page today, `web/pages/about.tsx` and `web/components/about/`:

1. **What Compass is.** The opening, with no heading: the title, the working explanation as three short
   paragraphs (the second cut to one sentence on 2026-11-27: the home page's hero and animation already
   make that case to a visitor who comes from there), and the table of contents in the margin. No stat band, and no list in prose of what the page
   covers.
2. **Why I started it.** Martin, in the first person, with his portrait: in the margin from `xl`, above the
   text on a phone. Short. A person at the top of the page is the first answer to "nobody is accountable".
3. **How it works.** One sentence that links to `/how-it-works`, and a paragraph that answers "who can read
   my profile" and links to `/how-it-works#control`: no page seen before sign-up answered that. (Until
   2026-11-27 a paragraph also gave each piece a clause, profile to spaces; it repeated what the home
   page's "How it goes" had just shown.)
4. **Who is here, honestly.** How small it is, who it has drawn, the reply rate to first messages, the members'
   figures in the margin, then the row of consenting members (photo, first name, city, headline), picked on
   the server like the home page's, with the same floor (none since 2026-12-14). They are other members than the home
   page shows that day, as far as there are enough (`pickAboutRow` in `web/lib/home/home-data.ts`). Link to `/stats`.
5. **What it costs and who pays.** The whole budget, the chart of donations against what the founder covered,
   the promise that hosting is paid whatever comes in, with the monthly figure. Link to the books. It comes
   before "Who decides?": "will it last" is the second doubt, after "is anyone here".
6. **Who decides?** The constitution in a few sentences, with a link to Article II for how one becomes a
   voting member, where that stands today, one real proposal with its tally, the commit activity.
7. **If something goes wrong.** Who reads a report, what happens to the person reported, a name and an address
   to write to (questions about your data included; download and deletion are on `/how-it-works#control`), and
   the legal status as it really is.
8. **What Compass is not good at yet.** A plain list, kept current. No other product writes this section, and it
   does more for trust than any claim above it. It is the only place on the page for the thin spread (with
   where members live in the margin), the gender split, and "one person does most of it".
9. **The sign-off.** Under the last hairline and with no heading: the press line with the four logos, the five
   links to help (suggest, read the code, join the Discord, donate, tell someone), then the signature, the
   date, and the sign-up button for a signed-out visitor.

_`/how-it-works`, the manual._ The same layout (`web/pages/how-it-works.tsx`, `web/components/how-it-works/`,
built from `about-layout.tsx`), with a table of contents, in the order a member meets it:

- writing a profile: what is in it, that every field is optional, about twenty minutes;
- searching: an open directory, the filters, the free-text search over what people wrote;
- how people are ranked for you: the three inputs of the score, shown on one real question, with a sentence
  linking to the source file and to `/compatibility-score` (a block of the code was quoted here until
  2026-11-27, with a test that kept it in step with the file; it went with the move);
- the first message: 200 characters, about the person, and where that is enforced; what comes before it (a
  verified email address, which members voted in, and a bio of 500 characters); and the limit on new
  conversations, with its figures read from `common/src/moderation/ban.ts`;
- after the first message: replies are never checked, and how someone gets into "My circle" (added
  2026-11-27: the account stopped at the first message, and "What you control" used the circle without
  saying how one enters it);
- when nobody fits yet: the saved search and the email it sends, shown as that email;
- spaces: what they are and who they are for;
- what you control: who sees your profile and each field of it, who can find you, "My circle", blocking and
  hiding, taking your profile with you as a file, deleting your account, written as answers to the questions
  a careful person asks;
- where it runs: browser, Android, iPhone, three languages, the API.

Its opening says that all of it is free. It ends with a link back to About and the same sign-up button. It
is linked from About, from the footer and from the first lines of `/help`.

**Each rule comes with its reason,** given once, in the part that describes the rule (a sentence, or a note in
the margin). A rule without one reads as arbitrary, and the reason is what a careful reader is checking for.
Only real reasons are used; where the honest answer is "we chose it and have not measured it", the page says
that. Until 2026-11-27 the reasons were also set out as a table of rules at the end of "How it works, exactly",
which restated the sub-sections above it. The reasons, as accepted:

| Rule                                           | Its reason, as far as it is known today                                                                                                               | Where it is given now      |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| A first message is 200 characters at least     | Generic openers and comments on looks are what members report most ([`first-messages.md`](first-messages.md)).                                        | The first message          |
| It has to say something about the person       | A message anchored on what someone wrote cannot be pasted twenty times, which is what changes a bulk sender's behaviour.                              | The first message          |
| You need a bio before writing                  | So the person you write to can read you back before they answer.                                                                                      | The first message          |
| Profiles are long, and every field is optional | A first message has to answer what you wrote, so there must be something to answer. Beyond that, we chose it and have not measured it.                | Writing a profile (margin) |
| An open directory, with no feed chosen for you | Compass earns nothing by deciding who you see, so nothing decides it.                                                                                 | Searching (margin)         |
| You set what matters and how much              | Two people can give the same answer and care about it very differently, so the score needs both ([`compatibility-score.md`](compatibility-score.md)). | How people are ranked      |
| One important mismatch sinks a score           | It is built that way on purpose, so a dealbreaker is not averaged away by ten small agreements.                                                       | How people are ranked      |

_Part 8 (part 9 of the first outline), a first draft of the list._ Each line states the limit, then what is being done or what the member can
do. Figures are read live where a figure is named; the ones below are to be checked, not copied.

- **There may be few people for you.** Members are spread across more than fifty countries with no single hub, so
  most cities have a handful. Save a search and we email you the day someone who fits joins.
- **It takes effort before it gives anything.** A profile worth reading takes twenty minutes or more, and a
  first message cannot be a "hey". Some people leave at that step, and that is the trade.
- **Nobody checks that members are who they say.** There is no identity or photo check. Reports are read by a
  person, and the Impact space has its own verification, but a profile is a self-description.
- **One person does most of it.** The founder writes most of the code and reads the reports. Answers can take a
  day or two, and a week when he is away. (Changed 2026-11-27: a report or a data request is answered within a
  business day, as the home page promises; only a bug or a suggestion can wait longer.)

Rules for the section: no line is softened into a selling point, each ends on a fact or an action and not on a
promise, and a line is removed the week it stops being true.

_How it avoids looking generated._ The current page reads that way less from its words than from its shape:
every section has an icon, a heading, three parallel lines and a reveal on scroll. So:

- **Prose, not tiles.** No card grids, no icon beside each heading, no three-up rows of title and one line. If a
  part needs a list, it is a list.
- **A voice.** First person where Martin speaks, "we" where the volunteers act, never "Compass believes".
  Signed, with a "last updated" date.
- **Artefacts in place of illustrations.** Each visual is the real object: the founder's portrait, members who
  agreed to be shown, the ledger rows, a ballot with its tally, and on `/how-it-works` the alert email and the
  visibility control itself. Nothing drawn to decorate. (The lines of the scoring code were one, until
  2026-11-27.)
- **Uneven on purpose.** Part 3 is two paragraphs, part 4 is mostly faces and figures, part 8 is a short
  list. Sections of equal height are what a template produces.
- **Specifics over adjectives.** Dates, amounts, names, counts. "Hosting costs less than $100 a month", not
  "sustainably funded".
- **It admits limits** (parts 4 and 8), which generated copy never does.
- **An editorial layout:** a text column of readable width with a margin for figures and notes on desktop, a
  short table of contents at the top, and no entrance animation.
- **Headings say the content,** as questions or plain statements ("Who decides?"), not slogans in title case.

**How it will be done:**

1. Agree the positioning and the page outline in this doc before writing code. Done.
2. Write the copy as plain text, reviewed on its own, before it is set in a layout.
3. Build the hero profile and the scroll animation as components under `web/components/home/`.
4. Remove the videos, their posters and the loading code in `search-demo.tsx`, and the capture steps for them in
   `docs/marketing-visuals.md`.
5. Check both themes, phone and desktop, reduced motion, and the three languages.

### Phase 7: close out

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
