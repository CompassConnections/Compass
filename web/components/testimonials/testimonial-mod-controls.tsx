import {CheckIcon, EyeSlashIcon, StarIcon, XMarkIcon} from '@heroicons/react/24/outline'
import {type SpaceSlug} from 'common/spaces'
import {
  ModTestimonial,
  TESTIMONIAL_STATUS_LABELS,
  TestimonialStatus,
} from 'common/testimonials/testimonials'
import {ReactNode} from 'react'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {Button} from '../buttons/button'
import {Row} from '../layout/row'

/** Any subset of the moderator-settable fields. Omitted keys are left alone by the endpoint. */
export type TestimonialPatch = {
  status?: TestimonialStatus
  featuredRank?: number | null
  moderatorNote?: string | null
  /** The cut shown on the home page; null takes the testimonial off it. */
  homeExcerpt?: string | null
  /** The space whose home page shows the excerpt too; null for none. */
  homeSpace?: SpaceSlug | null
}

// The soft roles already flip with the theme, so no `dark:` overrides (docs/ui-guidelines.md §1).
// `fg-muted`, not `fg-subtle`, on the sunken fill: `fg-subtle` only just clears AA there.
const STATUS_PILL: Record<TestimonialStatus, string> = {
  pending: 'bg-warning-soft text-warning-fg',
  approved: 'bg-success-soft text-success-fg',
  rejected: 'bg-surface-sunken text-fg-muted',
  hidden: 'bg-surface-sunken text-fg-muted',
}

export function TestimonialStatusPill({status}: {status: TestimonialStatus}) {
  return (
    <span
      className={cn('rounded-full px-2.5 py-0.5 text-caption font-medium', STATUS_PILL[status])}
    >
      {TESTIMONIAL_STATUS_LABELS[status]}
    </span>
  )
}

/**
 * One moderation action: the shared `Button` at the compact height, for an action tucked inside a
 * dense row (docs/ui-guidelines.md §3). It was a hand-rolled pill with a green "go" fill; the decision
 * that moves the card on is the `primary` one, and green is for "this went well", not for a choice.
 */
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
    <Button
      size="2xs"
      color={tone === 'go' ? 'primary' : 'secondary'}
      onClick={onClick}
      disabled={disabled}
      className="gap-1.5"
    >
      {icon}
      {children}
    </Button>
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
        // No rule of its own: the card already sits under one (docs/ui-guidelines.md §3).
        'mt-4 flex-wrap items-center gap-2',
        className,
      )}
    >
      <TestimonialStatusPill status={status} />

      {testimonial.source === 'deletion_survey' && (
        <span className="text-caption text-fg-muted">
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
          icon={<XMarkIcon className="size-icon-xs" />}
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
