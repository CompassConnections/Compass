import {GENDERS, GENDERS_PLURAL, INVERTED_GENDERS} from 'common/choices'
import {isEqual, sortBy, uniq} from 'lodash'

export type Gender = string

export function convertGender(gender: string): string {
  // Legacy values
  if (gender === 'male') return 'man'
  if (gender === 'female') return 'woman'
  if (gender === 'trans-woman') return 'woman (trans)'
  if (gender === 'trans-man') return 'man (trans)'
  if (gender === 'other') return 'other'
  // Look up in INVERTED_GENDERS (value → label)
  return INVERTED_GENDERS[gender] ?? gender
}

export function convertGenderPlural(gender: string): string {
  // Legacy values
  if (gender === 'male') return 'men'
  if (gender === 'female') return 'women'
  if (gender === 'trans-woman') return 'women (trans)'
  if (gender === 'trans-man') return 'men (trans)'
  if (gender === 'other') return 'other'
  // Look up plural label from GENDERS_PLURAL by value
  const entry = Object.entries(GENDERS_PLURAL).find(([, v]) => v === gender)
  return entry ? entry[0].toLowerCase() : gender
}

/** The options shown up front, in every gender picker. */
/**
 * The longest `profiles.pronouns` may be. It is the member's own words ("she/her", "they/them or
 * she/her", "no pronouns, use my name") shown in the line under the name, so it stays a few words.
 * The same number is in the column's check constraint (the `add_pronouns` migration).
 */
export const MAX_PRONOUNS_LENGTH = 30

export const DEFAULT_GENDERS: string[] = [GENDERS.Woman, GENDERS.Man, GENDERS['Non-binary']]

/** The trans pair: added to Women / Men by the "Trans too" switch when picking who to look for. */
export const TRANS_GENDERS: string[] = [GENDERS['Woman (trans)'], GENDERS['Man (trans)']]

const TRANS_OF: Record<string, string> = {
  [GENDERS.Woman]: GENDERS['Woman (trans)'],
  [GENDERS.Man]: GENDERS['Man (trans)'],
}
const BASE_OF: Record<string, string> = {
  [GENDERS['Woman (trans)']]: GENDERS.Woman,
  [GENDERS['Man (trans)']]: GENDERS.Man,
}

/**
 * A stored gender as the profile form shows it: one of the three options plus a "trans" checkbox.
 * `trans-woman` is Woman with the box ticked, `female` is Woman without it.
 */
export function splitGender(gender: string | null | undefined): {
  base: string | null | undefined
  trans: boolean
} {
  if (gender && BASE_OF[gender]) return {base: BASE_OF[gender], trans: true}
  return {base: gender, trans: false}
}

/** The reverse of {@link splitGender}. The box only means something next to Woman or Man. */
export function joinGender<T extends string | null | undefined>(
  base: T,
  trans: boolean,
): T | string {
  return (trans && base && TRANS_OF[base]) || base
}

/** Whether the "trans" checkbox applies to this option (it does not to non-binary or to no answer). */
export const canBeTrans = (base: string | null | undefined) => !!base && base in TRANS_OF

/**
 * A list of genders as the pickers show it ("Who I want to meet", the search's gender filter): the
 * three options plus one "Trans too" switch, which adds the trans counterpart of each of Women and
 * Men that is ticked. `['female', 'trans-woman']` is Women with the switch on.
 *
 * `exact` is false for a list the switch cannot say: a trans option without its base ("only trans
 * women"), or the switch on for one of Women / Men and off for the other. The pickers then show the
 * five options as checkboxes, so that nothing a member chose is rewritten by opening the form.
 */
export function splitGenders(genders: string[]): {
  bases: string[]
  trans: boolean
  exact: boolean
} {
  const bases = uniq(genders.map((gender) => BASE_OF[gender] ?? gender))
  const trans = genders.some((gender) => gender in BASE_OF)
  return {
    bases,
    trans,
    exact: isEqual(sortBy(joinGenders(bases, trans)), sortBy(uniq(genders))),
  }
}

/** The reverse of {@link splitGenders}: each trans counterpart right after its base. */
export function joinGenders(bases: string[], trans: boolean): string[] {
  if (!trans) return bases
  return bases.flatMap((base) => (TRANS_OF[base] ? [base, TRANS_OF[base]] : [base]))
}

/** Whether the "Trans too" switch applies: only next to Women or Men. */
export const canIncludeTrans = (bases: string[]) => bases.some((base) => base in TRANS_OF)

/**
 * The trans gender a preference leaves out while naming its base: `trans-woman` for a trans woman
 * and someone looking for "women" (stored `female`) alone. `null` when the preference accepts them,
 * is blank, or does not name their gender at all. It is the case where "not the gender they are
 * looking for" would be the wrong thing to say: she is a woman, and trans women were not included.
 */
export function transLeftOut(
  prefGenders: string[] | null | undefined,
  gender: string | null | undefined,
): string | null {
  if (!gender || !BASE_OF[gender] || !prefGenders?.length) return null
  return !prefGenders.includes(gender) && prefGenders.includes(BASE_OF[gender]) ? gender : null
}

/**
 * A list of genders as it should be *shown*: when it holds both a gender and its trans counterpart
 * ("women" and "women (trans)"), the pair reads as one entry flagged `includingTrans` — rendered
 * "women (cis and trans)" — instead of saying the same word twice. Order is kept; a trans option on
 * its own, or a base gender on its own ("women"), comes through unchanged.
 */
export function collapseTransGenders(
  genders: string[],
): {gender: string; includingTrans: boolean}[] {
  return genders
    .filter((gender) => !(BASE_OF[gender] && genders.includes(BASE_OF[gender])))
    .map((gender) => ({
      gender,
      includingTrans: !!TRANS_OF[gender] && genders.includes(TRANS_OF[gender]),
    }))
}

/**
 * English fallback for the `profile.gender.including_trans` translation key. Both words are named so
 * that neither reads as an addition to "women"; a preference without the trans pair stays "women".
 */
export const INCLUDING_TRANS_FALLBACK = '{gender} (cis and trans)'

/**
 * English fallback for the `profile.gender.only_cis` translation key: how Women / Men are labelled
 * in a picker once cis and trans are chosen separately, where "Women" next to "Women (trans)" would
 * read as every woman. Only there: a reader of the profile still sees "women".
 */
export const ONLY_CIS_FALLBACK = '{gender} (cis)'

/**
 * Where each value of the old twenty-option list landed when gender was cut down to five. The same
 * table as the `simplify_genders` migration, kept here for whatever still sends an old value after it
 * ran: a browser tab on the previous release, filters saved in localStorage, a link with a query string.
 *
 * `null` means the old value does not say which of them applies (see the migration).
 */
const LEGACY_GENDERS: Record<string, string | null> = {
  agender: GENDERS['Non-binary'],
  androgynous: GENDERS['Non-binary'],
  bigender: GENDERS['Non-binary'],
  genderfluid: GENDERS['Non-binary'],
  genderqueer: GENDERS['Non-binary'],
  'gender-nonconforming': GENDERS['Non-binary'],
  hijra: GENDERS['Non-binary'],
  pangender: GENDERS['Non-binary'],
  transfeminine: GENDERS['Non-binary'],
  transmasculine: GENDERS['Non-binary'],
  'two-spirit': GENDERS['Non-binary'],
  other: GENDERS['Non-binary'],
  transgender: null,
  transsexual: null,
  intersex: null,
}

/** A gender as it is stored today: an old value is mapped onto today's five, anything else is returned as is. */
export function normalizeGender<T extends string | null | undefined>(gender: T): T | string | null {
  if (gender == null || !Object.prototype.hasOwnProperty.call(LEGACY_GENDERS, gender)) return gender
  return LEGACY_GENDERS[gender]
}

/** {@link normalizeGender} over a list: old values that cannot be mapped are dropped, duplicates merged. */
export function normalizeGenders(genders: string[]): string[] {
  return uniq(genders.map(normalizeGender).filter((g): g is string => g != null))
}
