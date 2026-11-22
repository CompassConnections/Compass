import {cn} from 'web/lib/util/cn'

export function Subtitle(props: {children: string; className?: string}) {
  const {children: text, className} = props
  return <h2 className={cn('text-fg inline-block font-semibold', className)}>{text}</h2>
}
