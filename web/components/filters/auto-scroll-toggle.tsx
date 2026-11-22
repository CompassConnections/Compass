import {DisplayOptions} from 'common/profiles-rendering'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

// Off by default: the grid then ends in a "Load more" button rather than paging on its own as the
// reader nears the bottom. Ticking this restores infinite scroll for people who prefer it.
export function AutoScrollToggle(props: {
  displayOptions: Partial<DisplayOptions>
  updateDisplayOptions: (newState: Partial<DisplayOptions>) => void
}) {
  const {displayOptions, updateDisplayOptions} = props
  const t = useT()

  const on = displayOptions.autoScroll ?? false

  return (
    <Row className={cn('mr-2 cursor-pointer items-center', on && 'font-semibold')}>
      <input
        id="autoScroll"
        type="checkbox"
        className="border-line bg-surface dark:border-line-strong text-accent-fg focus:ring-focus size-icon-sm rounded-detail hover:bg-surface-sunken cursor-pointer"
        checked={on}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          updateDisplayOptions({autoScroll: e.target.checked})
        }
      />
      <label htmlFor="autoScroll" className="text-fg-muted ml-2 text-small cursor-pointer">
        {t('filter.auto_scroll', 'Load more as I scroll')}
      </label>
    </Row>
  )
}
