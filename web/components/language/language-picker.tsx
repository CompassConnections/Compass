'use client'

import {LOCALES} from 'common/constants'
import {Select} from 'web/components/widgets/select'
import {useLocale} from 'web/lib/locale'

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
  // (That is now `Select`'s own behaviour: its focus edge is for keyboard focus only.)

  return (
    <Select
      id={id ?? 'locale-picker'}
      data-testid={id ?? 'sidebar-locale-picker'}
      aria-labelledby={labelledBy}
      value={locale}
      onChange={setLocale}
      size="sm"
      options={Object.entries(LOCALES).map(([value, label]) => ({value, label}))}
      // `cn`: the sidebar and the footer restyle this for a dark band, and their colours must win.
      className={className}
    />
  )
}
