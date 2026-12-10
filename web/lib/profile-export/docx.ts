import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ParagraphChild,
  TextRun,
} from 'docx'
import {DOT_SEPARATOR} from 'web/lib/profile/profile-details'

import {EmbeddedImage, loadPhotos, qrCodePng} from './images'
import {galleryAnchor, ProfileExport} from './model'
import {Block, Run} from './rich-text'
import {footerLines, rowToText} from './text'

/**
 * The Word export (.docx), which is also the way into Google Docs: uploaded to Drive and opened with
 * Google Docs, it keeps the headings, bold, lists, links and photos. Loaded only when someone picks
 * it (`await import('./docx')`), so the `docx` package stays out of every page's bundle.
 *
 * Built from Word's own heading styles rather than custom formatting, so the outline pane, a table
 * of contents and Google Docs' document outline all work on it as they would on a hand-written file.
 */

const GREY = '666666'

function runsToChildren(runs: Run[]): ParagraphChild[] {
  return runs.map((run) => {
    if (run.text === '\n') return new TextRun({break: 1})
    const text = new TextRun({
      text: run.text,
      bold: run.bold,
      italics: run.italic,
      style: run.href ? 'Hyperlink' : undefined,
    })
    return run.href ? new ExternalHyperlink({link: run.href, children: [text]}) : text
  })
}

function blockToParagraphs(block: Block): Paragraph[] {
  switch (block.type) {
    case 'heading':
      return [
        new Paragraph({heading: HeadingLevel.HEADING_3, children: runsToChildren(block.runs)}),
      ]
    case 'quote':
      return [
        new Paragraph({
          indent: {left: 480},
          children: runsToChildren(block.runs.map((r) => ({...r, italic: true}))),
        }),
      ]
    case 'list':
      return block.items.map(
        (item, i) =>
          new Paragraph({
            // Numbers typed in rather than a Word numbering definition: it is a short list, and a
            // numbering definition is the part of .docx other editors most often get wrong.
            bullet: block.ordered ? undefined : {level: 0},
            children: runsToChildren(block.ordered ? [{text: `${i + 1}. `}, ...item] : item),
          }),
      )
    case 'paragraph':
      return [new Paragraph({children: runsToChildren(block.runs)})]
  }
}

const heading = (text: string) => new Paragraph({heading: HeadingLevel.HEADING_2, text})

/** Fits a picture into a box of `max` pixels a side, keeping its shape. */
function imageRun(image: EmbeddedImage, max: number) {
  const scale = Math.min(1, max / Math.max(image.width, image.height))
  return new ImageRun({
    type: image.type,
    data: image.data,
    transformation: {
      width: Math.round(image.width * scale),
      height: Math.round(image.height * scale),
    },
  })
}

export async function toDocx(data: ProfileExport): Promise<Blob> {
  const [photos, qr] = await Promise.all([loadPhotos(data.photos), qrCodePng(data.url)])
  const children: Paragraph[] = []

  children.push(new Paragraph({heading: HeadingLevel.TITLE, text: data.name}))
  if (data.summary.length) {
    children.push(
      new Paragraph({children: [new TextRun({text: data.summary.join(', '), color: GREY})]}),
    )
  }
  if (photos[0]) children.push(new Paragraph({children: [imageRun(photos[0], 320)]}))
  if (data.headline) {
    children.push(
      new Paragraph({children: [new TextRun({text: `“${data.headline}”`, italics: true})]}),
    )
  }
  if (data.keywords.length) children.push(new Paragraph({text: data.keywords.join(', ')}))

  if (data.bio) {
    children.push(heading(data.labels.about))
    children.push(...data.bio.blocks.flatMap(blockToParagraphs))
  }

  // Why they are vegan, why they live for others: under the bio, as on the page.
  for (const section of data.spaceSections) {
    children.push(heading(section.heading))
    if (section.reasons) children.push(new Paragraph({text: section.reasons}))
    if (section.words) {
      children.push(
        new Paragraph({
          children: section.words
            .split('\n')
            .map((line, i) => new TextRun({text: line, break: i ? 1 : undefined})),
        }),
      )
    }
    for (const fact of section.facts) {
      children.push(
        new Paragraph({
          spacing: {after: 80},
          children: [
            new TextRun({text: `${fact.label}: `, bold: true}),
            new TextRun(fact.items.join(DOT_SEPARATOR)),
          ],
        }),
      )
    }
  }

  // The other photos in rows below Details, small enough for three across the page.
  const anchor = galleryAnchor(data)
  const gallery = () => {
    if (photos.length < 2) return
    children.push(
      heading(data.labels.photos),
      new Paragraph({
        children: photos
          .slice(1)
          .flatMap((photo, i) => [...(i ? [new TextRun('  ')] : []), imageRun(photo, 190)]),
      }),
    )
  }
  if (anchor === null) gallery()
  for (const section of data.sections) {
    children.push(heading(section.heading))
    for (const row of section.rows) {
      children.push(
        new Paragraph({
          spacing: {after: 80},
          children: [
            new TextRun({text: `${row.title}: `, bold: true}),
            new TextRun(rowToText(row)),
          ],
        }),
      )
    }
    if (section.key === anchor) gallery()
  }

  const listSection = (title: string, items: string[]) => {
    if (!items.length) return
    children.push(heading(title), new Paragraph({text: items.join(', ')}))
  }
  listSection(data.labels.interests, data.interests)
  listSection(data.labels.causes, data.causes)

  if (data.links.length || data.onlineCommunities) {
    children.push(heading(data.labels.links))
    for (const link of data.links) {
      children.push(
        new Paragraph({
          bullet: {level: 0},
          children: [
            new ExternalHyperlink({
              link: link.url,
              children: [new TextRun({text: link.label, style: 'Hyperlink'})],
            }),
          ],
        }),
      )
    }
    if (data.onlineCommunities) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({text: `${data.labels.onlineCommunities}: `, bold: true}),
            new TextRun(data.onlineCommunities),
          ],
        }),
      )
    }
  }

  if (data.accessibilityNotes || data.healthTicks.length) {
    children.push(heading(data.labels.accessibility))
    if (data.healthTicks.length) {
      children.push(new Paragraph({text: data.healthTicks.join(DOT_SEPARATOR)}))
    }
    if (data.accessibilityNotes) children.push(new Paragraph({text: data.accessibilityNotes}))
  }

  if (data.answers.length) {
    children.push(heading(data.labels.answers))
    for (const a of data.answers) {
      children.push(
        new Paragraph({
          spacing: {before: 160},
          children: [new TextRun({text: a.question, bold: true})],
        }),
        new Paragraph({text: a.answer}),
      )
      const meta = [
        a.acceptable.length ? `${data.labels.acceptable}: ${a.acceptable.join(', ')}` : '',
        `${data.labels.importance}: ${a.importance}`,
      ].filter(Boolean)
      children.push(
        new Paragraph({
          children: [new TextRun({text: meta.join('. '), color: GREY, italics: true})],
        }),
      )
      if (a.explanation) {
        children.push(
          new Paragraph({
            indent: {left: 480},
            children: [new TextRun({text: a.explanation, italics: true})],
          }),
        )
      }
    }
  }

  // Closes on the way back to the live profile: a QR code for a printout, the link for a screen.
  children.push(new Paragraph({spacing: {before: 480}, text: ''}))
  if (qr)
    children.push(new Paragraph({alignment: AlignmentType.LEFT, children: [imageRun(qr, 110)]}))
  children.push(
    new Paragraph({
      children: [
        new TextRun({text: `${data.labels.liveProfile}: `}),
        new ExternalHyperlink({
          link: data.url,
          children: [new TextRun({text: data.url, style: 'Hyperlink'})],
        }),
      ],
    }),
    new Paragraph({children: [new TextRun({text: footerLines(data).date, color: GREY, size: 18})]}),
  )

  const doc = new Document({
    creator: 'Compass',
    title: data.name,
    description: data.headline,
    // Word's built-in heading styles, restyled: their default is blue and tight to the text above.
    // Spacing in twentieths of a point, sizes in half points.
    styles: {
      default: {
        document: {run: {font: 'Calibri', size: 22, color: '1A1A1A'}},
        title: {
          run: {font: 'Georgia', size: 56, color: '1A1A1A'},
          paragraph: {spacing: {after: 80}},
        },
        heading2: {
          run: {font: 'Georgia', size: 30, color: '1A1A1A'},
          paragraph: {spacing: {before: 360, after: 120}},
        },
        heading3: {
          run: {font: 'Calibri', size: 22, bold: true, color: '1A1A1A'},
          paragraph: {spacing: {before: 200, after: 80}},
        },
      },
      paragraphStyles: [
        {id: 'Normal', name: 'Normal', run: {}, paragraph: {spacing: {after: 120}}},
      ],
    },
    sections: [{children}],
  })
  return Packer.toBlob(doc)
}
