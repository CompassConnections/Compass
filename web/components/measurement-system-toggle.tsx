import {pillBase, pillColors} from 'web/components/widgets/choices-toggle-group'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Imperial / Metric as two pills, the same control as the theme picker one row above it.
 *
 * It was a switch with a label on each side, the active one in bold: a switch says on or off, and
 * neither system is "off". It was also the page's second kind of two-way control beside the pills.
 */
export default function MeasurementSystemToggle(props: {className?: string}) {
  const {className} = props
  const {measurementSystem, setMeasurementSystem} = useMeasurementSystem()
  const t = useT()

  const options = [
    {value: 'imperial', label: t('settings.measurement.imperial', 'Imperial')},
    {value: 'metric', label: t('settings.measurement.metric', 'Metric')},
  ] as const

  return (
    <div
      role="radiogroup"
      aria-label={t('settings.general.units', 'Units')}
      data-testid="measurement-system-toggle"
      className={cn('flex flex-row flex-wrap gap-2', className)}
    >
      {options.map(({value, label}) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={measurementSystem === value}
          data-testid={`measurement-system-${value}`}
          onClick={() => setMeasurementSystem(value)}
          className={cn(pillBase, pillColors['indigo-dark'])}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
