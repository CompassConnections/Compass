import {membershipBadges} from 'common/stats'
import {useMemo} from 'react'
import {useAPIGetter} from 'web/hooks/use-api-getter'

/**
 * The two membership figures of the README's badges, for a sentence in the app: `members` ("1100+",
 * rounded down to the hundred) and `joining` ("80+", new members in the last 30 days, rounded down to
 * the ten).
 * Read live from `stats` and rounded by `membershipBadges` (`common/stats`), so the app and the
 * README print the same two figures.
 *
 * `undefined` while loading and when the request fails: the caller then prints its sentence without
 * the figures. Pass `enabled: false` when nothing would show them, and `stats` is not asked for.
 */
export function useMembershipFigures(
  enabled = true,
): {members: string; joining: string} | undefined {
  const {data} = useAPIGetter('stats', enabled ? {} : undefined)
  return useMemo(() => {
    if (!data) return undefined
    const badges = membershipBadges(data, new Date())
    return {members: badges.members.count, joining: badges.joining.count}
  }, [data])
}
