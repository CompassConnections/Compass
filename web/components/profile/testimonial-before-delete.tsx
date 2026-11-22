import {HeartIcon} from '@heroicons/react/24/solid'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {Col} from '../layout/col'
import {Row} from '../layout/row'
import {
  isTestimonialDraftValid,
  TestimonialDraftState,
  TestimonialForm,
} from '../testimonials/testimonial-form'

/**
 * The one deletion reason where asking for a testimonial is the right thing to do rather than a
 * parting nag: they are leaving because it worked.
 */
export const TESTIMONIAL_PROMPT_DELETION_REASON = 'found_connection_on_compass'

export const shouldPromptForTestimonial = (reason: string | null) =>
  reason === TESTIMONIAL_PROMPT_DELETION_REASON

/**
 * Whether the deletion may proceed.
 *
 * The ask is deliberately hard to walk past — a written testimonial, or a deliberate "no thanks" —
 * but it is never a wall. Opting out is one click and costs nothing, because holding someone's
 * account deletion hostage to a marketing asset would be the wrong trade at any conversion rate, and
 * in several jurisdictions is not a trade that is ours to make.
 */
export const canDeleteWithTestimonialPrompt = (
  draft: TestimonialDraftState,
  optedOut: boolean,
): boolean => optedOut || isTestimonialDraftValid(draft)

/**
 * Shown in the deletion survey when the stated reason is that they found someone here.
 *
 * The visual weight is on the ask, not on the opt-out: warm panel, heart, the composer open by
 * default. The opt-out is a plain checkbox underneath — findable in a second, but not the
 * path of least resistance.
 */
export function TestimonialBeforeDelete({
  draft,
  setDraft,
  optedOut,
  setOptedOut,
}: {
  draft: TestimonialDraftState
  setDraft: (draft: TestimonialDraftState) => void
  optedOut: boolean
  setOptedOut: (optedOut: boolean) => void
}) {
  const t = useT()

  return (
    <Col
      className={cn(
        'gap-4 rounded-card p-5',
        'from-accent-soft ring-focus dark:from-surface-inverse/25 bg-linear-to-br to-surface ring-1',
      )}
      data-testid="testimonial-before-delete"
    >
      <Row className="items-start gap-3">
        <div className="bg-accent-soft dark:bg-surface-inverse/50 mt-0.5 shrink-0 rounded-full p-2">
          <HeartIcon className="text-accent-fg dark:text-accent size-icon" aria-hidden />
        </div>
        <Col className="gap-1">
          <div className="text-fg font-semibold">
            {t('delete_survey.testimonial.title', 'You found someone. Would you say so publicly?')}
          </div>
          <div className="text-fg-muted text-small leading-relaxed">
            {t(
              'delete_survey.testimonial.body',
              'Someone deciding whether Compass is worth trying will believe two sentences from you over most of what we write. It can be anonymous.',
            )}
          </div>
        </Col>
      </Row>

      {!optedOut && (
        <TestimonialForm
          draft={draft}
          setDraft={setDraft}
          idPrefix="delete-testimonial"
          // Not focused on open any more: the donation ask now sits above this panel, and focusing the
          // composer scrolled the dialog straight past it.
          className="pt-1"
        />
      )}

      {/* Not a <Checkbox>: that component sets `whitespace-nowrap` on its label, which overflows this
          panel on a phone. */}
      <label className="text-fg-subtle flex cursor-pointer items-start gap-2.5 text-small">
        <input
          type="checkbox"
          className="border-line bg-surface text-accent-fg focus:ring-focus mt-0.5 size-icon-sm shrink-0 rounded-detail"
          checked={optedOut}
          onChange={(e) => setOptedOut(e.target.checked)}
          data-testid="testimonial-opt-out"
        />
        <span>
          {t(
            'delete_survey.testimonial.opt_out',
            'I would rather not write a testimonial — delete my account.',
          )}
        </span>
      </label>
    </Col>
  )
}
