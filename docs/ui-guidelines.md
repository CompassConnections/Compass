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
- **The primary button turns gold on hover**, with a dark label, over 500ms (`--duration-slow`).
- **Hairlines, not shadows.** Surfaces separate by contrast and a 1px border. Only floating things (menus, modals)
  cast a shadow.
- **Dark mode is near-black**, not navy: page `rgb(10 10 12)`, neutral greys, a white primary button with a dark
  label, gold legible as text.

Two contrast facts drive the rules below. Gold on white is 2.2:1, so gold is never text on a light surface. Navy on
gold is 8.8:1, so anything gold takes a navy label, never a white one.

### Roles

| Role                                    | Use                                                         | Light                | Dark                       |
| --------------------------------------- | ----------------------------------------------------------- | -------------------- | -------------------------- |
| `page`                                  | Page background                                             | `#F5F5F5`            | `rgb(10 10 12)`            |
| `surface`                               | Cards, sheets, inputs                                       | `#FFFFFF`            | `#15161A`                  |
| `surface-sunken`                        | Hover rows, loading bars, tracks, neutral chips             | `#ECECEC`            | `#23242A`                  |
| `surface-inverse`                       | Footer, dark bands, tooltips                                | `#272E3A`            | `#1B1C21`                  |
| `bubble-own`                            | Your own messages in a conversation                         | `#272E3A`            | `#272E3A`                  |
| `surface-nav`                           | Sidebar and the phone navigation drawer                     | `#001026`            | `rgb(10 10 12)` + hairline |
| `fg`                                    | Text                                                        | `#001026`            | `#F4F4F5`                  |
| `fg-muted`                              | Secondary text                                              | `#59616A`            | `#B4B4B9`                  |
| `fg-subtle`                             | The quietest readable step: captions, placeholders          | `#667079`            | `#8F9096`                  |
| `fg-inverse`                            | Text on `surface-inverse` and on dark fills                 | `#FFFFFF`            | `#FFFFFF`                  |
| `primary`, `fg-on-primary`              | Main action fill and its label                              | navy, white          | white, near-black          |
| `primary-hover`, `fg-on-primary-hover`  | The same, hovered                                           | gold, navy           | gold, near-black           |
| `accent`                                | Highlight fill, border or icon. Not text on a light surface | `#C5AD81`            | `#C5AD81`                  |
| `accent-soft`                           | Tinted background                                           | gold at 16%          | gold at 14%                |
| `accent-fg`                             | The accent as text                                          | `#715B37`            | `#C5AD81`                  |
| `fg-on-accent`                          | The label on an `accent` fill                               | navy                 | navy                       |
| `line`                                  | Hairlines, dividers, card edges                             | navy at 12%          | white at 14%               |
| `line-control`                          | The edge of a field, select, hairline button or pill        | navy at 12%          | white at 34%               |
| `line-strong`                           | Control outlines, selected state                            | `#001026`            | `#F4F4F5`                  |
| `danger`, `danger-fg`, `danger-soft`    | Destructive: fill, text, tinted background                  | `#B41D1C`            | fill same, text `#F08A85`  |
| `success`, `success-fg`, `success-soft` | Positive: fill, text, tinted background                     | `#3F7D5E`, `#2C6349` | text `#8FD0AE`             |
| `warning`, `warning-fg`, `warning-soft` | Caution: fill, text, tinted background                      | `#E8B33D`, `#7A5200` | text `#F3D58A`             |
| `focus`                                 | Focus ring                                                  | navy                 | gold                       |

All three text levels clear WCAG AA (4.5:1) on the page and on a card, in both themes. `fg-subtle` only just does on
`surface-sunken`; use `fg` or `fg-muted` there.

Two sets of colours sit outside the roles, each for one job: `ramp-1` to `ramp-5`, a sequential gold ramp for data
(the member heatmap), and `cta-soft`, `cta-soft-hover` and `cta-soft-ink`, the fill and label of the sign-up button.
`error` is an old name for `danger`; write `danger`.

**A dark band is a small dark theme.** Inside anything with `bg-surface-inverse`, `bg-bubble-own` or `bg-surface-nav` the ordinary roles resolve to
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
- **A feature that sends something to an AI model carries the "AI" mark** (`AiMark` in
  `web/components/widgets/ai-mark.tsx`): a small sparkle and "AI" beside the feature's label, in `fg-muted`, with a
  tooltip that opens on hover, tap or Enter and says which model, what it is sent and what its answer does. One
  mark, the same everywhere, and no other AI badge, gradient or colour. Its sentences agree with the FAQ and the
  privacy policy, and change with them.
- **Go through the shared components** (`Button`, `Card`, `Input`, `Select`, the toggle groups, the `surface` and
  `overlay` recipes). Shapes and colours are defined there, once. A hand-rolled button or card is one more thing to
  find later.
- **No native `<select>`.** Every dropdown is `Select` from `web/components/widgets/select.tsx`. The browser draws a
  native select's open list itself (system grey, blue highlight, its own font), and no styling reaches it. `Select`
  takes `options`, `value` and `onChange(value)`, and has three sizes: `md` is a form field the height of `Input`, `sm`
  is the pill for toolbars and beside a caption ("Order by:"), and `toolbar` is that pill at 48px for a toolbar that
  holds a search bar (never `h-12` on a call site). `toolbar-compact` is `sm` on a phone and `toolbar` from the `sm`
  breakpoint up. Its list is the `overlay` panel, like every menu.
- **No new `dark:` overrides for colour.** Pick the token that already flips with the theme.
- **No new colours.** For buttons, use the variants in `web/components/buttons/button.tsx`: `primary`, `secondary`
  (the default), `quiet`, `ghost`, `danger`, `danger-outline` and `accent`. `signup` is for the sign-up button only.
  The colour-named variants (`green`, `gray`, `blue`, …) are gone.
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
  `text-lead`, `text-title`, `text-headline`, `text-page-title`, `text-hero` (the home and space-page sentence only),
  `text-display`. Not arbitrary `text-xl`/`text-2xl` guesses, and never
  `text-[Npx]`. For dense interface text use `text-small` (14px, identical to the old `text-sm`).
- Weight with restraint: 400 for text, 500 for controls and labels, 600 for headings and for emphasis that carries
  meaning. Nothing heavier. Bold everywhere reads as generated.
- Sentence case on buttons and labels. No uppercase labels: they run long in French.
- Line length under ~80 characters for body copy.
- No italic and serif at the same time, except the profile tagline.
- Do not accent a single word in a headline with italics/color/bold — that's a generic tell, not an emphasis technique.
  One exception, decided by Martin (2026-11-28): the headline of the home page and of each space page carries a thin
  gold line under the words that say what the page is about ("nobody profits", "suffering of animals", "do
  good"), drawn once on load (`HeroHeadline` in `web/components/home/home-hero.tsx`). The words keep their colour
  and weight. One per page, and only in that hero: no drawn underline, circle or highlight on another heading.
- No tracked-out ALL-CAPS eyebrow labels above headings.
- No unnecessary micro-labels above content that don't carry real information.

- **Headings come from `web/components/widgets/headings.ts`.** One style per level, and a heading adds only layout
  to it (margins, a max width), never its own size, weight, tracking or leading.

  | Constant       | Size              | Use                                                           |
  | -------------- | ----------------- | ------------------------------------------------------------- |
  | `pageTitle`    | `text-page-title` | The `h1` of a page you read: about, help, FAQ, legal, blog    |
  | `screenTitle`  | `text-headline`   | The `h1` of a screen you work in: messages, proposals, events |
  | `sectionTitle` | `text-title`      | A section (`h2`)                                              |
  | `itemTitle`    | `text-lead`       | A sub-section, or the title of one item in a list             |

  Every heading is weight 600. No `font-bold`, `font-black` or `font-medium` on a heading: the level is told by
  size, not by weight.

## 3. Layout & components

- Radius follows the role of the element, not taste. Each has a utility (`rounded-control`, `rounded-field`,
  `rounded-card`, `rounded-media`, `rounded-detail`); the target values are:

  | Role      | Radius    | Use                                                                                          |
  | --------- | --------- | -------------------------------------------------------------------------------------------- |
  | control   | full      | Buttons, chips, toggles, search bars, toolbar selects                                        |
  | field     | `1rem`    | Every form field (input, textarea, editor, form select), chat bubbles, tooltips              |
  | card      | `1.5rem`  | Cards, sheets, popovers, modals                                                              |
  | media     | `2rem`    | Photos and image tiles                                                                       |
  | structure | none      | Page sections, sidebar, table rows, dividers                                                 |
  | detail    | `0.25rem` | Checkboxes, tags, focus outlines, inline code: things a bigger radius would turn into a blob |

  `rounded-full` also stays for avatars and dots. Never add another radius: pick the closest of these. Lint
  rejects the rest (section 1).

- Don't put the same soft grey drop-shadow under every card. Cards have no shadow: separate them with the
  page/surface contrast and a hairline border. Shadows are for things that float above the page (menus, modals,
  toasts), and there is one shadow for that, not a scale.
- **Form fields are one object.** An input, a textarea, the rich-text editor and a form-sized `Select` sitting
  in one column must be indistinguishable apart from their height. They are all built from the constants in
  `web/components/widgets/form-field.ts` (`fieldBox`, `fieldFocus` / `fieldFocusWithin`, `fieldText`); never re-type
  them on a raw `<input>` or `<textarea>`.

  | Property    | Value                                                                                |
  | ----------- | ------------------------------------------------------------------------------------ |
  | Surface     | `bg-surface`, 1px `border-line-control`                                              |
  | Corner      | `rounded-field`, for one line or twenty (a pill cannot hold a second line)           |
  | Height      | 48px for a single line; multi-line grows from its content                            |
  | Text        | `text-body` (16px) in `text-fg`. 16px also stops iOS zooming the page on focus       |
  | Placeholder | Same size as the text, in `fg-subtle`. Never the accent, never a different size      |
  | Hover       | Border darkens to `fg-subtle`: a step towards focus, not a different colour          |
  | Focus       | Border turns `focus` plus a 1px ring in the same colour: one solid edge, beats hover |
  | Disabled    | 50% opacity, `not-allowed` cursor                                                    |

  The ring is a `box-shadow`, so the field's transition names it (`fieldBox`): under `transition-colors` the
  ring snapped to the focus colour while the border faded, and a focused field showed two edges for 150ms.

  **A field that can hold a long answer grows to one cap.** The rich-text editor (the bio) and a long plain
  textarea (`LongTextarea`: "Why I'm vegan", "Why I take doing good seriously") grow with the text up to
  `fieldMaxHeight`, 60% of the visible height, then scroll inside themselves, so what is under the box stays on
  screen and the box fits above the keyboard. Both take the bio's length too (`MAX_DESCRIPTION_LENGTH`). Do not
  re-type the cap at a call site. (The chat composer passes a lower one, 40%, to leave the conversation room.)

  **Search fields are `<Input searchIcon>`, always.** It draws the magnifier, the clear button and the pill shape
  itself, at 48px, so every search field in the app is the same object: the people search, messages, proposals,
  the FAQ, the option lists in forms and filters. Never a raw `<input type="search">`, and never restyled at the
  call site (no underline-only variant, no `rounded-*!`, no `h-14!`). The only exception is a search inside a
  small popover, which drops to 36px. A toolbar `Select` (`size="sm"`) is a pill for the same reason: both are
  controls that act on what is on screen, like the buttons they sit beside, not answers in a form.

  **Hover and focus are two steps in one direction.** Hover darkens the edge, focus takes it to the focus colour.
  The accent is not a hover colour for fields: gold on hover followed by navy on focus is two unrelated colours
  for two stages of one gesture.

  **The same goes for choice pills.** An unselected pill's hover darkens its edge to `fg-subtle` and its label to
  `fg`: a step towards the filled, selected pill, not gold on the way to navy.

- **Rules the profile form settled** (it is the longest form in the app, so it is the reference for any other):
  - **On a `primary` fill, the label or icon is `fg-on-primary`.** Never `fg-inverse`: that is the text colour
    for a dark band, and in the dark theme the primary fill is white, so the two are the same colour. The same
    goes for any other fill: use the label colour defined against it.
  - **"Selected" is the ink colour**: a filled pill, or a `line-strong` edge (the chosen profile photo). Not
    `success` green, which means "this went well".
  - **A multi-choice pill shows a check when selected; a single-choice pill only fills.** The check is what
    tells the reader they may pick several.
  - **An empty `Select` shows a placeholder** ("Select…") in the placeholder colour, never an empty box, and
    its "no answer" option is named in the list.
  - **A list of more than about twenty options is searchable** (`MultiCheckbox searchable`): interests, causes,
    work areas, languages.
  - **Help text is `fieldHelp`**, above or below the control. Not italic, not caption-sized.
  - **Text on the page under 14px is `fg-muted`, not `fg-subtle`** (slider tick labels): at caption size
    `fg-subtle` falls just under AA.
- **Controls in one row share one label colour.** Every outlined or hairline control (`secondary`, `quiet`,
  `Select`) labels itself in `text-fg`. A row where "Filters" is grey and "Compatible" is white reads as one
  enabled control among disabled ones. Emphasis comes from the fill (`primary`) or the outline weight
  (`secondary` against `quiet`), never from dimming a label. `ghost` (no outline at all) is the only quieter step.
- **A list is rows between hairlines, not a stack of cards.** Proposals, release notes and compatibility prompts
  are all `border-b border-line` rows with vertical padding. A card is for one object standing alone on the page.
  Never put a card inside a card: if the row holds sub-blocks (the for/against previews on a proposal), mark them
  with a coloured left rule or a heading, not another box.
- **Label-and-value pairs get no rules between them.** The profile's Details and Personality rows are a fixed
  label column and a value: the column lines the rows up, so spacing is enough (about 10px a side). Hairlines are
  for lists of objects with their own content and actions, not for the fields of one object. Only the section
  heading keeps its rule.
- **A page starts with its title and intro, the text left-aligned, the block centred on the footer's axis.** The
  frame of a page you read is as wide as what it holds and sits `mx-auto` in the page column, as the footer's own
  container does (`aboutPage`, `GuidePage`): a 36rem column held to the left of a wide frame left the right half
  of a desktop screen empty. The text inside keeps one left edge; no centred text, no centred header card, and no
  divider drawn inside a block that already sits between dividers. A page with a margin (About, `/financials`,
  `/donate`) centres the column and the margin together.
- **Focus is one solid edge.** A field's border turns to `focus` and a 1px ring in the same colour sits on it, so it
  reads as a single 2px line. Don't pair a solid border with a wider translucent ring: that draws two rings. The
  focus colour must also win over hover, so a focused field doesn't show a gold border inside a navy ring: where the
  focus variant sorts before `hover` (`focus-within`), add `focus-within:hover:border-focus`.
- **The focus ring is for the keyboard.** Use `focus-visible`, or `has-focus-visible` on a wrapper around a hidden
  input. `focus` and `focus-within` on something clickable leave a ring behind after every mouse click, which reads
  as a second "selected" state. Text fields are the exception: they show focus however it arrived.
- **One primary action per page, as a `primary` button beside the page title** (top right), with a short verb-noun
  label ("New proposal"). Not a text link or a "+ Add…" disclosure under the intro. If it opens an inline form, the
  same button becomes `secondary` "Cancel", and the form stays mounted so a draft survives closing it.
- **Sorting sits with filtering.** An "Order by" control goes at the end of the filter row, not beside the page
  title, which is where the primary action goes.
- **A numeric range is two typed numbers over a two-thumb slider** (`AgeRangeField`), each driving the other: the
  slider for a rough answer, typing for an exact one. Not a pair of long dropdowns. A bound left at the end of the
  scale is "no limit": it is stored as nothing, and its input is empty with the bound as placeholder.
- **A one-of-a-few choice is a row of pills** (`pill.ts`, `ChoicesToggleGroup`), the same object as the
  multi-choice pills. Not a segmented track: two selection languages on one form is one too many.
- **Tooltips are `rounded-field`, not pills.** They wrap to several lines.
- **Pictures in a conversation.** A message that is nothing but pictures or videos has no bubble
  (`MessagePictures`): the picture is the message, takes the bubble's corners (square on the sender's lower side) and a `border-line`
  hairline, and side alone says who sent it. One picture keeps its aspect ratio up to `max-h-80`; several form a
  grid two across of cropped squares, an odd count ending on one tile across both columns, with the bubble's
  corners on the grid's outside and `rounded-detail` inside. A picture in a bubble with text gets `rounded-detail`
  (the bubble's radius less its padding) and the same hairline, which on `bubble-own` is the band's light one. Both
  use a maximum height, never a fixed one, so a wide picture scales down whole instead of showing bands. A video
  alone is a tile like a picture, with its play mark. Pictures and videos at the start or the end of a message with
  text leave the bubble (`splitEdgeMedia`): the text keeps its bubble and they sit above or under it, `gap-1` apart
  as two messages of a run, shown as a message of pictures alone. Whichever block is under another has its
  sender-side top corner square too: the pictures under the text, or the bubble under the pictures. It stays one
  message, with one menu, timestamp and set of reactions: the hover "..." lies across the top-right edge of its
  first block and the timestamp sits beside its last, whichever is wider. The other blocks keep the timestamp's
  room on that side, so on a phone they all stop at the same distance from the far edge. Media between paragraphs
  stay in the bubble. The "… is typing" dots
  sit in their bubble too: same ground, hairline and corners, dots in `fg-muted` that never fade below 3:1. In a
  group each person typing has their own dots, beside the avatar their messages carry (`MessageAvatar`), drawn as
  the message they announce: after that person's own last message the dots are the next bubble of the run (`mt-1`,
  left corners square) and the run's avatar moves down beside them.
- **The phone's bottom bar marks the page with navy, not the accent.** Each item is an icon in a pill with its
  label under it. On the page on screen the icon is its filled twin (`activeIcon` of the item), the label is
  `fg` and semibold, and the pill takes a tint of `fg` (8%, 14% in the dark theme); the others are outline icons
  in `fg-muted`. A press lights the same pill, so the press is a step towards the selection. The member's photo
  is one of the icons: their size, a label, and a 1px ring of `fg` on their own profile. A space's icon is a line
  drawing with no filled twin, and takes a heavier line when it is the page. The order is the rail's:
  People, Messages, Notifs, Profile, then More. A count on gold has navy digits (`fg-on-accent`), never white.
- **A conversation is a screen of its own.** Below `lg` it has no bottom nav bar (`useHideBottomNav`): the
  composer is the screen's bottom bar, and Back in the header is the way out, to the inbox when there is no
  history. The header is a flat bar there, on the page's ground with a hairline under it (page structure, so no
  radius); it is a card from `lg` up. The composer keeps 8px under it, and at its sides below `lg`. Its focus
  is the 1px edge in the focus colour without the ring of a form field: it is the one field of the screen and
  holds focus for as long as the conversation is open, so a 2px edge was the heaviest mark on it throughout.
  Its buttons are a row under the draft, as in a comment box: bold, italic, quote and image at the left, send at
  the right (`TextEditor`'s `inlineToolbar`). On a touch device the row is there only while the caret is in the
  draft; otherwise the composer is one 48px line, the draft cut to its first line with an ellipsis, with image and
  send beside it, so reading the conversation has the room. Where the buttons go follows focus, never the length
  of the draft: buttons that move as a line is added move under the eyes of the person writing. The composer
  folds when a press that took focus away is released, not when it starts, so what was pressed stays put.
  A message shows its time of day ("14:32") beside the last bubble of its group, with no tooltip, and the day
  is a centred row above the day's first message ("Today", "Yesterday", then the date in full): not the
  message's age, which reads the same for two messages minutes apart. A day ends a run. In a bubble, 16px
  text sits on 24px lines. The avatar and the time stand on the bubble's bottom edge. In a run of messages
  from one person only the first has its sender-side top corner rounded (`startsRun`); the others have both
  sender-side corners square, so the run has one straight edge on that side.
- **Confirmations go through `ConfirmModal`** (`web/components/widgets/confirm-modal.tsx`), never the browser's
  `confirm()`. Use it for anything that cannot be undone or is costly to (leaving, deleting, cancelling). The title
  is the question and names the thing ("Leave this conversation?"), the body says what happens next, and the
  confirm button repeats the title's verb ("Leave"), never "OK". `tone="danger"` only when something is destroyed.
  A choice between two things that both do something (restore a draft or discard it) is the same component with
  `dismissible={false}`: no close button, and Escape or a click beside it does nothing, since neither button is
  "never mind".
- **A small dialog is `compact`.** `<Modal compact>` is centred at every width and as tall as its content. Without
  it a modal is a sheet: bottom-anchored on a phone with a 60vh minimum, which is right for a form or a list and
  wrong for a question with two buttons.
- **Toasts go through `AppToaster`** (`web/components/widgets/app-toaster.tsx`), never a bare `<Toaster>`. A toast
  is an `overlay` panel with the tooltip's radius. Status is a flat line icon in its role colour (`success-fg`
  check, `danger-fg` alert, the gold arc for loading, no icon for a plain message) and nothing else: no tinted
  background, no coloured bar. Errors stay 6s and have a dismiss button; the rest stay 3s.
- **Waiting is quiet.** A loading screen is the page's own background, the mark and one moving element, shown only
  after 300ms. No copy unless the wait drags, and then one true sentence.
- **A page waiting for its own data shows its outline, not a spinner.** `Skeleton` with `SkeletonBar`,
  `SkeletonDisc`, `SkeletonLines` or `SkeletonRows` (`web/components/widgets/skeleton.tsx`): grey bars laid out
  with the spacing of the rows they stand for, so the content arrives in place. It waits the same 300ms before
  showing and pulses slowly, as a whole. Use the same outline for the wait before the account is known and
  for the wait for the data, or the page goes from a spinner to an outline to its content. The spinner stays for
  a wait with nothing to outline: an action in progress, a redirect on its way.
- **Don't repeat a control the page already has.** The language picker is in the footer on the web, so the sidebar
  only shows it in the native app, which has no footer.
- **Control heights: three, plus a compact step.**

  | Step    | Height | Used by                                                                         |
  | ------- | ------ | ------------------------------------------------------------------------------- |
  | compact | 28px   | An action tucked inside a dense row (`Button size="2xs"`)                       |
  | small   | 36px   | Buttons (`xs`, `sm`, `md`), choice pills, toolbar selects                       |
  | medium  | 48px   | Form fields, form selects, buttons `lg`/`xl`, a toolbar that holds a search bar |
  | large   | 56px   | The one oversized call to action (`2xl`)                                        |

  Set the height through the component's `size`, not with `h-10!` on a call site. Controls in one row are one
  height: a button beside an input is `lg`. The reference design uses much larger controls, but it is a product
  showcase; Compass has dense screens (filters, chat, settings), so take its language, not its dimensions.

- A pill must hold one line. Check every pill-shaped control with its French label before calling it done. The
  visual check covers English and French, the two languages of the interface.
- No numbered markers (01 / 02 / 03) unless the content is genuinely sequential (steps, timeline).
- No middle-dot-joined meta strings ("A · B · C") or em-dash labels ("WORD — fragment") as default chrome.
- No arrow (→) appended to every button/link by habit — only where it signals actual navigation to a new context.
- Keep navigation and page structure minimal: fewer, clearer choices over dense option grids. Simplicity is a design
  requirement here, not a fallback.

## 4. Motion

Noticeable motion is wanted for this project, but it needs to be deliberate, not the generic scattered defaults:

- **Everything that changes on hover changes together.** If the fill and label fade over 500ms, the edge fades
  over the same 500ms. An outline drawn as a ring is a `box-shadow`, which `transition-colors` does not cover,
  so the edge snaps while the rest fades: use `transition-[color,background-color,border-color,box-shadow]` on
  anything whose ring changes. `Button` and `surfaceHover` already do.
- **Avoid**: fade-and-slide-up on every section as it scrolls into view, hover-lift + shadow on every card, identical
  transition on every element.
- **Do instead**: pick one or two orchestrated moments to spend the "noticeable" budget on — e.g. a real hero load-in
  sequence, a meaningful state transition (form submit → confirmation, tab switch, expand/collapse), or a page
  transition — and make that one genuinely well-crafted (spring-based easing, staggered children, appropriate duration)
  rather than spreading small effects everywhere.
- Motion should communicate cause and effect: it responds to what the user just did, or draws attention to something
  that actually changed.
- **Four durations, and lint rejects a numbered one** (`duration-200`). They are tokens in `tokens.css`, used as
  `duration-(--duration-fast)`:

  | Token                | Value | Use                                                                            |
  | -------------------- | ----- | ------------------------------------------------------------------------------ |
  | `--duration-instant` | 75ms  | Getting out of the way: a modal or menu closing, a tooltip arriving, a press   |
  | `--duration-fast`    | 150ms | Small state changes: hover on a row, a toggle, a menu or modal opening         |
  | `--duration-base`    | 300ms | Things that move or appear: a drawer, an accordion, an image fading in         |
  | `--duration-slow`    | 500ms | A large change that would flash if quick: a button's hover fill, a bar filling |

  Leaving is quicker than arriving. The timings inside one drawing (a chart's entrance, a keyframe animation) may
  stay local, like its coordinates (section 1).

- **The steps of a flow slide from one card to the next** (`/onboarding`, `/signup`, the dialog that walks
  through the compatibility questions): change the step inside `runStepTransition(direction, update)`
  (`web/lib/util/step-transition.ts`) and give the card's parts the classes `step-card`, `step-card-content`,
  `step-card-progress` and `step-card-actions` (`globals.css`). The card changes size, the content leaves to the
  left and the next arrives from the right (mirrored going back), and what is named `step-card-progress` or
  `step-card-actions` stays where it is: the step bar everywhere, the buttons where they are outside the
  content (`/onboarding`, the questions). On `/signup` the buttons belong to each step's form and move with
  it. It is the browser's View Transitions API: nothing has to stay mounted for the old step to leave, and a
  browser without it replaces the step at once. A page holds one such card at a time (a name used twice
  cancels the transition). Anything that floats over the card needs a name of its own for the length of the
  transition, or it drops behind the card (the consent banner and the toaster have one).
- **A conversation slides in from the right over the inbox, and back out over it** (`web/lib/conversation-slide.ts`,
  `globals.css`): the whole screen on a phone, everything but the menu on a wide one, over `--duration-base`. Links
  and buttons between the two go through `pushWithSlide(url)`; Back and Forward are caught by
  `useSlideOnHistoryChange`, held by both pages. It is a view transition around Next's page change, so nothing on
  screen moves until the next page is drawn: when its code takes more than 200ms to load, the page changes without
  the slide. A conversation not kept on the device slides in as its outline, which stays until the messages are
  there: no spinner in between.
- **A card of the people grid grows into the profile, and the profile shrinks back into its card**
  (`web/lib/profile-opening.ts`, `globals.css`), over `--duration-base`, the round photo becoming the page's main
  photo. It is a view transition around the real page change, as the slide is: the card grows when Next has the page,
  and shows its line until then. Nothing is drawn in the page's place meanwhile: a profile drawn over the grid had
  its address, Back, presses and scroll imitated, and each went wrong. The page shows what the card holds, with an
  outline of the rest, until the full profile is there. A card says who was opened and where they are in the grid,
  which a slide does not: use the slide for a list one level above its items, this for a grid. Going back works from
  anywhere in the profile. A page opened from elsewhere, or whose card is no longer on screen, changes without it.
- **A new chat bubble rises into place as it grows out of the square corner on its sender's side**
  (`bubble-in` in `globals.css`, `MessageBubble`): whole from the first frame, at 92% of its size and half a
  rem low, settling over `--duration-base`. No fade and no overshoot: the first frames carry most of the
  movement, and a bubble still transparent then is not seen moving. The "is typing" bubble comes in the same
  way, and their message comes in where the dots were. Only what arrives while the conversation is open: not
  the messages it opens with, older ones, or those a reconnection catches up on. It is moved with `transform`,
  never given a growing height. The list goes to its end at once, before paint, and the older messages are
  not animated: the new bubble is the one thing that moves (a smooth scroll revealed it after it had settled,
  and sliding the older messages up at the same time drew the eye away from it).
  A sent message is drawn at once, before the API has it (`web/lib/outgoing-messages.ts`), and the stored one
  takes over the same bubble. After 3 seconds without an answer its time reads "Sending…"; if it fails, the text
  goes back in the composer. The first message of a 1:1 conversation is not: it is reviewed before it is sent.
- **Creating a profile takes the whole screen** (`CreatingProfileScreen`, shown by `/signup` after "Create
  profile"): a compass dial around the member's main photo, or their initial without one. Its needle swings
  while the profile is created and settles on north when it exists, the ring around the photo takes the accent
  and "Creating your profile…" becomes "Your profile is ready". It shows for at least 1.6 seconds counted from
  the press, alongside the request, then rests 1 second on "ready" before the profile opens, so a quick
  answer does not cut it off. One idea, one thing that moves: do not add a second metaphor to it, or steps of
  progress that are not real.
- **Haptics are six, in the native apps only** (`web/lib/haptics.ts`), and each has one meaning:
  - a light tap on a `primary` button (`Button` does it);
  - a firmer one when a press and hold takes effect (`useLongPressReveal`);
  - a tick when a value moves one notch under the finger (every `Slider` and `RangeSlider`, the importance of a
    compatibility answer) and when a stepped flow moves to its next card (`runStepTransition` does it). A tick
    that would land with another feedback is dropped, so "Next" is felt once;
  - the success pattern for the few things a member works towards: the profile is created, a first message is
    accepted, the core questions are answered. Not for every success toast;
  - the warning pattern when something is sent back to be changed and nothing is lost (a first message to
    rewrite, a profile to complete before writing);
  - the error pattern with every error toast (`AppToaster` does it) and when an account is put on hold.

  Do not add one to every control: felt everywhere, they say nothing. A tab, a link, a toggle or a choice in a
  list has none.

- Always respect `prefers-reduced-motion`.

## 5. Copy & microcopy

- Write from the user's perspective, in plain language, naming things the way a user would understand them — not
  internal system terms.
- Buttons state the action taken: "Save changes," not "Submit." Keep the same verb through the whole flow (a "Publish"
  button leads to a "Published" confirmation).
- Error states say what happened and how to fix it — never vague, never apologetic filler ("Oops! Something went
  wrong").
- Empty states are an invitation to act, not just a blank space or a mascot illustration.
- "Compatible" is too clinical for how we talk about people. It sounds like a lab result. Say what it
  means for the reader: "people who fit you", "like-minded", "with shared values", "who see things the way you
  do". The same goes for "compatibility" as a label on a person or a list ("Compatible", "Incompatible",
  "Sort by compatibility"). The score itself may keep its name where it is the thing being explained (the
  compatibility score page, the breakdown), since there it is a defined term, not a description of someone.
- No em dashes in copy. Use a full stop, a comma, a colon or parentheses. A lone "—" as an empty-value placeholder
  is fine.
- No full stop at the end of a heading, an item title, a label or a button, even when it is a whole sentence:
  "Two spaces inside Compass", "Members keep it honest", "You will leave the Vegan space". Question marks stay.
  The one exception is the hero headline of the home page and of each space's landing page (`displayTitle`): it
  is the page's one sentence, set as a statement, and keeps its full stop. A heading that needs two sentences
  keeps both full stops, but is usually a heading and a line of text under it. The check is for a heading as a
  whole: the same heading with and without a full stop on two screens reads as two hands at work.
- No section label above a heading that says the same thing in fewer words.
- No "thing" or "things" in copy. It stands in for a word the writer did not look for. Name what is meant: "the
  same commitment", not "the same thing"; "the hard questions", not "the hard things".
- No staged reaction before a point: "But the line that really got me was the one about...", "What struck me most
  was...", "The part that stayed with me is...", "Here is what surprised me". The sentence announces a feeling about
  what comes next instead of saying it. Cut the lead-in and state the point. If the point is strong, the reader
  reacts without being told to. The same goes for any wording that ranks a line, a moment or a detail by its
  effect on the writer ("the sentence I keep coming back to", "the bit that hit hardest").
- No first-person superlative: "is the best X I've ever read", "the most honest app I have used", "unlike any
  other X I have seen", "hands down the best X", "I have never seen an X this good". It cannot be checked and it
  reads as a planted review. Say what the X does, with a detail the reader can verify.
- No counted teaser followed by a graded pair: "Three things I'd rather say now. The easy one: [...]. The harder
  one: [...]", "Two lessons came out of this. The obvious one [...], the less obvious one [...]", "There are two
  answers, the short one and the honest one". The count and the easy/hard labels promise structure in place of
  content. Say the points directly, in the order they matter. If there are several, use a list without ranking
  them by how hard they are to say.
- No filler marketing language ("seamless," "empower," "unlock", "actually", "real", "every", "here", "everyone", "anyone", "nothing", "nobody") unless it's genuinely
  doing work in
  that sentence.

## 6. Process (do this before writing component code)

1. Before building any new screen, write a short token/layout plan: which role from section 1 each area takes (page,
   surface, inverse band, the one accent), what the type scale looks like here, and a one-paragraph layout concept
   (ASCII wireframe is fine).
2. Check that plan against Section 7 below. If it matches a generic default, revise it and note what changed.
3. Then build.
4. Before calling a screen done, check: focus states visible? Responsive at mobile width? Reduced-motion respected? Does
   any card/button share identical shadow/radius/spacing with everything else by default rather than by choice?

## 7. Explicit anti-patterns (the "looks AI-generated" checklist)

Reject any of these unless there's a specific reason for this exact screen:

- Gold or navy used as a tint on everything. The accent works because it is rare
- Pill buttons with a drop shadow, a gradient fill or an icon in a circle beside the label. The pill is the whole
  statement
- A focus ring left behind by a mouse click, or drawn as two rings
- Every card: same radius, same soft grey shadow, same padding, arranged in a uniform grid
- Gradient washes used as decoration rather than meaning something
- Cards nested in cards, or a list where every item is its own card
- Browser-default controls showing through: a native select's list, the default focus outline
- Tracked-out ALL-CAPS eyebrow labels above every heading
- Meta info joined with middle dots, or "WORD — fragment" style labels
- A monospace face used for labels that aren't actually technical/data values
- Arrow (→) tacked onto every link or button
- Fade-slide-up entrance on every section, hover-lift on every card
- Texts that are slight repetitions / variations
- Emojis (if really necessary, use React icons)
- Em dashes in copy (section 5)
- "Thing" or "things" in copy (section 5)
- A staged reaction before a point: "But the line that really got me was the one about..." and its variants
  (section 5)
- A first-person superlative: "is the best X I've ever read" and its variants (section 5)
- A counted teaser with a graded pair: "X things I'd rather say now. The easy one [...], the harder one [...]"
  and its variants (section 5)
