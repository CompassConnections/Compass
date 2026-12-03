// Send the "You're in the new Impact space" email, and only the email, to the 45 members moved by
// 2026-12-03-move-picked-members-to-impact-space.ts. That run moved them and sent the notice in the
// app and the push, but every email was skipped: run locally, `sendEmail` sends nothing unless
// SEND_EMAIL_LOCALLY=true.
//
// Run with:
//   cd backend/scripts && ENVIRONMENT=PROD npx tsx 2026-12-03-email-picked-members-impact-space.ts                                    # dry run
//   cd backend/scripts && ENVIRONMENT=PROD SEND_EMAIL_LOCALLY=true APPLY=1 npx tsx 2026-12-03-email-picked-members-impact-space.ts    # for real
//   ... EXCLUDE=some_username,another ...                                                                                            # leave these out
//
// Who: each username below who is in the Impact space with source `moved` and holds the notice of
// that move (`space-added-impact-<id>`), so a member who left in the meantime gets no email. The
// paths in the email are the ones stored on the membership, so a member who changed them since sees
// their own.
//
// It sends nothing else: no notice, no push, no change to the database. Not safe to run twice:
// nothing records that an email went out, so a second run sends it again.
//
// It stops before sending anything when the email would be skipped (run locally without
// SEND_EMAIL_LOCALLY=true, or no RESEND_KEY), so a run cannot pass with no email sent.

import {IS_LOCAL} from 'common/hosting/constants'
import {debug} from 'common/logger'
import {ImpactPath} from 'common/spaces'
import {sendSpaceAddedEmail} from 'email/functions/helpers'
import {getPrivateUser, getUser} from 'shared/utils'

import {runScript} from './run-script'

const APPLY = process.env.APPLY === '1'
const EXCLUDE = (process.env.EXCLUDE ?? '')
  .split(',')
  .map((username) => username.trim().replace(/^@/, '').toLowerCase())
  .filter(Boolean)

// The same 45 as in 2026-12-03-move-picked-members-to-impact-space.ts.
const USERNAMES = [
  'jules',
  'LindaPetrini',
  'SamuelN',
  'samueldashadrach',
  'setgree',
  'evelyn',
  'stephanief',
  'stm311',
  'GScottGraham',
  'Kama',
  'LainaGreen',
  'Kay',
  'DaveGreen',
  'SeanPrive',
  'RyanWelby',
  'Bumblebee',
  'ToddRobertAnderson',
  'erlik',
  'serenelotus75',
  'PomonaFlowers',
  'RiverBellamy',
  'james73',
  'DivijChawla',
  'Celene',
  'AnnaWang',
  'johannes',
  'mrbean',
  'DaraHarmon',
  'Synergy',
  'SameedSiddiqui',
  'jeffcookio',
  'Emily',
  'FelixdeRosen',
  'corinna',
  'heartborne',
  'Keenvisionary',
  'Ashishkumar',
  'Dewan',
  'VIPER',
  'Shray',
  'merveillekubushishi',
  'LizJ',
  'kyledoherty',
  'Ideatician',
  'gracefields',
]

type Row = {user_id: string; name: string; username: string; paths: ImpactPath[]}

runScript(async ({pg}) => {
  const usernames = USERNAMES.map((username) => username.toLowerCase()).filter(
    (username) => !EXCLUDE.includes(username),
  )
  const members = await pg.manyOrNone<Row>(
    `select u.id as user_id, u.name, u.username, sm.paths
     from users u
     join space_members sm on sm.user_id = u.id and sm.space = 'impact'
     where lower(u.username) in ($(usernames:csv))
       and sm.source = 'moved'
       and sm.removed_until is null
       and exists (select 1 from user_notifications n
                   where n.user_id = u.id
                     and n.notification_id = 'space-added-impact-' || u.id)
     order by u.username`,
    {usernames},
  )

  const found = new Set(members.map((m) => m.username.toLowerCase()))
  const missing = usernames.filter((username) => !found.has(username))
  if (missing.length) {
    debug(`Not in the space as moved, or without the notice (no email): ${missing.join(', ')}`)
  }
  if (EXCLUDE.length) debug(`Left out by EXCLUDE: ${EXCLUDE.join(', ')}`)

  debug(`${members.length} members to email:`)
  for (const m of members)
    debug(`  ${m.name} (@${m.username}): ${m.paths.join(', ') || 'no paths'}`)

  if (!APPLY) {
    debug('[dry run] nothing sent. Re-run with SEND_EMAIL_LOCALLY=true APPLY=1 to send the emails.')
    return
  }

  // The checks `sendEmail` makes before it silently skips: stop here instead.
  if (IS_LOCAL && process.env.SEND_EMAIL_LOCALLY !== 'true') {
    throw new Error('Run locally, emails are skipped unless SEND_EMAIL_LOCALLY=true. Nothing sent.')
  }
  if (!process.env.RESEND_KEY) throw new Error('No RESEND_KEY in .env. Nothing sent.')

  let sent = 0
  for (const m of members) {
    try {
      const [user, privateUser] = await Promise.all([getUser(m.user_id), getPrivateUser(m.user_id)])
      if (!user || !privateUser) {
        debug(`  skip @${m.username}: no user or private user`)
        continue
      }
      if (!privateUser.email) {
        debug(`  skip @${m.username}: no email address`)
        continue
      }
      const result = await sendSpaceAddedEmail(user, privateUser, 'impact', m.paths)
      if (result) {
        sent++
        debug(`  sent to @${m.username}`)
      } else {
        debug(`  not sent to @${m.username} (see the log above)`)
      }
    } catch (error) {
      debug(`Failed for @${m.username}`, error)
    }
  }
  debug(`Sent ${sent} of ${members.length}`)
})
