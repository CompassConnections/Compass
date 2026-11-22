# Frontend Design Guidelines

Purpose: this project's frontend must look deliberately designed, not generated. These rules exist because AI-written
UIs cluster around a small set of recognizable defaults. Follow the tokens below, and actively avoid the anti-patterns
section — that list is the actual "vibe coded" tell, more than any specific color choice.

Stack: React + Tailwind. Motion: noticeable, but orchestrated, not scattered.

---

## 1. Design tokens

### Direction

The app is being redesigned. The full plan, with phases and open decisions, is in
[`ui-redesign-plan.md`](ui-redesign-plan.md). Until it lands, the code still carries the old warm palette, so this
section describes both: where the design is going, and which classes to write today.

The target look:

- **Navy does the work.** Text, primary actions and control outlines are navy (`#001026`).
- **Gold is the accent** (`#BE995B`), used sparingly: one highlighted element per view, not a tint on everything.
- **Neutral surfaces.** Light grey page (`#F5F5F5`), white cards. No cream, no tan.
- **Pill controls.** Buttons, chips, toggles and single-line inputs are fully rounded. Filled navy for the primary
  action, a 1px navy outline for the secondary one, bare text for the third.
- **Selection is shown by an outline and a check icon**, not by a colour fill.
- **Hairlines, not shadows.** Surfaces separate by contrast and a 1px border. Only floating things (menus, modals)
  cast a shadow.
- **Navy bands** (sidebar, footer, one feature section) are the only dramatic surface.
- **Dark mode is built from those bands**: navy page, off-white text, white primary button with a navy label.

Two contrast facts drive the rules below. Gold on white is 2.7:1, so gold is never text on a light surface. Navy on
gold is 7.2:1, so a gold button takes a navy label, never a white one.

### Roles

Think in roles, not in ramp steps. A role says what a value is for, so it can change in one place. The colour roles
exist as utilities (`bg-surface`, `text-fg`, `border-line`, …), defined in
[`web/styles/tokens.css`](../web/styles/tokens.css). Each one currently points at the legacy class in the right-hand
column, so the two render identically. **Use the role in new code.** Existing code still uses the legacy classes and
moves over in phase 3 of the plan. `primary` (no number) is the role; `primary-500` and its siblings are the old amber
ramp.

| Role                                    | Use                                                        | Legacy equivalent                                  |
| --------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------- |
| `page`                                  | Page background                                            | `bg-canvas-100`                                    |
| `surface`                               | Cards, sheets, inputs                                      | `bg-canvas-50`                                     |
| `surface-sunken`                        | Tiles, wells, skeletons                                    | `bg-canvas-200`                                    |
| `surface-inverse`                       | Sidebar, footer, feature bands                             | `bg-canvas-950`                                    |
| `fg`                                    | Text                                                       | `text-ink-900` (`text-ink-800` in running text)    |
| `fg-muted`                              | Secondary text (6.3:1 on a card)                           | `text-ink-700`                                     |
| `fg-subtle`                             | The quietest readable step (4.9:1): captions, placeholders | `text-ink-600`                                     |
| `fg-inverse`                            | Text on `surface-inverse` and on dark fills                | `text-white`                                       |
| `fg-on-primary`                         | The label on a `primary` fill                              | `text-white`                                       |
| `primary`                               | Main action fill                                           | `bg-cta hover:bg-cta-hover text-white`             |
| `accent`                                | Highlight fill, border or icon                             | `bg-primary-500`, `border-primary-500`             |
| `accent-fg`                             | Accent used as text on a light surface                     | `text-primary-700`                                 |
| `line`                                  | Hairline borders, dividers                                 | `border-canvas-200`                                |
| `line-strong`                           | Control outlines, selected state                           | `border-ink-900`                                   |
| `danger`                                | Destructive fill and text                                  | `red-500`                                          |
| `success`                               | Positive state (icons, dots, borders only)                 | `green-500`                                        |
| `danger-fg`, `danger-soft`              | Destructive text; tinted background                        | `text-red-700`, `bg-red-50`                        |
| `success-fg`, `success-soft`            | Positive text; tinted background                           | `text-green-800`, `bg-green-100`                   |
| `warning`, `warning-fg`, `warning-soft` | Caution fill, text, tinted background                      | `bg-yellow-400`, `text-yellow-800`, `bg-yellow-50` |
| `focus`                                 | Focus ring                                                 | `ring-primary-500`                                 |

Rules that apply now, before any token changes:

- **Merge classes with `cn()`, not `clsx()`, wherever a `className` prop meets a component's own classes**
  (`web/lib/util/cn.ts`). Tailwind 4 orders utilities alphabetically, so with plain `clsx` a caller's `text-body`
  loses to the component's `text-small`, and renaming a class can silently flip which of two wins. `cn()` makes the
  later argument win. Never put two classes for the same property in one string and rely on one of them winning.
  Don't name a custom CSS class with a Tailwind prefix (`font-`, `text-`, `bg-`…): `cn()` will take it for a utility
  and drop it when a real one follows.
- **Anything that floats** (a menu, a popover, a modal panel) uses the `overlay` recipe from
  `web/components/widgets/surface.tsx`; a card uses `surface` from the same file. Don't re-type either.
- **Forms** take their label, help text, sub-label and control widths from `web/components/widgets/form-field.ts`,
  and choice pills from `web/components/widgets/pill.ts`. A field reads label (strongest), help (quieter), control.
- **Go through the shared components** (`Button`, `Card`, `Surface`, `Input`, `Select`, the toggle groups). The new
  shapes and colours will be switched there, once. A hand-rolled button or card is one more thing to find later.
- **Don't restyle an existing control to the target look on its own.** A single pill button beside square ones is
  worse than either. Shape and colour flip together, in phase 4.
- **No new `dark:` overrides for colour.** Pick the token that already flips with the theme.
- **No new colours.** For buttons, use the `primary`, `secondary`, `ghost`, `danger`, `danger-outline` and `accent`
  variants. The ones marked legacy in `button.tsx` (`green`, `gray`, `blue`, …) are being removed.
- **Lint enforces the roles.** A palette-step colour (`text-ink-600`, `bg-red-500`), an off-scale radius
  (`rounded-lg`) or an off-scale text size (`text-sm`) fails `yarn lint`. Solid `white` and `black` are allowed for
  things that must not follow the theme: a scrim over a photo, a QR code, a third-party sign-in button.
- **Icons take a named size**: `size-icon-xs`, `size-icon-sm`, `size-icon` or `size-icon-lg`, not `h-4 w-4`.
- **Square brackets are for computed values, not for picking a number.** `h-[calc(100dvh-var(--hloss))]` is
  layout arithmetic and fine. `h-[18px]`, `text-[13px]`, `rounded-[3px]` and `bg-[#C17F3E]` are design decisions
  made on the spot: use the spacing scale (`h-4.5`), the type scale, a radius role, a colour role. Lint rejects the
  second kind. The same goes for inline `style`: fine for a value known only at run time (a width from data, a
  position from the pointer), not for a colour or a size.
  A value may stay local when it describes one drawing and nothing else: the coordinates of an SVG, the bezel of an
  illustrated phone, the keyframes of one animation. Then say so in a comment.
- **No component-local copies of the palette.** A local custom property is fine for a value that is local
  (`--heart-drift`); a colour must reference the global variable.

### Legacy palette (what the code uses today)

Colors are CSS custom properties holding whole colours (`rgb(247 244 239)`), defined in
[`web/styles/tokens.css`](../web/styles/tokens.css): once in an `@theme` block for the light theme and again under
`.dark`. Every `--color-*` variable there is a Tailwind color automatically; there is no `tailwind.config.js`. In
custom CSS read them as `var(--color-canvas-50)`, and for transparency use
`color-mix(in srgb, var(--color-canvas-50) 50%, transparent)`. Use the tokens (`bg-canvas-50`, `text-ink-900`, `bg-cta`) — never hardcode hex values, and
never use raw Tailwind defaults (`slate-900`, `red-600`, etc.) for brand-relevant elements. The theme switches with the
`.dark` class, so each token resolves to a different value per theme. The `ink`, `primary`, `green`, `yellow` and `red`
ramps **invert** in dark mode: a higher number always means "more contrast with the page", not "darker".

#### Values

The palette in the code is still the warm one: cream and tan surfaces, amber brand accent, sage green, deep warm-black
text, espresso-brown sidebar. It is being replaced (see Direction above), but as a whole and in one step. Until then
keep to it: don't swap individual screens to navy, and don't invent in-between colours.

🚩 = flagged: poor contrast (below WCAG AA, or below the 7:1 body-text target) or a broken/inconsistent value. The
usage limit in the Status column is a rule, not a suggestion. Light-mode values are shown; dark-mode values live under
`.dark` in `globals.css`.

| Token                                                | Light hex                       | Role                                                                                                                                                             | Status                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `canvas-100`                                         | `#EDE8E0`                       | Page background (warm beige)                                                                                                                                     | OK                                                                                                                                                                                                                                                                                                                                                         |
| `canvas-50`                                          | `#F7F4EF`                       | Cards / elevated surfaces (cream white)                                                                                                                          | OK                                                                                                                                                                                                                                                                                                                                                         |
| `canvas-200`, `canvas-300`                           | `#E8D5BC`, `#DECBB2`            | Tags, chips, borders (light tan)                                                                                                                                 | OK                                                                                                                                                                                                                                                                                                                                                         |
| `canvas-900`, `canvas-950`                           | `#443422`, `#2C2416`            | Sidebar pressed / sidebar (dark espresso)                                                                                                                        | OK                                                                                                                                                                                                                                                                                                                                                         |
| `canvas-0`                                           | `#FFFFFF`                       | Pure white surface                                                                                                                                               | OK                                                                                                                                                                                                                                                                                                                                                         |
| `primary-500`                                        | `#C17F3E`                       | Brand accent: fills, borders, focus rings (amber)                                                                                                                | 🚩 3.0:1 on `canvas-50`, 2.7:1 on `canvas-100`: fails AA as text. Never `text-primary-300`…`600` on light surfaces (ESLint `no-restricted-syntax` enforces it); use `text-primary-700`+. Exception: always-dark surfaces (sidebar rail, `bg-canvas-950` panels), where the lighter steps are the legible ones; disable the rule on that line with a reason |
| `primary-700`                                        | `#855022`                       | Amber for text, links and icons (terracotta brown); 6.0:1 on `canvas-50`, 5.4:1 on `canvas-100`, ≈ 8:1 in dark mode where the ramp inverts. Hover: `primary-800` | OK                                                                                                                                                                                                                                                                                                                                                         |
| `primary-50` … `primary-950`                         | `#FAF3E9` … `#2B1508`           | Amber ramp: tinted backgrounds, chat bubbles                                                                                                                     | OK                                                                                                                                                                                                                                                                                                                                                         |
| `cta`, `cta-hover`, `cta-deep`                       | `#A6682E`, `#855022`, `#653A18` | Solid button fill; white label at 4.52:1 / 6.29:1 / ~9:1; same value in both themes                                                                              | OK. Use `bg-cta text-white`, never `bg-primary-500 text-white` (3.30:1)                                                                                                                                                                                                                                                                                    |
| `ink-900`                                            | `#1E1A14`                       | Primary text (deep warm black), 15.8:1 on `canvas-50`                                                                                                            | OK                                                                                                                                                                                                                                                                                                                                                         |
| `ink-800`                                            | `#3E362C`                       | Strong secondary text, 10.8:1 on `canvas-50`                                                                                                                     | OK                                                                                                                                                                                                                                                                                                                                                         |
| `ink-600`                                            | `#6E6252`                       | Body / secondary text, 4.88:1 on `canvas-100`                                                                                                                    | 🚩 Passes AA but misses the 7:1 body-text target below. Use `ink-800` for running text; keep `ink-600` for secondary text                                                                                                                                                                                                                                  |
| `ink-500`                                            | `#8C8070`                       | Muted text (warm gray), 3.2:1 on `canvas-100`                                                                                                                    | 🚩 Fails AA. Decoration, placeholders and disabled states only, never text a user needs to read                                                                                                                                                                                                                                                            |
| `ink-0` … `ink-400`                                  | white, `#A0A0A0`                | Inverse text on dark fills                                                                                                                                       | 🚩 Degenerate ramp (50–200 are all white, 300 = 400)                                                                                                                                                                                                                                                                                                       |
| `green-500`                                          | `#6B8F71`                       | Accent: success, quote borders, status dots (sage)                                                                                                               | 🚩 3.3:1 on `canvas-50`: not for text. Icons, borders and dots only                                                                                                                                                                                                                                                                                        |
| `green-*` (other steps)                              | Tailwind defaults               | Success states                                                                                                                                                   | 🚩 Broken ramp: 300/400 are Tailwind's neon greens that clash with the sage, `green-200` is a hex in an RGB slot and 100/50 contain values > 255 (both invalid, so those classes render nothing)                                                                                                                                                           |
| `yellow-*`, `red-*`                                  | Tailwind defaults               | Warning / error states                                                                                                                                           | 🚩 Raw Tailwind ramps, not tuned to the warm palette                                                                                                                                                                                                                                                                                                       |
| `warning`, `error`                                   | `#F0D630`, `#E70D3D`            | One-off status colors, hardcoded in the config                                                                                                                   | 🚩 Duplicate `yellow` / `red`; use those                                                                                                                                                                                                                                                                                                                   |
| `teal` (`--color-yes-*`), `scarlet` (`--color-no-*`) | neutral grays                   | Legacy yes/no ramps                                                                                                                                              | 🚩 Pure gray despite the names; don't use in new UI                                                                                                                                                                                                                                                                                                        |
| `gray-*`                                             | `hsl(0 0% …)`                   | Legacy neutral ramp                                                                                                                                              | 🚩 Cool gray that clashes with the warm `ink`/`canvas` ramps; use those instead                                                                                                                                                                                                                                                                            |

Gradients: about 30 `bg-gradient-to-*` usages already exist, mostly `from-primary-*` washes. Keep them, but don't add
new purely decorative ones (section 7).

### Changing a palette value

Change the values in `tokens.css` (both the `@theme` block and `.dark`), keep the token **names** so components don't change,
re-check every contrast ratio noted in the comments there (especially `cta` with a white label, in both themes), and
update the table above.

Contrast requirements:

- Body text on `canvas-50` / `canvas-100`: minimum 7:1 contrast ratio. In light mode today only `ink-800` (≈ 9.7–10.8:1)
  and `ink-900` (≈ 14–16:1) meet it; `ink-600` (4.88:1) does not. Don't lighten muted text further.
- Secondary text and control labels: minimum 4.5:1. Icons, borders and focus rings that carry meaning: minimum 3:1.
- Every colour pair is checked in both themes, not just light.
- Every interactive element needs a visible focus state, not the browser default outline and not `outline: none`.

## 2. Typography

Do not default to Inter, Helvetica, Arial, or system-ui for headlines — these are the single most common AI-generated
tell.

- The faces stay: Newsreader for headings (`font-heading`), Atkinson Hyperlegible Next for everything else.
- Use the named scale in `web/styles/tokens.css`, a 1.25 ratio on a 16px base: `text-caption`, `text-body`,
  `text-lead`, `text-title`, `text-headline`, `text-display`. Not arbitrary `text-xl`/`text-2xl` guesses, and never
  `text-[Npx]`. For dense interface text use `text-small` (14px, identical to the old `text-sm`).
- Weight with restraint: 400 for text and headings, 500 for controls and labels, 600 only for emphasis that carries
  meaning. Bold everywhere reads as generated.
- Sentence case on buttons and labels. No uppercase labels: they run long in German and French.
- Line length under ~80 characters for body copy.
- Do not accent a single word in a headline with italics/color/bold — that's a generic tell, not an emphasis technique.
- No tracked-out ALL-CAPS eyebrow labels above headings.
- No unnecessary micro-labels above content that don't carry real information.

## 3. Layout & components

- Radius follows the role of the element, not taste. Each has a utility (`rounded-control`, `rounded-field`,
  `rounded-card`, `rounded-media`, `rounded-detail`); the target values are:

  | Role      | Radius    | Use                                                                                          |
  | --------- | --------- | -------------------------------------------------------------------------------------------- |
  | control   | full      | Buttons, chips, toggles, single-line inputs, selects                                         |
  | field     | `1rem`    | Multi-line controls (textarea, editor, chat bubble): a pill breaks                           |
  | card      | `1.5rem`  | Cards, sheets, popovers, modals                                                              |
  | media     | `2rem`    | Photos and image tiles                                                                       |
  | structure | none      | Page sections, sidebar, table rows, dividers                                                 |
  | detail    | `0.25rem` | Checkboxes, tags, focus outlines, inline code: things a bigger radius would turn into a blob |

  `rounded-full` also stays for avatars and dots. Existing components keep their current radius until the redesign
  switches them together (section 1). In new code, never add a tenth radius: pick the closest of these.

- Don't put the same soft grey drop-shadow under every card. Cards have no shadow: separate them with the
  page/surface contrast and a hairline border. Shadows are for things that float above the page (menus, modals,
  toasts), and there is one shadow for that, not a scale.
- Control heights come in three sizes (about 36, 44 and 52px). The reference design uses much larger controls, but it
  is a product showcase. Compass has dense screens (filters, chat, settings), so take its language, not its
  dimensions.
- A pill must hold one line. Check every pill-shaped control with its German and French label before calling it done.
- No numbered markers (01 / 02 / 03) unless the content is genuinely sequential (steps, timeline).
- No middle-dot-joined meta strings ("A · B · C") or em-dash labels ("WORD — fragment") as default chrome.
- No arrow (→) appended to every button/link by habit — only where it signals actual navigation to a new context.
- Keep navigation and page structure minimal: fewer, clearer choices over dense option grids. Simplicity is a design
  requirement here, not a fallback.

## 4. Motion

Noticeable motion is wanted for this project, but it needs to be deliberate, not the generic scattered defaults:

- **Avoid**: fade-and-slide-up on every section as it scrolls into view, hover-lift + shadow on every card, identical
  transition on every element.
- **Do instead**: pick one or two orchestrated moments to spend the "noticeable" budget on — e.g. a real hero load-in
  sequence, a meaningful state transition (form submit → confirmation, tab switch, expand/collapse), or a page
  transition — and make that one genuinely well-crafted (spring-based easing, staggered children, appropriate duration)
  rather than spreading small effects everywhere.
- Motion should communicate cause and effect: it responds to what the user just did, or draws attention to something
  that actually changed.
- Define a custom easing curve/duration token instead of relying on Tailwind's default `transition` / `ease-in-out`.
  Two durations cover almost everything: about 150ms for small state changes (hover, press, toggle) and about 300ms
  for things that move or appear.
- Always respect `prefers-reduced-motion`.

## 5. Copy & microcopy

- Write from the user's perspective, in plain language, naming things the way a user would understand them — not
  internal system terms.
- Buttons state the action taken: "Save changes," not "Submit." Keep the same verb through the whole flow (a "Publish"
  button leads to a "Published" confirmation).
- Error states say what happened and how to fix it — never vague, never apologetic filler ("Oops! Something went
  wrong").
- Empty states are an invitation to act, not just a blank space or a mascot illustration.
- No filler marketing language ("seamless," "empower," "unlock", "actually", "real", "every") unless it's genuinely
  doing work in
  that sentence.

## 6. Process (do this before writing component code)

1. Before building any new screen, write a short token/layout plan: which role from section 1 each area takes (page,
   surface, inverse band, the one accent), what the type scale looks like here, and a one-paragraph layout concept
   (ASCII wireframe is fine).
2. Check that plan against Section 7 below — if it matches a generic default, revise it and note what changed.
3. Then build.
4. Before calling a screen done, check: focus states visible? Responsive at mobile width? Reduced-motion respected? Does
   any card/button share identical shadow/radius/spacing with everything else by default rather than by choice?

## 7. Explicit anti-patterns (the "looks AI-generated" checklist)

Reject any of these unless there's a specific reason for this exact screen:

- Warm cream background + serif display + terracotta/clay accent. This is Compass's current palette and the reason it
  is being replaced (section 1). Existing screens keep it until the switch, so don't "fix" one screen on its own, but
  don't build anything new that leans on it
- Gold or navy used as a tint on everything. The accent works because it is rare
- Pill buttons with a drop shadow, a gradient fill or an icon in a circle beside the label. The pill is the whole
  statement
- Near-black background + single bright acid-green or vermilion accent
- Every card: same radius, same soft grey shadow, same padding, arranged in a uniform grid
- Gradient washes used as decoration rather than meaning something
- Tracked-out ALL-CAPS eyebrow labels above every heading
- Meta info joined with middle dots, or "WORD — fragment" style labels
- A monospace face used for labels that aren't actually technical/data values
- Arrow (→) tacked onto every link or button
- Fade-slide-up entrance on every section, hover-lift on every card
- Texts that are slight repetitions / variations
- Emojis (if really necessary, use React icons)
- No —
