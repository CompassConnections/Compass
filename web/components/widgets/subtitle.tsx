import {cn} from 'web/lib/util/cn'

export function Subtitle(props: {children: React.ReactNode; className?: string}) {
  const {children: text, className} = props
  return (
    <h2
      className={cn(
        'text-fg mb-2 mt-6 inline-block text-lead sm:mb-2 sm:mt-6 sm:text-title',
        className,
      )}
    >
      {text}
    </h2>
  )
}
