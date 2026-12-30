# Unsaved profile changes

What a member has changed in a profile form and not saved is kept in their browser, so that a click
away, the back button, a reload or a closed tab does not lose it. This page says where that happens,
what is kept, and when it is given back.

Until 2026-12-12 nothing was kept: a hook written for it (`useProfileDraft`) had lost its only caller
in March, and a member lost a profile's worth of edits by clicking "People" from the edit form.

## Where

| Page                                 | Key in `localStorage`       | Given back                                      |
| ------------------------------------ | --------------------------- | ----------------------------------------------- |
| `/profile`, the edit form            | `profile-draft-v1-<userId>` | Asked: "You have unsaved changes"               |
| The bio editor of the profile page   | `bio-draft-v1-<userId>`     | Asked when a bio is saved; otherwise put back   |
| `/signup`, before the profile exists | `signup-draft-v1-<userId>`  | Put back without asking, with a toast saying so |

The code is `web/lib/profile-draft.ts` (what a draft is, reading and writing it), `web/hooks/use-profile-draft.ts`
(writing it while the form is edited), `web/components/profile/draft-offer-modal.tsx` (the question) and
`web/hooks/use-leave-guard.ts` ("Leave without saving?").

## What a draft holds

The **difference** to the saved profile, not a copy of the form: the columns whose value differs, the
name if it differs, and the time it was written. A copy would bring every field back as it was when
the draft was written, and so undo what was saved since from another device or from the profile page.

- "No answer" has several spellings (`null` from the database; `''`, `[]`, `{}` or `undefined` once a
  field was touched and emptied). They are the same, so a form that was only clicked through is not
  a draft.
- A column the form holds as `undefined` is listed apart (`cleared`): JSON has no `undefined`, and
  the save treats it differently from `null` (left out of the request, not cleared).
- A draft is kept for **30 days** (`PROFILE_DRAFT_TTL_MS`), then removed when it is next read.
- It is removed by a successful save, by Discard, and by Cancel in the bio editor.
- It stays on the device. Nothing is sent to the server.

## Writing: nothing per key press

A change in the form only restarts a timer. The comparison with the saved profile, the serialisation
and the write happen once, a second after the last change, and at once when the page is left: a route
change (a link, the back button), the tab hidden or closed, a reload.

The bio is read from its editor at that moment. The form itself only learns of the bio when the
editor loses focus, so that typing in it does not render the form again, and the back button pressed
with the cursor still in the bio never gets that far. The form hands the editor to the hook
(`onBioEditor`).

Measured on `/profile` in a dev build on 2026-12-12, 60 key presses took the same time with and
without drafts (about 8.6 s against 9.1 s in the headline, 0.6 s in the bio). The headline's cost was
the form rendering again on every key, which was older than this and not changed by it. Since 2026-12-29
the text fields show what is typed from their own state and tell the form 250 ms after the last key press,
or when the field loses focus (`web/hooks/use-typed-text.ts`), so the form no longer renders on every key.

## Giving it back

**`/profile` asks.** The form opens from the saved profile, and a dialog says there are unsaved
changes, from when, and in which sections. Restore puts those fields, and only those, on top of the
profile as it is now. Discard removes the draft. The dialog has no other way out: a click beside it
or Escape would have to mean one of the two.

It asks because of this case: someone tries things in their profile and leaves, taking it that
nothing was saved. Applied without a question, those changes would be in the form the next time, and
saved with the next small edit.

While the question is open nothing is written, so the draft is still there if the tab is closed.
A field the saved profile now agrees with is dropped from the draft before it is offered; a draft
with nothing left is removed without a question.

**The bio editor of the profile page** asks the same question when there is a saved bio. With none,
the editor is on the page without being asked for and there is nothing to replace, so the text is put
back.

**`/signup` puts it back.** There is no saved profile to replace. The step is not kept: the member
starts at the name again and finds each step as they left it.

## "Leave without saving?"

On `/profile`, leaving with unsaved changes is asked about first. The draft is written either way;
the question is there for the click that was not meant.

Next's router cannot refuse a navigation, so each way out is held differently:

- **A link to another page of the site**: the click is taken before Next's `Link` sees it, and
  followed again on "Leave".
- **Back or Forward**: `router.beforePopState` answers no, and this page's history entry is put back
  on top, since the browser has already moved. `beforePopState` has one slot per router and
  `useBioGuideInPlace` holds it on this page, so it asks the guard (`allowLeave`).
- **Closing the tab, a reload, a link to another site**: the browser's own question (`beforeunload`).
  Its wording is the browser's.

Not held: a navigation started in code (`router.push`), and Back in the native app, where
`_app.tsx` keeps its own list of the routes gone through and has shortened it by the time the guard
could answer. The draft covers both.

## Adding a field

Nothing to do for a profile column: the draft takes whatever differs. A value the page keeps
**beside** the profile row (as `spaceJoins` is) goes into `extra` where the page calls
`useProfileDraft`, and is set again where the page restores a draft.
