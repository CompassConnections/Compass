import {CardSize, DisplayOptions} from 'common/profiles-rendering'
import {capitalize} from 'lodash'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {pillBase, pillSelectedSoft, pillUnselected} from 'web/components/widgets/pill'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function CardSizeSelector(props: {
  displayOptions: Partial<DisplayOptions>
  updateDisplayOptions: (newState: Partial<DisplayOptions>) => void
}) {
  const {displayOptions, updateDisplayOptions} = props
  const t = useT()

  const sizes: Array<CardSize> = ['small', 'medium', 'large']

  return (
    <Col className="gap-2">
      <Row className="items-center">
        <span className="text-fg-muted text-small">{t('filter.card_size', 'Card size')}</span>
      </Row>
      <Row className="gap-2 flex-wrap">
        {sizes.map((size) => {
          const isSelected = (displayOptions.cardSize ?? 'medium') === size
          return (
            <button
              key={size}
              aria-pressed={isSelected}
              className={cn(pillBase, isSelected ? pillSelectedSoft : pillUnselected)}
              onClick={() => updateDisplayOptions({cardSize: size})}
            >
              {t(`filter.card_size.${size}`, capitalize(size))}
            </button>
          )
        })}
      </Row>
    </Col>
  )
}
