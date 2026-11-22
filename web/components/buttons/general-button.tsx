import Link from 'next/link'
import {cn} from 'web/lib/util/cn'

import {buttonClass} from './button'

/** A link that looks like a button: `primary` for the one main action in a group, outline otherwise. */
export const GeneralButton = (props: {url: string; content: string; primary?: boolean}) => {
  const {url, content, primary} = props

  return (
    <div className="flex flex-col">
      <Link
        href={url}
        className={cn(buttonClass('md', primary ? 'primary' : 'secondary'), 'w-fit')}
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
