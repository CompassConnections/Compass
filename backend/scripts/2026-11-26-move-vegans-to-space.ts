// Move the existing vegans into the Vegan space (docs/spaces.md §10, roadmap step 6).
//
// Run with:
//   cd backend/scripts && ENVIRONMENT=PROD npx tsx 2026-11-26-move-vegans-to-space.ts          # dry run
//   cd backend/scripts && ENVIRONMENT=PROD APPLY=1 npx tsx 2026-11-26-move-vegans-to-space.ts  # for real
//   ... LIMIT=20 APPLY=1 ...                                                                   # a first batch
//   ... EMAIL=1 APPLY=1 ...                                                                    # with the email too
//
// Who: every member whose diet already passes the rule of the space (says vegan, does not say
// omnivore), whose profile is not paused or banned, and who has no row in `space_members` for the
// space yet. It is safe to run again: a member who was moved and then left has no row either, so a
// second test leaves out anyone who already received the notice (its id is fixed per member).
//
// What each one gets: the membership with source `moved`, one notice in the app and one push to their
// browsers and phones (none for a member who turned pushes off, or has no device registered). No
// email, unless EMAIL=1 adds the one from Martin that /admin/spaces sends; PUSH=0 leaves the push out.
// "Who can find me" is not touched: they gain the space directory and keep the general one.
//
// Defaults to a dry run, and deliberately so: a push or an email cannot be unsent. The dry run prints
// the count, the first names on the list and what each would receive.
//
// Prerequisites, in order:
//   1. The three `2026112612*` migrations are applied (merging to main does this).
//   2. Web and API are deployed, with the landing page, the space directory and the "Leave" setting
//      live: the email links to all three (roadmap step 5 before step 6).
//
// This writes to `space_members` and `user_notifications` only. It does not update `profiles`, so no
// member's `last_modification_time` moves.
//
// The Impact space has its own script, for the members whose profile mentions effective altruism
// (2026-11-30-move-effective-altruists-to-impact-space.ts). Everyone else Martin adds one by one from
// /admin/spaces, picking their paths (docs/spaces.md §10).
//
// Left out, and listed in both runs: vegans who keep their diet from other members (only approved
// people, or only themselves). Being in the space tells its members they are vegan (docs/spaces.md
// §3), which they have not agreed to; `addMemberAsModerator` refuses them too. They can still join
// themselves, from the prompt they are shown.

import {addMemberAsModerator, dietHiddenFromMembers} from 'api/helpers/spaces'
import {debug} from 'common/logger'
import {partition} from 'lodash'

import {assertFirebaseAdmin, runScript} from './run-script'

const APPLY = process.env.APPLY === '1'
const LIMIT = process.env.LIMIT ? Number(process.env.LIMIT) : undefined
const EMAIL = process.env.EMAIL === '1'
const PUSH = process.env.PUSH !== '0'

runScript(async ({pg}) => {
  const candidates = await pg.manyOrNone<{
    user_id: string
    name: string
    username: string
    visibility: string
    field_visibility: unknown
  }>(
    `select p.user_id, u.name, u.username, p.visibility, p.field_visibility
     from profiles p
     join users u on u.id = p.user_id
     where p.diet @> array['vegan'] and not p.diet @> array['omnivore']
       and p.disabled is not true
       and not u.is_banned_from_posting
       and not exists (select 1 from space_members sm
                       where sm.user_id = p.user_id and sm.space = 'vegan')
       -- Told once already, then left: not added a second time.
       and not exists (select 1 from user_notifications n
                       where n.user_id = p.user_id
                         and n.notification_id = 'space-added-vegan-' || p.user_id)
     order by p.created_time`,
  )

  // Not filtered in the query: the rule is `dietHiddenFromMembers`, the one the moderator path uses,
  // and the people it leaves out are worth seeing in the dry run. LIMIT applies after it, so a batch
  // is always that many people who can be moved, never the same skipped ones again.
  const [hidden, movable] = partition(candidates, dietHiddenFromMembers)
  const members = LIMIT === undefined ? movable : movable.slice(0, LIMIT)

  debug(
    `${hidden.length} vegans skipped: they keep their diet from other members, so they must join themselves`,
  )
  if (hidden.length) {
    debug(
      hidden
        .slice(0, 20)
        .map((m) => `${m.name} (@${m.username})`)
        .join(', '),
    )
  }

  debug(`${members.length} vegans to move into the Vegan space`)
  debug(
    `Each gets: a notice in the app, ${PUSH ? 'a push' : 'no push'}, ${EMAIL ? 'an email' : 'no email'}`,
  )
  debug(
    members
      .slice(0, 20)
      .map((m) => `${m.name} (@${m.username})`)
      .join(', '),
  )

  if (!APPLY) {
    debug('[dry run] nothing changed. Re-run with APPLY=1 to move them and send the notices.')
    return
  }

  // Before the first member is moved: a push that fails is not sent again by a second run.
  if (PUSH) assertFirebaseAdmin()

  let moved = 0
  for (const member of members) {
    try {
      await addMemberAsModerator(pg, {
        userId: member.user_id,
        space: 'vegan',
        paths: [],
        notify: true,
        channels: {email: EMAIL, push: PUSH},
      })
      moved++
    } catch (error) {
      debug(`Failed for @${member.username}`, error)
    }
  }
  debug(`Moved ${moved} of ${members.length}`)
})
