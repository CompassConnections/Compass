import {githubRepo} from 'common/constants'

// Release notes are written in CHANGELOG.md at the repo root, so a link like `docs/releases.md` is relative
// to the repository, not to the site. On GitHub's own release page it resolves against the repo; on /news it
// would resolve against compassmeet.com and 404. Point such links at the file on GitHub, pinned to the
// release's tag so the target is the version the notes were written about.
//
// Left alone: absolute URLs (any scheme, or protocol-relative), root-relative paths (`/news` is a page of
// this site) and in-page anchors.
export function resolveReleaseLink(href: string, tag: string): string {
  if (!href || /^([a-z][a-z0-9+.-]*:|\/|#|\?)/i.test(href)) return href
  // Resolve against a throwaway origin to normalise `./` and `../` segments, keeping query and hash.
  const {pathname, search, hash} = new URL(href, 'https://repo.invalid/')
  // `blob` also works for directories: GitHub redirects those to `tree`.
  return `${githubRepo}/blob/${encodeURIComponent(tag)}${pathname}${search}${hash}`
}
