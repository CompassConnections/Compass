import {
  MARK_BOX,
  MARK_NAVY,
  MARK_NEEDLE_AND_HEART,
  MARK_RED,
  MARK_ROSE,
} from 'web/components/compass-mark'

import {type FlyerLayout, type FlyerModel, type FlyerPaper} from './model'
import {LOCKUP_BOX, WORDMARK_NAVY, WORDMARK_PATH} from './wordmark'
import {balancedLines, type Measure, normalise, type TextLine, wrapLines} from './wrap'

/**
 * The painter of the flyer: a `FlyerModel` in, a sheet on a canvas out (docs/invite-flyers.md §4, §6).
 *
 * **One painter for the preview and the file.** The page draws this at screen size as the member
 * types, and the download draws it again at 300 dots an inch: the same code, so what was seen is
 * what prints. A canvas and not the page's own elements, for the reason the QR code's file is
 * painted too (`web/lib/util/qr-download.ts`): nothing has to be on the page, serialised or loaded
 * back, and a canvas measures text, which the line under the headline's marked words needs.
 *
 * **In points**, 72 to the inch, the unit type is set in: a headline of 58 is 58pt on paper, and
 * the heading face, which changes its drawing with its size, picks the cut made for that size. The
 * caller scales the canvas (`pxPerPoint`).
 *
 * **The logo three times**, as on the flyer members made by hand in December 2026: the lockup at
 * the top, the mark very pale and very large behind the lower half, and the mark in the middle of
 * the code. The mark and the word are paths (`compass-mark.tsx`, `wordmark.ts`), so they are sharp
 * at any size and there is no picture to load.
 *
 * **White paper, navy ink, gold for one line and one rule.** It costs little ink and survives a
 * black-and-white printer. The band at the foot runs to the edge of the sheet; a printer that
 * cannot print to the edge leaves its own white margin round it.
 */

/** The two papers, in points. */
export const SHEETS: Record<FlyerPaper, {width: number; height: number}> = {
  a4: {width: 595.28, height: 841.89},
  letter: {width: 612, height: 792},
}

// The site's primitives (`web/styles/tokens.css`), written out: a canvas reads no CSS variable, and
// paper has no dark theme.
const NAVY = '#001026'
const GOLD = '#C5AD81'
const MUTED = '#59616A'
const WHITE = '#ffffff'

const heading = (size: number, weight = 600) => `${weight} ${size}px Newsreader, Georgia, serif`
const body = (size: number, weight = 400) =>
  `${weight} ${size}px "Atkinson Hyperlegible Next", Helvetica, Arial, sans-serif`

/** The faces and weights the painter uses, for `document.fonts.load` before the first paint. */
export const FLYER_FONTS = [heading(58), heading(18, 400), body(17), body(17, 500)]

// The sheet's fixed measures, in points.
const MARGIN = 48
const LOCKUP_TOP = 40
const LOCKUP_HEIGHT = 60
const HEADLINE_TOP = LOCKUP_TOP + LOCKUP_HEIGHT + 30
const HEADLINE_MAX = 58
const HEADLINE_MIN = 30
/** How small the headline may be set to stand on fewer lines. */
const HEADLINE_FEWER_LINES_FLOOR = 44
/** The address in the band at the foot, and who invites beside it. */
const ADDRESS_SIZE = 16
const INVITED_SIZE = 12.5
const HEADLINE_LEADING = 1.06
const FOOTER_HEIGHT = 40
/** The frame round the code: a navy cap that says what to do, and the code under it. */
const FRAME_WIDTH = 186
const FRAME_CAP = 30
const FRAME_INSET = 6
const FRAME_HEIGHT = FRAME_CAP + FRAME_WIDTH
const FRAME_RADIUS = 12
/** Clear space between the frame and the band at the foot, and between the columns. */
const FRAME_GAP = 30
const NOTE_MAX = 18.5
const NOTE_MIN = 13
/** Clear space between the last fact and whatever stands lowest above the foot. */
const FLOW_GAP = 22

type Context = CanvasRenderingContext2D

/**
 * Paints the whole sheet: one flyer, or four at half size with the lines to cut along.
 *
 * `qr` is the code, already drawn (`flyerQrCanvas` in `file.ts`): the code's own painter sets the
 * canvas's transform outright, so it paints a canvas of its own and this places the result.
 */
export function paintFlyer(
  context: Context,
  args: {
    model: FlyerModel
    paper: FlyerPaper
    layout: FlyerLayout
    /** Canvas pixels to the point: 300 / 72 for the file, whatever fits the screen for the preview. */
    pxPerPoint: number
    qr: CanvasImageSource
  },
) {
  const {model, paper, layout, pxPerPoint, qr} = args
  const {width, height} = SHEETS[paper]
  context.setTransform(pxPerPoint, 0, 0, pxPerPoint, 0, 0)
  context.fillStyle = WHITE
  context.fillRect(0, 0, width, height)

  if (layout === 'poster') {
    paintOne(context, model, width, height, qr)
    return
  }

  for (const [column, row] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]) {
    context.save()
    context.translate((column * width) / 2, (row * height) / 2)
    context.scale(0.5, 0.5)
    context.beginPath()
    context.rect(0, 0, width, height)
    context.clip()
    paintOne(context, model, width, height, qr)
    context.restore()
  }

  // Where to cut: two dashed hairlines, light enough to vanish on the cut edge.
  context.save()
  context.strokeStyle = '#9aa1a9'
  context.lineWidth = 0.5
  context.setLineDash([4, 4])
  context.beginPath()
  context.moveTo(width / 2, 0)
  context.lineTo(width / 2, height)
  context.moveTo(0, height / 2)
  context.lineTo(width, height / 2)
  context.stroke()
  context.restore()
}

/** One flyer, filling a sheet of `width` by `height` points. */
function paintOne(
  context: Context,
  model: FlyerModel,
  width: number,
  height: number,
  qr: CanvasImageSource,
) {
  const footerTop = height - FOOTER_HEIGHT
  const frameBottom = footerTop - FRAME_GAP
  const frameTop = frameBottom - FRAME_HEIGHT
  const frameLeft = width - MARGIN - FRAME_WIDTH
  const textWidth = width - MARGIN * 2
  const columnWidth = frameLeft - FRAME_GAP - MARGIN

  // Under everything: the mark, very pale, running off the right edge behind the code.
  context.save()
  context.beginPath()
  context.rect(0, 0, width, footerTop)
  context.clip()
  context.globalAlpha = 0.05
  const watermark = 520
  paintMark(context, width - 150 - watermark / 2, footerTop - 250 - watermark / 2, watermark, {
    rose: MARK_NAVY,
    needle: MARK_NAVY,
  })
  context.restore()

  paintLockup(context, MARGIN, LOCKUP_TOP, LOCKUP_HEIGHT)

  // The left column beside the code stands on the frame's bottom edge and is measured first, from
  // the bottom up: the closing line, then the note above it. What it leaves is the room the
  // headline and the facts have, and they give way before it does.
  const closingSize = 13
  const closingLeading = 18
  context.font = body(closingSize)
  const closing = balancedLines(measureWith(context), model.closing, columnWidth)
  const closingTop = frameBottom - closing.length * closingLeading

  // Who invites, when there is no note: in the band at the foot, beside the address, when it holds
  // there at its size. A long name beside a long address (a space's) does not: it then stands in
  // the column, above the closing line, on as many lines as it needs. Never smaller and never cut:
  // on a handout everything is already half the size, and a name is not fine print.
  context.font = body(ADDRESS_SIZE, 500)
  const addressWidth = context.measureText(model.address).width
  context.font = body(INVITED_SIZE)
  const invitedInBand =
    !!model.invitedBy && context.measureText(model.invitedBy).width <= textWidth - addressWidth - 24
  context.font = body(closingSize, 500)
  const invited =
    model.invitedBy && !invitedInBand
      ? balancedLines(measureWith(context), model.invitedBy, columnWidth)
      : []
  const invitedTop = closingTop - (invited.length ? invited.length * closingLeading + 6 : 0)

  // The signature under the note, on a second line when the name is long.
  const signatureSize = 12.5
  const signatureLeading = 16
  context.font = body(signatureSize, 500)
  const signature = model.signature
    ? wrapLines(measureWith(context), model.signature, columnWidth - 16)
    : []

  const noteBlock = (size: number) => {
    if (!model.note) return {lines: [] as TextLine[], top: invitedTop, leading: 0, size}
    const leading = size * 1.32
    context.font = heading(size, 400)
    // 16: the gold rule on the left and the space between it and the words.
    const lines = balancedLines(measureWith(context), model.note, columnWidth - 16, false)
    // 4 above the signature, 18 between the block and the closing line.
    const blockHeight = lines.length * leading + 4 + signature.length * signatureLeading
    return {lines, top: closingTop - 18 - blockHeight, leading, size}
  }

  // The facts and the sentence under the question keep their size; the headline is as large as the
  // room allows, and a long note in a long language is set a little smaller before the headline
  // goes under its floor.
  const factSize = 17.5
  const factLeading = 26.5
  const answerSize = 18
  const answerLeading = 25
  const flow = (headlineSize: number) => {
    setHeadlineFont(context, headlineSize)
    const lines = headlineLines(measureWith(context), model, textWidth)
    // The headline's tight tracking is the headline's alone. Left on, the sentence and the facts
    // below were measured narrower than they are drawn, and ran past the right margin.
    resetLetterSpacing(context)
    let y = HEADLINE_TOP + lines.length * headlineSize * HEADLINE_LEADING + 22
    context.font = body(answerSize, 500)
    const answer = model.answer
      ? balancedLines(measureWith(context), model.answer, textWidth, false)
      : []
    if (answer.length) y += answer.length * answerLeading + 14
    context.font = body(factSize)
    const facts = model.facts.flatMap((fact) =>
      balancedLines(measureWith(context), fact, textWidth, false),
    )
    y += facts.length * factLeading
    return {lines, answer, facts, bottom: y}
  }

  let note = noteBlock(NOTE_MAX)
  let headlineSize = HEADLINE_MAX
  let laid = flow(headlineSize)
  const limit = () => Math.min(frameTop, note.top) - FLOW_GAP
  while (laid.bottom > limit() && headlineSize > HEADLINE_MIN) {
    headlineSize -= 1
    laid = flow(headlineSize)
  }
  while (laid.bottom > limit() && note.size > NOTE_MIN) {
    note = noteBlock(note.size - 0.5)
  }
  // Where a slightly smaller size saves a line, that size is taken: "who say what they want."
  // (the main page's sentence until 2026-12-24, "where nobody profits while you look." since)
  // unbroken under one stroke of gold, or "Trouvez un partenaire" on one line, reads better than
  // the same words larger and cut once more.
  const lineCount = (size: number) => {
    setHeadlineFont(context, size)
    const count = headlineLines(measureWith(context), model, textWidth).length
    resetLetterSpacing(context)
    return count
  }
  let fewest = lineCount(headlineSize)
  let chosen = headlineSize
  for (let size = headlineSize - 1; size >= HEADLINE_FEWER_LINES_FLOOR; size--) {
    const count = lineCount(size)
    if (count < fewest) {
      fewest = count
      chosen = size
    }
  }
  if (chosen !== headlineSize) {
    headlineSize = chosen
    laid = flow(headlineSize)
  }

  // The headline, and the gold line under its marked words.
  setHeadlineFont(context, headlineSize)
  context.fillStyle = NAVY
  context.textBaseline = 'alphabetic'
  // In the sentence as the lines count it (`normalise`), so the offsets agree.
  const markStart = model.mark ? normalise(model.headline).indexOf(model.mark) : -1
  const markEnd = markStart + model.mark.length
  laid.lines.forEach((line, index) => {
    const baseline = HEADLINE_TOP + index * headlineSize * HEADLINE_LEADING + headlineSize * 0.8
    context.fillText(line.text, MARGIN, baseline)
    if (markStart < 0) return
    // The marked words may run over two lines: each line gets the part of the curve it holds.
    const from = Math.max(markStart, line.start) - line.start
    const to = Math.min(markEnd, line.start + line.text.length) - line.start
    if (to <= from) return
    const x = MARGIN + context.measureText(line.text.slice(0, from)).width
    const span = context.measureText(line.text.slice(from, to).trimEnd()).width
    const y = baseline + headlineSize * 0.17
    context.save()
    context.strokeStyle = GOLD
    context.lineWidth = headlineSize * 0.05
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(x, y + headlineSize * 0.02)
    context.quadraticCurveTo(x + span * 0.45, y - headlineSize * 0.07, x + span, y)
    context.stroke()
    context.restore()
  })
  resetLetterSpacing(context)

  let y = HEADLINE_TOP + laid.lines.length * headlineSize * HEADLINE_LEADING + 22
  if (laid.answer.length) {
    context.font = body(answerSize, 500)
    context.fillStyle = NAVY
    laid.answer.forEach((line, index) =>
      context.fillText(line.text, MARGIN, y + index * answerLeading + answerSize * 0.76),
    )
    y += laid.answer.length * answerLeading + 14
  }
  context.font = body(factSize)
  context.fillStyle = NAVY
  laid.facts.forEach((line, index) =>
    context.fillText(line.text, MARGIN, y + index * factLeading + factSize * 0.76),
  )

  // The note: a gold rule, the member's words in the heading face at text weight, the signature.
  if (model.note) {
    const blockBottom = closingTop - 18
    context.fillStyle = GOLD
    context.fillRect(MARGIN, note.top, 2.5, blockBottom - note.top)
    context.fillStyle = NAVY
    context.font = heading(note.size, 400)
    note.lines.forEach((line, index) =>
      context.fillText(line.text, MARGIN + 16, note.top + index * note.leading + note.size * 0.86),
    )
    context.font = body(signatureSize, 500)
    context.fillStyle = MUTED
    signature.forEach((line, index) =>
      context.fillText(
        line.text,
        MARGIN + 16,
        blockBottom - 3 - (signature.length - 1 - index) * signatureLeading,
      ),
    )
  }

  context.font = body(closingSize, 500)
  context.fillStyle = MUTED
  invited.forEach((line, index) =>
    context.fillText(line.text, MARGIN, invitedTop + index * closingLeading + closingSize * 0.9),
  )

  context.font = body(closingSize)
  context.fillStyle = MUTED
  closing.forEach((line, index) =>
    context.fillText(line.text, MARGIN, closingTop + index * closingLeading + closingSize * 0.9),
  )

  // The code in its frame: one navy shape, a white field cut into it under the cap.
  context.fillStyle = NAVY
  context.beginPath()
  roundedRect(context, frameLeft, frameTop, FRAME_WIDTH, FRAME_HEIGHT, [
    FRAME_RADIUS,
    FRAME_RADIUS,
    FRAME_RADIUS,
    FRAME_RADIUS,
  ])
  context.fill()
  const edge = 2
  context.fillStyle = WHITE
  context.beginPath()
  roundedRect(
    context,
    frameLeft + edge,
    frameTop + FRAME_CAP,
    FRAME_WIDTH - edge * 2,
    FRAME_WIDTH - edge,
    [0, 0, FRAME_RADIUS - edge, FRAME_RADIUS - edge],
  )
  context.fill()
  const codeSide = FRAME_WIDTH - FRAME_INSET * 2
  context.drawImage(
    qr,
    frameLeft + FRAME_INSET,
    frameTop + FRAME_CAP + FRAME_INSET - edge,
    codeSide,
    codeSide,
  )

  // The cap's words, as large as the cap's width allows.
  let scanSize = 14
  context.font = body(scanSize, 500)
  while (context.measureText(model.scan).width > FRAME_WIDTH - 20 && scanSize > 8) {
    scanSize -= 0.5
    context.font = body(scanSize, 500)
  }
  context.fillStyle = WHITE
  context.textAlign = 'center'
  context.fillText(
    model.scan,
    frameLeft + FRAME_WIDTH / 2,
    frameTop + FRAME_CAP / 2 + scanSize * 0.36,
  )
  context.textAlign = 'left'

  // The band at the foot: the address in letters at the right, who invites at the left.
  context.fillStyle = NAVY
  context.fillRect(0, footerTop, width, FOOTER_HEIGHT)
  context.fillStyle = WHITE
  context.font = body(ADDRESS_SIZE, 500)
  context.textAlign = 'right'
  context.fillText(model.address, width - MARGIN, footerTop + FOOTER_HEIGHT / 2 + 5.5)
  context.textAlign = 'left'
  if (model.invitedBy && invitedInBand) {
    context.font = body(INVITED_SIZE)
    context.fillStyle = 'rgba(255, 255, 255, 0.8)'
    context.fillText(model.invitedBy, MARGIN, footerTop + FOOTER_HEIGHT / 2 + 4.5)
  }
}

/**
 * The headline in its two parts, each cut into lines of about the same length: what comes before
 * the words `breakBefore` names, and what starts with them. The site's hero breaks the sentence at
 * the same place. A headline that does not hold those words is one part.
 */
function headlineParts(measure: Measure, model: FlyerModel, maxWidth: number) {
  const sentence = normalise(model.headline)
  const at = model.breakBefore ? sentence.indexOf(model.breakBefore) : -1
  if (at <= 0) return [[] as TextLine[], balancedLines(measure, sentence, maxWidth)] as const
  const first = balancedLines(measure, sentence.slice(0, at), maxWidth)
  const second = balancedLines(measure, sentence.slice(at), maxWidth).map((line) => ({
    ...line,
    // Counted from the start of the whole sentence, as the marked words are.
    start: line.start + at,
  }))
  return [first, second] as const
}

const headlineLines = (measure: Measure, model: FlyerModel, maxWidth: number) =>
  headlineParts(measure, model, maxWidth).flat()

const measureWith =
  (context: Context): Measure =>
  (text) =>
    context.measureText(text).width

/** The headline's face, with the tight tracking of the site's display titles where the canvas has it. */
function setHeadlineFont(context: Context, size: number) {
  context.font = heading(size)
  if ('letterSpacing' in context) context.letterSpacing = `${-0.02 * size}px`
}

function resetLetterSpacing(context: Context) {
  if ('letterSpacing' in context) context.letterSpacing = '0px'
}

/** The mark in a square of `side`, its top-left corner at `x`, `y`. */
function paintMark(
  context: Context,
  x: number,
  y: number,
  side: number,
  colours: {rose: string; needle: string},
) {
  context.save()
  context.translate(x, y)
  context.scale(side / MARK_BOX.side, side / MARK_BOX.side)
  context.translate(-MARK_BOX.x, -MARK_BOX.y)
  context.fillStyle = colours.rose
  context.fill(new Path2D(MARK_ROSE), 'evenodd')
  context.fillStyle = colours.needle
  context.fill(new Path2D(MARK_NEEDLE_AND_HEART))
  context.restore()
}

/** The lockup in its own colours: the mark, then the word, `height` tall. */
function paintLockup(context: Context, x: number, y: number, height: number) {
  const scale = height / LOCKUP_BOX.height
  context.save()
  context.translate(x, y)
  context.scale(scale, scale)
  // The lockup's three paths share one drawing, so the mark needs no box of its own here.
  context.fillStyle = MARK_NAVY
  context.fill(new Path2D(MARK_ROSE), 'evenodd')
  context.fillStyle = MARK_RED
  context.fill(new Path2D(MARK_NEEDLE_AND_HEART))
  context.fillStyle = WORDMARK_NAVY
  context.fill(new Path2D(WORDMARK_PATH))
  context.restore()
}

/**
 * Adds a rectangle with a radius for each corner (top-left, top-right, bottom-right, bottom-left) to
 * the current path. With `arcTo`, as in the code's painter: `roundRect()` is missing from the
 * WebViews of older phones.
 */
function roundedRect(
  context: Context,
  x: number,
  y: number,
  width: number,
  height: number,
  [topLeft, topRight, bottomRight, bottomLeft]: [number, number, number, number],
) {
  context.moveTo(x + topLeft, y)
  context.arcTo(x + width, y, x + width, y + height, topRight)
  context.arcTo(x + width, y + height, x, y + height, bottomRight)
  context.arcTo(x, y + height, x, y, bottomLeft)
  context.arcTo(x, y, x + width, y, topLeft)
  context.closePath()
}
