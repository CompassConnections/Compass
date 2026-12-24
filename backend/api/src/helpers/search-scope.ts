import {isAdminId} from 'common/envs/constants'

/**
 * The parts of a search that depend on who runs it, rather than on what it asks for.
 *
 * `loadProfiles` checks none of this: server code calls it with no searcher at all (the stats page),
 * and its callers on a member's behalf must therefore apply the rule themselves. Both do it through
 * here, so they cannot disagree: `getProfiles` refuses a search that breaks it (403), and the saved-
 * search alerts, which replay a member's stored filters long after they were saved, drop what the
 * member may no longer run (`scopeSearchToSearcher`).
 *
 * - **A space's directory is for its members** (docs/spaces.md §8). `space` scopes the search to one
 *   space, and `verified_only` inside it lists who a moderator verified (§5.2), so either one run by
 *   someone outside the space would list its members and their badges. `include_covid_open` widens
 *   the Covid-conscious directory and means nothing without it, so it goes with the scope.
 * - **Someone else's compatibility scores are an admin tool.** `compatibleWithUserId` orders and
 *   filters by another member's stored scores, which would page through them. `compatible-profiles`,
 *   the route that serves the scores themselves, asks `mayUseCompatibilityOf` too: a member is sent
 *   their own and nobody else's.
 *
 * Administrators read past both, for moderation.
 */

type ScopedProps = {
  space?: string | null
  verified_only?: boolean | null
  include_covid_open?: boolean | null
  compatibleWithUserId?: string | null
}

/**
 * Whether `searcherId` may rank or filter by the compatibility scores of `compatibleWithUserId`, or
 * read them (`compatible-profiles`).
 */
export const mayUseCompatibilityOf = (
  searcherId: string,
  compatibleWithUserId: string | null | undefined,
) => !compatibleWithUserId || compatibleWithUserId === searcherId || isAdminId(searcherId)

/** Whether `searcherId`, a member of `searcherSpaces`, may search the directory of `space`. */
export const mayScopeToSpace = (
  searcherId: string,
  space: string | null | undefined,
  searcherSpaces: readonly string[],
) => !space || isAdminId(searcherId) || searcherSpaces.includes(space)

/**
 * `props` without what `searcherId` may not run: the space scope (and the Verified filter that only
 * means something inside it) when they are not in that space, and another member's compatibility
 * scores. What is left is the closest search they may run. The caller should check it still narrows
 * anything (`hasSearchCriteria`) before running it on their behalf.
 */
export const scopeSearchToSearcher = <T extends ScopedProps>(
  props: T,
  searcherId: string,
  searcherSpaces: readonly string[],
): T => {
  const out = {...props}
  if (!mayScopeToSpace(searcherId, out.space, searcherSpaces)) {
    delete out.space
    delete out.verified_only
    delete out.include_covid_open
  }
  if (!mayUseCompatibilityOf(searcherId, out.compatibleWithUserId)) {
    delete out.compatibleWithUserId
  }
  return out
}
