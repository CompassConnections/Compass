# Reading a link for the profile import

How the importer reads the page behind a link a member pastes ("Paste a link or your text", at sign-up
and on the profile form), what it does when a site answers with something that is not the page, and the
daily check that reads a few pages of ours. The fields the model fills are in
[`profile-fields.md`](profile-fields.md) §5b; the drafts built from public date-me docs are in
[`prebuilt-profiles.md`](prebuilt-profiles.md).

Pasted text and a recording are not read from anywhere, so none of this applies to them.

## Why this exists

On 2026-12-22 an import was seen to come back with "This browser version is no longer supported. Please
upgrade to a supported browser." It is reproduced with a link to a Google Doc that ends in `/view`, and
three things were wrong at once:

1. **The link was read as the editor's page.** Only `/edit`, `/preview` and the bare link were swapped
   for the document's export. `/view` was fetched as it was, and what Google serves there is the editor,
   an application with none of the document's text in its page.
2. **The importer said it was Chrome 120**, a version of December 2023 written into the code. Google
   answers a browser that old with that sentence, and the sentence was all the page held.
3. **Nothing failed.** Google answered 200, the page had text, so the text became the bio. With a
   current browser string the same link gave "File Edit View Tools Help", the editor's menus.

Failed imports reach Sentry from the form ([`sentry.md`](sentry.md)). An import that succeeds with the
wrong content reached nobody, which is what the three measures below are for.

## The routes a link can take

`readOnlineProfile` in `backend/api/src/llm-extract-profile.ts` (`fetchOnlineProfile` is the same, for
callers that only want the page):

| Link                                     | How it is read                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| Notion                                   | Notion's page API (`loadPageChunk`): the page itself is an empty shell          |
| Firefly (`datefirefly.com/u/…`)          | The site's public profile RPC                                                   |
| Setup Sheet (`setupsheet.love/record/…`) | The site's record API                                                           |
| Google Doc, any link to the document     | Its export, `…/export?format=html` (`extractGoogleDocId`, `shared/google-docs`) |
| Google Doc published to the web (`/pub`) | As a page: it holds the text, and a published doc is not always shared          |
| LinkedIn, Instagram, Facebook            | Refused before any request, with "paste the text instead"                       |
| Anything else                            | The page's HTML, through Readability                                            |

Any link to a Google Doc is one with `/document/d/<id>` in it: `/edit`, `/preview`, `/view`,
`/mobilebasic`, `/copy`, nothing, with or without `/u/1`. A new Google link shape that is not the
document's own page (Sheets, Slides, Forms, a Drive file) is read as any other page, and gives little.

The images of the page are copied into our own storage (`rehostExternalImages` in
`backend/shared/src/profiles/rehost-images.ts`) and the bio points at the copies. An image that cannot
be copied (the host refuses, the file is not an image, there are more than 30) is left out of the bio:
rich text holds only pictures we host, as a profile's photos do, since one hosted elsewhere tells its
host who reads the profile. "Ours" is told by bucket, so an image in somebody else's bucket on a
Google Storage host is copied like any other.

### What the reader refuses

A link is a request leaving from our own network, so some are turned down before anything is read:

- A link that is not http(s), one to an address in place of a name (`http://203.0.113.7/`,
  `http://[::1]/`) and one to a port of its own (`:8080`): `assertProfileUrlIsFetchable`, for the link
  a member pastes. No profile is published at one.
- A link that leads off the public internet, for the page and for each of its images: `safeFetch` in
  `backend/shared/src/safe-fetch.ts`, where the ranges are listed. Loopback, the private and
  link-local ranges, the cloud metadata address, and every way of writing an IPv4 address as an IPv6
  one (`::ffff:169.254.169.254`, NAT64).

`safeFetch` follows three redirects at most, by hand, and checks each. It opens its connection only to
an address it resolved and checked itself, so a name that answers with a public address when it is
checked and a private one a moment later (DNS rebinding) is refused as well. The member reads "… is
not a public address we can read. Please copy the text of the profile and paste it instead."

## 1. The browser the importer says it is

`backend/shared/src/browser-user-agent.ts`. The version in the strings is worked out from the date: one
known release and the browser's cadence (Chrome every two weeks since Chrome 153 of 2026-09-08,
Firefox every four) give the current one, kept one release behind so that it exists. Never write a
version into a browser string again: it is out of date the month after.

A site refuses a browser that is too old, not one that is a release ahead (docs.google.com takes any
Chrome from about 130 up, unreleased ones included), so the estimate does not have to be exact. If a
browser changes its cadence, move its anchor in that file; the daily check below is what says so.

## 2. A notice in place of the page

`backend/shared/src/page-notices.ts`. After a page is parsed, each short block of text (200 characters
at most) is compared with what sites say to a reader they do not like:

| Kind                  | For example                                             |
| --------------------- | ------------------------------------------------------- |
| `unsupported browser` | "This browser version is no longer supported."          |
| `JavaScript required` | "You need to enable JavaScript to run this app."        |
| `robot check`         | "Verifying you are human."                              |
| `sign-in wall`        | "Sign in to continue to Google Docs", "You need access" |

- A block that matches is taken out before the model and the bio see it.
- When under 200 characters of text are left beside it (`MIN_TEXT_BESIDE_NOTICE`), the notice was the
  answer: the import fails with "it answered with a notice (…) in place of its content. Please copy the
  text and paste it instead."
- Either way the host and the kind are posted to the `health` channel on Discord, once a day per host
  and kind on each instance. Never the page's words: a match can be wrong, and the page is a member's.

The patterns are English, since the reader asks for English, and narrow, since a match removes a line
from somebody's profile. When the health channel names a notice the list does not know, or a member
reports a bio that is one, add the phrase to `PAGE_NOTICES` with a test.

It knows only the phrases it was given. A page that comes back as something else again (menus, an
empty form) is what the daily check is for.

## 3. The daily check

`POST /internal/check-profile-import` (`backend/api/src/check-profile-import.ts`), called once a day by
Cloud Scheduler with the `x-api-key` of the other jobs. For each page in `PROFILE_IMPORT_CHECKS` it
reads the link as an import would, without calling the model, and looks for a known sentence in what
came back. It fails a page that could not be read, that came back without its sentence, or that carried
a notice (the import still works that day; it is the warning that it will not). A page is tried twice
before it counts. Failures go to the `health` channel in one message, and the route answers 500 so that
the run shows as failed in Cloud Scheduler.

It runs from the API and not from GitHub so that the pages are read from the addresses the imports
leave from. It is not part of `/health` or the liveness probe: those say whether the API is up, and
Google being slow does not make it down.

Run it by hand:

```bash
curl -X POST https://api.compassmeet.com/internal/check-profile-import -H "x-api-key: <API_KEY>"
```

The scheduler job is in [`backend/api/README.md`](../backend/api/README.md).

### Adding a page to the check

One page per route, each of them ours: the check reads it every day, and it fails the day somebody
edits the sentence it looks for.

1. Make the page public: a Google Doc shared with "anyone with the link", a published Notion page, a
   Firefly profile, a Setup Sheet. Put one plain sentence in it that will not change, such as "This is
   the Compass import test page."
2. Add `{name, url, expected}` to `PROFILE_IMPORT_CHECKS`, with the link as a member would paste it.
   For Google, add the document twice, by its `/edit` link and by its `/view` link.
3. Run the route once by hand and read the answer.

Listed today: the About page of the site for the plain route, Martin's profile on Compass for a page
whose text is in its Next.js data, a Google Doc by its `/edit` and `/view` links, and a Notion page. The Doc and the Notion page are fixtures made for this, each holding one
sentence: leave them as they are.

Not listed: Firefly and Setup Sheet. Those routes read a profile only when its owner hands us the link
(`fetchFireflyProfile`, `fetchSetupSheetRecord`), and a page listed here is read every day with nobody
asking. Each needs a profile of ours on the site before it can be added.
