# Compass — Social Media Videos

A **standalone** [Remotion](https://www.remotion.dev) studio for producing Compass promo/social videos
(Instagram Reels, TikTok, YouTube Shorts). Videos are defined in React and rendered to MP4.

## ⚠️ Deliberately isolated from the monorepo

This folder is **not** a yarn workspace and is **not** installed by the repo-root `yarn install`. It has its
own dependency tree so the web app and API never pull Remotion (and its bundled headless browser) by accident.

- Root `package.json` `workspaces` is an explicit list — this folder is intentionally left out.
- Install and run it **only from inside `media-creator/`**, using **npm** (not yarn), so it never touches the
  root `node_modules` or `yarn.lock`.
- `node_modules/`, `out/`, and `.remotion/` are gitignored.

## Setup

```bash
cd media-creator
npm install          # first time only — also downloads a headless browser for rendering
npm run fonts        # brand web faces for the OG card; uncommitted, see Stills below
```

Two render inputs are not in the repo and are not installed by npm:

- `public/fonts/` — fetched by `npm run fonts` (and automatically by `npm run still:og`).
- `public/logo.svg` — a copy of `web/public/favicon.svg`, which the root `.gitignore` excludes along
  with every other `*.svg`. Copy it by hand: `cp ../web/public/favicon.svg public/logo.svg`. Every
  scene that draws the logo needs it.

## Preview (interactive studio)

```bash
npm run studio       # opens the Remotion Studio at http://localhost:3000
```

> Previewing `OgCard` in the studio needs `npm run fonts` first — the studio does not run it, and
> the render fails loudly rather than falling back to a substitute face.

## Render to MP4

The same intro renders into two Instagram-ready formats:

```bash
npm run render:post    # -> out/compass-intro-post.mp4   4:5  (1080×1350) — feed post
npm run render:story   # -> out/compass-intro-story.mp4  9:16 (1080×1920) — story / reel
npm run render         # alias for render:post (the primary format)
```

Both are 30fps H.264, ready to upload.

| Format | Composition id | Ratio | Pixels    | Use                                                               |
| ------ | -------------- | ----- | --------- | ----------------------------------------------------------------- |
| Post   | `IntroPost`    | 4:5   | 1080×1350 | Instagram **feed post** — tallest ratio allowed in-feed (primary) |
| Story  | `IntroStory`   | 9:16  | 1080×1920 | Instagram **Story / Reel**, TikTok, YouTube Shorts (secondary)    |

## Videos

### Intro (`IntroPost` / `IntroStory`)

The brand intro — what Compass is and why. Content sourced from the About page and FAQ.

### Profile tour (`ProfileTourStory` / `ProfileTourPost`)

A ~30s section-by-section walk through a real profile page: header → details → interests →
personality → bio → photos → compatibility prompts → links → CTA. Story is the primary format here
(it's a Reel).

```bash
npm run render:tour        # -> out/compass-profile-tour-story.mp4   9:16 (primary)
npm run render:tour:post   # -> out/compass-profile-tour-post.mp4    4:5
```

Every shot is a **screenshot of the live app**, not a mock-up, so the video can never drift from
what the product actually looks like. Regenerate the artwork whenever the profile UI changes:

```bash
yarn dev                                        # from the repo root — needs http://localhost:3000
npm run capture:profile                         # -> public/profile/*.png
npm run capture:profile -- http://localhost:3000/SomeoneElse
```

That npm script pins `--out profile`, because the tour scene reads `public/profile/` whoever the page
belongs to. Calling the script directly instead writes to `public/profile-<username>/`, which is what
the scroll clip below addresses its artwork by.

`scripts/capture-profile.mjs` shoots the page at 430×932 CSS px @ DPR 2 (so the PNGs are 2× and stay
crisp on the 1080-wide canvas), hides fixed chrome and the Next.js dev badge, and clips one image per
card. It borrows Playwright from the **monorepo root** by absolute path, deliberately — this package
stays Remotion-only.

**Compatibility Prompts and Endorsements only render for a signed-in viewer.** Firebase keeps its auth
in IndexedDB, which Playwright's `storageState` does not carry, so the script uses a persistent browser
profile you sign into by hand, once:

```bash
npm run capture:profile -- --login    # opens a real window; sign in yourself
npm run capture:profile               # later runs reuse the session, headless
```

The session lives in `.auth-profile/` (gitignored — it is a real login). Without it those two cards are
simply skipped, with a warning, and the rest still captures.

> Sign in as **someone other than the profile's owner**. Viewing your own profile renders the prompts
> card in its editing form; a different account gives the visitor view ("Important to …", "Answer
> yourself"), which is what someone watching the reel would actually see.

> The scene scales each shot by width and pans the ones taller than the frame. If a card's height
> changes substantially, update its entry in `SHOTS` at the top of `src/scenes/ProfileTour.tsx` — the
> pan maths reads those dimensions.

Both formats share the same scenes; the taller Features scene compacts automatically on the shorter 4:5
canvas. Formats are defined in `src/theme.ts` (`FORMATS`) and registered in `src/Root.tsx`.

> Don't post the 9:16 story as a feed post — Instagram crops it to ~4:5. Use `IntroPost` for the feed.

### Profile scroll b-roll (`ProfileScrollStory`)

A 12-second silent scroll of one profile, made to sit **under the closing sentences of a talking-head
clip** — not to stand on its own. No audio (the voice on the track is the audio), no captions, no logo
animation. The profile URL is on screen from the first frame to the last, because most people meet a
clip like this as a screenshot or a repost, with no link sticker attached.

**Duration is the constant, not the speed:** the clip is cut to a fixed slot under a voice track, so a
longer profile scrolls faster rather than running longer. Change `DURATION_SECONDS` if the voiceover it
sits under is a different length.

What is _not_ constant is the scroll rate. Time is spent in proportion to how long something takes to
**read**, not to how many pixels it occupies — an even scroll gives a photograph the same seconds as an
equal height of prose, and on a full-length profile that works out to over a dozen lines of body text
per second. So the clip rests on three things and glides over the rest:

1. the header — face, name, pull-quote
2. the opening paragraphs of the bio, the passage that reads as a person rather than a form
3. the Details table — the politics/religion/diet/cannabis rows that say "not a swiping app"

Under a voice track this matters more than it would for a standalone video: uniform motion gives the eye
nowhere to land, and a half-listening viewer takes away nothing. The glides between stops aren't filler —
a bio streaming past too fast to read is still legibly _long_, which is the point being made.

> **Check consent before you render one of these.** A member has to have ticked _both_ halves of "Let
> Compass feature your profile" in their settings — the parent (`profiles.spotlight_consent`) and the
> nested social-media toggle (`profiles.social_media_consent`). The admin spotlights page
> (`/admin/spotlights`) flags the candidates who have, with a "Social media OK" line. Home-page consent
> alone is not permission to post someone to Instagram: that one is revocable in a minute, this one
> effectively is not.

**Pointing it at a different member is one argument, not an edit.** The username is a prop, and every
page-specific number the scene needs comes from `public/profile-<username>/manifest.json`, which the
capture script writes by measuring the live DOM:

```bash
node scripts/capture-profile.mjs https://www.compassmeet.com/mhg1   # -> public/profile-mhg1/
npm run render:scroll mhg1     # -> out/compass-profile-scroll-mhg1.mp4  9:16 (1080×1920)
```

Note the capture writes to `public/profile-<username>/`, not `public/profile/` — the latter is the
profile-tour video's artwork, and is what the `npm run capture:profile` script (which passes
`--out profile`) still targets.

The manifest carries the PNG's pixel size, `cropTop` (the first row of real content, below the page's
own top bar), `cropBottom` (where the scroll finishes) and every card's y in page order. The scene turns
that into four anchors — page top, two reading stops, page bottom — and `interpolate` eases within each
segment, so every move accelerates out of a stop and decelerates into the next. The stops are chosen by
card heading (`STOP_TITLES` in the scene: About Me, then Details); a profile missing one of them falls
back to a proportional anchor, so nothing has to be hand-measured either way.

Two things are still worth a human eye: lower `cropBottom` by hand if a page ends on dead canvas, and
re-run the capture after any profile-UI change so the measurements track the page.

> Long renders here can trip the 30s `delayRender` on `BrandFonts` (registered for the OG card, but
> bundled into every composition). Hence the `--timeout=120000` that `scripts/render-scroll.mjs` passes.
> Extra Remotion flags go after a `--`: `npm run render:scroll mhg1 -- --crf 30`.

## Stills

### Social preview cards (`OgCard`)

The link previews: what WhatsApp, X, Slack, LinkedIn and Facebook show for a shared compassmeet.com
link. 1200×630, the 1.91:1 `summary_large_image` slot. `<Still>`s, not `<Composition>`s: there is no
timeline.

One component, `src/scenes/OgCard.tsx`, renders the four cards:

| Still                  | File (`out/`)                    | Where it shows                                           |
| ---------------------- | -------------------------------- | -------------------------------------------------------- |
| `OgCard`               | `og-card-v3.jpg`                 | Every page that sets no image of its own (`OG_CARD`)     |
| `OgCardVegan`          | `og-card-vegan-v2.jpg`           | `/vegan` (`OG_SPACE_CARDS.vegan`)                        |
| `OgCardImpact`         | `og-card-impact-v3.jpg`          | `/impact` (`OG_SPACE_CARDS.impact`)                      |
| `OgCardCovidConscious` | `og-card-covid-conscious-v2.jpg` | `/covid-conscious` (`OG_SPACE_CARDS['covid-conscious']`) |

```bash
npm run still:og        # renders all four into out/ (about 70 to 85 KB each)
```

The design, the same grid on all four:

- **Left, the sentence:** the page's own hero headline (`web/components/home/home-content.ts`) in
  Newsreader 600, tracking-tight, as the home hero sets it, with the same gold curve under the same
  marked words. "Find a partner and close friends" is always one line, and the headline is one size
  on all four cards: that line is the widest thing on the card, so it sets the size (58px).
- **Under it, one line of smaller text** in Atkinson Hyperlegible Next, the site's body face, broken
  by hand onto two lines at a sentence end.
- **Right, the compass mark in its dial:** two rings and sixteen gold bearing ticks around the mark,
  drawn inline from `web/public/favicon.svg` (`src/components/CompassMark.tsx`) on a white disc with a
  hairline edge. (On the navy surface the disc is the logo's own cream, since its navy-blue rose all
  but vanished on navy.)
- **Bottom strip:** a hairline, then `compassmeet.com` and "Non-profit, open source".
- **Colours:** the site's tokens (`web/styles/tokens.css`, mirrored as `brand` in `src/theme.ts`).
  The `surface` prop is `light` (light grey ground, navy text, gold only as the curve and lines,
  never as text, since gold on a light ground is 2.2:1) or `navy` (navy ground, white headline, gold
  curve and ticks). The four cards ship `light`; `navy` stays in the code as the alternative.

Pages with an image of their own (a profile) get the per-profile card generated at runtime by
`web/pages/api/og/profile.tsx` instead.

Publishing is the usual R2 loop, plus one rule:

```bash
npm run still:og
npm run upload:media    # uploads og-card-v3.jpg, og-card-vegan-v2.jpg, og-card-impact-v3.jpg and
                        # og-card-covid-conscious-v2.jpg to images/ alongside the home portraits
                        # then deploy: the web build pulls them into web/public/images
```

`upload:media` uploads only what the site uses: these four cards, the five portraits of the home
page's example (`images/home/`, made by `npx tsx scripts/generate-showcase-portraits.ts` from the repo
root), and Martin's portrait on the About page (`images/about/martin-braquet.jpg`, a photo put in
`web/public/images/about/` by hand). Since 2026-11-29 it no longer uploads the hero search clip, the about-page alert clip, their
posters or the vote card: the site stopped using them and the build no longer pulls them. Their
copies stay in the bucket, and the render scripts for them are still here.

Upload before the change that lists the files is merged: `web/scripts/fetch-media.mjs` fails the
build when a file it lists is missing from the bucket.

> **The filenames are versioned, and a redesign must bump the version.** WhatsApp and X cache a
> preview image _by URL_ and effectively never revalidate it. Overwriting a card leaves everyone who
> already shared a link looking at the old one indefinitely. To ship a new design of a card, bump its
> `-vN` in all three places at once: `scripts/upload-media.sh`, `web/scripts/fetch-media.mjs`, and
> `OG_CARD` or `OG_SPACE_CARDS` in `common/src/hosting/constants.ts` (which the meta tags in
> `web/pages/_app.tsx` and `web/components/spaces/space-page.tsx` read). Keep the old file in
> `fetch-media.mjs`, as `og-card-v1.jpg` and `og-card-impact-v1.jpg` still are, so links shared with the
> old URL keep resolving. (All four went up one version on 2026-12-12, when the line under the headline
> changed; the files before them stay listed too.)
> The first card's source is kept as `src/scenes/OgCardV1.tsx` (the `OgCardV1` still).

Copy on each card is its page's own wording, so the preview cannot promise something the page does
not say. If a headline changes, re-render under the next version.

#### Fonts

The cards are the only scenes that use the real web faces, rather than the system stack the videos
use: Newsreader for the headline and Atkinson Hyperlegible Next for the rest. (DM Sans and Cormorant
Garamond are still fetched for the first card, `OgCardV1`.)

The woff2 files live in `public/fonts/` and are **not committed** (`.gitignore`), like the hero clips
and `public/logo.svg`. Fetch them with:

```bash
npm run fonts              # no-op when they are already there
npm run fonts -- --force   # re-download, e.g. to pick up a new family version
```

`npm run still:og` runs this itself, so rendering the card is a single command. `scripts/fetch-fonts.mjs`
resolves the download URLs through the Google Fonts css2 API rather than hardcoding gstatic paths:
those carry a family version (`/newsreader/v26/`) that Google rotates, so a hardcoded list would rot
silently.

`src/components/BrandFonts.ts` registers the faces and holds the render open until the browser
reports them ready. A missing or corrupt file **cancels the render** instead of falling back to
Georgia — a card in the wrong typeface would ship unnoticed, a red render will not.

### Space posts (`SpacePostVegan`, `SpacePostImpact`, `SpacePostCovidConscious`)

The Instagram post about a space: a carousel of 4:5 slides (1080×1350), with the caption to paste
under it. One command per space, which also fetches the fonts and the emoji:

```bash
npm run render:space vegan             # -> out/space-vegan/01-cover.jpg … 05-address.jpg, caption.txt
npm run render:space impact            # -> out/space-impact/
npm run render:space covid-conscious   # -> out/space-covid-conscious/
```

| Space           | Slides                                                       | Its look                                                                                    |
| --------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Vegan           | `cover`, `dates`, `rule`, `numbers`, `address`               | Illustrated: animals in discs, speech bubbles, tiles of colour. Greens and cream.           |
| Impact          | `cover`, `statement`, `paths`, `numbers`, `address`          | Typographic: type that fills the slide, hairlines, emoji as small marks. Navy, gold, coral. |
| Covid-conscious | `cover`, `profile`, `rule`, `choice`, (`numbers`), `address` | Checklist: ticks, a drawn profile card, a switch. Indigo, teal, violet.                     |

Every post opens on its page's headline, states the entry rule, shows the space's figures and ends
on the page's last line with the address.

**Render it the day it is posted.** The numbers of the `numbers` slide are not in the scenes:
`scripts/render-space-post.mjs` reads them from the live `stats` endpoint and passes them as props,
under the same floors as the space's page (`web/components/home/home-content.ts`), so a post never
prints a figure the page would leave out, and the slide says the month. If the floors change on the
site, change the constants copied at the top of the script. With fewer than two figures the slide is
left out, which is the case for a space under 30 members: the Covid-conscious post has five slides
until then, and its files skip from `04-choice` to `06-address`. The caption takes its member count
from the same figures.

**What a slide may say** is what the space's page says (its headline, lead, captions, rules block and
last line) and that space's rule:

- **Vegan** ([`docs/spaces.md`](../docs/spaces.md) §4): "vegan" is the entry rule, read from the
  profile. Never "verified vegans".
- **Impact** (`docs/spaces.md` §5): the people are described by what they do, never with a noun
  ("altruists"). Joining is a statement each member confirms, so no slide says members are checked;
  the Verified badge is left out of the post.
- **Covid-conscious** ([`docs/covid-conscious-space.md`](../docs/covid-conscious-space.md) §6.1): the
  members and never the people outside, no promise of safety ("safe", "verified"), no health claim,
  nothing that implies a member is ill. "COVID" for the illness, "covid-conscious" for the people.

No member's face or profile is on a slide; that would need both halves of "Let Compass feature your
profile", as for the scroll b-roll above. The profile card of the Covid-conscious post is a drawing
of the section, with the form's own choices and bars where a member's words would be.

**The look is not the link cards', on purpose.** A feed post sits among photographs, where navy on
light grey reads as a document. So each post has a palette of its own (`spacePalettes` in
`src/theme.ts`), flat grounds that change from slide to slide, and emoji. What ties them to the
site: the headlines are in Newsreader with the hero's curve under the marked words, and the Compass
mark is on every slide. Margins are 84px, because the profile grid crops a 4:5 post to 3:4.

**Each space has a scene of its own**, not a variant of one layout: three posts built from one
layout with three sets of words would look like one post three times. What they share is in
`src/components/SpacePostParts.tsx` (the canvas, the two type styles, the curve, the mark, the strip
at the foot) and `src/components/Emoji.tsx`. A new space gets a palette in `spacePalettes`, a scene
in `src/scenes/`, a `<Still>` in `src/Root.tsx` and an entry in `SPACES` in the render script, with a
look the three others do not have.

**Emoji are images, not text.** A typed emoji is drawn with the rendering machine's emoji font, so
the same slide would differ between a Linux and a Mac render. `src/components/Emoji.tsx` draws
Microsoft's Fluent Emoji instead ("Color" style, MIT licence, no credit line needed), fetched into
`public/emoji/` by `npm run emoji`. The files are uncommitted, like the fonts (the root `.gitignore`
excludes every `*.svg`). To use a new one, add its name to the list in `scripts/fetch-emoji.mjs`,
as its folder is called in [the repository](https://github.com/microsoft/fluentui-emoji/tree/main/assets).

## Structure

```
media-creator/
├── package.json            standalone deps (npm)
├── remotion.config.ts      render settings (codec, quality)
├── public/logo.svg         Compass logo (copied from web/public/favicon.svg; uncommitted)
├── public/fonts/           brand web faces, OG card and space posts (npm run fonts; uncommitted)
├── public/emoji/           emoji artwork of the space posts (npm run emoji; uncommitted)
└── src/
    ├── index.ts            registerRoot
    ├── Root.tsx            composition registry
    ├── theme.ts            brand colors / fonts / output FORMATS
    ├── components/         Background, Logo, BrandFonts, Emoji, SpacePostParts, reusable animations
    ├── scenes/Intro.tsx    the intro video (shared by both formats)
    ├── scenes/OgCard.tsx   the social preview cards (stills: default, Vegan, Impact)
    ├── scenes/OgCardV1.tsx the first card, og-card-v1.jpg (kept to rebuild it)
    └── scenes/SpacePost*.tsx  the Instagram carousels about the spaces (stills): Vegan, Impact,
                               Covid-conscious
```

## Adding another video

1. Build a component under `src/scenes/`.
2. Register a `<Composition>` for it in `src/Root.tsx` (one per format if it needs both aspect ratios —
   read the canvas with `useVideoConfig()` to adapt the layout, as the Features scene does).
3. `npm run studio` to preview, then `npx remotion render <id> out/<name>.mp4`.

## Keeping the brand in sync

`src/theme.ts` and `public/logo.svg` mirror the web app (`web/styles/globals.css`,
`web/public/favicon.svg`). If the web palette or logo changes, update them here too.

Content in the intro is sourced from the app's About page and FAQ (`web/pages/about.tsx`,
`web/public/md/faq.md`).
