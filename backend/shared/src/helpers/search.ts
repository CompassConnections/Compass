import {debug} from 'common/logger'

export const constructPrefixTsQuery = (term: string) => {
  const sanitized = term
    .replace(/'/g, "''")
    .replace(/[!&|():*<>]/g, '')
    .trim()
  debug(`Term: "${sanitized}"`)
  if (sanitized === '') return ''
  const tokens = sanitized.split(/\s+/)
  return tokens.join(' & ') + ':*'
}

export const constructIlikeQuery = (term: string) => {
  const sanitized = term
    .replace(/'/g, "''")
    .replace(/[_%()<>]/g, '')
    .trim()

  if (sanitized === '') return ''
  return '%' + sanitized + '%' // ideally we'd do prefix but many groups have leading emojis
}

/**
 * Keyword search over profiles (`get-profiles`): how one typed keyword, already widened to the names
 * that mean the same thing by `expandSearchKeywords`, is matched against a text field.
 *
 * A keyword this short is matched as a whole word, because as a substring it is noise: "ea" is inside
 * "great" and "idea", "ai" inside "said" and "training". Longer ones stay substring matches, which is
 * what lets "effective altruis" find both the "-m" and the "-t".
 */
export const WHOLE_WORD_MAX_LENGTH = 3

export const isWholeWordKeyword = (term: string) => [...term.trim()].length <= WHOLE_WORD_MAX_LENGTH

/** Escapes everything a Postgres regular expression would read as syntax. */
const escapeRegex = (term: string) => term.replace(/[.^$*+?()[\]{}|\\]/g, '\\$&')

/**
 * One Postgres regular expression, for `~*`, that matches any of `terms`. Case is the operator's job.
 *
 * Whole-word terms take an optional plural "s", so "EA" also finds "EAs". An apostrophe before the
 * term does not count as a word boundary: without that, "AI" matches the French "j'ai" and every
 * French bio comes back for it.
 */
export const keywordPattern = (terms: string[]) => {
  const alternatives = terms
    .map((term) => term.trim())
    .filter(Boolean)
    .map((term) => {
      // Any run of whitespace, so a phrase still matches across a line break or a double space.
      const body = term.split(/\s+/).map(escapeRegex).join('\\s+')
      return isWholeWordKeyword(term) ? `(?<![[:alnum:]'’])${body}s?(?![[:alnum:]])` : body
    })
  return `(?:${alternatives.join('|')})`
}
