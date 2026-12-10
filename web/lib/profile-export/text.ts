import {DetailRow, DOT_SEPARATOR} from 'web/lib/profile/profile-details'
import {SpaceSection} from 'web/lib/spaces/profile-sections'

import {galleryAnchor, ProfileExport} from './model'
import {Block, Run} from './rich-text'

/**
 * Plain text and Markdown. Plain text is for pasting anywhere; Markdown keeps the headings and lists
 * for editors that read it (Notion, Obsidian, GitHub, most note apps) and stays readable as text.
 */

/** Everything a row says, on one line: value, then the quieter lines after it. */
export function rowToText(row: DetailRow): string {
  const parts = [
    row.text,
    row.details,
    row.detailItems?.join(DOT_SEPARATOR),
    row.tags?.join(', '),
    row.note,
  ].filter((part): part is string => !!part)
  return parts.join('. ')
}

/** A space section's facts, one per line: "Applies to: Food · Clothing". */
export const spaceFactLines = (section: SpaceSection) =>
  section.facts.map((fact) => `${fact.label}: ${fact.items.join(DOT_SEPARATOR)}`)

const formatDate = (data: ProfileExport) =>
  data.exportedAt.toLocaleDateString(data.locale, {year: 'numeric', month: 'long', day: 'numeric'})

/**
 * The closing lines that lead back to the live profile. Two lines, and nothing straight after the
 * URL: a full stop there ends up inside the link when a mail or chat app turns the text into links.
 */
export function footerLines(data: ProfileExport) {
  return {
    link: `${data.labels.liveProfile}: ${data.url}`,
    date: `${data.labels.exportedOn} ${formatDate(data)}.`,
  }
}

export function footerLine(data: ProfileExport) {
  const {link, date} = footerLines(data)
  return `${link}\n${date}`
}

export function toPlainText(data: ProfileExport): string {
  const out: string[] = []
  const heading = (s: string) => out.push('', s.toUpperCase(), '')

  out.push(data.name)
  if (data.summary.length) out.push(data.summary.join(', '))
  if (data.headline) out.push('', `"${data.headline}"`)
  if (data.keywords.length) out.push(data.keywords.join(', '))

  if (data.bio) {
    heading(data.labels.about)
    out.push(data.bio.text)
  }
  for (const section of data.spaceSections) {
    heading(section.heading)
    if (section.reasons) out.push(section.reasons, '')
    if (section.words) out.push(section.words, '')
    out.push(...spaceFactLines(section))
  }

  const anchor = galleryAnchor(data)
  // Plain text has no cover picture, so every photo is listed here, the first one included.
  const gallery = () => {
    if (!data.photos.length) return
    heading(data.labels.photos)
    out.push(...data.photos)
  }
  if (anchor === null) gallery()
  for (const section of data.sections) {
    heading(section.heading)
    for (const row of section.rows) out.push(`${row.title}: ${rowToText(row)}`)
    if (section.key === anchor) gallery()
  }

  if (data.interests.length) {
    heading(data.labels.interests)
    out.push(data.interests.join(', '))
  }
  if (data.causes.length) {
    heading(data.labels.causes)
    out.push(data.causes.join(', '))
  }
  if (data.links.length || data.onlineCommunities) {
    heading(data.labels.links)
    for (const link of data.links) out.push(`${link.label}: ${link.url}`)
    if (data.onlineCommunities)
      out.push(`${data.labels.onlineCommunities}: ${data.onlineCommunities}`)
  }
  if (data.accessibilityNotes || data.healthTicks.length) {
    heading(data.labels.accessibility)
    if (data.healthTicks.length) out.push(data.healthTicks.join(DOT_SEPARATOR))
    if (data.accessibilityNotes) out.push(data.accessibilityNotes)
  }
  if (data.answers.length) {
    heading(data.labels.answers)
    for (const a of data.answers) {
      out.push(a.question, `  ${a.answer}`)
      if (a.acceptable.length) out.push(`  ${data.labels.acceptable}: ${a.acceptable.join(', ')}`)
      out.push(`  ${data.labels.importance}: ${a.importance}`)
      if (a.explanation) out.push(`  "${a.explanation}"`)
      out.push('')
    }
  }

  out.push('', '---', footerLine(data))
  return (
    out
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim() + '\n'
  )
}

/** Escapes the characters Markdown would read as syntax in text the member wrote. */
const md = (s: string) => s.replace(/([\\`*_[\]#<>|])/g, '\\$1')

function runsToMarkdown(runs: Run[]): string {
  return runs
    .map((run) => {
      if (run.text === '\n') return '  \n'
      let text = md(run.text)
      if (!text.trim()) return text
      if (run.bold) text = `**${text}**`
      if (run.italic) text = `*${text}*`
      if (run.href) text = `[${text}](${run.href})`
      return text
    })
    .join('')
}

function blockToMarkdown(block: Block): string {
  switch (block.type) {
    case 'heading':
      // The profile's own name is the only `#`; the bio's headings sit under "About me".
      return `${'#'.repeat(Math.min(6, Math.max(3, block.level + 1)))} ${runsToMarkdown(block.runs)}`
    case 'quote':
      return runsToMarkdown(block.runs)
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n')
    case 'list':
      return block.items
        .map((item, i) => `${block.ordered ? `${i + 1}.` : '-'} ${runsToMarkdown(item)}`)
        .join('\n')
    case 'paragraph':
      return runsToMarkdown(block.runs)
  }
}

export function toMarkdown(data: ProfileExport): string {
  const out: string[] = []
  const heading = (s: string) => out.push('', `## ${md(s)}`, '')

  out.push(`# ${md(data.name)}`, '')
  if (data.summary.length) out.push(md(data.summary.join(', ')), '')
  if (data.headline) out.push(`> ${md(data.headline)}`, '')
  if (data.keywords.length) out.push(md(data.keywords.join(', ')), '')
  if (data.photos[0]) out.push(`![${md(data.name)}](${data.photos[0]})`, '')

  if (data.bio) {
    heading(data.labels.about)
    out.push(data.bio.blocks.map(blockToMarkdown).join('\n\n'))
  }
  for (const section of data.spaceSections) {
    heading(section.heading)
    if (section.reasons) out.push(md(section.reasons), '')
    // The member's line breaks, as Markdown hard breaks; a blank line stays a paragraph break.
    if (section.words) out.push(md(section.words).replace(/([^\n])\n(?=[^\n])/g, '$1  \n'), '')
    for (const fact of section.facts) {
      out.push(`- **${md(fact.label)}:** ${md(fact.items.join(DOT_SEPARATOR))}`)
    }
  }

  const anchor = galleryAnchor(data)
  const gallery = () => {
    if (data.photos.length < 2) return
    heading(data.labels.photos)
    out.push(
      data.photos
        .slice(1)
        .map((url) => `![](${url})`)
        .join(' '),
    )
  }
  if (anchor === null) gallery()
  for (const section of data.sections) {
    heading(section.heading)
    for (const row of section.rows) out.push(`- **${md(row.title)}:** ${md(rowToText(row))}`)
    if (section.key === anchor) gallery()
  }

  if (data.interests.length) {
    heading(data.labels.interests)
    out.push(md(data.interests.join(', ')))
  }
  if (data.causes.length) {
    heading(data.labels.causes)
    out.push(md(data.causes.join(', ')))
  }
  if (data.links.length || data.onlineCommunities) {
    heading(data.labels.links)
    for (const link of data.links) out.push(`- [${md(link.label)}](${link.url})`)
    if (data.onlineCommunities) {
      out.push('', `**${md(data.labels.onlineCommunities)}:** ${md(data.onlineCommunities)}`)
    }
  }
  if (data.accessibilityNotes || data.healthTicks.length) {
    heading(data.labels.accessibility)
    if (data.healthTicks.length) out.push(md(data.healthTicks.join(DOT_SEPARATOR)))
    if (data.healthTicks.length && data.accessibilityNotes) out.push('')
    if (data.accessibilityNotes) out.push(md(data.accessibilityNotes))
  }
  if (data.answers.length) {
    heading(data.labels.answers)
    for (const a of data.answers) {
      out.push(`**${md(a.question)}**`, '', `${md(a.answer)}`)
      const meta = [
        a.acceptable.length ? `${md(data.labels.acceptable)}: ${md(a.acceptable.join(', '))}` : '',
        `${md(data.labels.importance)}: ${md(a.importance)}`,
      ].filter(Boolean)
      out.push('', `*${meta.join('. ')}*`)
      if (a.explanation) out.push('', `> ${md(a.explanation)}`)
      out.push('')
    }
  }

  out.push(
    '',
    '---',
    '',
    `${md(data.labels.liveProfile)}: <${data.url}>  \n*${md(data.labels.exportedOn)} ${formatDate(data)}.*`,
  )
  return (
    out
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim() + '\n'
  )
}
