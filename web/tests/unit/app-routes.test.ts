import {APP_ROUTES} from 'common/app-routes'
import {parseVersion} from 'common/app-version'
import {readdirSync, readFileSync} from 'fs'
import {difference} from 'lodash'
import {join} from 'path'
import {isRoutable} from 'web/lib/util/known-routes'

// `APP_ROUTES` is what the API tells an installed app about the pages of newer releases
// (docs/app-updates.md). It is typed by hand, so this holds it to the pages that exist.

const PAGES_DIR = join(__dirname, '../../pages')
const PAGE_FILE = /\.(tsx|ts|jsx|js)$/

/** `blog/[slug].tsx` -> `/blog/[slug]`, `forum/index.tsx` -> `/forum`, `index.tsx` -> `/`. */
const pageOfFile = (file: string) =>
  ('/' + file.split('\\').join('/').replace(PAGE_FILE, '')).replace(/\/index$/, '') || '/'

const pages = (readdirSync(PAGES_DIR, {recursive: true}) as string[])
  .filter((file) => PAGE_FILE.test(file))
  .map(pageOfFile)
  .filter(isRoutable)

const nextVersion = JSON.parse(readFileSync(join(__dirname, '../../../package.json'), 'utf8'))
  .version as string

describe('APP_ROUTES', () => {
  it('reads web/pages', () => {
    expect(pages).toContain('/')
    expect(pages).toContain('/[username]')
    expect(pages).toContain('/blog/[slug]')
    expect(pages).not.toContain('/_app')
    expect(pages.some((page) => page.startsWith('/api'))).toBe(false)
  })

  it('lists every page of web/pages', () => {
    const missing = difference(pages, Object.keys(APP_ROUTES)).sort()
    if (missing.length) {
      throw new Error(
        'Pages missing from APP_ROUTES in common/src/app-routes.ts. Add each with the version it ' +
          `first ships in, which is normally the one in the root package.json:\n` +
          missing.map((page) => `  '${page}': '${nextVersion}',`).join('\n'),
      )
    }
  })

  it('lists no page that is gone', () => {
    const gone = difference(Object.keys(APP_ROUTES), pages).sort()
    if (gone.length) {
      throw new Error(
        `APP_ROUTES in common/src/app-routes.ts lists pages web/pages no longer has. Remove them, ` +
          `and add a name that must stay unavailable as a username to RESERVED_NAMES in ` +
          `common/src/envs/constants.ts:\n` +
          gone.map((page) => `  ${page}`).join('\n'),
      )
    }
  })

  it('gives every page a version', () => {
    for (const [page, version] of Object.entries(APP_ROUTES)) {
      expect([page, parseVersion(version) !== undefined]).toEqual([page, true])
    }
  })
})
