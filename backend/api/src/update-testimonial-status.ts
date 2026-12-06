import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {
  getTestimonialExcerptError,
  normalizeTestimonialExcerpt,
} from 'common/testimonials/testimonials'
import {throwErrorIfNotMod} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * Approve, reject, take down or feature one testimonial.
 *
 * Every field is independently optional: the wall's inline approve button sends only a status, and the
 * queue's rank box sends only a rank. `undefined` leaves a column alone, `null` clears it — otherwise
 * approving something would silently wipe the note explaining why it was held back.
 *
 * `homeExcerpt` is the cut shown on the home page. It is checked against the body here, not only in
 * the form: the wall says testimonials are published unedited, and this is the one write that could
 * put words on the home page under a member's name that the member did not write.
 *
 * `homeSpace` is the space whose home page shows the excerpt too. Nothing here checks that the
 * author is in that space: they may have deleted their account since (a parting testimonial), so it
 * is the moderator's call, like asking the member before cutting their words.
 */
export const updateTestimonialStatus: APIHandler<'update-testimonial-status'> = async (
  props,
  auth,
) => {
  await throwErrorIfNotMod(auth.uid)

  const {id, status, featuredRank, moderatorNote} = props
  const homeExcerpt = props.homeExcerpt
    ? normalizeTestimonialExcerpt(props.homeExcerpt) || null
    : null

  const pg = createSupabaseDirectClient()

  if (homeExcerpt) {
    const row = await pg.oneOrNone<{body: string}>(
      `select body from testimonials where id = $(id)`,
      {id},
    )
    if (!row) throw APIErrors.notFound('Testimonial not found')
    const error = getTestimonialExcerptError(row.body, homeExcerpt)
    if (error === 'not_verbatim')
      throw APIErrors.badRequest(
        'The excerpt must be made of the testimonial’s own words, in their order. Mark anything left out between two passages with […].',
      )
    if (error) throw APIErrors.badRequest(`The excerpt is ${error.replace('_', ' ')}.`)
  }

  const updated = await pg.oneOrNone<{id: string}>(
    `update testimonials
     set status         = coalesce($(status), status),
         featured_rank  = case when $(rankProvided) then $(featuredRank) else featured_rank end,
         moderator_note = case when $(noteProvided) then $(moderatorNote) else moderator_note end,
         home_excerpt   = case when $(excerptProvided) then $(homeExcerpt) else home_excerpt end,
         home_space     = case when $(spaceProvided) then $(homeSpace) else home_space end,
         -- Only a status change is a moderation decision. Re-ordering the wall is housekeeping, and
         -- stamping it would overwrite the record of who actually approved the thing.
         moderator_id   = case when $(status) is null then moderator_id else $(moderatorId) end,
         moderated_time = case when $(status) is null then moderated_time else now() end,
         updated_time   = now()
     where id = $(id)
     returning id`,
    {
      id,
      status: status ?? null,
      featuredRank: featuredRank ?? null,
      rankProvided: featuredRank !== undefined,
      moderatorNote: moderatorNote?.trim() || null,
      noteProvided: moderatorNote !== undefined,
      homeExcerpt,
      excerptProvided: props.homeExcerpt !== undefined,
      homeSpace: props.homeSpace ?? null,
      spaceProvided: props.homeSpace !== undefined,
      moderatorId: auth.uid,
    },
  )

  if (!updated) throw APIErrors.notFound('Testimonial not found')
}
