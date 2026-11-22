# Frontend Design Guidelines

Purpose: this project's frontend must look deliberately designed, not generated. These rules exist because AI-written
UIs cluster around a small set of recognizable defaults. Follow the tokens below, and actively avoid the anti-patterns
section — that list is the actual "vibe coded" tell, more than any specific color choice.

Stack: React + Tailwind. Motion: noticeable, but orchestrated, not scattered.

---

## 1. Design tokens

Every visual value is defined once, in [`web/styles/tokens.css`](../web/styles/tokens.css), as a **role**: a name for
what the value is for. Components use roles (`bg-surface`, `text-fg-muted`, `border-line`) and nothing else. The raw
colours (`--navy`, `--gold`, ...) are written once at the top of that file and the roles point at them; they are
private to it and have no utilities, so there is no `bg-navy`. To change a brand colour, change the primitive. There
is no `tailwind.config.js`: each `--color-*` variable in that file is a Tailwind colour automatically. The history of how the app got here is in [`ui-redesign-plan.md`](ui-redesign-plan.md);
where the values come from is in [`design/hungry-minds-style.md`](design/hungry-minds-style.md).

### The look

- **Navy does the work.** Text, primary actions and control outlines are navy (`#001026`).
- **Gold is the accent** (`#C5AD81`), used sparingly: one highlighted element per view, not a tint on everything.
- **Neutral surfaces.** Light grey page (`#F5F5F5`), white cards. The sidebar, footer and dark bands are slate
  (`#272E3A`).
- **Pill controls.** Buttons, chips, toggles and single-line inputs are fully rounded. Filled navy for the primary
  action, a 1px outline for the secondary one, bare text for the third.
- **The primary button turns gold on hover**, with a dark label, over 300ms.
- **Hairlines, not shadows.** Surfaces separate by contrast and a 1px border. Only floating things (menus, modals)
  cast a shadow.
- **Dark mode is near-black**, not navy: page `rgb(10 10 12)`, neutral greys, a white primary button with a dark
  label, gold legible as text.

Two contrast facts drive the rules below. Gold on white is 2.2:1, so gold is never text on a light surface. Navy on
gold is 8.8:1, so anything gold takes a navy label, never a white one.

### Roles

| Role                                    | Use                                                         | Light                | Dark                      |
| --------------------------------------- | ----------------------------------------------------------- | -------------------- | ------------------------- |
| `page`                                  | Page background                                             | `#F5F5F5`            | `rgb(10 10 12)`           |
| `surface`                               | Cards, sheets, inputs                                       | `#FFFFFF`            | `#15161A`                 |
| `surface-sunken`                        | Hover rows, loading bars, tracks, neutral chips             | `#ECECEC`            | `#23242A`                 |
| `surface-inverse`                       | Sidebar, footer, dark bands, tooltips                       | `#272E3A`            | `#1B1C21`                 |
| `fg`                                    | Text                                                        | `#001026`            | `#F4F4F5`                 |
| `fg-muted`                              | Secondary text                                              | `#59616A`            | `#B4B4B9`                 |
| `fg-subtle`                             | The quietest readable step: captions, placeholders          | `#667079`            | `#8F9096`                 |
| `fg-inverse`                            | Text on `surface-inverse` and on dark fills                 | `#FFFFFF`            | `#FFFFFF`                 |
| `primary`, `fg-on-primary`              | Main action fill and its label                              | navy, white          | white, near-black         |
| `primary-hover`, `fg-on-primary-hover`  | The same, hovered                                           | gold, navy           | gold, near-black          |
| `accent`                                | Highlight fill, border or icon. Not text on a light surface | `#C5AD81`            | `#C5AD81`                 |
| `accent-soft`                           | Tinted background                                           | gold at 16%          | gold at 14%               |
| `accent-fg`                             | The accent as text                                          | `#715B37`            | `#C5AD81`                 |
| `line`                                  | Hairlines, dividers, control borders                        | navy at 12%          | white at 14%              |
| `line-strong`                           | Control outlines, selected state                            | `#001026`            | `#F4F4F5`                 |
| `danger`, `danger-fg`, `danger-soft`    | Destructive: fill, text, tinted background                  | `#B41D1C`            | fill same, text `#F08A85` |
| `success`, `success-fg`, `success-soft` | Positive: fill, text, tinted background                     | `#3F7D5E`, `#2C6349` | text `#8FD0AE`            |
| `warning`, `warning-fg`, `warning-soft` | Caution: fill, text, tinted background                      | `#E8B33D`, `#7A5200` | text `#F3D58A`            |
| `focus`                                 | Focus ring                                                  | navy                 | gold                      |

All three text levels clear WCAG AA (4.5:1) on the page and on a card, in both themes. `fg-subtle` only just does on
`surface-sunken`; use `fg` or `fg-muted` there.

**A dark band is a small dark theme.** Inside anything with `bg-surface-inverse` the ordinary roles resolve to
values that work on the band: `text-fg-muted` is light, `border-line` is a light hairline, a `primary` button is
white, `text-accent-fg` is gold, the focus ring is gold. So a component placed in the footer needs no "on dark"
classes. A light surface nested inside a band gets the light values back.

### Rules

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

### Changing a value

Change it in `tokens.css`, in the light block and in `.dark`, and in the dark-band block if it is one of the roles
remapped there. Keep the role **names**, so components don't change. Re-check the contrast figures in the comments
there and in the table above. The email palette (`backend/email/emails/utils.tsx`), the `theme-color` tags, the
manifest and the native status bar colour repeat a few of these values as literals, because they cannot read CSS
variables: change them too.

Contrast requirements:

- Body text: minimum 7:1. `fg` meets it everywhere; `fg-muted` is for secondary text.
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

- Warm cream background + serif display + terracotta/clay accent. This was Compass's palette until the redesign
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
