import {DisplayOptions} from 'common/profiles-rendering'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function ShowPhotosToggle(props: {
  displayOptions: Partial<DisplayOptions>
  updateDisplayOptions: (newState: Partial<DisplayOptions>) => void
}) {
  const {displayOptions, updateDisplayOptions} = props
  const t = useT()

  const label = t('filter.show_photos', 'Show profile picture')

  const on = displayOptions.showPhotos ?? true

  return (
    <Row className={cn('mr-2 cursor-pointer items-center', on && 'font-semibold')}>
      <input
        id={label}
        type="checkbox"
        className="border-line bg-surface dark:border-line-strong text-accent-fg focus:ring-focus size-icon-sm rounded-detail hover:bg-surface-sunken cursor-pointer"
        checked={on}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          updateDisplayOptions({showPhotos: e.target.checked})
        }
      />
      <label htmlFor={label} className={cn('text-fg-muted ml-2')}>
        {label}
      </label>
    </Row>
  )
}
