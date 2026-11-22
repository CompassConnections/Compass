import {cn} from 'web/lib/util/cn'

/** `<table>` with styles. Expects table html (`<thead>`, `<td>` etc) */
export const Table = (props: {className?: string; children: React.ReactNode}) => {
  const {className, children} = props

  return (
    <table
      className={cn(
        'text-fg w-full whitespace-nowrap text-left text-small [&>thead]:font-bold [&_td]:p-2 [&_th]:p-2',
        className,
      )}
    >
      {children}
    </table>
  )
}
