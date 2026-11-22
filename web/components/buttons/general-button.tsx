import Link from 'next/link'
import {cn} from 'web/lib/util/cn'

export const GeneralButton = (props: {url: string; content: string; color?: string}) => {
  const {url, content, color} = props

  return (
    <div className="rounded-card p-3 flex flex-col  group">
      <Link
        href={url}
        className={cn(
          'w-fit px-6 py-3 rounded-card border-2 font-medium text-md',
          'hover:-translate-y-0.5 transition-transform duration-200 ease-in-out',
          color ??
            'bg-surface hover:bg-page dark:hover:bg-surface-inverse/50 border-accent/30 dark:border-line-strong text-fg dark:text-fg-inverse',
        )}
        target={url.startsWith('http') ? '_blank' : undefined}
        rel={url.startsWith('http') ? 'noopener noreferrer' : undefined}
      >
        <div className="flex items-center justify-center w-full h-full flex-col text-center">
          <div className="flex items-center justify-center">{content}</div>
        </div>
      </Link>
    </div>
  )
}
