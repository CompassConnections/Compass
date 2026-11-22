import {Switch} from '@headlessui/react'
import {Row} from 'web/components/layout/row'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export default function MeasurementSystemToggle(props: {className?: string}) {
  const {className} = props
  const {measurementSystem, setMeasurementSystem} = useMeasurementSystem()
  const t = useT()

  const isEnabled = measurementSystem === 'metric'

  return (
    <Row className={cn('items-center gap-2', className)}>
      <span className={cn('text-small', !isEnabled ? 'font-bold' : 'text-fg-subtle')}>
        {t('settings.measurement.imperial', 'Imperial')}
      </span>

      <Switch
        data-testid="measurement-system-toggle"
        checked={isEnabled}
        onChange={(enabled: boolean) => setMeasurementSystem(enabled ? 'metric' : 'imperial')}
        className={cn(
          isEnabled ? 'bg-accent' : 'bg-surface-sunken',
          isEnabled ? 'hover:bg-accent/70' : 'hover:bg-surface-sunken/70',
          'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-hidden',
        )}
      >
        <span
          className={cn(
            isEnabled ? 'translate-x-6' : 'translate-x-1',
            'inline-block size-icon-sm transform rounded-full bg-white transition-transform',
          )}
        />
      </Switch>

      <span className={cn('text-small', isEnabled ? 'font-bold' : 'text-fg-subtle')}>
        {t('settings.measurement.metric', 'Metric')}
      </span>
    </Row>
  )
}
