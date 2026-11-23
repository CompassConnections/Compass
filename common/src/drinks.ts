import {minBy} from 'lodash'

/**
 * How often someone drinks, as the profile form asks it.
 *
 * The column (`drinks_per_month`) is a number and stays one: the search filter is a range over it and
 * the compatibility score compares two of them. What changed is the question. Nobody knows their
 * monthly count, so the form offers five rates and stores the number each one stands for. A number
 * that is not one of the five (typed before the form changed, or worked out by auto-fill) is read as
 * the nearest one.
 *
 * Each option is a rate, and its number is that rate per month, so the option says what it stores.
 * The last one is open-ended and stores its lower bound.
 */
export const DRINKS_FREQUENCIES = [
  {key: 'never', label: 'Never', sentence: "Doesn't drink", perMonth: 0},
  {key: 'monthly', label: 'Once a month', sentence: 'Drinks once a month', perMonth: 1},
  {key: 'weekly', label: 'Once a week', sentence: 'Drinks once a week', perMonth: 4},
  {key: 'twice_weekly', label: 'Twice a week', sentence: 'Drinks twice a week', perMonth: 8},
  {
    key: 'three_plus_weekly',
    label: '3+ times a week',
    sentence: 'Drinks 3+ times a week',
    perMonth: 12,
  },
] as const

export type DrinksFrequency = (typeof DRINKS_FREQUENCIES)[number]

/** The frequency a monthly count reads as. Only an exact 0 is "never"; a tie goes to the lower one. */
export function drinksFrequency(perMonth: number | null | undefined): DrinksFrequency | undefined {
  if (perMonth == null) return undefined
  const [never, ...drinking] = DRINKS_FREQUENCIES
  if (perMonth <= 0) return never
  return minBy(drinking, (f) => Math.abs(f.perMonth - perMonth))
}
