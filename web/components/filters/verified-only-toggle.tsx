import {FilterFields} from 'common/filters'
import {FilterSwitchRow} from 'web/components/filters/filter-switch-row'
import {useT} from 'web/lib/locale'

/**
 * "Verified only", in the filter panel of a space that verifies its members (docs/spaces.md §5.2).
 * A filter like the others: saved with a search and counted among the active ones. Shaped like
 * `TwoWayToggle`, which sits beside it and is the same kind of thing.
 *
 * One line since 2026-11-28 (Martin), under the space's own name below Location: it was a card with
 * a description at the top of the panel, beside "Two-way search". Those two say who the search is
 * for; this is a property of the other person, like age. A top card also promoted hiding members
 * who are not verified, which the spec says is no mark against them. The explanation is behind the
 * info icon. The checkbox sits where the other rows have their chevron, so the names stay aligned.
 *
 * Later the same day it became the panel's own switch row (`FilterSwitchRow`), as "Has photos" and
 * "Include incomplete profiles" are (Martin: "make it like this"): a switch in place of the
 * checkbox, and the explanation as the quiet line under the name in place of the info icon, which
 * no other row of the panel has.
 */
export function VerifiedOnlyToggle(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props
  const t = useT()

  return (
    <FilterSwitchRow
      label={t('spaces.directory.verified_only', 'Verified only')}
      // `.v2`: it was "Only members who showed proof to a moderator", which repeated the name.
      help={t('spaces.directory.verified_only_help.v2', 'Showed proof to a moderator')}
      on={!!filters.verified_only}
      setOn={(on) => updateFilter({verified_only: on ? true : undefined})}
      testId="space-verified-only"
    />
  )
}
