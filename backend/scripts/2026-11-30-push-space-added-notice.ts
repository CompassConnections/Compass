// Send again the push that goes with the "You're now in the … space" notice, to the members who were
// moved into a space and hold that notice (docs/spaces.md §10).
//
// Why it exists: the first run of 2026-11-26-move-vegans-to-space.ts moved the members and wrote
// their notices, but reached no phone. `runScript` initialised Firebase before it had read `.env`,
// so against prod there was no Firebase app and every push to a phone failed with `app/no-app`. The
// move script cannot send them: it leaves out anyone who holds the notice already.
//
// Run with:
//   cd backend/scripts && ENVIRONMENT=PROD npx tsx 2026-11-30-push-space-added-notice.ts            # dry run
//   ... ONLY=your_username APPLY=1 ...                                                             # yourself first
//   cd backend/scripts && ENVIRONMENT=PROD APPLY=1 npx tsx 2026-11-30-push-space-added-notice.ts    # for real
//   ... SPACE=impact ...                                                                           # the other space (default: vegan)
//   ... WEB=1 ...                                                                                  # browsers too
//   ... UNSEEN=1 ...                                                                               # only who has not read the notice
//   ... LIMIT=20 APPLY=1 ...   then   ... SKIP=20 APPLY=1 ...                                      # in batches
//
// Who: every member still in the space who holds the notice `space-added-<space>-<user id>`, has not
// turned pushes off, and has a device registered. A member who joined on their own has no such
// notice and gets nothing: the sentence would be wrong for them. A member who left since, or whom a
// moderator removed, gets nothing either.
//
// What each one gets: the same push as the first time, built by the same function (`pushSpaceAdded`):
// the name of the space, the sentence of the notice in their language, and the space as what it
// opens. The paths in it are the ones their notice names.
//
// Phones only, unless WEB=1. Browser pushes do not go through Firebase, so they were sent by the first
// run, and a second one would be a repeat. Use WEB=1 only if they failed too.
//
// Defaults to a dry run, and deliberately so: a push cannot be unsent. And nothing records that it was
// sent, so this is NOT safe to run twice: a second full run pushes everyone a second time (on a phone
// that still shows the first, the second replaces it; otherwise it is a new one). After an
// interrupted run, pass SKIP with the number already done, which the log prints as it goes.
//
// Members Martin added one by one from /admin/spaces hold the same notice and were already pushed by
// the API. They are on the list too: leave them out by hand if there are any.
//
// This writes nothing, except that a token or a subscription the push service reports as gone is
// deleted, as the API does on every push.

import {pushSpaceAdded} from 'api/helpers/spaces'
import {debug} from 'common/logger'
import {type ImpactPath, isSpaceSlug, SPACES} from 'common/spaces'

import {assertFirebaseAdmin, runScript} from './run-script'

const APPLY = process.env.APPLY === '1'
const SPACE = process.env.SPACE ?? 'vegan'
const WEB = process.env.WEB === '1'
const UNSEEN = process.env.UNSEEN === '1'
const LIMIT = process.env.LIMIT ? Number(process.env.LIMIT) : undefined
const SKIP = process.env.SKIP ? Number(process.env.SKIP) : 0
const ONLY = (process.env.ONLY ?? '')
  .split(',')
  .map((username) => username.trim().replace(/^@/, '').toLowerCase())
  .filter(Boolean)

type Row = {
  user_id: string
  name: string
  username: string
  paths: ImpactPath[]
  seen: boolean
  phones: number
  browsers: number
  opted_out: boolean
}

runScript(async ({pg}) => {
  if (!isSpaceSlug(SPACE)) throw new Error(`Unknown space "${SPACE}"`)
  const space = SPACE

  const holders = await pg.manyOrNone<Row>(
    `select sm.user_id, u.name, u.username,
            coalesce(n.data->'data'->'paths', '[]'::jsonb) as paths,
            coalesce((n.data->>'isSeen')::boolean, false) as seen,
            (select count(*)::int from push_subscriptions_mobile m
             where m.user_id = sm.user_id) as phones,
            (select count(*)::int from push_subscriptions w
             where w.user_id = sm.user_id) as browsers,
            -- The member's global opt-out of pushes, the one \`pushSpaceAdded\` follows.
            coalesce(pu.data->'notificationPreferences'->'opt_out_all' ? 'mobile', false) as opted_out
     from space_members sm
     join users u on u.id = sm.user_id
     join user_notifications n
       on n.user_id = sm.user_id
      and n.notification_id = 'space-added-' || $(space) || '-' || sm.user_id
     left join private_users pu on pu.id = sm.user_id
     where sm.space = $(space)
       -- Still a member: a row a moderator removed stays, with a date.
       and sm.removed_until is null
     order by sm.joined_at, sm.id`,
    {space},
  )

  const reachable = (m: Row) => m.phones > 0 || (WEB && m.browsers > 0)
  const optedOut = holders.filter((m) => m.opted_out)
  const noDevice = holders.filter((m) => !m.opted_out && !reachable(m))
  const seen = holders.filter((m) => !m.opted_out && reachable(m) && m.seen)
  const unknown = ONLY.filter((u) => !holders.some((m) => m.username.toLowerCase() === u))

  // SKIP and LIMIT apply last, so a batch is always that many people who do get a push.
  const members = holders
    .filter((m) => !m.opted_out && reachable(m))
    .filter((m) => !UNSEEN || !m.seen)
    .filter((m) => !ONLY.length || ONLY.includes(m.username.toLowerCase()))
    .slice(SKIP, LIMIT === undefined ? undefined : SKIP + LIMIT)

  debug(
    `${holders.length} members of the ${SPACES[space].name} hold the notice of having been added`,
  )
  debug(`  ${optedOut.length} turned pushes off: none sent`)
  debug(
    `  ${noDevice.length} have no ${WEB ? 'phone or browser' : 'phone'} registered: none to send`,
  )
  debug(
    `  ${seen.length} of the others have read the notice already${UNSEEN ? ': left out (UNSEEN=1)' : ' (UNSEEN=1 leaves them out)'}`,
  )
  if (unknown.length) {
    debug(`In ONLY but not holding the notice (check the spelling): ${unknown.join(', ')}`)
  }
  debug(
    `${members.length} members to push, on their ${WEB ? 'phones and browsers' : 'phones (WEB=1 adds browsers)'}${SKIP ? `, after the first ${SKIP}` : ''}`,
  )
  debug(
    members
      .slice(0, 20)
      .map((m) => `${m.name} (@${m.username})`)
      .join(', '),
  )

  if (!APPLY) {
    debug('[dry run] nothing sent. Re-run with APPLY=1 to send the pushes.')
    return
  }

  // Before the first push: without a Firebase app each one fails quietly, which is how the first
  // run reached no phone.
  assertFirebaseAdmin()

  let done = 0
  let failed = 0
  for (const member of members) {
    try {
      await pushSpaceAdded(pg, member.user_id, space, member.paths, {web: WEB, mobile: true})
    } catch (error) {
      failed++
      debug(`Failed for @${member.username}`, error)
    }
    done++
    debug(`${SKIP + done} done (@${member.username})`)
  }
  debug(
    `Pushed ${done - failed} of ${members.length}. A push that Firebase refused is logged above as "Firebase error".`,
  )
})
