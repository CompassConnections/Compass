import {readFileSync} from 'fs'
import {join} from 'path'
import {parseDoc} from 'web/lib/markdown-doc'

/**
 * `/financials` places its tables after the sections it finds by position (`web/pages/financials.tsx`),
 * since a section's id is the slug of its translated heading. So the three locale files must keep
 * the same sections in the same order. A translation that drops or reorders a section would put the
 * expenses table under the wrong heading, or the fixed anchor `#supporters` on the wrong section. And no amount is typed in them (decided 2026-11-29): every
 * figure comes from `get-financials`.
 */

const MD = join(__dirname, '..', '..', 'public', 'md')
const read = (locale: 'en' | 'fr' | 'de') =>
  parseDoc(
    readFileSync(join(MD, locale === 'en' ? 'financials.md' : `${locale}/financials.md`), 'utf-8'),
  )

/**
 * The English page is the source and the translations follow it. A bullet cut from one file and
 * left in the others showed three free services in French and one in English (2026-11-30), so the
 * lists are counted, section by section, on both markdown pages that this work touches.
 */
const listItems = (page: string, locale: 'en' | 'fr' | 'de') =>
  parseDoc(
    readFileSync(join(MD, locale === 'en' ? `${page}.md` : `${locale}/${page}.md`), 'utf-8'),
  ).sections.map((s) => s.body.split('\n').filter((line) => /^- /.test(line)).length)

describe.each(['financials', 'contribute'])('%s.md lists', (page) => {
  it.each(['fr', 'de'] as const)('%s has as many list items per section as English', (locale) => {
    expect(listItems(page, locale)).toEqual(listItems(page, 'en'))
  })
})

describe('financials.md and its translations', () => {
  const en = read('en')

  // The balance left the markdown on 2026-11-30: it opens the page as figures (the funding bar),
  // and the sentence on who holds the accounts went with it. The supporters became a section.
  it('has expenses, funding, supporters and what is free, in that order', () => {
    expect(en.sections.map((s) => s.id)).toEqual([
      'expenses',
      'funding',
      'supporters',
      'what-compass-gets-for-free',
    ])
  })

  it.each(['fr', 'de'] as const)('%s keeps the same number of sections', (locale) => {
    expect(read(locale).sections).toHaveLength(en.sections.length)
  })

  it.each(['en', 'fr', 'de'] as const)(
    '%s types no amount: the figures come from the API',
    (locale) => {
      const doc = read(locale)
      const text = [doc.title, doc.lede, ...doc.sections.map((s) => s.title + '\n' + s.body)]
        .join('\n')
        // Links may hold digits (the spreadsheet's id); only the visible text counts.
        .replace(/\]\([^)]*\)/g, ']')
      expect(text).not.toMatch(/\$|\d/)
      // No placeholder either: the page fills nothing into the markdown any more.
      expect(text).not.toMatch(/\{\w+\}/)
    },
  )
})
