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
    <SearchModeToggle
      title={t('filter.two_way.title', 'Two-way search')}
      description={t('filter.two_way.description', 'Only show people looking for someone like me')}
      checked={checked}
      onChange={() => updateFilter({twoWay: checked ? undefined : true})}
      testId="two-way-toggle"
    />
  )
}

/**
 * The shape of `TwoWayToggle`, for the switches at the top of the panel that say who the search is
 * among, before any filter narrows it: a full-width row with a name, one line on what it does, and
 * a tick when it is on. Its second user is `IncludeCovidOpenToggle`.
 */
export function SearchModeToggle(props: {
  title: string
  description: string
  checked: boolean
  onChange: () => void
  testId?: string
}) {
  const {title, description, checked, onChange, testId} = props
  return (
    <Row className="w-full">
      <label
        className={cn(
          'group relative flex w-full cursor-pointer select-none items-center justify-between gap-3 rounded-field border px-3.5 py-2.5 text-small transition-all duration-(--duration-fast)',
          // One solid edge for keyboard focus (no offset, which drew a second ring), in the focus colour.
          'has-focus-visible:border-focus has-focus-visible:ring-1 has-focus-visible:ring-focus',
          checked
            ? // "On" is the ink colour: ink edge and ink label. It was the gold-brown accent on a grey
              // fill, which read as disabled and left the description under 4.5:1.
              'border-primary bg-primary/10 text-fg'
            : 'border-line bg-surface text-fg-muted hover:border-fg-subtle hover:text-fg',
        )}
      >
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          onChange={onChange}
          data-testid={testId}
        />
        <Col className="gap-0.5">
          <span className="font-medium">{title}</span>
          <span className="text-caption text-fg-muted">{description}</span>
        </Col>
        {checked && <CheckIcon className="size-icon-sm shrink-0" strokeWidth={3} />}
      </label>
    </Row>
  )
}
