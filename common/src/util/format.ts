function getPercentDecimalPlaces(zeroToOne: number) {
  return zeroToOne < 0.02 || zeroToOne > 0.98 ? 1 : 0
}

export function formatPercent(zeroToOne: number) {
  // Show 1 decimal place if <2% or >98%, giving more resolution on the tails
  const decimalPlaces = getPercentDecimalPlaces(zeroToOne)
  const percent = zeroToOne * 100
  return percent.toFixed(decimalPlaces) + '%'
}

// French and German put a space before the percent sign, as their sentences in `common/messages`
// do ("{pct} %"). English does not.
const SPACE_BEFORE_PERCENT = ['fr', 'de']

/**
 * A whole percentage beside a bar or a figure, written as the reader's language writes it: "65%" in
 * English, "65 %" in French and German. The space does not break, so the sign never starts a line.
 */
export function formatWholePercent(pct: number, locale: string) {
  return SPACE_BEFORE_PERCENT.includes(locale) ? `${pct}\u00a0%` : `${pct}%`
}

// returns a string no longer than 4 characters
export function shortenNumber(num: number): string {
  if (num < 1e3) return Math.round(num).toString() // less than 1000
  if (num >= 1e3 && num < 1e6) {
    const rounded = Math.round(num / 100) / 10
    return rounded.toFixed(rounded < 10 ? 1 : 0) + 'k' // Ensuring the total length is 4 or less
  }
  if (num >= 1e6 && num < 1e9) {
    const rounded = Math.round(num / 1e5) / 10
    return rounded.toFixed(rounded < 10 ? 1 : 0) + 'M'
  }
  if (num >= 1e9 && num < 1e12) {
    const rounded = Math.round(num / 1e8) / 10
    return rounded.toFixed(rounded < 10 ? 1 : 0) + 'B'
  }
  if (num >= 1e12) {
    const rounded = Math.round(num / 1e11) / 10
    return rounded.toFixed(rounded < 10 ? 1 : 0) + 'T'
  }
  return num.toString() // Fallback, ideally never hit if all cases are covered
}

export function numberWithCommas(x: number) {
  return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}
