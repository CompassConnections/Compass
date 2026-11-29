import {type PagePart} from 'web/components/about/about-layout'
import {useT} from 'web/lib/locale'

/**
 * The table of contents of the about page, and of `/how-it-works`: the headings of the page's parts,
 * as plain links.
 *
 * It sits in the margin beside the opening paragraphs on a wide screen and under them on a narrow
 * one. Not numbered: the parts can be read in any order, and a reader who came for the costs or
 * for "who answers for it" should be able to go straight there.
 *
 * Since 2026-11-28 (Martin) it is under the opening text at every width, in the text column, and in
 * two columns at every width: one column of nine links was a screen of a phone before the first
 * part. The columns fill top to bottom, so the order reads down the left one, then the right.
 */
export function AboutContents(props: {parts: PagePart[]}) {
  const t = useT()
  const {parts} = props
  return (
    <nav aria-labelledby="about-contents-title" className="border-t border-line pt-3">
      <p id="about-contents-title" className="m-0 text-small font-semibold text-fg">
        {t('about.contents.title', 'On this page')}
      </p>
      {/* `list-none pl-0 mt-0`: globals.css puts a disc and a 1.25rem indent on every `ul`. */}
      <ul className="mt-1.5 list-none columns-2 gap-x-6 pl-0">
        {parts.map((part) => (
          <li key={part.id} className="break-inside-avoid">
            <a
              href={`#${part.id}`}
              className="block rounded-detail py-1 text-small text-fg-muted underline decoration-line-strong/30 underline-offset-4 hover:text-fg hover:decoration-fg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus"
            >
              {part.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
