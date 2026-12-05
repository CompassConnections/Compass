import {defaultLocale, MIN_BIO_LENGTH, supportedLocales} from 'common/constants'
import fs from 'fs'
import path from 'path'
import {MarkdownDoc, parseDoc} from 'web/lib/markdown-doc'

/**
 * Reads `public/md/<name>.md` and its translations and parses each one, for `getStaticProps`.
 *
 * Server only (it uses `fs`): import it from a page file, where Next strips it from the client
 * bundle together with `getStaticProps`. Every locale ships in the props because the locale is a
 * cookie read after hydration, not a route segment (see `/privacy`).
 *
 * `transform` runs on the raw markdown before parsing, for a value known at build time (the bio
 * guide fills in the minimum bio length). A value that depends on the reader's locale is filled in
 * on the client with `interpolateDoc` instead.
 */
export function loadDocs(name: string, transform?: (markdown: string) => string) {
  const dir = path.join(process.cwd(), 'public', 'md')
  const docs: Record<string, MarkdownDoc> = {}

  for (const locale of supportedLocales) {
    const file =
      locale === defaultLocale ? path.join(dir, `${name}.md`) : path.join(dir, locale, `${name}.md`)
    // A locale without its own translation falls back to English at render time rather than failing
    // the build.
    if (!fs.existsSync(file)) continue
    const markdown = fs.readFileSync(file, 'utf-8')
    docs[locale] = parseDoc(transform ? transform(markdown) : markdown)
  }

  if (!docs[defaultLocale]) throw new Error(`Missing ${path.join(dir, `${name}.md`)}`)

  return docs
}

/**
 * The bio guide, for `/tips-bio` and for `/signup` and `/profile`, which show it over their form in
 * the native app (`useBioGuideInPlace`).
 * `{minBioLength}` in the text is the bio length a member needs before starting a conversation
 * (docs/first-messages.md), filled in here so the guide cannot drift from the rule.
 */
export function loadBioGuide() {
  return loadDocs('tips-bio', (md) => md.replaceAll('{minBioLength}', String(MIN_BIO_LENGTH)))
}
