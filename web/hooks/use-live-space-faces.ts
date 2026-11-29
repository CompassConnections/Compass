import {type PublicSpotlight} from 'common/profiles/spotlights'
import {type SpaceSlug} from 'common/spaces'
import {useMemo} from 'react'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {keepLiveSpaceFaces, pickSpaceFacesAlone} from 'web/lib/home/home-data'

/**
 * The faces under each space a page was built with, kept honest after the build, by the rule of
 * `useLiveMemberRow`: the browser asks for the consenting members again, and anyone who has since
 * withdrawn their consent, made their profile members-only or left is dropped (a space's faces go
 * altogether when that leaves too few). Nobody is added after the text has rendered, except to a
 * space the build had no faces for (the API was down, or too few members consented then).
 */
export function useLiveSpaceFaces(
  built: Record<SpaceSlug, PublicSpotlight[]>,
): Record<SpaceSlug, PublicSpotlight[]> {
  const {data: live} = useAPIGetter('get-spotlights', {})
  return useMemo(() => {
    if (!live) return built
    const kept = keepLiveSpaceFaces(built, (id) => live.spotlights.some((s) => s.id === id))
    const fresh = pickSpaceFacesAlone(live.spotlights)
    for (const slug of Object.keys(kept) as SpaceSlug[])
      if (!built[slug]?.length) kept[slug] = fresh[slug]
    return kept
  }, [built, live])
}
