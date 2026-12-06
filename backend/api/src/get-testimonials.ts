import {APIHandler} from 'api/helpers/endpoint'
import {
  TESTIMONIAL_COLUMNS,
  TESTIMONIAL_TRANSLATIONS_COLUMN,
  TestimonialQueryRow,
  toPublicTestimonial,
} from 'api/helpers/testimonials'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * The public wall. Approved rows only — `pending`, `rejected` and `hidden` never leave the server.
 *
 * Curated first (`featured_rank` descending), then newest. Nulls sort last so the default ordering,
 * before anyone has featured anything, is plain reverse-chronological.
 *
 * `placement: 'home'` narrows it to the ones a moderator has cut an excerpt from for the home page,
 * in the same order, so the home page asks for the few it can use and not for the whole wall.
 * `space` narrows it to the ones a moderator has set to that space (`home_space`), which is what a
 * space's home page asks for: the person it quotes has to be one of the space.
 *
 * Each comes with its translations in every language (`testimonial_translations`), not the
 * reader's alone: the answer is cached under one key and built into pages served to all of them.
 */
export const getTestimonials: APIHandler<'get-testimonials'> = async (props) => {
  const pg = createSupabaseDirectClient()

  const rows = await pg.any<TestimonialQueryRow>(
    `select ${TESTIMONIAL_COLUMNS}, ${TESTIMONIAL_TRANSLATIONS_COLUMN}
     from testimonials
     where status = 'approved'
       and (not $(home) or home_excerpt is not null)
       and ($(space) is null or home_space = $(space))
     order by featured_rank desc nulls last, created_time desc`,
    {home: props.placement === 'home', space: props.space ?? null},
  )

  return {testimonials: rows.map(toPublicTestimonial)}
}
