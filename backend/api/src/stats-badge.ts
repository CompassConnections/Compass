import {membershipBadges, type Stats} from 'common/stats'

import {APIHandler} from './helpers/endpoint'
import {stats} from './stats'

/** Each badge its own colour, so the two read as two figures side by side. */
const BADGE_COLORS = {members: 'blue', joining: 'brightgreen'} as const

/**
 * The membership as shields.io "endpoint" badges: "1100+ members" (`?badge=members`, the default) and
 * "110+ joining every month" (`?badge=joining`).
 *
 * For the top of the repository's README, which is Markdown on GitHub and can show a live figure only
 * as an image. shields.io fetches this, draws the badge and keeps it for `cacheSeconds`. The README
 * used to carry "1100+" typed by hand, corrected in a commit each time someone noticed it was behind.
 *
 * The numbers are the ones of `stats` (all of Compass, behind that handler's own hour-long cache), and
 * the wording and its rounding are `membershipBadges` in `common/stats`, so nothing is counted twice.
 */
export const statsBadge: APIHandler<'stats-badge'> = async (props, auth, req) => {
  const badge = props.badge ?? 'members'
  // `stats` never hands back a continuation: it returns its numbers, or the cached copy of them.
  const data = (await stats({}, auth, req)) as Stats
  return {
    schemaVersion: 1,
    // No left half: the message is a whole phrase.
    label: '',
    message: membershipBadges(data, new Date())[badge],
    color: BADGE_COLORS[badge],
    // As long as the numbers behind it are cached.
    cacheSeconds: 3600,
  }
}
