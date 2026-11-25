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

**Positioning to lean into** (to confirm with Martin before any copy is written):

                      The list has two halves that are one value at two levels: the platform says what it does, and the members say

what they mean.

Must have, about the members (how they treat each other, drawn from how they write to each other on Compass):

- **Direct.** Leads the list. Members say what they are looking for and what will not work, often in the second
  message, and take a clear no without drama. Their own word for it is "forthright".
- **They read before they write.** A first message answers what the profile says.
- **Sincere and truth-seeking.** Their own words. They admit what they do not know and define vague terms ("what
  would being friends look like to you?").
- **Warm while blunt.** Candour is offered as a kindness. The page must not read colder than the members are.
- **Ethically motivated.**
- **Intellectually curious.**
- **Open about the kind of connection.** Friend, partner or collaborator, and a no to one regularly becomes a yes
  to another.

Must have, about the platform:

- **A transparent algorithm.** You set the weights and can read the source.
- **Evidence-based.** Open scoring, live numbers, published books. Used for the platform, not as an adjective for
  the people.

Shown as numbers in "Who's here", never as adjectives (most of our members are):

- Secular
- Vegan
- Altruists

The same goes for "rationalist", "effective altruist" and "neurodivergent": true of the centre of the membership,
and narrowing if used as labels.

Words to avoid:

- "Authentic", "meaningful". Any product can say them.
- "Analytical" for the people. It reads cold. "Truth-seeking" and "direct" cover it.

How to explain Compass to someone who does not know it (a working draft, not page copy):

> Compass is for people who would rather be told the truth early than be flattered for three weeks. Profiles are
> long and people read them. A first message is about what you wrote. Members say what they are looking for and
> what won't work, and a no to dating regularly turns into a yes to friendship.

The current pages say "for people who read" and mention effective altruists, rationalists and vegans in passing.
The redesign should make the positioning the subject of the page instead of a clause in it, so the right visitor
recognises themselves in the first screen and the wrong one leaves without signing up. It should do so by showing
members behaving this way, not by listing the adjectives above.

**Fears the pages must answer.** Compass presents itself as a project (donations, volunteers, no investors), which
is what makes "no ads, no hidden algorithm" believable. The same framing raises three doubts in a visitor who is
deciding whether to spend an hour on a profile. Home and about must answer each one in plain words, with a fact
and not a reassurance:

- **Fear that it will vanish.** Nobody wants to invest hours in a profile on something that looks like one
  person's side project that may be abandoned next year. The answer to give: Compass will not vanish. Hosting
  costs about $100 a month, which is low, and the founder covers it from his own pocket, for good, whatever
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
- **In the hero, a profile instead of the clip.** A made-up member who embodies the positioning, rendered with the
  real profile components, not a screenshot. It stays sharp at any size, follows light and dark, can be translated,
  and cannot drift from the product because it is the product.
- **Below the hero, a coded animation driven by scroll** takes over what the clip was showing and carries the
  positioning. Built from real components or simplified copies of them, and it must read as a still picture with
  `prefers-reduced-motion` or without JavaScript. It walks through four steps, in this order:
  1. **Search.** A query and a few filters narrow the results.
  2. **View a profile.** One result opens, long enough to show there is something to read.
  3. **Message them.** A first message that answers specific points of that profile, at least 200 characters like
     a real one.
  4. **Get a response.** A reply that is direct and warm: it says plainly what the person is and is not looking
     for, and proposes what the connection could be.
- **The example exchange is written for the page.** Both people are made up. It is modelled on how members write,
  and never lifted from real private messages.
- **The proposal screenshot on the about page goes too.** Either rebuilt in code from the vote components, or
  removed if the section works without it.
- **The wording is rewritten**, in English first, then French and German. It follows the copy rules in
  `docs/ui-guidelines.md` (no em dashes, no near-repetitions, no slogans that any product could use).

**Open, for Martin:**

- Confirm or edit the positioning list above.
- The one sentence a visitor should remember. Candidate: "For people who say what they mean", with its proof
  beside it (the 200-character first message, long profiles).
- Who the hero profile is: which of the traits above it shows, and how specific it may be (a secular vegan
  effective altruist is the honest centre of the membership, and also narrows who feels invited).
- The text of the example exchange, and whether the profile the animation opens is the hero profile or a second
  made-up member.
- Whether "direct" holds across more conversations.
- Whether about keeps its current sections (how it works, who it is for, who is behind it, what it costs) or is
  rebuilt around the positioning.
- Small leftovers from phase 5 that belong here: the "Compass is early" band on home is a gold-tinted slab that
  reads close to the old cream.
- For the three fears above: where each answer goes (home, about, or both), and the facts behind the two that are
  not settled. For "empty": which number is shown, and what a visitor sees when few members are near them. For
  "accountable": the contact to name, the response time to promise for a report or a data request, and whether a
  legal entity is mentioned.

**How it will be done:**

1. Agree the positioning and the page outline in this doc before writing code.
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
