import {membershipLine, type Stats} from 'common/stats'

import {APIHandler} from './helpers/endpoint'
import {stats} from './stats'

/**
 * The membership as a shields.io "endpoint" badge: "1100+ members and 110+ joining every month".
 *
 * For the top of the repository's README, which is Markdown on GitHub and can show a live figure only
 * as an image. shields.io fetches this, draws the badge and keeps it for `cacheSeconds`. The README
 * used to carry "1100+" typed by hand, corrected in a commit each time someone noticed it was behind.
 *
 * The numbers are the ones of `stats` (all of Compass, behind that handler's own hour-long cache), and
 * the sentence and its rounding are `membershipLine` in `common/stats`, so nothing is counted twice.
 */
export const statsBadge: APIHandler<'stats-badge'> = async (_props, auth, req) => {
  // `stats` never hands back a continuation: it returns its numbers, or the cached copy of them.
  const data = (await stats({}, auth, req)) as Stats
  return {
    schemaVersion: 1,
    // No left half: the message is a whole sentence.
    label: '',
    message: membershipLine(data, new Date()),
    color: 'blue',
    // As long as the numbers behind it are cached.
    cacheSeconds: 3600,
  }
}
