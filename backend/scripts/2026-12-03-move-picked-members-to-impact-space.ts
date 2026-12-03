// Move members picked by hand into the Impact space, with the paths Martin picked for each
// (docs/spaces.md §10). They come from a screening of every profile not in the space on 2026-12-03,
// against the paths of §5.1. A first run moved 45 whose profile showed a path; the list now holds
// the 13 weak candidates Martin picked after, with no paths.
//
// Run with:
//   cd backend/scripts && ENVIRONMENT=PROD npx tsx 2026-12-03-move-picked-members-to-impact-space.ts                                    # dry run
//   cd backend/scripts && ENVIRONMENT=PROD SEND_EMAIL_LOCALLY=true APPLY=1 npx tsx 2026-12-03-move-picked-members-to-impact-space.ts    # for real
//   ... EXCLUDE=some_username,another APPLY=1 ...                                                             # leave these out
//   ... EMAIL=0 APPLY=1 ...                                                                                   # without the email
//   ... PUSH=0 APPLY=1 ...                                                                                    # without the push
//
// What each one gets: the membership with source `moved` and the paths below, one notice in the
// app, the email from Martin that /admin/spaces sends, and one push to their browsers and phones
// (none for a member who turned pushes off, or has no device registered). Unlike the two earlier
// move scripts, the email is on by default: these are few and picked one by one, as from the admin
// page. "Who can find me" is not touched.
//
// Skipped, and listed in the dry run: a username that matches no one, a profile paused or banned,
// a member who has a row in `space_members` for the space (in it, or removed by a moderator), and
// a member who already received the notice once (moved, then left). So it is safe to run again.
//
// Defaults to a dry run, and deliberately so: a push or an email cannot be unsent.
//
// This writes to `space_members` and `user_notifications` only. It does not update `profiles`, so no
// member's `last_modification_time` moves.

import {addMemberAsModerator} from 'api/helpers/spaces'
import {IS_LOCAL} from 'common/hosting/constants'
import {debug} from 'common/logger'
import {ImpactPath} from 'common/spaces'

import {assertFirebaseAdmin, runScript} from './run-script'

const APPLY = process.env.APPLY === '1'
const EMAIL = process.env.EMAIL !== '0'
const PUSH = process.env.PUSH !== '0'
const EXCLUDE = (process.env.EXCLUDE ?? '')
  .split(',')
  .map((username) => username.trim().replace(/^@/, '').toLowerCase())
  .filter(Boolean)

// Username, then the paths, each from what the profile shows.
const PICKED: [string, ImpactPath[]][] = [
  // The first run moved 45 others (strong and likely paths); they were then listed here and are
  // done. These 13 are weak candidates (martin/impact-space-weak-candidates.md). No paths: the
  // profile shows a signal but no path, so they pick their own, and the notice is the one written
  // for that case.
  ['nate', []], // Environmentalist, end factory farming, AI safety and animal welfare
  ['shayon', []], // AI alignment, "ending suffering for real"
  ['DawnDrescher', []], // "Excited about reducing suffering"
  ['Andrew', []], // "Making the world a better/happier place should be the primary motivation"
  ['hasan', []], // "Really passionate about reducing suffering"; animal welfare
  ['jennyappleseed', []], // Author, coach, therapist-in-progress; volunteering
  // Profile empty or near-empty, matched on a name known in EA and AI safety circles.
  ['RichardNgo', []],
  ['WilliamKiely', []],
  ['DustinCrummett', []],
  ['IhorKendiukhov', []],
  ['DavideZagami', []],
  ['gwillen', []],
  ['albertsgarde', []],
]

type Row = {
  user_id: string
  name: string
  username: string
  disabled: boolean | null
  is_banned_from_posting: boolean
  has_row: boolean
  was_told: boolean
}

runScript(async ({pg}) => {
  const usernames = PICKED.map(([username]) => username.toLowerCase())
  const rows = await pg.manyOrNone<Row>(
    `select u.id as user_id, u.name, u.username, p.disabled, u.is_banned_from_posting,
            exists (select 1 from space_members sm
                    where sm.user_id = u.id and sm.space = 'impact') as has_row,
            exists (select 1 from user_notifications n
                    where n.user_id = u.id
                      and n.notification_id = 'space-added-impact-' || u.id) as was_told
     from users u
     left join profiles p on p.user_id = u.id
     where lower(u.username) in ($(usernames:csv))`,
    {usernames},
  )
  const byUsername = new Map(rows.map((r) => [r.username.toLowerCase(), r]))

  const unknownExcluded = EXCLUDE.filter((username) => !usernames.includes(username))
  if (unknownExcluded.length) {
    debug(`In EXCLUDE but not on the list (check the spelling): ${unknownExcluded.join(', ')}`)
  }

  const members: {row: Row; paths: ImpactPath[]}[] = []
  for (const [username, paths] of PICKED) {
    const row = byUsername.get(username.toLowerCase())
    const skip = !row
      ? 'no such username'
      : EXCLUDE.includes(username.toLowerCase())
        ? 'in EXCLUDE'
        : row.disabled
          ? 'profile paused'
          : row.is_banned_from_posting
            ? 'banned'
            : row.has_row
              ? 'already has a row in the space (member, or removed)'
              : row.was_told
                ? 'was told once already, then left'
                : undefined
    if (skip) {
      debug(`  skip @${username}: ${skip}`)
      continue
    }
    members.push({row: row!, paths})
  }

  debug(`${members.length} of ${PICKED.length} members to move into the Impact space:`)
  for (const {row, paths} of members) {
    debug(`  ${row.name} (@${row.username}): ${paths.join(', ')}`)
  }
  debug(
    `Each gets: a notice in the app, ${PUSH ? 'a push' : 'no push'}, ${EMAIL ? 'an email' : 'no email'}`,
  )

  if (!APPLY) {
    debug('[dry run] nothing changed. Re-run with APPLY=1 to move them and send the notices.')
    return
  }

  // Before the first member is moved: a push that fails is not sent again by a second run.
  if (PUSH) assertFirebaseAdmin()
  // The same for the email: run locally, `sendEmail` skips it unless SEND_EMAIL_LOCALLY=true, with
  // only a warning, which is how the first run sent none.
  if (EMAIL && IS_LOCAL && process.env.SEND_EMAIL_LOCALLY !== 'true') {
    throw new Error('Run locally, emails are skipped unless SEND_EMAIL_LOCALLY=true. Nobody moved.')
  }
  if (EMAIL && !process.env.RESEND_KEY) throw new Error('No RESEND_KEY in .env. Nobody moved.')

  let moved = 0
  for (const {row, paths} of members) {
    try {
      await addMemberAsModerator(pg, {
        userId: row.user_id,
        space: 'impact',
        paths,
        notify: true,
        channels: {email: EMAIL, push: PUSH},
      })
      moved++
      debug(`  moved @${row.username}`)
    } catch (error) {
      debug(`Failed for @${row.username}`, error)
    }
  }
  debug(`Moved ${moved} of ${members.length}`)
})
