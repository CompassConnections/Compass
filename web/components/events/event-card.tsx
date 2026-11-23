import {HOUR_MS} from 'common/util/time'
import dayjs from 'dayjs'
import Link from 'next/link'
import {useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {Event} from 'web/hooks/use-events'
import {useUser} from 'web/hooks/use-user'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {capitalizePure, formatTimeShort, fromNow} from 'web/lib/util/time'

import {UserLink, UserLinkFromId} from './user-link'

export function EventCard(props: {
  event: Event
  onRsvp?: (eventId: string, status: 'going' | 'maybe' | 'not_going') => void
  onCancelRsvp?: (eventId: string) => void
  onCancelEvent?: (eventId: string) => void
  onEdit?: (event: Event) => void
  className?: string
}) {
  const {event, onRsvp, onCancelRsvp, onCancelEvent, onEdit, className} = props
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const user = useUser()
  const t = useT()
  const {locale} = useLocale()

  const isRsvped = user && event.participants.includes(user.id)
  const isMaybe = user && event.maybe.includes(user.id)
  const isCreator = user && event.creator_id === user.id
  const start = new Date(event.event_start_time)
  const isPast = start < new Date()

  const formattedDate = formatTimeShort(event.event_start_time, locale)
  const formattedEnd =
    event.event_end_time &&
    formatTimeShort(
      event.event_end_time,
      locale,
      dayjs(event.event_end_time).isSame(event.event_start_time, 'day'),
    )

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const longFormatter = new Intl.DateTimeFormat(locale, {
    timeZone,
    timeZoneName: 'long',
  })
  const offsetFormatter = new Intl.DateTimeFormat(locale, {
    timeZone,
    timeZoneName: 'longOffset', // gives "GMT+5:30", "GMT-5:00", etc.
  })
  const longName = longFormatter.formatToParts(start).find((p) => p.type === 'timeZoneName')?.value
  const offset = offsetFormatter.formatToParts(start).find((p) => p.type === 'timeZoneName')?.value
  const timezone = `${longName} (${offset})`

  let timeAgo = fromNow(event.event_start_time, false, t, locale)
  const assumedEnd = new Date(event.event_end_time ?? start.getTime() + 24 * HOUR_MS)
  if (isPast && assumedEnd > new Date())
    timeAgo = t('events.started', 'Started {time}', {time: timeAgo})

  return (
    <div className={cn('bg-surface border-line rounded-field border p-4 ', className)}>
      {/* Header */}
      <div className="mb-3">
        <h3 className="text-lead font-semibold mt-0">{event.title}</h3>
        {event.creator && (
          <div className="text-fg-subtle mt-1 flex items-center gap-2 text-small">
            <span>{t('events.organized_by', 'Organized by')}</span>
            <UserLink user={event.creator} />
          </div>
        )}
      </div>

      {/* Date & Time */}
      <div className="mb-3">
        <p className="text-fg-muted font-medium">
          {capitalizePure(formattedDate)} {formattedEnd && '- '}
          {formattedEnd}
        </p>
        <p className="text-fg-subtle text-small">{capitalizePure(timezone)}</p>
        <p className="text-fg-subtle text-small">{capitalizePure(timeAgo)}</p>
      </div>

      {/* Description */}
      {event.description && (
        <div className="text-fg-muted mb-3">
          {event.description.split('\n').map((line, index) => (
            <p key={index} className={index > 0 ? 'mt-2' : ''}>
              {line}
            </p>
          ))}
        </div>
      )}

      {/* Location */}
      <div className="mb-3">
        {event.location_type === 'in_person' && event.location_address ? (
          <div className="text-fg-muted flex items-start gap-2">
            <svg
              className="mt-0.5 size-icon shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <span>{event.location_address}</span>
          </div>
        ) : event.location_type === 'online' && event.location_url ? (
          <a
            href={event.location_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-fg hover:text-accent-fg flex items-center gap-2"
          >
            <svg className="size-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
            <span>{t('events.online_event_join_link', 'Online Event - Join Link')}</span>
          </a>
        ) : null}
      </div>

      {/* Participants */}
      <div className="mb-3">
        <p className="text-fg-subtle text-small">
          {t('events.participants_count', '{count} going', {
            count: event.participantsCount,
          })}
          {event.max_participants &&
            t('events.participants_max', ' / {max} max', {
              max: event.max_participants,
            })}
          {event.maybeCount > 0 &&
            t('events.maybe_count', ' ({count} maybe)', {
              count: event.maybeCount,
            })}
        </p>
        {event.participants.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {event.participants.map((participantId: string) => (
              <span
                key={participantId}
                className="bg-page text-fg-muted px-2 py-1 rounded-detail text-caption"
              >
                <UserLinkFromId userId={participantId} />
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Status badge */}
      {event.status !== 'active' && (
        <div className="mb-3">
          <span
            className={cn(
              'inline-flex items-center rounded-full px-2 py-1 text-caption font-medium',
              event.status === 'cancelled'
                ? 'bg-danger-soft text-danger-fg'
                : 'bg-surface-sunken text-fg',
            )}
          >
            {event.status === 'cancelled'
              ? t('events.cancelled', 'Cancelled')
              : t('events.completed', 'Completed')}
          </span>
        </div>
      )}

      {/* Actions */}
      {user && !isPast && event.status === 'active' && (
        <div className="flex items-center gap-2">
          {isRsvped && (
            <>
              <span className="text-success-fg flex items-center gap-1 text-small font-medium">
                <svg className="size-icon-sm" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
                {t('events.going', 'Going')}
              </span>
              <button
                onClick={() => onCancelRsvp?.(event.id)}
                className="text-fg-subtle hover:text-fg-muted text-small"
              >
                {t('events.cancel_rsvp', 'Cancel RSVP')}
              </button>
            </>
          )}
          {isMaybe && (
            <>
              <span className="text-warning-fg flex items-center gap-1 text-small font-medium">
                <svg className="size-icon-sm" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                    clipRule="evenodd"
                  />
                </svg>
                {t('events.maybe', 'Maybe')}
              </span>
              <button
                onClick={() => onCancelRsvp?.(event.id)}
                className="text-fg-subtle hover:text-fg-muted text-small"
              >
                {t('events.not_going', 'Not going')}
              </button>
            </>
          )}
          {(!isRsvped || !isMaybe) && (
            <div className="flex items-center gap-2">
              {!isRsvped && (
                <button
                  onClick={() => onRsvp?.(event.id, 'going')}
                  className={buttonClass('xs', 'primary')}
                >
                  {t('events.going', 'Going')}
                </button>
              )}
              {!isMaybe && (
                <button
                  onClick={() => onRsvp?.(event.id, 'maybe')}
                  className={buttonClass('xs', 'secondary')}
                >
                  {t('events.maybe', 'Maybe')}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Cancel Event Button for Creators */}
      {user && isCreator && event.status === 'active' && (
        <div className="mt-3 pt-3 border-t border-line flex gap-2">
          <button
            onClick={() => setConfirmingCancel(true)}
            className="text-danger-fg hover:text-danger-fg text-small font-medium"
          >
            {t('events.cancel_event', 'Cancel Event')}
          </button>
          <button
            onClick={() => onEdit?.(event)}
            className="text-fg-subtle hover:text-fg-muted text-small"
          >
            {t('events.edit_event', 'Edit Event')}
          </button>
          <ConfirmModal
            open={confirmingCancel}
            setOpen={setConfirmingCancel}
            title={t('events.cancel.title', 'Cancel this event?')}
            confirmLabel={t('events.cancel_event', 'Cancel Event')}
            // "Cancel" would be ambiguous here: it is also the name of the action being confirmed.
            cancelLabel={t('events.cancel.keep', 'Keep event')}
            tone="danger"
            onConfirm={() => onCancelEvent?.(event.id)}
          >
            {t(
              'events.cancel.description',
              'People who said they are going will see it as cancelled. This cannot be undone.',
            )}
          </ConfirmModal>
        </div>
      )}

      {/* Login prompt for non-users */}
      {!user && !isPast && event.status === 'active' && (
        <Link href="/signin" className="text-accent-fg hover:text-accent-fg text-small font-medium">
          {t('events.login_to_rsvp', 'Log in to RSVP')}
        </Link>
      )}
    </div>
  )
}
