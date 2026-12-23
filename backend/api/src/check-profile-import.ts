import {readOnlineProfile} from 'api/llm-extract-profile'
import {sendDiscordMessage} from 'common/discord/core'
import {parseJsonContentToText} from 'common/util/parse'
import {sleep} from 'common/util/time'
import {log} from 'shared/monitoring/log'

// The daily check of the link import (docs/profile-import.md).
//
// Reading a link depends on other people's sites, by routes none of them promised to keep: Google's
// export of a document, Notion's page API, Firefly's and Setup Sheet's own. When one of them changes,
// or starts refusing the browser we say we are, no error tells us: the first to find out is a person
// in the middle of signing up, and what they get can look like a result (a notice, a menu, an empty
// form). So each route is read once a day here, from a page we own, and a known sentence is looked
// for in what comes back. No model is called: the fetch and the parse are the whole check.

export type ImportCheck = {
  /** What a failure is called in the message: the route, not the page. */
  name: string
  /** A public page of ours, by the link a member would paste. */
  url: string
  /** Words that page holds. Compared without case or spacing. */
  expected: string
}

/** The one sentence of the two fixture pages Martin made for this (2026-12-23). */
const FIXTURE_SENTENCE = 'This is a fixture page to ensure auto-fill from URL works.'
const FIXTURE_GOOGLE_DOC =
  'https://docs.google.com/document/d/1_iZF4sID4r7GKuKiX_8gXz9c_b6xgv9xLAaL8WQ4xfo'

/**
 * One page per route the importer takes. Each must be ours: the check reads it every day, and it
 * fails the day its owner edits the sentence. To add one, see "Adding a page to the check" in
 * docs/profile-import.md.
 */
export const PROFILE_IMPORT_CHECKS: ImportCheck[] = [
  // The plain route: fetch the page, read its HTML.
  {name: 'web page', url: 'https://www.compassmeet.com/about', expected: 'Compass'},
  // A page whose text is in its Next.js data: Martin's own profile. His name and not a line of his
  // bio, which is his to rewrite without the check failing.
  {name: 'Compass profile', url: 'https://www.compassmeet.com/Martin', expected: 'Martin'},
  // Google's export of a document, by the link the Share button gives and by the one that was read
  // as the editor's page until 2026-12-23.
  {
    name: 'Google Doc, /edit link',
    url: `${FIXTURE_GOOGLE_DOC}/edit?usp=sharing`,
    expected: FIXTURE_SENTENCE,
  },
  {name: 'Google Doc, /view link', url: `${FIXTURE_GOOGLE_DOC}/view`, expected: FIXTURE_SENTENCE},
  // Notion's page API.
  {
    name: 'Notion page',
    url: 'https://app.notion.com/p/Fixture-Compass-43fef9a32f80800caee7e1d9403da674',
    expected: FIXTURE_SENTENCE,
  },
  // Not listed: Firefly and Setup Sheet. A page here is read every day, with nobody asking, and those
  // two routes are read only when the profile's owner hands us the link (see `fetchFireflyProfile`
  // and `fetchSetupSheetRecord`). They need a profile of ours on each site before they can be added.
]

export type ImportCheckFailure = {name: string; url: string; problem: string}

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim().toLowerCase()

/** What is wrong with what the page came back as, or null. */
async function problemWith(check: ImportCheck): Promise<string | null> {
  try {
    const {content, notices} = await readOnlineProfile(check.url, {reportNotices: false})
    // Taken out of the page, so the import still works today. It is the warning that it will not:
    // the site has started telling our reader something.
    if (notices.length) return `the page carried a notice (${notices.join(', ')})`
    if (!normalize(parseJsonContentToText(content)).includes(normalize(check.expected))) {
      return `"${check.expected}" is not in what was read`
    }
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

/** A site that was down for a moment is not news: only what fails twice is reported. */
const RETRY_AFTER_MS = 3000

async function runCheck(check: ImportCheck): Promise<ImportCheckFailure | null> {
  let problem = await problemWith(check)
  if (problem) {
    await sleep(RETRY_AFTER_MS)
    problem = await problemWith(check)
  }
  return problem ? {name: check.name, url: check.url, problem} : null
}

export async function checkProfileImport(checks: ImportCheck[] = PROFILE_IMPORT_CHECKS) {
  const results = await Promise.all(checks.map(runCheck))
  const failures = results.filter((failure): failure is ImportCheckFailure => !!failure)

  if (failures.length) {
    log.error('Profile import check failed', {failures})
    await sendDiscordMessage(
      'The daily check of the profile import failed (docs/profile-import.md):\n' +
        failures.map((f) => `- ${f.name} (<${f.url}>): ${f.problem}`).join('\n'),
      'health',
    )
  }

  return {checked: checks.length, failures}
}
