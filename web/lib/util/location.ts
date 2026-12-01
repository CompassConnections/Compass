// web only. uses Intl https://caniuse.com/mdn-javascript_builtins_intl_displaynames

import {defaultLocale} from 'common/constants'

export function countryCodeToFlag(code?: string) {
  if (!code || !getCountryName(code)) return null

  const x = 0x1f1a5 + code.toUpperCase().charCodeAt(0)
  const y = 0x1f1a5 + code.toUpperCase().charCodeAt(1)

  return String.fromCodePoint(x, y)
}

export function getCountryName(code: string) {
  const country = countries.of(code)
  if (!country || country === code) return null
  return country
}

const countries = new Intl.DisplayNames(['en'], {type: 'region'})

// `profiles.country` holds an English display name, not a code. To show it in another language, find its
// region code by matching it against the English names Intl gives each code, then ask Intl for that code's
// name in the reader's language. The names members' locations were saved under do not always match Intl's
// English (Intl says "Czechia", "Côte d’Ivoire", "Congo - Kinshasa"), so the common other spellings are
// listed here. `&` is read as "and" and accents are ignored, so "Bosnia & Herzegovina" needs no entry.
const COUNTRY_CODE_ALIASES: Record<string, string> = {
  usa: 'US',
  us: 'US',
  'united states of america': 'US',
  uk: 'GB',
  'great britain': 'GB',
  'czech republic': 'CZ',
  'ivory coast': 'CI',
  'cote divoire': 'CI',
  'democratic republic of the congo': 'CD',
  'republic of the congo': 'CG',
  turkey: 'TR',
  myanmar: 'MM',
  'hong kong': 'HK',
  macau: 'MO',
  macao: 'MO',
  'south korea': 'KR',
  'north korea': 'KP',
  'palestinian territories': 'PS',
  palestine: 'PS',
  'vatican city': 'VA',
  swaziland: 'SZ',
  'cape verde': 'CV',
  'east timor': 'TL',
  macedonia: 'MK',
  'north macedonia': 'MK',
  burma: 'MM',
}

function normalizeCountry(name: string) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, 'and')
    .replace(/[’'.]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

let codeByEnglishName: Map<string, string> | undefined

function countryCode(name: string): string | undefined {
  if (!codeByEnglishName) {
    codeByEnglishName = new Map()
    const A = 'A'.charCodeAt(0)
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 26; j++) {
        const code = String.fromCharCode(A + i, A + j)
        const english = getCountryName(code)
        if (english) codeByEnglishName.set(normalizeCountry(english), code)
      }
  }
  const norm = normalizeCountry(name)
  return COUNTRY_CODE_ALIASES[norm] ?? codeByEnglishName.get(norm)
}

const displayNamesByLocale: Record<string, Intl.DisplayNames> = {}

/**
 * A stored (English) country name in the reader's language: "Germany" → "Allemagne" in French. English
 * readers get the stored name unchanged, and so does anyone when the name matches no country.
 */
export function localizeCountryName(name: string, locale: string): string {
  if (locale === defaultLocale) return name
  const code = countryCode(name)
  if (!code) return name
  displayNamesByLocale[locale] ??= new Intl.DisplayNames([locale], {type: 'region'})
  const localized = displayNamesByLocale[locale].of(code)
  return localized && localized !== code ? localized : name
}
