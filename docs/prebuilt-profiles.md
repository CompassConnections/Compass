# Prebuilt profiles

A draft Compass profile built from someone's public date-me doc, before they have an account, and offered to
them in one message. They claim it by signing up, delete it, or leave it, and it is deleted 30
days after it was built. Built 2026-12-17.

Not the same thing as [`profile-drafts.md`](profile-drafts.md), which is a member's own unsaved edits kept in
their browser.

## The rules

- **Nothing that concerns members sees a draft.** It lives in its own table, `prebuilt_profiles`, with no
  `users` or `profiles` row, so search, counts, the feed, scores and email jobs need no exception for it.
- **The link is the only way in.** The table keeps a hash of the token, so a lost email cannot be rebuilt. The
  token travels in the fragment (`/your-draft#draft=…`), which no server receives, and the page takes it out of
  the address as soon as it has read it.
- **One message per person, ever.** `prebuilt_profile_contacts` keeps a keyed fingerprint of the address or handle
  after the draft is gone. `opted_out` marks someone who deleted the draft.
- **Deleting takes a click on the page**, never the opening of a link: mail scanners open links.
- **The email names members by display name only**, with a link to their page. A members-only profile is named
  like any other (Martin, 2026-12-17), since a signed-out visitor already gets that name. Never a photo, a
  score, a reason or any other field. Paused, banned and demo accounts, members without a photo or not looking
  for matches, and members who are only discoverable inside a space are left out (`findMatchesForDraft`).
- `/privacy`, "Profiles we prepare from a public doc", states all of this, to the person and to members. Change
  both together.

## The legal side

Read this before sending to anyone in the EU or the UK. It is not legal advice.

- A public doc is still personal data under the GDPR, and these docs hold sensitive data (orientation, religion,
  health). The policy relies on legitimate interest, which is open to dispute: the author published the page for
  people who might date them, not for another site.
- The first email has to say where the data came from, what is held, and how to object. The template does.
  Leave those sentences in.
- Cold marketing email to individuals needs prior consent in France (CNIL), and probably in Belgium. Nothing
  here changes that.
- The Date Me Directory has been sign-in only since 2026. Do not collect from behind its login with a script.

## Sending

The list, the text and the sender are in `martin/outreach`, which git ignores. The pages, the endpoints and the
migration have to be live first: the links lead to `compassmeet.com`.

1. In `cold_emails/dateme/candidates.csv`, write `yes` in `approved` for each person to write to.
   `contact_via` names the column their address is in: `email`, or `signal`, `telegram`, `instagram`…
2. Edit the text in `cold_emails/dateme/cold-email-dateme.md`.
3. `cd backend/scripts && ENVIRONMENT=PROD npx tsx prebuild-profiles.ts ../../martin/outreach/cold_emails/dateme/candidates.csv`
   says who would get a draft, and who is skipped and why. Add `APPLY=1` to build. The links, the date and the
   members to name go to `drafts.json`, next to the CSV.
4. `python3 martin/outreach/scripts/send-dateme-emails.py` prints every message. Open each draft link and compare
   it with the doc. Add `--send` to send from `martin@compassmeet.com` through Zoho, never through Resend. The
   messages for people with no email are written to `messages/`, to paste by hand.
5. Do steps 3 and 4 the same day. Delete `drafts.json` and `messages/` once all is sent: they hold working links to
   people's drafts. Never commit them.

A page the import cannot read (a Proton doc) can be given as text, in `texts/<id>.txt` next to the CSV; its draft
has no photo. A failed build records nothing, so the person stays in the list for the next run. Gemini usage is the
paid API, whose terms exclude training on the content (see `/privacy`).

A doc that is a PDF shared on Google Drive (`drive.google.com/file/d/…`) is read by `backend/scripts/pdf-doc.ts`,
with its photos. It needs the poppler tools (`pdftotext`, `pdfimages`) on the machine that runs the script. The
sign-up import does not read PDFs.

When a draft came out wrong (a doc read badly, a photo that failed to copy), `REBUILD=57,64` with the ids of the
rows reads their docs again and replaces the content of the drafts they have. The link and the day of deletion
stay, so the message is the same apart from the members it names: run the sender's dry run again after it. It
refuses a row whose message was sent, and a draft its author has opened in the sign-up form.

The photo that becomes the profile picture is taken out of the bio, where it would be shown a second time, unless
the doc says something about it right there (a caption, a line that introduces it): `dropPinnedPhoto`. This holds
for every import, not only for drafts.

## How it works

| Step    | Where                                                                                                |
| ------- | ---------------------------------------------------------------------------------------------------- |
| Build   | `extractProfile` (the same import as the profile form), then `findMatchesForDraft`                   |
| Look    | `/your-draft` and `get-prebuilt-profile`                                                             |
| Claim   | The token waits in `localStorage` through sign-in; `/signup` calls `claim-prebuilt-profile`          |
| Sign up | `create-user-and-profile`, as for anyone: the person reviews every field first                       |
| Delete  | `delete-prebuilt-profile`, or `purgePrebuiltProfiles` in the daily job (`send-search-notifications`) |

- **The page is a real profile page.** `DraftProfile` draws the draft with `ProfileInfo`, the layout of every
  profile, with its `draft` prop: no top bar and no sign-up button, as a signed-out visitor sees it whoever is
  signed in. A section added to profiles is there too. There is no account behind it (the user id is empty), so a
  section that loads something by the member's id must ask for nothing then; `web/tests/unit/draft-profile.test.ts`
  fails on any request.
- **Interests, causes and work** are kept as names, so an option merged away in the meantime still resolves
  through its alias. The import drops names that match no option, so a draft never adds one to the pickers.
- **Photos** are in `user-images/prebuilt-<id>/`. Claiming copies them to `user-images/<uid>/`, which an
  unfinished sign-up and a deleted account both sweep.
- **Sign-up skips the auto-fill step** for someone who claimed a draft, since the form is already filled from
  their page. The other steps are the same, so every field is reviewed.
- **Claiming keeps the draft** until the account exists (`claimed_by` has a `users` row). From then on the link
  answers `gone`, and the next daily run deletes the draft. A sign-up left halfway can start again from the link.
- **Scores** are computed in memory. They rest on profile fields alone, since a doc answers no compatibility
  question, which is why the email says "look like your strongest matches" and gives no number.
