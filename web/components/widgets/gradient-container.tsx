import {cn} from 'web/lib/util/cn'

/** container with a gradient border  */
export function GradientContainer(props: {children: React.ReactNode; className?: string}) {
  const {children, className} = props
  return (
    <div
      className={cn(
        'to-accent relative rounded-field bg-linear-to-r from-accent via-accent p-1 py-1 shadow-lg shadow-accent/50',
        className,
      )}
    >
      <div className="bg-surface w-full rounded-detail p-3 ">{children}</div>
    </div>
  )
}
