import {ORIENTATION_CHOICES} from 'common/choices'
import {uniq} from 'lodash'

/**
 * Where each value of the old twenty-option list landed when orientation was cut down to seven. The
 * same table as the `simplify_orientations` migration, kept here for whatever still sends an old value
 * after it ran: a browser tab on the previous release, filters saved in localStorage.
 *
 * `null` means the old value has no counterpart among the seven: the romantic orientations, which are
 * a different question from this one, and "questioning". The member's own word for any of these lives
 * in the free-text `orientation_details`.
 */
const LEGACY_ORIENTATIONS: Record<string, string | null> = {
  pansexual: ORIENTATION_CHOICES.Bisexual,
  heteroflexible: ORIENTATION_CHOICES.Bisexual,
  homoflexible: ORIENTATION_CHOICES.Bisexual,
  'gray-asexual': ORIENTATION_CHOICES.Asexual,
  reciprosexual: ORIENTATION_CHOICES.Asexual,
  akiosexual: ORIENTATION_CHOICES.Asexual,
  aceflux: ORIENTATION_CHOICES.Asexual,
  questioning: null,
  grayromantic: null,
  demiromantic: null,
  recipromantic: null,
  akioromantic: null,
  aroflux: null,
}

/** Orientations as they are stored today: old values mapped or dropped, duplicates merged. */
export function normalizeOrientations(orientations: string[]): string[] {
  return uniq(
    orientations
      .map((o) =>
        Object.prototype.hasOwnProperty.call(LEGACY_ORIENTATIONS, o) ? LEGACY_ORIENTATIONS[o] : o,
      )
      .filter((o): o is string => o != null),
  )
}
