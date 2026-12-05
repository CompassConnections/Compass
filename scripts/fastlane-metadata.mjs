#!/usr/bin/env node
// Writes the Android listing as Fastlane metadata, fastlane/metadata/android/<locale>/, which is where
// IzzyOnDroid and F-Droid read an app's title, descriptions and release notes from the repository
// (docs/apk-distribution.md, "IzzyOnDroid").
//
// The text is not written here. It is copied from the listing the two stores already use, so that the
// three cannot drift: English from the fenced blocks of docs/app-store-listing.md, French and German
// from docs/app-store-listing.<locale>.json. Change the listing there, then run this again:
//
//   node scripts/fastlane-metadata.mjs            # the title and the two descriptions, per locale
//   node scripts/fastlane-metadata.mjs --check    # exit 1 when the text files differ from the listing
//   node scripts/fastlane-metadata.mjs --notes    # also the release notes of the version on disk
//   node scripts/fastlane-metadata.mjs --notes 2.1.0 214    # or of a given version and versionCode
//
// Text only. The icon, the feature graphic and the screenshots that Fastlane would hold under
// <locale>/images/ are not written: images stay out of this repository (they are in the
// CompassConnections/assets repository, assets/store/play/).
//
// Release notes are changelogs/<versionCode>.txt, one per released build, and come from the store
// notes block that ends the version's CHANGELOG.md entry (<en-US>, <fr-FR>). The readers show the file
// whose name is the versionCode of the APK, so `--notes` belongs in the release commit, after the
// entry is written and the final `yarn bump:build` is done.

import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'fastlane/metadata/android')
const check = process.argv.includes('--check')

// Play's limits, which F-Droid and IzzyOnDroid share for the short description and exceed for the rest.
const LIMITS = {title: 30, short_description: 80, full_description: 4000}

/** The fenced block that follows the heading starting with `## <name>` in the listing doc. */
const blockAfter = (markdown, name) => {
  const heading = markdown.indexOf(`\n## ${name}`)
  if (heading < 0) throw new Error(`No "## ${name}" heading in docs/app-store-listing.md`)
  const open = markdown.indexOf('\n```\n', heading)
  const close = markdown.indexOf('\n```', open + 5)
  if (open < 0 || close < 0) throw new Error(`No fenced block under "## ${name}"`)
  return markdown.slice(open + 5, close).trim()
}

const listingDoc = readFileSync(join(root, 'docs/app-store-listing.md'), 'utf8')
const listings = {
  'en-US': {
    title: blockAfter(listingDoc, 'Title'),
    short_description: blockAfter(listingDoc, 'Short description'),
    full_description: blockAfter(listingDoc, 'Full description'),
  },
}
for (const locale of ['fr-FR', 'de-DE']) {
  const listing = JSON.parse(
    readFileSync(join(root, `docs/app-store-listing.${locale}.json`), 'utf8'),
  )
  listings[locale] = {
    title: listing.title,
    short_description: listing.shortDescription,
    full_description: listing.fullDescription.trim(),
  }
}

const problems = []
for (const [locale, fields] of Object.entries(listings)) {
  for (const [field, text] of Object.entries(fields)) {
    const length = [...text].length
    if (length > LIMITS[field]) {
      problems.push(
        `${locale} ${field} is ${length} characters, over the limit of ${LIMITS[field]}`,
      )
    }
    const file = join(out, locale, `${field}.txt`)
    const wanted = text + '\n'
    if (check) {
      const current = existsSync(file) ? readFileSync(file, 'utf8') : null
      if (current !== wanted) problems.push(`${locale}/${field}.txt differs from the listing`)
      continue
    }
    mkdirSync(dirname(file), {recursive: true})
    writeFileSync(file, wanted)
  }
}

const notesAt = process.argv.indexOf('--notes')
if (notesAt >= 0 && !check) {
  const given = process.argv.slice(notesAt + 1).filter((arg) => !arg.startsWith('--'))
  const version = given[0] ?? JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
  const versionCode =
    given[1] ??
    /versionCode (\d+)/.exec(readFileSync(join(root, 'android/app/build.gradle'), 'utf8'))?.[1]
  const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
  const start = changelog.indexOf(`\n## ${version} `)
  if (start < 0 || !versionCode) {
    problems.push(
      `No "## ${version}" entry in CHANGELOG.md, or no versionCode: release notes not written`,
    )
  } else {
    const next = changelog.indexOf('\n## ', start + 1)
    const entry = changelog.slice(start, next < 0 ? undefined : next)
    for (const locale of ['en-US', 'fr-FR']) {
      const notes = new RegExp(`<${locale}>\\n([\\s\\S]*?)\\n</${locale}>`).exec(entry)?.[1]
      if (!notes) {
        problems.push(`The ${version} entry has no <${locale}> store notes`)
        continue
      }
      if ([...notes].length > 500)
        problems.push(`${locale} notes of ${version} are over 500 characters`)
      const file = join(out, locale, 'changelogs', `${versionCode}.txt`)
      mkdirSync(dirname(file), {recursive: true})
      writeFileSync(file, notes + '\n')
    }
  }
}

if (problems.length > 0) {
  process.stderr.write(problems.join('\n') + '\n')
  process.exit(1)
}
process.stdout.write(check ? 'Fastlane text matches the listing.\n' : `Wrote ${out}\n`)
