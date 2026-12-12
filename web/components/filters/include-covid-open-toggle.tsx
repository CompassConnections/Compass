import {FilterFields} from 'common/filters'
import {SearchModeToggle} from 'web/components/filters/two-way-toggle'
import {useT} from 'web/lib/locale'

/**
 * "Include people open to precautions", in the filter panel of the Covid-conscious space
 * (docs/covid-conscious-space.md §5.1). The space is for people who take precautions now. Someone
 * who would take them for a partner or a friend ticks "Open to COVID
 * precautions" on their profile and stays outside it; a member of the space who is willing to meet
 * them turns this on, and the directory lists them too, each marked "Open to precautions" on their
 * card. The line under the name says what the tick's own line says to someone who is not
 * covid-conscious, in the third person: those are the people the switch adds from outside.
 *
 * The one filter that adds people where every other removes some, so it is not among the filters:
 * it sits at the top of the panel beside "Two-way search", in its shape, since both say who the
 * search is among (Martin, 2026-12-12: "prominent in their filter UI"). Saved with a search and
 * counted among the active ones, like "Verified only".
 */
export function IncludeCovidOpenToggle(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props
  const t = useT()
  const checked = !!filters.include_covid_open

  return (
    <SearchModeToggle
      title={t('spaces.directory.include_covid_open', 'Include people open to precautions')}
      description={t(
        'spaces.directory.include_covid_open_help',
        'They would take precautions for a partner or close friends',
      )}
      checked={checked}
      onChange={() => updateFilter({include_covid_open: checked ? undefined : true})}
      testId="space-include-covid-open"
    />
  )
}
