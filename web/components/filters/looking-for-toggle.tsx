import {CheckIcon} from '@heroicons/react/24/outline'
import {Profile} from 'common/profiles/profile'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function LookingForToggle(props: {
  setLookingForFilters: (checked: boolean) => void
  youProfile: Profile | undefined | null
  checked: boolean
  hidden: boolean
}) {
  const {setLookingForFilters, checked, hidden} = props
  const t = useT()
  if (hidden) {
    return <></>
  }

  // Same wording as the profile editor's "Who I'm looking for" section, since that's exactly the set of
  // fields this copies into the search (age, gender, connection type).
  const label = t('filter.looking_for_toggle', "Who I'm looking for")

  // Deliberately NOT chip-shaped: it sits right under the active-filter chips, and a pill there
  // reads as one more chip — i.e. as state — when it is actually an action that writes a bundle of
  // filters. Full-width and rectangular separates the two.
  return (
    <Row className="w-full">
      <label
        className={cn(
          'group relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-field border px-3.5 py-2.5 text-small transition-all duration-150',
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
          onChange={() => setLookingForFilters(!checked)}
        />
        <span className="font-medium">{label}</span>
        {checked ? (
          <CheckIcon className="size-icon-sm shrink-0" strokeWidth={3} />
        ) : (
          <span className="text-caption text-fg-subtle whitespace-nowrap">
            {t('filter.looking_for_toggle.apply', 'Apply')}
          </span>
        )}
      </label>
    </Row>
  )
}
