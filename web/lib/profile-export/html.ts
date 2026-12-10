import {DetailRow, DOT_SEPARATOR} from 'web/lib/profile/profile-details'

import {galleryAnchor, ProfileExport} from './model'
import {Block, Run} from './rich-text'
import {footerLines, rowToText, spaceFactLines} from './text'

/**
 * The profile as plain semantic HTML: headings, paragraphs, lists, a table for the details.
 *
 * Used for "Copy formatted", which puts this on the clipboard as `text/html`. Google Docs, Word,
 * Pages and most mail clients keep the headings, bold and lists of pasted HTML, which is the quickest
 * way to get a profile into a Google Doc without signing in to Google from here. No classes and no
 * stylesheet: whatever it is pasted into restyles it, and inline styles are limited to what survives.
 */

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const safeHref = (href: string) => (/^(https?:|mailto:)/i.test(href) ? href : '#')

function runsToHtml(runs: Run[]) {
  return runs
    .map((run) => {
      if (run.text === '\n') return '<br>'
      let html = esc(run.text)
      if (run.bold) html = `<strong>${html}</strong>`
      if (run.italic) html = `<em>${html}</em>`
      if (run.href) html = `<a href="${esc(safeHref(run.href))}">${html}</a>`
      return html
    })
    .join('')
}

function blockToHtml(block: Block) {
  switch (block.type) {
    case 'heading':
      return `<h3>${runsToHtml(block.runs)}</h3>`
    case 'quote':
      return `<blockquote>${runsToHtml(block.runs)}</blockquote>`
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul'
      return `<${tag}>${block.items.map((item) => `<li>${runsToHtml(item)}</li>`).join('')}</${tag}>`
    }
    case 'paragraph':
      return `<p>${runsToHtml(block.runs)}</p>`
  }
}

const rowHtml = (row: DetailRow) =>
  `<tr><td style="padding:2px 16px 2px 0;vertical-align:top;color:#666"><strong>${esc(row.title)}</strong></td><td style="padding:2px 0">${esc(rowToText(row))}</td></tr>`

export function toHtml(data: ProfileExport, options: {embedPhoto?: boolean} = {}) {
  const out: string[] = []
  const h2 = (s: string) => out.push(`<h2>${esc(s)}</h2>`)

  out.push(`<h1>${esc(data.name)}</h1>`)
  if (data.summary.length) out.push(`<p>${esc(data.summary.join(', '))}</p>`)
  if (options.embedPhoto !== false && data.photos[0]) {
    out.push(`<p><img src="${esc(data.photos[0])}" alt="${esc(data.name)}" width="240"></p>`)
  }
  if (data.headline) out.push(`<p><em>“${esc(data.headline)}”</em></p>`)
  if (data.keywords.length) out.push(`<p>${esc(data.keywords.join(', '))}</p>`)

  if (data.bio) {
    h2(data.labels.about)
    out.push(...data.bio.blocks.map(blockToHtml))
  }
  for (const section of data.spaceSections) {
    h2(section.heading)
    if (section.reasons) out.push(`<p>${esc(section.reasons)}</p>`)
    if (section.words) out.push(`<p>${esc(section.words).replace(/\n/g, '<br>')}</p>`)
    const facts = spaceFactLines(section)
    if (facts.length) out.push(`<p style="color:#666">${facts.map(esc).join('<br>')}</p>`)
  }
  const anchor = galleryAnchor(data)
  const gallery = () => {
    if (options.embedPhoto === false || data.photos.length < 2) return
    h2(data.labels.photos)
    out.push(
      `<p>${data.photos
        .slice(1)
        .map((url) => `<img src="${esc(url)}" alt="" width="160">`)
        .join(' ')}</p>`,
    )
  }
  if (anchor === null) gallery()
  for (const section of data.sections) {
    h2(section.heading)
    out.push(`<table>${section.rows.map(rowHtml).join('')}</table>`)
    if (section.key === anchor) gallery()
  }
  if (data.interests.length) {
    h2(data.labels.interests)
    out.push(`<p>${esc(data.interests.join(', '))}</p>`)
  }
  if (data.causes.length) {
    h2(data.labels.causes)
    out.push(`<p>${esc(data.causes.join(', '))}</p>`)
  }
  if (data.links.length || data.onlineCommunities) {
    h2(data.labels.links)
    if (data.links.length) {
      out.push(
        `<ul>${data.links
          .map((l) => `<li><a href="${esc(safeHref(l.url))}">${esc(l.label)}</a></li>`)
          .join('')}</ul>`,
      )
    }
    if (data.onlineCommunities) {
      out.push(
        `<p><strong>${esc(data.labels.onlineCommunities)}:</strong> ${esc(data.onlineCommunities)}</p>`,
      )
    }
  }
  if (data.accessibilityNotes || data.healthTicks.length) {
    h2(data.labels.accessibility)
    if (data.healthTicks.length) out.push(`<p>${esc(data.healthTicks.join(DOT_SEPARATOR))}</p>`)
    if (data.accessibilityNotes) out.push(`<p>${esc(data.accessibilityNotes)}</p>`)
  }
  if (data.answers.length) {
    h2(data.labels.answers)
    for (const a of data.answers) {
      out.push(`<p><strong>${esc(a.question)}</strong><br>${esc(a.answer)}</p>`)
      const meta = [
        a.acceptable.length ? `${data.labels.acceptable}: ${a.acceptable.join(', ')}` : '',
        `${data.labels.importance}: ${a.importance}`,
      ].filter(Boolean)
      out.push(`<p style="color:#666"><em>${esc(meta.join('. '))}</em></p>`)
      if (a.explanation) out.push(`<blockquote>${esc(a.explanation)}</blockquote>`)
    }
  }

  out.push(
    '<hr>',
    `<p>${esc(data.labels.liveProfile)}: <a href="${esc(data.url)}">${esc(data.url)}</a><br><span style="color:#666">${esc(footerLines(data).date)}</span></p>`,
  )
  return out.join('\n')
}
