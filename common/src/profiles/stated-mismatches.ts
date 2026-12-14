import {
  type DealbreakerKey,
  flatEarthMiles,
  getDealbreakers,
} from 'common/profiles/compatibility-factors'
import {getTransLeftOut, type ScoringProfile} from 'common/profiles/compatibility-util'

/**
 * What the two profiles of a first message disagree on, among the things each member stated
 * outright (docs/first-messages.md, "Where the two profiles differ"). Shown to the writer in the
 * composer before they write, and to the person written to beside the message. It never refuses
 * anything: what someone is looking for is theirs to weigh, so both are told the same and decide.
 *
 * Only structured fields, so no reading of the message and no model:
 * - the dealbreakers of the compatibility score (`getDealbreakers`): gender sought, kind of
 *   connection, monogamy, wanting children. Symmetric, and a blank passes;
 * - the writer's age against the range the person written to gave. One direction only: the range of
 *   the writer is their own business, and they know it;
 * - how far apart the two live against the maximum distance the person written to gave
 *   (`pref_max_distance`, in miles), the same direction. Only when they gave one: no limit is the
 *   default, and a member who set none said nothing about distance. Both need coordinates; a city
 *   name alone gives no distance, and says nothing.
 *
 * Age and distance are not dealbreakers of the score (they are graded factors), which is why they
 * are added here: a member who set "25 to 35" and hears from someone of 43, or "within 100 miles"
 * and hears from another continent, has been written to against what they asked.
 *
 * Both profiles are as the reader was sent them, so a field hidden from the reader is blank and says
 * nothing (docs/profile-visibility.md).
 */
export type StatedMismatch =
  | {key: Exclude<DealbreakerKey, 'gender'>}
  /**
   * `transLeftOutBy` when the mismatch is only that one of the two did not include trans people in
   * who they want to meet (`getTransLeftOut`): whose preference it is, and the gender left out.
   */
  | {key: 'gender'; transLeftOutBy?: 'writer' | 'recipient'; transGender?: string}
  | {key: 'age'; age: number; min: number | null; max: number | null}
  /** Both in miles, as `pref_max_distance` is stored. */
  | {key: 'distance'; miles: number; max: number}

/** A `pref_age_max` at or above this is no upper limit. */
const NO_UPPER_AGE = 100

export function statedMismatches(
  writer: ScoringProfile,
  recipient: ScoringProfile,
): StatedMismatch[] {
  const out: StatedMismatch[] = getDealbreakers(writer, recipient).map((key) => {
    if (key !== 'gender') return {key}
    const leftOut = getTransLeftOut(writer, recipient)
    if (!leftOut) return {key}
    return {
      key,
      transLeftOutBy: leftOut.by === 'you' ? 'writer' : 'recipient',
      transGender: leftOut.gender,
    }
  })
  const {age} = writer
  const min = recipient.pref_age_min ?? null
  // The form's top value stands for "no upper limit" (as `use-filters.ts` reads it): nobody is
  // older than it, and "ages 30 to 100" is not what the member meant.
  const max =
    recipient.pref_age_max != null && recipient.pref_age_max < NO_UPPER_AGE
      ? recipient.pref_age_max
      : null
  if (age != null && ((min != null && age < min) || (max != null && age > max))) {
    out.push({key: 'age', age, min, max})
  }
  const maxMiles = recipient.pref_max_distance
  if (
    maxMiles != null &&
    writer.city_latitude != null &&
    writer.city_longitude != null &&
    recipient.city_latitude != null &&
    recipient.city_longitude != null
  ) {
    // The same measure as the score's distance factor and the search radius.
    const miles = flatEarthMiles(
      writer.city_latitude,
      writer.city_longitude,
      recipient.city_latitude,
      recipient.city_longitude,
    )
    if (miles > maxMiles) out.push({key: 'distance', miles, max: maxMiles})
  }
  return out
}
