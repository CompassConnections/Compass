import {membershipBadges, type Stats} from 'common/stats'

import {APIHandler} from './helpers/endpoint'
import {stats} from './stats'

/**
 * The figure of each badge in one of Compass's two colours (`docs/ui-guidelines.md`), so the two read
 * as two figures side by side: the members in gold, the monthly arrivals in navy. The words stay in
 * shields.io's default grey.
 *
 * shields.io picks the text colour itself, from how bright the background is: white up to a point,
 * dark grey above it. The brand gold (`#C5AD81`) falls just under that point, so it would get white
 * text, which is 2.2:1 on gold. This gold is a hair lighter, the first step over the line, and gets
 * the dark text. Navy gets white text.
 */
const BADGE_COLORS = {members: 'C9B185', joining: '001026'} as const

/**
 * The membership as shields.io "endpoint" badges: "members | 1100+" (`?badge=members`, the default)
 * and "joining every month | 80+" (`?badge=joining`, the arrivals of the last 30 days), the words in
 * grey and the figure in colour.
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
  const {label, count} = membershipBadges(data, new Date())[badge]
  return {
    schemaVersion: 1,
    // The words on the left, in shields.io's default grey; the figure on the right, in colour.
    label,
    message: count,
    color: BADGE_COLORS[badge],
    // As long as the numbers behind it are cached.
    cacheSeconds: 3600,
  }
}
