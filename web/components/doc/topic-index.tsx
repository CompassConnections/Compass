import {cn} from 'web/lib/util/cn'

/**
 * The topic list for screens too narrow for a sticky rail (`/help`, `/faq`). Without it there is no
 * way to jump on a phone, where these pages run to several thousand pixels.
 *
 * A wrapping line of plain links. It was a ruled list, one topic a row: on a phone that put 250px of
 * rows between the search field and the first question, and in two columns at tablet width the rules
 * broke at the gutter under one that did not. Not chips either: these are links, and a pill is a
 * control.
 *
 * Hidden from `lg` up, where the rail does the same job; showing both would repeat a control the
 * page already has.
 */
export function TopicIndex({
  label,
  topics,
  className,
}: {
  /** Names the landmark for a screen reader; nothing is drawn for it. */
  label: string
  topics: {href: string; title: string}[]
  className?: string
}) {
  return (
    <nav aria-label={label} className={cn('max-w-2xl lg:hidden', className)}>
      {/* `list-none pl-0 mt-0` — globals.css puts a disc and a 1.25rem indent on every `ul`. */}
      <ul className="mt-0 flex list-none flex-wrap gap-x-5 pl-0">
        {topics.map((topic) => (
          <li key={topic.href}>
            <a
              href={topic.href}
              className="block py-1.5 text-small text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg"
            >
              {topic.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
