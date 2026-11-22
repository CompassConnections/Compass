import {
  ArrowUturnLeftIcon,
  CheckIcon,
  EyeSlashIcon,
  StarIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline'
import {
  ModTestimonial,
  TESTIMONIAL_STATUS_LABELS,
  TestimonialStatus,
} from 'common/testimonials/testimonials'
import {ReactNode} from 'react'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {Row} from '../layout/row'

/** Any subset of the moderator-settable fields. Omitted keys are left alone by the endpoint. */
export type TestimonialPatch = {
  status?: TestimonialStatus
  featuredRank?: number | null
  moderatorNote?: string | null
}

const STATUS_PILL: Record<TestimonialStatus, string> = {
  pending: 'bg-warning-soft text-warning-fg dark:bg-warning-soft/40 dark:text-warning-fg',
  approved: 'bg-success-soft text-success-fg dark:bg-success-soft/40 dark:text-success-fg',
  rejected: 'bg-page text-fg-subtle',
  hidden: 'bg-page text-fg-subtle',
}

export function TestimonialStatusPill({status}: {status: TestimonialStatus}) {
  return (
    <span
      className={cn('rounded-full px-2 py-0.5 text-caption font-semibold', STATUS_PILL[status])}
    >
      {TESTIMONIAL_STATUS_LABELS[status]}
    </span>
  )
}

function ModAction({
  onClick,
  disabled,
  tone = 'neutral',
  icon,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  tone?: 'go' | 'stop' | 'neutral'
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-control px-2.5 py-1.5 text-caption font-medium',
        'transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        tone === 'go' && 'bg-success text-fg-inverse hover:bg-success',
        tone === 'stop' && 'text-fg-muted hover:bg-page ring-line ring-1',
        tone === 'neutral' && 'text-fg-muted hover:bg-page ring-line ring-1',
      )}
    >
      {icon}
      {children}
    </button>
  )
}

/**
 * The approve/reject bar a moderator sees under a testimonial.
 *
 * Rendered inside the real card on `/testimonials` as well as in the admin queue, so the decision is
 * made while looking at exactly what the public would see — a table row with the first eighty
 * characters of the body is not enough to judge one on.
 *
 * Which actions exist depends on the current state, because "approve" on something already published
 * is a no-op that still looks like it did something.
 */
export function TestimonialModControls({
  testimonial,
  onUpdate,
  busy,
  showFeature = true,
  className,
}: {
  testimonial: ModTestimonial
  onUpdate: (id: number, patch: TestimonialPatch) => void
  busy?: boolean
  /** The wall hides the feature control; ordering is a job for the queue, not for a card in situ. */
  showFeature?: boolean
  className?: string
}) {
  const t = useT()
  const {id, status, featuredRank} = testimonial
  const featured = featuredRank !== null

  return (
    <Row
      className={cn(
        'border-line/70 mt-4 flex-wrap items-center gap-2 border-t border-dashed pt-3',
        className,
      )}
    >
      <TestimonialStatusPill status={status} />

      {testimonial.source === 'deletion_survey' && (
        <span className="text-fg-subtle text-caption">
          {t('testimonials.mod.from_deletion', 'from the deletion survey')}
        </span>
      )}

      <div className="flex-1" />

      {status !== 'approved' && (
        <ModAction
          tone="go"
          disabled={busy}
          icon={<CheckIcon className="size-icon-xs" />}
          onClick={() => onUpdate(id, {status: 'approved'})}
        >
          {status === 'pending'
            ? t('testimonials.mod.approve', 'Approve')
            : t('testimonials.mod.restore', 'Restore')}
        </ModAction>
      )}

      {status === 'pending' && (
        <ModAction
          tone="stop"
          disabled={busy}
          icon={<XMarkIcon className="size-icon-xs" />}
          onClick={() => onUpdate(id, {status: 'rejected'})}
        >
          {t('testimonials.mod.reject', 'Reject')}
        </ModAction>
      )}

      {status === 'approved' && (
        <ModAction
          tone="stop"
          disabled={busy}
          icon={<EyeSlashIcon className="size-icon-xs" />}
          onClick={() => onUpdate(id, {status: 'hidden'})}
        >
          {t('testimonials.mod.hide', 'Take down')}
        </ModAction>
      )}

      {status === 'hidden' && (
        <ModAction
          tone="stop"
          disabled={busy}
          icon={<ArrowUturnLeftIcon className="size-icon-xs" />}
          onClick={() => onUpdate(id, {status: 'rejected'})}
        >
          {t('testimonials.mod.reject', 'Reject')}
        </ModAction>
      )}

      {showFeature && status === 'approved' && (
        <ModAction
          disabled={busy}
          icon={
            <StarIcon className={cn('size-icon-xs', featured && 'fill-accent text-accent-fg')} />
          }
          // A single rank value, not a spinner: the wall only needs "this one goes near the top", and
          // hand-managing integers across a dozen cards is a chore nobody will keep up.
          onClick={() => onUpdate(id, {featuredRank: featured ? null : 100})}
        >
          {featured
            ? t('testimonials.mod.unfeature', 'Unfeature')
            : t('testimonials.mod.feature', 'Feature')}
        </ModAction>
      )}
    </Row>
  )
}
