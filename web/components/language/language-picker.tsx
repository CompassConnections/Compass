'use client'

import {LOCALES} from 'common/constants'
import {useLocale} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function LanguagePicker(props: {className?: string; id?: string} = {}) {
  const {className, id} = props
  const {locale, setLocale} = useLocale()

  return (
    <select
      id={id ?? 'locale-picker'}
      data-testid={id ? undefined : 'sidebar-locale-picker'}
      value={locale}
      onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setLocale(e.target.value)}
      // `cn`: the sidebar and the footer restyle this for a dark band, and their colours must win.
      className={cn(
        'rounded-control border border-line bg-surface px-3 py-2 text-small text-fg transition-colors hover:border-accent focus:border-focus focus:outline-hidden',
        className,
      )}
    >
      {Object.entries(LOCALES).map(([key, v]) => (
        <option key={key} value={key}>
          {v}
        </option>
      ))}
    </select>
  )
}
