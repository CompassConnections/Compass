# Profile export

A member can save their own profile as a file: PDF, Word (.docx), Markdown, plain text or JSON, or copy
it as formatted text. It is for keeping a copy, showing the profile somewhere else, or having another
platform read it in.

It is not the GDPR data download (Settings, "Download all my data", the `me/data` endpoint). That one is
every row we store about the account, as raw JSON named after our columns. This one is the profile as
people read it, in the member's language.

## Where it is offered

- **Own profile page**: the "..." menu next to Edit, "Export profile".
- **Settings**: the "Export your profile" row, above "Export your data".
- **Delete-account dialog**: once a reason is picked, "Want a copy of your profile? Export it first".
  It opens the export with the reason already set to "leaving", so it does not ask again.

All three open `ExportProfileModal` (`web/components/profile/export-profile-modal.tsx`).

## Asking why first

A copy goes out of date the day it is made; the profile link never does, and the member's visibility
settings keep applying to it. So the modal starts with one question, "What is the export for?", and the
answer decides what comes next. One tap: picking a reason moves on, except "Something else", which asks
for a few words.

| Reason                              | What comes next                                           | Defaults                     |
| ----------------------------------- | --------------------------------------------------------- | ---------------------------- |
| I'm deleting my account             | Export                                                    | PDF, everything              |
| To keep a copy for myself           | Export, with a note about "Download all my data"          | PDF, everything              |
| To send it to someone               | **Share link first**, export one click away               | PDF, what everyone sees      |
| To post it elsewhere                | **Share link first**, export one click away               | Markdown, what everyone sees |
| To use it on another platform       | Export, suggests adding the Compass link there too        | JSON, what everyone sees     |
| To print it or bring it to an event | Export, says the PDF carries a QR code                    | PDF, what everyone sees      |
| To get feedback on it or rework it  | Export, suggests pasting the result back into the profile | Markdown, everything         |
| Something else                      | Free text, then export                                    | PDF, what everyone sees      |

"What everyone sees" falls back to "What members see" when the profile is members-only, since a
members-only profile seen by a visitor is a name and little else.

The flow never blocks. Every path ends with the export available, and leaving gets no pitch at all.
The reasons and their defaults live in `web/lib/profile-export/reasons.ts`.

Analytics (PostHog through `track`):

- `profile export reason`: `{reason, details?}`. `details` is the free text for "Something else".
- `profile export share declined`: `{reason}`, when someone offered the share link exports anyway.
- `profile export`: `{reason, format, audience, photos, answers, details?}` for each finished export.

`share declined` against `profile export reason` for the two sharing reasons says whether the nudge
works; the free text says which reasons the list is missing.

## What goes in

The member chooses:

- **Format**: PDF, Word, Markdown, Text, JSON, or Copy formatted.
- **What to include**: what everyone sees, what members see, or everything. The first two run the
  owner's profile through `redactProfileFor` (`common/src/profiles/visibility.ts`), the same redaction
  the API applies for that viewer, so the file holds exactly what that audience could read on the page.
  Compatibility answers follow the `answers` field's visibility the same way.
- **Photos** and **Compatibility answers**, on by default.

The content and its order follow the profile page: name; place, age, gender and pronouns; headline; keywords
(with the first photo beside them in the PDF); bio; why they are vegan and why they take doing good seriously (the
sections under the bio on the page, with its headings, docs/spaces.md §8.1); Details; the other photos; Personality; interests;
causes; links and online communities; accessibility; answered compatibility prompts (skipped ones are
left out). If Details is hidden from the chosen audience, the photos follow the next section shown
(`galleryAnchor` in `model.ts`). Plain text has no pictures, so it lists every photo's URL there. Every file ends with the link to
the live profile and the export date, and the PDF and Word files add a QR code to it. Like every QR code
the site draws, it is made for a Compass address only (`compassUrl`).

## How it is built

Everything runs in the browser, from the profile the owner already has loaded (`useProfile()`) and their
answers. There is no endpoint.

```
web/lib/profile/profile-details.ts   the text of every Details and Personality row (shared with the page)
web/lib/spaces/profile-sections.ts   the vegan and Impact sections under the bio (shared with the page)
web/lib/profile-export/
  model.ts       buildProfileExport(): one ProfileExport object, in the member's language
  rich-text.ts   the bio's Tiptap document → simple blocks (paragraphs, headings, lists, quotes, links)
  text.ts        plain text and Markdown
  html.ts        semantic HTML, for "Copy formatted"
  json.ts        the JSON format (below)
  docx.ts        Word, with the `docx` package
  pdf.tsx        PDF, with `@react-pdf/renderer`
  images.ts      photos and the QR code as embeddable JPEG/PNG bytes
  run.ts         picks the writer and hands the file over (download, share sheet, or clipboard)
  reasons.ts     the reasons, formats and defaults
```

**One source for the labels.** The row text used to be computed inside the components in
`web/components/profile-about.tsx`. It now lives in `profile-details.ts`, and both the page and the export
call it, so a field added or reworded there appears in both. When adding a profile field
(docs/profile-fields.md), add its row there, not in the component.

**Word and PDF are loaded on demand** (`await import('./docx')`, `await import('./pdf')`), so neither
library is in any page's bundle until someone picks that format.

**Google Docs** has no direct button: that would need Google sign-in with Drive access and Google's app
verification. Two routes work without it: upload the .docx to Drive and open it with Google Docs (it keeps
headings, lists, links and photos), or "Copy formatted", which puts HTML on the clipboard that Google Docs
keeps the formatting of when pasted.

**PDF** is laid out in the browser rather than printed, because the Android and iOS apps have no print
dialog. It uses the standard Helvetica and Times faces, which cover Western European languages; text in,
for example, Cyrillic or Chinese would need a wider font embedded with `Font.register`.

**Photos** are fetched and redrawn through a canvas, which converts WebP, AVIF or HEIC to JPEG and shrinks
originals. If the browser cannot read a photo (no CORS header from its host), it first tries the site's
own `/_next/image` optimiser, then leaves the photo out. The export does not fail for a missing photo.

Member photos live in Firebase Storage, and the buckets ship with no CORS configuration, so the browser
may display them but not read their bytes. Without CORS, photos reach the file only through the
optimiser, which exists on the deployed web app but not in `yarn dev` (`images.unoptimized` there) nor in
the apps (static export; the deployed optimiser sends no CORS header either). The fix is CORS on each
public bucket, from `backend/firebase/storage-cors.json`:

```bash
gsutil cors set backend/firebase/storage-cors.json gs://compass-57c3c.firebasestorage.app   # dev
gsutil cors set backend/firebase/storage-cors.json gs://compass-130ba.firebasestorage.app   # prod
```

It allows `GET` from the web origins and the two app origins (`https://localhost` on Android,
`capacitor://localhost` on iOS). The private buckets are not touched.

**Saving the file.** Text formats use `downloadTextFile`. Word and PDF use `downloadBinaryFile` (both in
`web/lib/util/download.ts`): a normal download in a browser; in the apps, the file is written to app
storage and handed to the share sheet, since the Android bridge only writes text.

## The JSON format

For another platform to read. `$schema` is `https://compassmeet.com/schemas/profile-export/v1`. Keys are
stable English ids; each field also carries the `label` the member read. A breaking change gets a new
version; v1 is never edited in place.

```json
{
  "$schema": "https://compassmeet.com/schemas/profile-export/v1",
  "exported_at": "2026-11-25T12:00:00.000Z",
  "locale": "en",
  "audience": "public | member | everything",
  "source": {"name": "Compass", "url": "https://compassmeet.com/jane"},
  "name": "Jane Doe",
  "username": "jane",
  "summary": ["Lyon, France", "34", "Woman"],
  "headline": "…",
  "keywords": ["Hiking"],
  "bio": {"text": "…", "blocks": [{"type": "paragraph", "runs": [{"text": "…", "bold": true}]}]},
  "photos": ["https://…"],
  "space_sections": [
    {
      "key": "vegan",
      "label": "Why I've been vegan for 6 years",
      "reasons": "For the animals and my health",
      "words": "…",
      "facts": [{"key": "scope", "label": "Applies to", "items": ["Food", "Clothing"]}]
    }
  ],
  "sections": [
    {
      "key": "details",
      "label": "Details",
      "fields": [
        {
          "key": "work",
          "label": "Work",
          "value": "Engineer at Acme",
          "details": null,
          "items": [],
          "note": null
        }
      ]
    }
  ],
  "interests": ["Chess"],
  "causes": ["Climate"],
  "links": [{"label": "Website", "url": "https://…"}],
  "online_communities": null,
  "accessibility_notes": null,
  "answers": [
    {
      "question": "…",
      "answer": "Yes",
      "acceptable": ["Yes", "Maybe"],
      "importance": "Very Important",
      "explanation": null
    }
  ],
  "jsonLd": {"@context": "https://schema.org", "@type": "Person", "name": "Jane Doe", "url": "…"}
}
```

`jsonLd` is the same person as a schema.org `Person`, which most importers and search tools already read.

`space_sections` was added on 2026-12-05, as an additive change within v1. Its `key` is `vegan` or `impact`;
`facts[].key` is `scope` or `activism` (vegan), `paths`, `since` or `giving` (Impact); `reasons` is one
sentence ("For the animals, the environment, and my health") or null; `words` is the member's plain text,
line breaks kept, or null. Since then the `diet` field holds the diet, and how long (`details`: "for 6
years") only when there is no vegan entry in `space_sections`, whose label says it; the reasons, own
words, scope and activism moved to `space_sections`. The `impact` field of
Details is gone: its paths, years, giving and words are the `impact` entry of `space_sections`. A field
that is left out is what an unanswered field already looked like, so v1 stays.

Field keys in `sections[].fields[].key`: `connection_goals`, `work`, `education`, `children`, `politics`,
`religion`, `diet`, `exercise`, `smoking`, `alcohol`, `cannabis`, `psychedelics`, `orientation`,
`languages`, `gender_identity`, `ethnicity`, `raised_in`, `height`, `neurotype`, `mbti`, `big5`,
`big5_aspects`.

## Tests

`web/tests/unit/profile-export.test.ts` covers the row text, the bio conversion, the redaction per
audience, answers, the space sections, and the text, Markdown, HTML and JSON writers.
`web/tests/unit/profile-space-sections.test.ts` covers the space sections' headings and when they show,
and the Diet and "Helping others" rows. Word and PDF are not unit-tested (the PDF
library is ESM-only and the photo code needs a canvas); check them by exporting from the running app.
