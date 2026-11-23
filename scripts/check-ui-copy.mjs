#!/usr/bin/env node
// Checks the copy rules of docs/ui-guidelines.md (section 5 and the "looks AI-generated" list) that are
// plain string matches, on the lines a change adds. No agent needed for these: a grep is exact and free.
//
//   node scripts/check-ui-copy.mjs            lines added since HEAD (staged, unstaged and untracked)
//   node scripts/check-ui-copy.mjs --staged   lines staged for commit
//   node scripts/check-ui-copy.mjs main       lines added since `main`
//
// Looks only at user-facing text: the English fallback of `t('key', 'fallback')` calls in web/ and
// backend/email/, the values of common/messages/*.json, and web/public/md/**/*.md. Code comments are
// not copy and are left alone.
//
// Exits 1 on an error (em dash, arrow, emoji), 0 otherwise. Warnings (title case, filler words) are
// printed for a human to judge: a proper noun is title case too.

import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync} from 'node:fs'

const arg = process.argv[2]
const git = (...args) => execFileSync('git', args, {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024})

const isCopyFile = (f) =>
  /^(web|backend\/email)\/.*\.tsx?$/.test(f) ||
  /^common\/messages\/.*\.json$/.test(f) ||
  /^web\/public\/md\/.*\.md$/.test(f)

// file -> Set of added line numbers
const added = new Map()
const diffArgs = arg === '--staged' ? ['--cached'] : [arg ?? 'HEAD']
let file = null
for (const line of git('diff', '-U0', '--no-color', ...diffArgs).split('\n')) {
  if (line.startsWith('+++ ')) {
    file = line.startsWith('+++ b/') ? line.slice(6) : null
    continue
  }
  const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line)
  if (hunk && file && isCopyFile(file)) {
    const start = Number(hunk[1])
    const count = hunk[2] === undefined ? 1 : Number(hunk[2])
    if (!added.has(file)) added.set(file, new Set())
    for (let i = 0; i < count; i++) added.get(file).add(start + i)
  }
}
if (!arg) {
  // Untracked files are all "added".
  for (const f of git('ls-files', '--others', '--exclude-standard').split('\n')) {
    if (f && isCopyFile(f)) added.set(f, null)
  }
}

const FILLER = [
  'seamless',
  'seamlessly',
  'empower',
  'unlock',
  'elevate',
  'effortless',
  'effortlessly',
]
const EMOJI = /\p{Extended_Pictographic}/u
// Symbols that are pictographic by Unicode but are ordinary typography here.
const NOT_EMOJI = /[©®™↔↕]/g

/** The user-facing strings of a file, each with the line it starts on. */
function copyStrings(path, text) {
  const lineOf = (index) => text.slice(0, index).split('\n').length
  const out = []
  if (path.endsWith('.json')) {
    for (const m of text.matchAll(/^\s*"[^"]+":\s*"((?:[^"\\]|\\.)*)",?\s*$/gm)) {
      out.push({line: lineOf(m.index), text: m[1]})
    }
  } else if (path.endsWith('.md')) {
    text.split('\n').forEach((t, i) => out.push({line: i + 1, text: t}))
  } else {
    // t('some.key', 'English fallback') with the fallback in any quote style, possibly on its own line.
    const re = /\bt\(\s*(['"`])[\w.\-]+\1\s*,\s*(['"`])((?:\\.|(?!\2)[^\\])*)\2/g
    for (const m of text.matchAll(re)) {
      const offset = m.index + m[0].length - m[3].length - 1
      out.push({line: lineOf(offset), text: m[3]})
    }
  }
  return out
}

function check(text, isMarkdown) {
  const problems = []
  // A lone dash standing in for an empty value is allowed by the guidelines.
  if (text.includes('—') && text.trim() !== '—') problems.push(['error', 'em dash'])
  if (/→/.test(text)) problems.push(['error', 'arrow tacked onto a label'])
  if (EMOJI.test(text.replace(NOT_EMOJI, ''))) problems.push(['error', 'emoji'])
  for (const word of FILLER) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(text))
      problems.push(['warn', `filler word "${word}"`])
  }
  // Title Case: three or more words, and every word longer than three letters is capitalised. Markdown
  // headings are skipped (they are checked by eye; many are names of things).
  if (!isMarkdown) {
    const words = text.replace(/\{[^}]*\}/g, '').match(/[A-Za-zÀ-ÿ']+/g) ?? []
    const long = words.filter((w) => w.length > 3)
    if (words.length >= 3 && long.length >= 2 && long.every((w) => /^[A-Z]/.test(w))) {
      problems.push(['warn', 'title case (buttons and labels are sentence case)'])
    }
  }
  return problems
}

let errors = 0
let warnings = 0
for (const [path, lines] of added) {
  if (!existsSync(path)) continue
  const text = readFileSync(path, 'utf8')
  // The translations are French and German: only the punctuation rules apply to them.
  const translated = path.startsWith('common/messages/')
  for (const s of copyStrings(path, text)) {
    if (lines && !lines.has(s.line)) continue
    for (const [level, what] of check(s.text, path.endsWith('.md') || translated)) {
      if (translated && level === 'warn') continue
      if (level === 'error') errors++
      else warnings++
      const shown = s.text.length > 90 ? s.text.slice(0, 87) + '...' : s.text
      process.stdout.write(
        `${level === 'error' ? 'ERROR' : 'warn '}  ${path}:${s.line}  ${what}\n       ${shown}\n`,
      )
    }
  }
}

process.stdout.write(
  `\n${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'} in ${added.size} changed copy file${added.size === 1 ? '' : 's'}.\n`,
)
process.exit(errors ? 1 : 0)
