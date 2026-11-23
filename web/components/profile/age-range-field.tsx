import {clamp} from 'lodash'
import {useState} from 'react'
import {PREF_AGE_MAX, PREF_AGE_MIN} from 'web/components/filters/age-filter'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {fieldWidth} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {RangeSlider} from 'web/components/widgets/slider'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The age range someone is looking for: two typed numbers over a two-thumb slider, each driving the
 * other.
 *
 * A bound left at the end of the scale is "no limit" and is stored as `null`, which is what the rest
 * of the app already takes 18 and 100 to mean (`getNoMinMaxAge`). The input is then empty and shows
 * the bound as its placeholder, so an untouched field reads as unanswered rather than as "18 to 100".
 */
export function AgeRangeField(props: {
  min: number | null | undefined
  max: number | null | undefined
  onChange: (min: number | null, max: number | null) => void
  className?: string
}) {
  const {min, max, onChange, className} = props
  const t = useT()

  const low = clamp(min ?? PREF_AGE_MIN, PREF_AGE_MIN, PREF_AGE_MAX)
  const high = clamp(max ?? PREF_AGE_MAX, PREF_AGE_MIN, PREF_AGE_MAX)

  // What is being typed, while it is being typed. "4" on the way to "45" is not an age we accept, so
  // it lives here until it becomes one (or the field is left, when it is clamped into range).
  const [draft, setDraft] = useState<{min?: string; max?: string}>({})

  const commit = (newLow: number, newHigh: number) => {
    const newMin = newLow <= PREF_AGE_MIN ? null : newLow
    const newMax = newHigh >= PREF_AGE_MAX ? null : newHigh
    if (newMin === (min ?? null) && newMax === (max ?? null)) return
    onChange(newMin, newMax)
  }

  const type = (which: 'min' | 'max', raw: string) => {
    const text = raw.replace(/\D/g, '').slice(0, 3)
    setDraft((d) => ({...d, [which]: text}))
    if (which === 'min') {
      if (text === '') return commit(PREF_AGE_MIN, high)
      const n = Number(text)
      if (n >= PREF_AGE_MIN && n <= high) commit(n, high)
    } else {
      if (text === '') return commit(low, PREF_AGE_MAX)
      const n = Number(text)
      if (n <= PREF_AGE_MAX && n >= low) commit(low, n)
    }
  }

  // Leaving the field settles whatever was typed: out of range is pulled in, and a minimum above the
  // maximum (or the reverse) moves the other end along with it instead of being refused.
  const settle = (which: 'min' | 'max') => {
    const text = draft[which]
    setDraft((d) => ({...d, [which]: undefined}))
    if (!text) return
    const n = clamp(Number(text), PREF_AGE_MIN, PREF_AGE_MAX)
    if (which === 'min') commit(n, Math.max(high, n))
    else commit(Math.min(low, n), n)
  }

  const inputProps = (which: 'min' | 'max') => {
    const value = which === 'min' ? min : max
    const bound = which === 'min' ? PREF_AGE_MIN : PREF_AGE_MAX
    const isBound = value == null || (which === 'min' ? value <= bound : value >= bound)
    return {
      type: 'text',
      inputMode: 'numeric' as const,
      autoComplete: 'off',
      value: draft[which] ?? (isBound ? '' : String(value)),
      placeholder: String(bound),
      className: 'min-w-0 flex-1',
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => type(which, e.target.value),
      onBlur: () => settle(which),
      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        e.currentTarget.blur()
      },
    }
  }

  const minLabel = t('profile.optional.age_min', 'Minimum age')
  const maxLabel = t('profile.optional.age_max', 'Maximum age')

  return (
    // The width of a single-choice field. The two numbers share it and grow to meet "and", so
    // "25 and 40" stays one phrase and the track ends under them. With fixed-width numbers pushed to
    // the two ends, "and" was stranded in the gap between them.
    <Col className={cn('gap-3', fieldWidth.medium, className)}>
      <Row className="items-center gap-3">
        <Input data-testid="pref-age-min" aria-label={minLabel} {...inputProps('min')} />
        <span className="text-small text-fg-muted">{t('common.and', 'and')}</span>
        <Input data-testid="pref-age-max" aria-label={maxLabel} {...inputProps('max')} />
      </Row>
      <RangeSlider
        live
        lowValue={low}
        highValue={high}
        setValues={(newLow, newHigh) => {
          setDraft({})
          commit(newLow, newHigh)
        }}
        min={PREF_AGE_MIN}
        max={PREF_AGE_MAX}
        thumbLabels={[minLabel, maxLabel]}
      />
    </Col>
  )
}
