import {APIHandler} from 'api/helpers/endpoint'
import {
  SPOTLIGHT_COLUMNS_PREFIXED,
  SPOTLIGHT_MEMBER_SQL,
  SpotlightQueryRow,
  toPublicSpotlight,
} from 'api/helpers/spotlights'
import {HOME_SPOTLIGHT_LIMIT} from 'common/profiles/spotlights'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * The home-page rail. Live rows only — `draft` and `retired` never leave the server.
 *
 * Three conditions, and all three are checked here rather than trusted from the row:
 *
 *   1. `status = 'live'` — an admin published this snapshot.
 *   2. `p.spotlight_consent` — the member still consents *right now*. Enforced on read, not on write,
 *      so unticking the box in settings removes the card within the cache window without an admin
 *      having to notice. This is the one place the live profile is consulted, and it is consulted only
 *      to answer "may we still show this?", never for content.
 *   3. `SPOTLIGHT_MEMBER_SQL` — the member is on Compass right now. One who paused their profile is
 *      not shown, whatever their consent box says: they switched themselves off, and the card would
 *      lead to a paused profile. It comes back when they do. The same test leaves out a banned
 *      account and a demo one (docs/demo-account.md).
 *
 * `p.visibility` is not one of them (it was until 2026-12-12). A members-only profile is spotlighted
 * like any other: the member agreed to the card, whose wording names the public home page, and the
 * card is a snapshot an admin cut, not the profile. The profile itself stays members-only: the
 * card's link takes a visitor who is not signed in to "shares their profile with members only" and
 * a sign-up button. To come off the home page a member unticks the consent, which is condition 2.
 *
 * The join also drops rows whose account is gone, which is correct: a spotlight of a deleted member is
 * a face on the front page with nothing behind it.
 */
export const getSpotlights: APIHandler<'get-spotlights'> = async (props) => {
  const pg = createSupabaseDirectClient()

  const rows = await pg.any<SpotlightQueryRow>(
    `select ${SPOTLIGHT_COLUMNS_PREFIXED},
            array(select sm.space from space_members sm
                  where sm.user_id = s.user_id and sm.removed_until is null
                  order by sm.space) as spaces
     from profile_spotlights s
              join profiles p on p.user_id = s.user_id
              join users u on u.id = p.user_id
     where s.status = 'live'
       and p.spotlight_consent
       and ${SPOTLIGHT_MEMBER_SQL}
       and ($(space) is null or exists (
         select 1 from space_members sm
         where sm.user_id = s.user_id and sm.space = $(space) and sm.removed_until is null))
     order by s.featured_rank desc nulls last, s.created_time desc
     limit $(limit)`,
    {limit: props.limit ?? HOME_SPOTLIGHT_LIMIT, space: props.space ?? null},
  )

  return {spotlights: rows.map(toPublicSpotlight)}
}
