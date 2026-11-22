'use client'

import {LOCALES} from 'common/constants'
import {useBlurAfterPick} from 'web/hooks/use-blur-after-pick'
import {useLocale} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function LanguagePicker(
  props: {
    className?: string
    id?: string
    /** Id of the element that names this control, when it has a visible caption beside it. */
    labelledBy?: string
  } = {},
) {
  const {className, id, labelledBy} = props
  const {locale, setLocale} = useLocale()
  // Gives up focus after a pick with the mouse, so the focus border does not linger.
  const blurAfterPick = useBlurAfterPick((e) => setLocale(e.target.value))

  return (
    <select
      id={id ?? 'locale-picker'}
      data-testid={id ? undefined : 'sidebar-locale-picker'}
      aria-labelledby={labelledBy}
      value={locale}
      {...blurAfterPick}
      // `cn`: the sidebar and the footer restyle this for a dark band, and their colours must win.
      className={cn(
        'rounded-control border border-line bg-surface px-3 py-2 text-small text-fg transition-colors hover:border-accent focus:outline-hidden focus-visible:border-focus',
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
