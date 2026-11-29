import {
  MIN_FIRST_MESSAGES_FOR_REPLY_RATE,
  type ReplyStats,
  replyTimeBucket,
} from 'common/profiles/reply-stats'
import {REPLY_RATE_MIN_AGE_DAYS} from 'common/stats'
import {InfoTooltip} from 'web/components/widgets/info-tooltip'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * How a member answers first messages, as one quiet line: "Replies to 67% of first messages, usually
 * within 2 days". Shown beside the Message button at the foot of a profile and in the composer that
 * opens from it, nowhere else (docs/first-messages.md, "Reply statistics").
 *
 * The figures arrive computed and gated by the server (`profile.reply_stats`): nothing is shown when
 * there are too few first messages to go on, and the median is left out when there are too few
 * replies. Secondary text, not a badge: it informs the decision to write, it is not a rating.
 */
export function ReplyStatsLine(props: {stats: ReplyStats | null | undefined; className?: string}) {
  const {stats, className} = props
  const text = useReplyStatsText(stats)
  if (!text) return null
  return (
    <p className={cn('text-small text-fg-muted', className)} data-testid="reply-stats">
      {text}
    </p>
  )
}

/** The sentence `ReplyStatsLine` shows, or null when there is nothing to show. */
export function useReplyStatsText(stats: ReplyStats | null | undefined) {
  const t = useT()
  const time = useReplyTimeText(stats?.medianReplyMs)
  if (stats?.replyRate == null) return null
  return time
    ? t(
        'profile.reply_stats.rate_and_time',
        'Replies to {percent}% of first messages, usually within {time}',
        {percent: stats.replyRate, time},
      )
    : t('profile.reply_stats.rate', 'Replies to {percent}% of first messages', {
        percent: stats.replyRate,
      })
}

function useReplyTimeText(ms: number | null | undefined) {
  const t = useT()
  if (ms == null) return null
  const {unit, count} = replyTimeBucket(ms)
  if (unit === 'hour') return t('profile.reply_stats.within_hour', 'an hour')
  if (unit === 'hours') return t('profile.reply_stats.within_hours', '{count} hours', {count})
  return t('profile.reply_stats.within_days', '{count} days', {count})
}

/**
 * The owner's own figures, in the place other members see theirs: the counts behind the percentage
 * (which nobody else is sent), then, on a line of its own, the very sentence other members read. Or,
 * under the minimum, when it will appear.
 *
 * Two short lines, not one long sentence: joined, they ran past a hundred characters and left one
 * word on the second line. The verb is "reply" throughout, as in the heading and in the public line,
 * and the readers are "other members" in both states.
 */
export function OwnReplyStats(props: {stats: ReplyStats | null | undefined; className?: string}) {
  const {stats, className} = props
  const t = useT()
  const publicLine = useReplyStatsText(stats)
  const time = useReplyTimeText(stats?.medianReplyMs)
  if (!stats?.own) return null
  const {received, replied} = stats.own

  // The window is not spelled out in the sentence (Martin, 2026-11-28): "you received 7 to 90 days
  // ago" explained the query, not the figure. What can puzzle a member is that a message from the
  // last few days is not in the count yet, and that goes in the note behind the info icon.
  const firstLine = publicLine
    ? t(
        'profile.reply_stats.own_counts',
        'You replied to {replied} of {received} first messages.',
        {
          replied,
          received,
        },
      )
    : // Under the minimum, the same two lines: where the member stands, then what it takes.
      received === 0
      ? t('profile.reply_stats.own_received_none', 'No first messages counted yet.')
      : received === 1
        ? t('profile.reply_stats.own_received_one', '1 first message counted so far.')
        : t('profile.reply_stats.own_received', '{received} first messages counted so far.', {
            received,
          })
  const secondLine = publicLine
    ? // In the second person, not a quotation of the public line: "Other members see that you reply
      // to 67% of first messages" (Martin, 2026-11-28). The figures are the ones they are shown.
      time
      ? t(
          'profile.reply_stats.own_others_see_rate_and_time',
          'Other members see that you reply to {percent}% of first messages, usually within {time}.',
          {percent: stats.replyRate, time},
        )
      : t(
          'profile.reply_stats.own_others_see_rate',
          'Other members see that you reply to {percent}% of first messages.',
          {percent: stats.replyRate},
        )
    : t(
        'profile.reply_stats.own_below_minimum',
        'Other members see how often you reply once {min} are counted.',
        {min: MIN_FIRST_MESSAGES_FOR_REPLY_RATE},
      )

  return (
    <div
      className={cn('space-y-2 text-small text-fg-muted', className)}
      data-testid="own-reply-stats"
    >
      <p>
        {firstLine}{' '}
        <InfoTooltip
          size="sm"
          text={t(
            'profile.reply_stats.own_recent_note',
            'First messages from the last {days} days are not counted yet, so you have time to reply.',
            {days: REPLY_RATE_MIN_AGE_DAYS},
          )}
        />
      </p>
      <p>{secondLine}</p>
    </div>
  )
}
