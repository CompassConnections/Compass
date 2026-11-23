import {CheckIcon} from '@heroicons/react/24/outline'
import {FilterFields} from 'common/filters'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Turns the search from one-sided into mutual: on top of everything the member has asked for, a
 * profile also has to accept *them* on the fields where two answers can actually conflict — gender,
 * age, distance, connection type and kid desire.
 *
 * Shaped like `LookingForToggle` (full-width, rectangular, not a chip) because it sits beside it and
 * the two are the same kind of thing. Unlike that one it is real state rather than an action, so it
 * keeps its subtitle: "hides profiles" is a consequence worth stating before it is switched on.
 */
export function TwoWayToggle(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
  hidden: boolean
}) {
  const {filters, updateFilter, hidden} = props
  const t = useT()
  if (hidden) return <></>

  const checked = !!filters.twoWay

  return (
    <Row className="w-full">
      <label
        className={cn(
          'group relative flex w-full cursor-pointer select-none items-center justify-between gap-3 rounded-field border px-3.5 py-2.5 text-small transition-all duration-150',
          'has-focus-visible:ring-2 has-focus-visible:ring-focus has-focus-visible:ring-offset-1 has-focus-visible:ring-offset-surface',
          checked
            ? 'border-primary bg-primary/10 text-accent-fg'
            : 'border-line bg-surface text-fg-muted hover:border-accent hover:text-accent-fg',
        )}
      >
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          onChange={() => updateFilter({twoWay: checked ? undefined : true})}
          data-testid="two-way-toggle"
        />
        <Col className="gap-0.5">
          <span className="font-medium">{t('filter.two_way.title', 'Two-way search')}</span>
          <span className={cn('text-caption', checked ? 'text-accent-fg/80' : 'text-fg-subtle')}>
            {t(
              'filter.two_way.description',
              'Only show people who are looking for someone like you',
            )}
          </span>
        </Col>
        {checked && <CheckIcon className="size-icon-sm shrink-0" strokeWidth={3} />}
      </label>
    </Row>
  )
}
