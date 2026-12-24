import {type APIHandler} from 'api/helpers/endpoint'
import {MEMBER_SQL} from 'api/helpers/members'
import {mayUseCompatibilityOf} from 'api/helpers/search-scope'
import {isAdminId} from 'common/envs/constants'
import {type CompatibilityScore} from 'common/profiles/compatibility-score'
import {blockedBetweenSql} from 'shared/supabase/blocks'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {from, join, renderSql, select, where} from 'shared/supabase/sql-builder'

/** Same thresholds as `getCompatibilityScore`; the wire type requires it and the row does not store it. */
const confidenceFor = (sharedAnswers: number | null): CompatibilityScore['confidence'] => {
  const n = sharedAnswers ?? 0
  return n < 10 ? 'low' : n < 100 ? 'medium' : 'high'
}

/**
 * A member's own compatibility scores, keyed by the other member's id: what the grid, the block at
 * the top of a profile and the prompts section read.
 *
 * Only their own. A score says something about two people, so the scores of a pair the caller is not
 * part of are not the caller's to read: they tell how two other members fit, and one member's scores
 * against many others say something about the answers that member gave, hidden ones included.
 * Someone else's `userId` is answered with no scores at all, the same as a member nobody has been
 * scored against, and no query is run. An administrator may ask about anyone, for moderation. The
 * rule is `mayUseCompatibilityOf`, the one the Compatible sort of `get-profiles` goes by, so the two
 * cannot disagree. (This route used to answer any member about any member whose profile they could
 * open, which served every pair of the site, and the ids of paused, banned and blocked accounts with
 * them.)
 *
 * Every web release so far asks for the signed-in member's own id, so no installed app loses anything.
 */
export const getCompatibleProfilesHandler: APIHandler<'compatible-profiles'> = async (
  props,
  auth,
) => {
  if (!mayUseCompatibilityOf(auth.uid, props.userId)) {
    return {status: 'success', profileCompatibilityScores: {}}
  }
  return getCompatibleProfiles(props.userId, {everyone: isAdminId(auth.uid)})
}

/**
 * SQL: no block stands between the member whose scores are read, `$(userId)`, and the other member
 * of the pair, `u` (users), in either direction. The one place this file reads blocks.
 *
 * It is `blockedBetweenSql`, the one SQL test for "a block between these two", over `user_blocks`
 * (`shared/supabase/blocks.ts`, docs/blocks.md): the test `isBlockedBetween` answers with, so a key
 * is left out exactly when the profile read (`get-user-and-profile`) walls the profile.
 */
const NOT_BLOCKED_SQL = `not ${blockedBetweenSql('$(userId)', 'u.id')}`

/**
 * The stored scores of `userId` against the members they can come across.
 *
 * A row of `compatibility_scores` exists for every pair with no dealbreaker where at least one side
 * is eligible (`compute-scores.ts`), which says nothing about who may be shown to whom. So the other
 * member of each pair is joined in, and a pair is left out when that member is paused, banned or a
 * demo account (`MEMBER_SQL`, the rule of the member counts) or when a block stands between the two
 * (`NOT_BLOCKED_SQL`). These are the cases where the profile read answers with the name and nothing
 * else, so a score is kept exactly for the profiles its owner can open, and the id of an account
 * they cannot see is not sent either.
 *
 * Deliberately not the directory's other filters (`looking_for_matches`, a photo, a bio or a
 * headline, a space-only member): those decide who is *listed*, and a profile opened by its link, or
 * from a conversation, still shows its score.
 *
 * `everyone` reads past all of it, for an administrator, who is sent a paused, banned or blocked
 * profile in full and should see the score on it. Nobody else gets it: a moderator who is not an
 * administrator (there is none today) opens a banned member's profile and would find no score there.
 */
export const getCompatibleProfiles = async (userId: string, opts: {everyone?: boolean} = {}) => {
  const pg = createSupabaseDirectClient()
  const query = renderSql(
    select('cs.*'),
    from('compatibility_scores cs'),
    where('cs.score is not null'),
    where('cs.user_id_1 = $(userId) or cs.user_id_2 = $(userId)', {userId}),
    !opts.everyone && [
      join(
        `users u on u.id = case when cs.user_id_1 = $(userId) then cs.user_id_2 else cs.user_id_1 end`,
        {userId},
      ),
      join('profiles p on p.user_id = u.id'),
      where(MEMBER_SQL),
      where(NOT_BLOCKED_SQL, {userId}),
    ],
  )
  const scores = await pg.map(
    query,
    [],
    (r) =>
      [
        r.user_id_1 == userId ? r.user_id_2 : r.user_id_1,
        {
          score: r.score,
          // Null until the pair is recomputed on a build that writes the range.
          low: r.score_low ?? undefined,
          high: r.score_high ?? undefined,
          sharedAnswers: r.shared_answers ?? undefined,
          confidence: confidenceFor(r.shared_answers),
          // The prompt-only factor, null when the pair shares no answered prompt (or the row predates
          // the column). The breakdown modal recomputes every other factor from the two profiles.
          prompt:
            r.prompt_score == null
              ? undefined
              : {
                  score: r.prompt_score,
                  low: r.prompt_score_low ?? undefined,
                  high: r.prompt_score_high ?? undefined,
                },
        } satisfies CompatibilityScore,
      ] as const,
  )

  const profileCompatibilityScores = Object.fromEntries(scores)

  // console.log('scores', profileCompatibilityScores)

  return {
    status: 'success',
    profileCompatibilityScores,
  }
}
