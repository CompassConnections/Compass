import {BirthDateString} from 'common/profiles/birth-date'
import {OptionTableKey} from 'common/profiles/constants'
import {type ReplyStats} from 'common/profiles/reply-stats'
import {type ProfileSpace} from 'common/spaces'
import {Row, run, SupabaseClient} from 'common/supabase/utils'
import {User} from 'common/user'

/**
 * `birth_date` is spelled out rather than left to the generated row type so this compiles against a
 * `schema.ts` regenerated either side of the birth-date migration. Drop the intersection once
 * `regen-types-dev` has run against a database that has the column.
 *
 * `age` stays on the row — it is a column, kept in step with `birth_date` by the database (see
 * `common/profiles/birth-date`), so reads are unchanged and nothing outside the form writes it.
 */
export type ProfileRow = Row<'profiles'> & {birth_date?: BirthDateString | null}
/**
 * The option taxonomies are stored as ids, and carried with their labels.
 *
 * `interests` holds `interests.id` values (what the form submits and what the filters compare); the
 * matching `interests_names` holds the labels, index for index. The labels ride along because the
 * alternative — the browser holding a map of every option ever created just to render three tags —
 * is what forced the whole taxonomy down the wire on every page load, and made a missing entry
 * disappear silently rather than fail.
 */
export type ProfileOptions = {[K in OptionTableKey]?: string[]} & {
  [K in OptionTableKey as `${K}_names`]?: string[]
}

export type ProfileWithoutUser = ProfileRow & ProfileOptions & SharesMore
export type Profile = ProfileWithoutUser & {
  user: User
  /**
   * Plain-text, truncated `bio`. List endpoints that only ever render a snippet send this instead of
   * the full rich-text `bio` document — see the `card` projection in the backend's `get-profiles`.
   * When it is set, `bio` is absent.
   */
  bio_snippet?: string
  /**
   * The supporter badge's number — this member's donations over the trailing year, in cents, zero
   * when there is nothing to show or they opted out. Sent by list endpoints (`get-profiles`) so a
   * grid of cards does not make one `get-donor-badge` request per card; the profile page, which
   * reaches its profile by several roads, asks for it separately. See `common/donations.ts`.
   */
  donor_past_year_cents?: number
  /**
   * The spaces this member is in, as the reader may see them (docs/spaces.md §3): attached by the
   * profile endpoints from `space_members`, absent for a reader the member keeps them from.
   */
  spaces?: ProfileSpace[]
  /**
   * False when the reader may open this profile but not write to its owner, who is only open to
   * people in their space (docs/spaces.md §6). Set by the single-profile endpoints for a signed-in
   * reader; absent means no such limit.
   */
  can_reach?: boolean
  /**
   * True when the reader may not start a conversation with this member, who takes first messages
   * only from members verified in the Impact space, and the reader is not one (docs/spaces.md §5.3).
   * Set like `can_reach`, and never where `can_reach` is false or the two already have a
   * conversation; absent means no such limit. The message button stays: the composer it opens
   * shows the notice in the editor's place.
   */
  needs_verification_to_write?: boolean
  /** This viewer would need a verified main photo to write first (docs/photo-verification.md). */
  needs_verified_photo_to_write?: boolean
  /**
   * How this member answers first messages (`common/profiles/reply-stats.ts`). Attached by
   * `get-profile` when asked with `withReplyStats`, for a reader past every gate; null when there is
   * not enough to show, absent when not asked for.
   */
  reply_stats?: ReplyStats | null
}

/**
 * Set by the server's per-field redaction (`redactProfileFor`) on a profile whose owner keeps some
 * fields for the people they approve, when the reader is a member who is not one of them. It is all a
 * visitor is told about what is hidden — not which fields, nor how many — and it is what puts the
 * "Request access" button on the page.
 */
export type SharesMore = {shares_more?: boolean}

export const getProfileRowWithFrontendSupabase = async (
  userId: string,
  db: SupabaseClient,
): Promise<ProfileWithoutUser | null> => {
  // Do not use this method when running server-side (like in getStaticProps),
  // use the direct connection through the API via getProfileRow instead.

  // Fetch profile. Direct SELECT on `profiles` is revoked from the anon/authenticated roles (bulk-read
  // cap); reads go through the capped get_profile_by_user_id() SECURITY DEFINER function instead.
  const profileRes = await run(db.rpc('get_profile_by_user_id' as any, {uid: userId}))
  const profile = profileRes.data?.[0] as ProfileRow | undefined
  if (!profile) return null

  // A members-only profile arrives from the RPC redacted, with no `id` at all (see
  // `redactMemberOnlyProfile`) — and PostgREST turns `eq('profile_id', undefined)` into the literal
  // `profile_id=eq.null`, which the server rejects with `22P02: invalid input syntax for type
  // bigint`. Three failed requests for tags that were deliberately withheld anyway.
  if (profile.id == null)
    return {
      ...profile,
      interests: [],
      causes: [],
      work: [],
      interests_names: [],
      causes_names: [],
      work_names: [],
    }

  // Parallel instead of sequential
  const [interestsRes, causesRes, workRes] = await Promise.all([
    run(db.from('profile_interests').select('interests(name, id)').eq('profile_id', profile.id)),
    run(db.from('profile_causes').select('causes(name, id)').eq('profile_id', profile.id)),
    run(db.from('profile_work').select('work(name, id)').eq('profile_id', profile.id)),
  ])

  // The names were already being selected and thrown away here. They are kept now so this path
  // produces the same shape as the API's `get-profiles`, and so rendering a profile's tags needs no
  // separate lookup table.
  const result = {
    ...profile,
    interests: interestsRes.data?.map((r: any) => String(r.interests.id)) ?? [],
    causes: causesRes.data?.map((r: any) => String(r.causes.id)) ?? [],
    work: workRes.data?.map((r: any) => String(r.work.id)) ?? [],
    interests_names: interestsRes.data?.map((r: any) => r.interests.name as string) ?? [],
    causes_names: causesRes.data?.map((r: any) => r.causes.name as string) ?? [],
    work_names: workRes.data?.map((r: any) => r.work.name as string) ?? [],
  }

  // console.debug(result)

  return result
}
