/**
 * Places online where Compass could be posted (a subreddit, a Discord, a newsletter, a forum), as
 * members name them. Two ways in, both stored in `place_suggestions` and read by admins only:
 *
 * - `signup`: the optional "Where did you hear about Compass?" on the name step of /signup, sent with
 *   `create-user-and-profile`. It is asked in steps (common/src/heard-about.ts): the channel they
 *   tapped is in `channel`, the group or subreddit in `place` (the channel again when they named
 *   none), and which post in `note`.
 * - `referrals`: the "Know a place where Compass would fit?" form on /referrals
 *   (`create-place-suggestion`), which also posts the suggestion to the staff contact channel on
 *   Discord.
 *
 * What members write is free text and often personal ("my friend Anna told me"), so it never reaches
 * the browser's Supabase client: the table has row level security and no grant, and the only reads
 * are two admin endpoints: `get-place-suggestions`, and `get-private-user-admin` for one member's
 * sign-up answer ("Private info" on their profile).
 */

export const PLACE_SUGGESTION_SOURCES = ['signup', 'referrals'] as const
export type PlaceSuggestionSource = (typeof PLACE_SUGGESTION_SOURCES)[number]

/** The place: a name or a link, on one line. */
export const MAX_PLACE_LENGTH = 300

/** "Anything we should know?" under the place on /referrals, and "Which post was it?" at sign-up. */
export const MAX_PLACE_NOTE_LENGTH = 1000

/** How many answers `/admin/places` asks for at a time. */
export const PLACE_SUGGESTIONS_PAGE_SIZE = 100

/** One answer, as `/admin/places` shows it. */
export type PlaceSuggestion = {
  id: number
  /** Milliseconds since the epoch: a `Date` in a return type would reach the browser as a string. */
  createdTime: number
  source: PlaceSuggestionSource
  place: string
  /** From /referrals, what they added. From the sign-up, which post it was. */
  note: string | null
  /** Sign-up answers only: the channel tapped (`HeardAboutChannel`). Null for the older ones. */
  channel: string | null
  /** Null only in the moment between an account's deletion and the cascade that removes its rows. */
  member: {
    id: string
    name: string
    username: string
    avatarUrl?: string
  } | null
}
