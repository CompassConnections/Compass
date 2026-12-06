// Copy the sign-in email of every member who changed it into `private_users`.
//
// Run with:
//   cd backend/scripts && ENVIRONMENT=PROD npx tsx 2026-12-06-sync-changed-emails.ts          # dry run
//   cd backend/scripts && ENVIRONMENT=PROD APPLY=1 npx tsx 2026-12-06-sync-changed-emails.ts  # for real
//
// Why: until 2026-12-06 the settings page changed a member's address at Firebase only. The emails
// Compass sends itself (messages, search alerts, the rest) go to the copy in `private_users.data`,
// written once at sign-up, so those members kept getting them at the old address. The page now calls
// `me/sync-email` after a change; this brings the earlier changes over.
//
// Who: every Firebase login that has an email and a row in `private_users` holding another one, or
// none. Firebase is the source of truth, since it is the address they sign in with. A login with no
// account yet (an unfinished sign-up) has no row and is left alone.
//
// Defaults to a dry run: it prints the two counts and the first changes, old address then new.
// Safe to run again: a second run finds nothing left to change.
//
// This writes to `private_users.data` only. It does not update `profiles`, so no member's
// `last_modification_time` moves, and it sends nothing.

import {debug} from 'common/logger'
import * as admin from 'firebase-admin'
import {keyBy} from 'lodash'
import {updateData} from 'shared/supabase/utils'

import {runScript} from './run-script'

const APPLY = process.env.APPLY === '1'
/** Firebase's maximum page size for `listUsers`. */
const FIREBASE_PAGE_SIZE = 1000

runScript(async ({pg}) => {
  if (!admin.apps.length) {
    throw new Error(
      'Firebase is not initialised, so there is no address to copy. Set GOOGLE_APPLICATION_CREDENTIALS in .env to the key of the Firebase project of this ENVIRONMENT.',
    )
  }
  debug(`Firebase project: ${admin.app().options.projectId}`)

  const changes: {id: string; from: string | null; to: string}[] = []
  let scanned = 0

  let pageToken: string | undefined
  do {
    const page = await admin.auth().listUsers(FIREBASE_PAGE_SIZE, pageToken)
    pageToken = page.pageToken
    scanned += page.users.length
    const uids = page.users.map((u) => u.uid)
    if (uids.length === 0) continue

    const rows = await pg.manyOrNone<{id: string; email: string | null}>(
      `select id, data->>'email' as email from private_users where id = any($1)`,
      [uids],
    )
    const storedById = keyBy(rows, 'id')

    for (const fbUser of page.users) {
      const stored = storedById[fbUser.uid]
      if (!stored || !fbUser.email || stored.email === fbUser.email) continue
      changes.push({id: fbUser.uid, from: stored.email, to: fbUser.email})
    }
  } while (pageToken)

  const filled = changes.filter((c) => !c.from).length
  debug(`${scanned} Firebase logins scanned`)
  debug(
    `${changes.length - filled} members whose stored address differs from their sign-in address`,
  )
  debug(`${filled} members with no stored address, who would start receiving emails`)
  for (const c of changes.slice(0, 20)) debug(`${c.id}: ${c.from ?? '(none)'} -> ${c.to}`)

  if (!APPLY) {
    debug('[dry run] nothing changed. Re-run with APPLY=1 to write the addresses.')
    return
  }

  for (const c of changes) {
    await updateData(pg, 'private_users', 'id', {id: c.id, email: c.to})
  }
  debug(`${changes.length} addresses written`)
})
