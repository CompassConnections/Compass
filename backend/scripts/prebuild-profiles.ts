// Builds a draft profile from the public date-me docs in a CSV, finds the members
// who fit it best, and writes what their message needs (links, date, names) to drafts.json next to the
// CSV. It sends nothing: martin/outreach/scripts/send-dateme-emails.py does, from that file.
// docs/prebuilt-profiles.md has the rules it keeps and the steps around it.
//
// Run with (the human runs this: it writes to the database and to the storage bucket):
//   cd backend/scripts && ENVIRONMENT=PROD npx tsx prebuild-profiles.ts ../../martin/outreach/cold_emails/dateme/candidates.csv
//
// Columns it reads: id, approved, compass_username, contact_via, the column contact_via names (email,
// signal, instagram…), first_name, doc_url and sent. Only the rows with "yes" in approved are built.
// For a page the import cannot read, put its text in texts/<id>.txt next to the CSV.
// A doc that is a PDF shared on Google Drive is read by pdf-doc.ts, which needs the poppler tools.
//
// Options (env vars):
//   APPLY=1        build the drafts. Without it, only says who would get one and who is skipped.
//   LIMIT=20       how many drafts to build at most (default 20)
//   REBUILD=57,64  read the docs of these rows (their "id") again and put the result in the draft
//                  each already has, for a doc that was read badly. Nothing else is built in that
//                  run. The link and the day of deletion stay, so drafts.json keeps them; only the
//                  members named can change. Not for a row whose message was sent.
//
// The link to a draft exists only in drafts.json: the database keeps a hash of its token. Send the
// messages the day they are built. They name the day the draft is deleted, and the members in them are
// those who could be named at that moment.

import {assertProfileUrlIsFetchable, extractProfile} from 'api/llm-extract-profile'
import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {debug} from 'common/logger'
import {PREBUILT_PROFILE_MATCHES} from 'common/prebuilt-profiles'
import {textToJSONContent} from 'common/util/parse'
import {randomUUID} from 'crypto'
import {parse as parseEnv} from 'dotenv'
import {existsSync, readFileSync, renameSync, writeFileSync} from 'fs'
import {dirname, join} from 'path'
import {DraftMatch, findMatchesForDraft} from 'shared/compatibility/compute-scores'
import {
  deletePrebuiltProfile,
  getPrebuiltProfile,
  newPrebuiltToken,
  optionIdsToNames,
  prebuiltContactProblem,
  prebuiltImageFolder,
  prebuiltProfileUrl,
  replacePrebuiltProfileContent,
  savePrebuiltProfile,
} from 'shared/prebuilt-profiles'
import {getOptionsIdsToLabels} from 'shared/supabase/options'

import {googleDriveFileId, readDrivePdf} from './pdf-doc'
import {assertFirebaseAdmin, runScript} from './run-script'

const CSV_FILE = process.argv[2]
const APPLY = process.env.APPLY === '1'
const LIMIT = Number(process.env.LIMIT ?? 20)
const REBUILD = (process.env.REBUILD ?? '').split(',').flatMap((id) => id.trim() || [])
/** A Google Doc is exported with its photos inside: some run to 20 MB. */
const MAX_PAGE_BYTES = 40 * 1024 ** 2
/** And such a doc takes a minute or more to download on a home connection. */
const PAGE_TIMEOUT_MS = 5 * 60_000

type Row = Record<string, string>

/** What the sender fills the template with. */
type Draft = {
  contact: string
  draft_url: string
  delete_url: string
  built_at: string
  expires_at: string
  matches: {name: string; url: string; members_only: boolean}[]
}

/** The rows of a CSV, quoted cells included, keyed by the header. */
const parseCsv = (text: string): Row[] => {
  const table: string[][] = [[]]
  // A cell is quoted, with "" for a quote inside it, or runs to the next comma or line end.
  for (const [, quoted, bare, end] of text.matchAll(
    /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g,
  )) {
    table[table.length - 1].push(quoted?.replaceAll('""', '"') ?? bare)
    if (end !== ',') table.push([])
  }
  const [header, ...rows] = table.filter((cells) => cells.some((cell) => cell.trim()))
  return rows.map((cells) => Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? '').trim()])))
}

/**
 * The Gemini key usually lives in `.env.local` (scripts/run_local.sh reads it first), which `runScript`
 * does not load. Only that key is taken from it: the rest of the file is meant for a local server.
 */
const loadGeminiKey = () => {
  const file = join(__dirname, '../../.env.local')
  if (!process.env.GEMINI_API_KEY && existsSync(file)) {
    process.env.GEMINI_API_KEY = parseEnv(readFileSync(file)).GEMINI_API_KEY ?? ''
  }
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Set GEMINI_API_KEY in .env.local or .env: without it no doc can be read.')
  }
}

const contactOf = (row: Row) => {
  const value = row[row.contact_via]
  if (!value) return ''
  return row.contact_via === 'email' ? value : `${row.contact_via}:${value}`
}

/** The members named in the message: the display name and the address of the page, which is all a
 * signed-out visitor gets of a members-only profile. No score, no reason, no photo, for anyone. */
const namedMatches = (matches: DraftMatch[]): Draft['matches'] =>
  matches.map((m) => ({
    name: m.name,
    url: `${DEPLOYED_WEB_URL}/${m.username}`,
    members_only: m.membersOnly,
  }))

/** The profile read from a row's doc, with its photos copied into `imageFolder`. */
async function readProfile(row: Row, imageFolder: string) {
  const textFile = join(dirname(CSV_FILE), 'texts', `${row.id}.txt`)
  const content = existsSync(textFile) ? readFileSync(textFile, 'utf8') : undefined
  const driveFile = googleDriveFileId(row.doc_url)
  if (!content && !driveFile) assertProfileUrlIsFetchable(row.doc_url)
  const extracted = await extractProfile(
    imageFolder,
    content
      ? {content}
      : driveFile
        ? // The page Drive shows for a file holds a preview picture and no text.
          {
            bio: await readDrivePdf(driveFile, {
              maxBytes: MAX_PAGE_BYTES,
              timeoutMs: PAGE_TIMEOUT_MS,
            }),
          }
        : {url: row.doc_url, maxPageBytes: MAX_PAGE_BYTES, pageTimeoutMs: PAGE_TIMEOUT_MS},
  )
  if (content) extracted.bio = textToJSONContent(content)
  if (typeof extracted.age === 'number' && extracted.age < 18) {
    throw new Error('the doc gives an age under 18')
  }
  return optionIdsToNames(extracted, await getOptionsIdsToLabels())
}

runScript(async ({pg}) => {
  if (!CSV_FILE) throw new Error('Usage: prebuild-profiles.ts <candidates.csv>')
  const people = parseCsv(readFileSync(CSV_FILE, 'utf8').replace(/^\uFEFF/, ''))
  const approved = people.filter((row) => row.approved.toLowerCase() === 'yes' && !row.sent)
  debug(`${people.length} rows, ${approved.length} approved and not sent`)

  const draftsFile = join(dirname(CSV_FILE), 'drafts.json')
  const drafts: Record<string, Draft> = existsSync(draftsFile)
    ? JSON.parse(readFileSync(draftsFile, 'utf8'))
    : {}
  // Without Firebase the photos would silently keep pointing at the page they came from.
  if (APPLY) assertFirebaseAdmin()
  // In a dry run too, so that it says what the real one would stop on.
  loadGeminiKey()

  const saveDrafts = () => {
    // After each one, and moved in place: the links of a draft cannot be written a second time.
    writeFileSync(draftsFile + '.tmp', JSON.stringify(drafts, null, 2), {mode: 0o600})
    renameSync(draftsFile + '.tmp', draftsFile)
  }

  if (REBUILD.length) {
    let rebuilt = 0
    for (const id of REBUILD) {
      const row = approved.find((r) => r.id === id)
      const draft = drafts[id]
      const who = row ? `${row.id} ${row.name} (${contactOf(row)})` : `row ${id}`
      try {
        if (!row) throw new Error('no such row among those approved and not sent')
        if (!draft) throw new Error('no draft in drafts.json, so nothing to rebuild')
        if (draft.contact !== contactOf(row)) throw new Error(`its draft is for ${draft.contact}`)
        // The token is nowhere but in the link.
        const saved = await getPrebuiltProfile(pg, draft.draft_url.split('#draft=')[1] ?? '')
        if (!saved) throw new Error('its draft is deleted, expired or claimed')
        if (saved.claimed_by) throw new Error('its author has opened the draft to sign up')
        if (!APPLY) {
          debug(`would rebuild ${who} from ${row.doc_url}`)
          rebuilt++
          continue
        }
        const profile = await readProfile(row, prebuiltImageFolder(saved.id))
        const matches = await findMatchesForDraft(profile, PREBUILT_PROFILE_MATCHES, pg)
        await replacePrebuiltProfileContent(pg, saved.id, {profile, matches})
        drafts[id] = {...draft, built_at: new Date().toISOString(), matches: namedMatches(matches)}
        saveDrafts()
        rebuilt++
        debug(
          `rebuilt ${who}: ${matches.length} matches, photo: ${profile.pinned_url ? 'yes' : 'no'}`,
        )
      } catch (error) {
        // The draft stays as it was. Photos copied before the failure go when it is deleted.
        debug(`failed ${who}: ${error}`)
      }
    }
    debug(`${APPLY ? 'Rebuilt' : 'Would rebuild'} ${rebuilt} of ${REBUILD.length}`)
    return
  }

  let built = 0
  for (const row of approved) {
    if (built >= LIMIT) {
      debug(`Stopping at ${LIMIT} drafts (LIMIT)`)
      break
    }
    const contact = contactOf(row)
    const who = `${row.id} ${row.name} (${contact})`

    const problem = row.compass_username ? 'member' : await prebuiltContactProblem(pg, contact)
    if (problem) {
      debug(`skip ${who}: ${problem}${drafts[row.id] ? ', its draft is in drafts.json' : ''}`)
      continue
    }
    if (!APPLY) {
      debug(`would build ${who} from ${row.doc_url}`)
      built++
      continue
    }

    const id = randomUUID()
    try {
      const profile = await readProfile(row, prebuiltImageFolder(id))
      const matches = await findMatchesForDraft(profile, PREBUILT_PROFILE_MATCHES, pg)
      const token = newPrebuiltToken()
      const {expiresAt} = await savePrebuiltProfile(pg, {
        id,
        token,
        contact,
        firstName: row.first_name,
        sourceUrl: row.doc_url,
        profile,
        matches,
      })
      drafts[row.id] = {
        contact,
        draft_url: prebuiltProfileUrl('draft', token),
        delete_url: prebuiltProfileUrl('delete', token),
        built_at: new Date().toISOString(),
        expires_at: expiresAt.toISOString(),
        matches: namedMatches(matches),
      }
      saveDrafts()
      built++
      debug(`built ${who}: ${matches.length} matches, photo: ${profile.pinned_url ? 'yes' : 'no'}`)
    } catch (error) {
      debug(`failed ${who}: ${error}`)
      // The photos are copied before the row is saved, so a failure can leave some behind.
      await deletePrebuiltProfile(pg, id)
    }
  }
  debug(`${APPLY ? 'Built' : 'Would build'} ${built} of ${approved.length}`)
})
