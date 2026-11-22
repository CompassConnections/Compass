import {DisplayOptions, GridLayout} from 'common/profiles-rendering'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {pillBase, pillSelectedSoft, pillUnselected} from 'web/components/widgets/pill'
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
              aria-pressed={isSelected}
              className={cn(pillBase, isSelected ? pillSelectedSoft : pillUnselected)}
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
