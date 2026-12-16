import {isNewSpace, SPACES, type SpaceSlug} from 'common/spaces'
import {useLocale, useT} from 'web/lib/locale'

/**
 * The words of the early-growth banner above a space's directory: when the space opened, how many
 * people are in it, and the same advice as the banner of the People directory (build your profile
 * now). About the space alone, never about the rest of Compass (docs/spaces.md §7).
 *
 * Three sentences, each its own translation key:
 *
 * 1. The opening day (`SpaceDef.openedOn`), and that the space is very new for its first
 *    `NEW_SPACE_DAYS` days.
 * 2. The figures of `spaceGrowthFigures`, when they are in. A very new space gives its member count
 *    and says that finding few people is normal, or "almost no one" when the count is too small to
 *    print. An older one gives the count and how many join every month. Nothing while `stats` loads
 *    or when it fails, and nothing for an older space with no count to print.
 * 3. The advice.
 */
export function SpaceGrowthText(props: {
  space: SpaceSlug
  /** From `useMembershipFigures(enabled, space)`; `undefined` until `stats` answers. */
  figures: {members?: string; joining?: string} | undefined
}) {
  const {space, figures} = props
  const t = useT()
  const {locale} = useLocale()
  const isNew = isNewSpace(space, new Date())
  // `openedOn` is a UTC date: printed in UTC, or a reader west of it would get the day before.
  const date = new Date(SPACES[space].openedOn).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const {members, joining} = figures ?? {}

  const opened = isNew
    ? t('profiles.space_growth.opened_new', 'This space opened on {date}, so it is very new.', {
        date,
      })
    : t('profiles.space_growth.opened', 'This space opened on {date}.', {date})

  const size = !figures
    ? undefined
    : isNew
      ? members
        ? t(
            'profiles.space_growth.new_members',
            'It has {members} members so far, and it is normal to find few people here yet.',
            {members},
          )
        : t('profiles.space_growth.new_empty', 'It is normal to find almost no one here yet.')
      : members && joining
        ? t(
            'profiles.space_growth.figures',
            'It has {members} members, and {joining} more join every month.',
            {members, joining},
          )
        : members
          ? t('profiles.space_growth.members', 'It has {members} members so far.', {members})
          : undefined

  return (
    <p className="text-small text-fg" data-testid="space-growth-text">
      {opened} {size}{' '}
      {t(
        'profiles.space_growth.build_profile',
        'Build a strong profile now and be visible as the space grows.',
      )}
    </p>
  )
}
