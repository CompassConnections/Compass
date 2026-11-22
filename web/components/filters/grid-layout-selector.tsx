import {DisplayOptions, GridLayout} from 'common/profiles-rendering'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function GridLayoutSelector(props: {
  displayOptions: Partial<DisplayOptions>
  updateDisplayOptions: (newState: Partial<DisplayOptions>) => void
}) {
  const {displayOptions, updateDisplayOptions} = props
  const t = useT()

  const layouts: Array<{value: GridLayout; labelKey: string; fallbackLabel: string}> = [
    {value: 'masonry', labelKey: 'filter.grid_layout.masonry', fallbackLabel: 'Fitted'},
    {value: 'uniform', labelKey: 'filter.grid_layout.uniform', fallbackLabel: 'Equal tiles'},
  ]

  return (
    <Col className="gap-2">
      <Row className="items-center">
        <span className="text-fg-muted text-small">{t('filter.grid_layout', 'Grid layout')}</span>
      </Row>
      <Row className="gap-2 flex-wrap">
        {layouts.map((layout) => {
          const isSelected = (displayOptions.gridLayout ?? 'masonry') === layout.value
          return (
            <button
              key={layout.value}
              className={cn(
                'rounded-card text-caption border-line flex items-center gap-1.5 border px-3 py-2 text-fg-subtle transition-colors hover:border-accent',
                isSelected ? 'bg-accent-soft' : 'bg-page',
              )}
              onClick={() => updateDisplayOptions({gridLayout: layout.value})}
            >
              {t(layout.labelKey, layout.fallbackLabel)}
            </button>
          )
        })}
      </Row>
    </Col>
  )
}
