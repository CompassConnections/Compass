import {SPACES, type SpaceSlug} from 'common/spaces'
import Link from 'next/link'
import {spaceName} from 'web/components/spaces/space-labels'
import {pillBase, pillUnselected} from 'web/components/widgets/pill'
import {useSpaces} from 'web/hooks/use-spaces'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Whose profiles the directory is showing: everyone the member can find, or one of their spaces
 * (Martin, 2026-11-29). The same row sits at the top of the People page and of each space's
 * directory, with the current one filled. (Since the same day the current one is left out, see the
 * last paragraph.)
 *
 * The sidebar lists "People", "Vegan space" and "Impact space" as three equal items, which reads as
 * three separate groups. They are one directory at three widths: People already holds the members of
 * the member's spaces, those found only there included (`findableBySql`). The row says so on the
 * page, and on a phone, where the sidebar is not on screen.
 *
 * Links, not a filter: each scope is a page with its own address, header and rules.
 *
 * Shown only when there is a choice to make. A member of no space has one directory. A member who
 * chose "only my spaces" has no "Everyone" (docs/spaces.md §7.1), so they see the row only when they
 * are in two spaces.
 *
 * It sits at the top right, on the line of the directory's title (Martin, 2026-11-29): it was a row
 * of its own above the title, where it read as a second navigation. The People page had no title
 * to share a line with, and gets one when the row is shown (`PeopleDirectoryHeader`).
 *
 * The current scope is not in the row (Martin, 2026-11-29): the title beside it already says where
 * the member is, and a filled pill that does nothing when pressed was one option too many. The row
 * holds only the directories they can switch to, so no pill is ever filled.
 *
 * A member who chose "only my spaces" and is in two has the root too, since 2026-11-29: it holds
 * everyone in at least one of their spaces. For them its pill reads "People", the page's title,
 * because "Everyone" would not be true. With one space there is still no row: that space is their
 * root page and all they can find (`soleSpace`).
 */
type Scope = {key: SpaceSlug | 'everyone'; label: string; href: string; active: boolean}

/** The scopes this member can choose between, or none when there is no choice to make. */
export function useDirectoryScopes(current?: SpaceSlug): Scope[] {
  const t = useT()
  const {memberships, isSpaceOnly, soleSpace} = useSpaces()

  const scopes: Scope[] = [
    ...(soleSpace
      ? []
      : [
          {
            key: 'everyone' as const,
            label: isSpaceOnly
              ? t('spaces.scope.people', 'People')
              : t('spaces.scope.everyone', 'Everyone'),
            href: '/',
            active: !current,
          },
        ]),
    ...memberships.map((m) => ({
      key: m.space,
      label: spaceName(m.space, t),
      href: SPACES[m.space].href,
      active: m.space === current,
    })),
  ]
  return scopes.length < 2 ? [] : scopes
}

export function DirectoryScope(props: {current?: SpaceSlug; className?: string}) {
  const {current, className} = props
  const t = useT()
  // The count that decides whether there is a choice includes the current scope; the row does not.
  const scopes = useDirectoryScopes(current).filter((scope) => !scope.active)
  if (!scopes.length) return null

  return (
    <nav
      aria-label={t('spaces.scope.switch_label', 'Other directories')}
      className={cn('flex flex-wrap gap-2', className)}
      data-testid="directory-scope"
    >
      {scopes.map((scope) => (
        <Link
          key={scope.key}
          href={scope.href}
          className={cn(pillBase, pillUnselected)}
          data-testid={`directory-scope-${scope.key}`}
        >
          {scope.label}
        </Link>
      ))}
    </nav>
  )
}
