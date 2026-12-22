/**
 * Breaking a sentence into lines for the flyer's painter (`paint.ts`). Apart from it so that it can
 * be tested without a canvas: it takes whatever measures a string.
 */

/** The width of a string in the face and size it will be drawn in. */
export type Measure = (text: string) => number

/** One line, and where it starts in the sentence it was cut from (after `normalise`). */
export type TextLine = {text: string; start: number}

/** One space between words and none at the ends: what the lines' `start` counts in. */
export const normalise = (text: string) => text.replace(/ +/g, ' ').trim()

/** Words, with a lone mark of punctuation joined to the word it belongs to. */
function unbreakable(words: string[]) {
  const units: string[] = []
  for (const word of words) {
    const last = units.length - 1
    if (last >= 0 && (/^[:;!?»]+$/.test(word) || /(^|\s)«$/.test(units[last]))) {
      units[last] = `${units[last]} ${word}`
    } else {
      units.push(word)
    }
  }
  return units
}

/**
 * Fills each line with as many words as fit in `maxWidth`. A word wider than the line stands alone
 * on one and overflows: the caller sizes the text so that this does not happen.
 *
 * Only an ordinary space ends a word, and not every one of them: French sets a space before a
 * colon, a question mark and a closing guillemet, and after an opening one, and the site's French
 * writes it as an ordinary space. Those stay with their word (`unbreakable`), or a line would
 * start with a colon.
 */
export function wrapLines(measure: Measure, text: string, maxWidth: number): TextLine[] {
  const sentence = normalise(text)
  if (!sentence) return []
  const lines: TextLine[] = []
  let start = 0
  let line = ''
  let position = 0
  for (const word of unbreakable(sentence.split(' '))) {
    const candidate = line ? `${line} ${word}` : word
    if (line && measure(candidate) > maxWidth) {
      lines.push({text: line, start})
      start = position
      line = word
    } else {
      line = candidate
    }
    position += word.length + 1
  }
  lines.push({text: line, start})
  return lines
}

/**
 * The same number of lines as `wrapLines`, of about the same length each: the narrowest width that
 * still gives that count. Filling line after line leaves a last line of one word ("want."), which in
 * display type reads as a mistake.
 *
 * With `balance` false it is `wrapLines` (running text, where a short last line is what a paragraph
 * looks like).
 */
export function balancedLines(
  measure: Measure,
  text: string,
  maxWidth: number,
  balance = true,
): TextLine[] {
  const filled = wrapLines(measure, text, maxWidth)
  if (!balance || filled.length < 2) return filled
  let low = 0
  let high = maxWidth
  let best = filled
  // Twelve halvings bring the width to within a quarter of a point on a sheet 600 wide.
  for (let step = 0; step < 12; step++) {
    const middle = (low + high) / 2
    const lines = wrapLines(measure, text, middle)
    const fits = lines.length === filled.length && lines.every((l) => measure(l.text) <= maxWidth)
    if (fits) {
      best = lines
      high = middle
    } else {
      low = middle
    }
  }
  return best
}
