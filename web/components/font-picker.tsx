'use client'

import {Select} from 'web/components/widgets/select'
import {FontOption, useFontPreference} from 'web/hooks/use-font-preference'
import {useT} from 'web/lib/locale'

const FONT_OPTIONS: FontOption[] = ['atkinson', 'system-sans', 'classic-serif']

const EN_TRANSLATIONS = {
  atkinson: 'Atkinson Hyperlegible',
  'system-sans': 'Sytem Sans-serif',
  'classic-serif': 'Classic Serif',
}

export function FontPicker(props: {className?: string} = {}) {
  const {className} = props
  const {font, setFont} = useFontPreference()
  const t = useT()

  return (
    <Select
      data-testid="settings-font-picker"
      id="font-picker"
      value={font}
      onChange={setFont}
      size="sm"
      className={className}
      options={FONT_OPTIONS.map((option) => ({
        value: option,
        label: t(`font.${option}`, EN_TRANSLATIONS[option] ?? option),
      }))}
    />
  )
}

//Exported types for test files to use when referencing the keys of the choices objects
export type FontsTuple = {
  [K in keyof typeof EN_TRANSLATIONS]: [K, (typeof EN_TRANSLATIONS)[K]]
}[keyof typeof EN_TRANSLATIONS]
