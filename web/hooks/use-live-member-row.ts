import {type PublicSpotlight} from 'common/profiles/spotlights'
import {useMemo} from 'react'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {keepLiveRow, pickAboutRow} from 'web/lib/home/home-data'

/**
 * The row of members a page was built with, kept honest after the build, by the rule the home page
 * follows for its own (`useLiveHome` in `web/components/home/home.tsx`): the browser asks for the
 * consenting members again, and the row goes if any member of it has since withdrawn their consent,
 * made their profile members-only or left. Nobody is added after the text has rendered, except when
 * the build had no row at all (the API was down, or too few members consented then) and the
 * browser's answer clears the same floor: as on the home page, the browser's pick is then all there
 * is.
 */
export function useLiveMemberRow(built: PublicSpotlight[]): PublicSpotlight[] {
  const {data: live} = useAPIGetter('get-spotlights', {})
  return useMemo(() => {
    if (!live) return built
    if (!built.length) return pickAboutRow(live.spotlights)
    return keepLiveRow(built, (id) => live.spotlights.some((s) => s.id === id))
  }, [built, live])
}
