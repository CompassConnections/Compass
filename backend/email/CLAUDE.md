# backend/email

React Email templates + send helpers. Templates render to HTML; Resend delivers them.

See [README.md](README.md) for the dev preview server (`yarn dev` → http://localhost:3001) and
[knowledge.md](knowledge.md) for the detailed walkthrough. Cross-package context is in the
[root CLAUDE.md](../../CLAUDE.md).

## Layout

```
backend/email/
├── emails/
│   ├── new-message.tsx, new-match.tsx, new-endorsement.tsx, welcome.tsx, ...
│   │       One React component per email. Default-exported, with previewProps for the dev server.
│   ├── functions/
│   │   ├── helpers.tsx       sendNewEndorsementEmail, sendWelcomeEmail, ...  ← import these from API
│   │   ├── send-email.ts     Low-level Resend wrapper
│   │   ├── create-emails.ts  Bulk creation helper
│   │   └── mock.ts
│   ├── utils.tsx             Shared layout / styling components
│   └── static/               Image assets (only used by the dev preview server)
└── tests/
```

## Adding a new email

1. Create `emails/<name>.tsx` exporting a React component as default. Compose it from the components
   in `emails/utils.tsx` (`EmailShell`, `Heading`, `LetterParagraph`, `LetterButton`, `TextLink`, `Quote`,
   `Person`, `Muted`); reach for `@react-email/components` primitives only for what those don't cover.
   See "Design" below.
2. Add `previewProps` so the dev preview server renders it without real data.
3. Add a `send<Name>Email(...)` helper in `emails/functions/helpers.tsx`. API handlers call this helper, not
   the template directly.
4. Trigger from a backend handler:
   ```ts
   import {sendNewEndorsementEmail} from 'email/functions/helpers'
   await sendNewEndorsementEmail(privateUser, creator, onUser, text)
   ```

## Design

Every email is a letter, and `emails/welcome.tsx` is the reference. The rules are
[`docs/ui-guidelines.md`](../../docs/ui-guidelines.md) translated to mail:

- Left-aligned on the mail client's own background. No card, no painted surface, no centred layout.
- One heading, and it says what happened ("James sent you a message"), not "Hi {name},". A letter
  Martin signs opens with the greeting as an ordinary paragraph instead.
- At most one filled button (`LetterButton`). A second action is a `TextLink`, beside the button or in a
  sentence. A URL shown as text is a link, never a button label. The one exception is the same action
  through another door (share on X, share on Facebook): the `second` prop adds an outlined twin.
- No uppercase badges, no middle-dot meta strings, no emoji or glyphs in labels. The social and
  donation icons stay, as one small left-aligned row in the footer.
  Sentence case on buttons.
- Someone else's words go in `Quote` (the one use of the gold accent), a member in `Person`, a group
  under `SectionTitle`. Never a box inside a box.
- No wordmark or logo at the top: the sender line already says Compass, and the heading comes first.
- Every coloured element needs a `cm-*` class so `DARK_MODE_CSS` can flip it; the components carry them.
- Reuse an existing translation key when the meaning is unchanged; add a new key (with `fr` and `de`)
  when the sentence changes, since translations resolve ahead of the English fallback.

## Build / test

```bash
yarn --cwd=backend/email typecheck
yarn --cwd=backend/email lint[-fix]
yarn --cwd=backend/email test
```

You typically don't need to start the email dev preview server yourself — the human runs it when iterating
on a template.
