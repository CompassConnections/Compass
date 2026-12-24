#!/usr/bin/env bash
#
# Uploads the rendered hero clips to Cloudflare R2.
# (2026-11-29: no longer the clips, but the social preview cards and the portraits; see the
# note at the end of this header.)
#
# The videos (~1.8 MB each) and their posters are deliberately not committed — see the root
# .gitignore. R2 is the store; the web build downloads them into public/ so Vercel still serves
# everything same-origin, which is why the posters can live here too without costing the LCP
# anything.
#
# R2 speaks the S3 API, so the AWS CLI is all that is needed — no extra dependency.
#
# Setup, once:
#   1. Cloudflare dashboard -> R2 -> create a bucket (e.g. `compass-media`).
#   2. R2 -> Manage API tokens -> create a token with "Object Read & Write" on that bucket.
#   3. Bucket -> Settings -> Public access -> enable the **r2.dev** development URL. Copy it; it
#      looks like https://pub-<hash>.r2.dev.
#      No custom domain is needed. One would require the domain to be a zone in the same Cloudflare
#      account, and compassmeet.com is on Vercel DNS. r2.dev's rate limit does not bite here because
#      the bucket is read at build time, roughly once per deploy, not once per visitor.
#   4. Put the credentials in the repo-root .env (already gitignored):
#         R2_ACCOUNT_ID=...
#         R2_BUCKET=compass-media
#         R2_ACCESS_KEY_ID=...
#         R2_SECRET_ACCESS_KEY=...
#   5. Set MEDIA_SOURCE_BASE_URL=https://pub-<hash>.r2.dev in Vercel's project env vars. The web
#      build (web/scripts/fetch-media.mjs) downloads the clips into public/videos/ from there, so
#      Vercel's CDN serves them same-origin and R2 is never in a visitor's request path.
#
# Then, after every render (or after `npm run capture:vote`, which needs no render):
#   npm run upload:media
#
# Note (2026-11-29): it no longer uploads the hero clips, the about-page alert clip, their posters
# or the vote card: the home and about redesign removed them from the site and from
# web/scripts/fetch-media.mjs. What it uploads now is the social preview cards (four since 2026-12-10)
# (`npm run still:og`) and the portraits of the home page's example
# (`npx tsx scripts/generate-showcase-portraits.ts` from the repo root), and Martin's portrait on the
# About page (web/public/images/about/martin-braquet.jpg, a photo put there by hand). `capture:vote` no longer
# needs an upload. The setup notes above still hold; in step 5 the build pulls these into
# public/images/ rather than public/videos/.
#
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
OUT_DIR="$HERE/../out"

# shellcheck disable=SC1091
if [ -f "$ROOT/.env" ]; then
  set -a
  # Only the R2_* keys — the rest of .env is not ours to import.
  eval "$(grep -E '^R2_[A-Z_]+=' "$ROOT/.env" || true)"
  set +a
fi

missing=()
for var in R2_ACCOUNT_ID R2_BUCKET R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY; do
  [ -n "${!var:-}" ] || missing+=("$var")
done
if [ ${#missing[@]} -gt 0 ]; then
  echo "Missing: ${missing[*]}" >&2
  echo "Add them to $ROOT/.env — see the setup notes at the top of this script." >&2
  exit 1
fi

ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"

export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID"
export AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY"
export AWS_DEFAULT_REGION=auto
# AWS CLI v2.23+ sends integrity checksums that R2 rejects with a 501. Restricting them to requests
# that actually require one is the documented workaround.
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

# One day rather than immutable: filenames are stable across re-renders, so a long TTL would strand
# viewers on an old clip. A day is short enough to not think about and long enough to be cached for
# any real session. Purge in the Cloudflare dashboard if a fix needs to land sooner.
CACHE_CONTROL="public, max-age=86400"

upload() {
  local src="$1" key="$2" type="$3"
  if [ ! -f "$src" ]; then
    # Note (2026-11-29): the hint named render:search and still:search, whose output is no longer
    # uploaded. It now names the two steps that make what is uploaded.
    # echo "Missing $src — run the render/still scripts first (npm run render:search[:dark], still:search[:dark])." >&2
    echo "Missing $src. Make it first: npm run still:og for the cards, npx tsx scripts/generate-showcase-portraits.ts (repo root) for the home portraits; the About photo is put in web/public/images/about by hand." >&2
    exit 1
  fi
  echo "  $key  ($(du -h "$src" | cut -f1))"
  aws s3 cp "$src" "s3://${R2_BUCKET}/${key}" \
    --endpoint-url "$ENDPOINT" \
    --content-type "$type" \
    --cache-control "$CACHE_CONTROL" \
    --only-show-errors
}

# Posters are uploaded as JPEG from web/public, where the render step already converted them; the
# .png files in out/ are the raw Remotion stills.
# Note (2026-11-29): no poster is uploaded any more (see below). WEB_IMAGES stays for the portraits,
# which are generated straight into web/public/images/home, and for the About photo in
# web/public/images/about.
WEB_IMAGES="$ROOT/web/public/images"

echo "Uploading to r2://${R2_BUCKET} ..."
# Note (2026-11-29): the ten uploads below are commented out. Nothing in the code uses these files
# any more (the hero search clip, the about-page alert clip, their posters, the vote card), and
# web/scripts/fetch-media.mjs no longer pulls them. The copies in the bucket are left alone.
# upload "$OUT_DIR/compass-search-demo-light.mp4" "videos/search-demo-light.mp4" "video/mp4"
# upload "$OUT_DIR/compass-search-demo-dark.mp4" "videos/search-demo-dark.mp4" "video/mp4"
# upload "$WEB_IMAGES/search-demo-poster-light.jpg" "images/search-demo-poster-light.jpg" "image/jpeg"
# upload "$WEB_IMAGES/search-demo-poster-dark.jpg" "images/search-demo-poster-dark.jpg" "image/jpeg"
# About-page saved-search alert clip (A4). Same shape as the hero: clip in R2, poster converted to
# JPEG into web/public by the step above.
# upload "$OUT_DIR/compass-search-alert-light.mp4" "videos/search-alert-light.mp4" "video/mp4"
# upload "$OUT_DIR/compass-search-alert-dark.mp4" "videos/search-alert-dark.mp4" "video/mp4"
# upload "$WEB_IMAGES/search-alert-poster-light.jpg" "images/search-alert-poster-light.jpg" "image/jpeg"
# upload "$WEB_IMAGES/search-alert-poster-dark.jpg" "images/search-alert-poster-dark.jpg" "image/jpeg"
# About-page vote card (A1). Written straight to web/public by capture-vote.mjs — no render step.
# Two widths per theme: the desktop shot is illegible scaled into a phone column, so the page picks
# with a <picture> media query.
# for theme in light dark; do
#     upload "$WEB_IMAGES/vote-tally-${theme}.png" "images/vote-tally-${theme}.png" "image/png"
# done
# The default social preview card (`npm run still:og`). Uploaded under a versioned key: WhatsApp and
# X cache a preview image by URL and effectively never revalidate, so a redesign must go up as
# og-card-v2.jpg — bumped here, in web/scripts/fetch-media.mjs and in OG_CARD
# (common/hosting/constants.ts) together — rather than overwrite this one.
# Note (2026-11-29): done. The redesign (navy and gold on light grey) ships as og-card-v2.jpg, with
# a card per space beside it. Nothing is uploaded under og-card-v1.jpg any more: the copy already
# in the bucket stays, so links shared with the old URL keep resolving (web/scripts/fetch-media.mjs
# still pulls it). The line that uploaded it, kept for reference:
# upload "$OUT_DIR/compass-og-card.jpg" "images/og-card-v1.jpg" "image/jpeg"
# Note (2026-12-12): all four cards are one version up, since the line under the headline changed
# ("Profiles a page long", "no paywall"). Nothing is uploaded under the previous names any more; the
# copies in the bucket stay for links already shared. The lines that uploaded them, kept for reference:
# upload "$OUT_DIR/og-card-v2.jpg" "images/og-card-v2.jpg" "image/jpeg"
# upload "$OUT_DIR/og-card-vegan-v1.jpg" "images/og-card-vegan-v1.jpg" "image/jpeg"
# upload "$OUT_DIR/og-card-impact-v2.jpg" "images/og-card-impact-v2.jpg" "image/jpeg"
# upload "$OUT_DIR/og-card-covid-conscious-v1.jpg" "images/og-card-covid-conscious-v1.jpg" "image/jpeg"
# Note (2026-12-24): the default card is one more version up, with the home headline "where nobody
# profits while you look". The line that uploaded the one before, kept for reference:
# upload "$OUT_DIR/og-card-v3.jpg" "images/og-card-v3.jpg" "image/jpeg"
upload "$OUT_DIR/og-card-v4.jpg" "images/og-card-v4.jpg" "image/jpeg"
# The space cards, for /vegan and /impact (OG_SPACE_CARDS in common/hosting/constants.ts). Same
# rule: a redesign goes up under the next version, never over this one.
upload "$OUT_DIR/og-card-vegan-v2.jpg" "images/og-card-vegan-v2.jpg" "image/jpeg"
# Note (2026-12-07): the Impact card is at v2, since its headline changed from "who do good" to "who
# take doing good seriously" (the page's own, `impact.hero.headline`). Nothing is uploaded under
# og-card-impact-v1.jpg any more; the copy in the bucket stays for links already shared
# (web/scripts/fetch-media.mjs still pulls it). The line that uploaded it, kept for reference:
# upload "$OUT_DIR/og-card-impact-v1.jpg" "images/og-card-impact-v1.jpg" "image/jpeg"
upload "$OUT_DIR/og-card-impact-v3.jpg" "images/og-card-impact-v3.jpg" "image/jpeg"
# The Covid-conscious space's card, for /covid-conscious (2026-12-10). Same rule as the others.
upload "$OUT_DIR/og-card-covid-conscious-v2.jpg" "images/og-card-covid-conscious-v2.jpg" "image/jpeg"
# Portraits of the made-up people in the home page's example (scripts/generate-showcase-portraits.ts
# --only nora, ines, maud). Generated straight into web/public/images/home.
for shot in nora-1 nora-2 nora-3 ines-1 maud-1; do
    upload "$WEB_IMAGES/home/${shot}.jpg" "images/home/${shot}.jpg" "image/jpeg"
done
# Martin's portrait on the About page (web/components/about/about-founder.tsx). A photo, not a
# render: put by hand in web/public/images/about.
upload "$WEB_IMAGES/about/martin-braquet.jpg" "images/about/martin-braquet.jpg" "image/jpeg"

echo
# Note (2026-11-29): everything uploaded now lands in web/public/images, not web/public/videos.
# echo "Done. The next Vercel build pulls these into web/public/videos via MEDIA_SOURCE_BASE_URL."
echo "Done. The next Vercel build pulls these into web/public/images via MEDIA_SOURCE_BASE_URL."
echo "Re-deploy to publish a new render — visitors are served from Vercel, not from R2."
