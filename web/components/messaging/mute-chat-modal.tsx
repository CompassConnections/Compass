import {DAY_MS, HOUR_MS, WEEK_MS, YEAR_MS} from 'common/util/time'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {pillBase, pillColors} from 'web/components/widgets/choices-toggle-group'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

type Duration = 'hour' | 'eight_hours' | 'day' | 'week' | 'forever'

// "Forever" is a date a century out: the channel stores the time after which to notify again, and
// has no separate "never" value.
const DURATION_MS: Record<Duration, number> = {
  hour: HOUR_MS,
  eight_hours: 8 * HOUR_MS,
  day: DAY_MS,
  week: WEEK_MS,
  forever: 100 * YEAR_MS,
}

/**
 * Ends a mute, and resolves with the time it ended at, in ms. The mute is a time to stay quiet
 * until, so "now" ends it. Rejects when the server refused; the toast has said so by then.
 */
export const unmuteChat = async (channelId: number, t: ReturnType<typeof useT>) => {
  const now = Date.now()
  await toast.promise(
    api('update-private-user-message-channel', {
      channelId: channelId,
      notifyAfterTime: now,
    }),
    {
      loading: t('messages.unmute.toast.loading', 'Unmuting...'),
      success: t('messages.unmute.toast.success', 'Conversation unmuted'),
      error: t('messages.unmute.toast.error', 'Failed to unmute'),
    },
  )
  return now
}

/**
 * Pick how long to mute a conversation's notifications.
 *
 * The chat menu used to carry one item per duration ("Mute 1 day", "Mute forever"), which spent two
 * rows of a short menu on a single action and still offered only the two extremes. The menu now has
 * one "Mute" item, and the length is chosen here.
 */
export function MuteChatModal(props: {
  channelId: number
  open: boolean
  setOpen: (open: boolean) => void
  /** Called with the time the mute ends, in ms, once the server has it. */
  onMuted?: (until: number) => void
}) {
  const {channelId, open, setOpen, onMuted} = props
  const t = useT()
  const [duration, setDuration] = useState<Duration>('day')
  const [saving, setSaving] = useState(false)

  const options: {value: Duration; label: string}[] = [
    {value: 'hour', label: t('messages.mute.hour', '1 hour')},
    {value: 'eight_hours', label: t('messages.mute.eight_hours', '8 hours')},
    {value: 'day', label: t('messages.mute.day', '1 day')},
    {value: 'week', label: t('messages.mute.week', '1 week')},
    {value: 'forever', label: t('messages.mute.forever', 'Until I turn it back on')},
  ]

  const mute = async () => {
    setSaving(true)
    try {
      const until = Date.now() + DURATION_MS[duration]
      await toast.promise(
        api('update-private-user-message-channel', {
          channelId,
          notifyAfterTime: until,
        }),
        {
          loading: t('messages.mute.toast.loading', 'Muting...'),
          success: t('messages.mute.toast.success', 'Conversation muted'),
          error: t('messages.mute.toast.error', 'Failed to mute'),
        },
      )
      onMuted?.(until)
      setOpen(false)
    } catch {
      // The toast has already said so; the modal stays open for another try.
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} setOpen={setOpen} size="sm" compact>
      {/* `h-auto!`: MODAL_CLASS is a tall fixed-height sheet, and this is five pills and a button. */}
      <Col className={cn(MODAL_CLASS, 'h-auto! items-stretch gap-5 pb-6')}>
        <Col className="gap-1">
          <h2 className="font-heading text-title text-fg">
            {t('messages.mute.title', 'Mute this conversation')}
          </h2>
          <p className="text-small text-fg-muted">
            {t(
              'messages.mute.description.v2',
              'No push notifications or emails for new messages here. They still arrive in your inbox.',
            )}
          </p>
        </Col>
        <div
          role="radiogroup"
          aria-label={t('messages.mute.duration', 'Duration')}
          className="flex flex-row flex-wrap gap-2"
        >
          {options.map(({value, label}) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={duration === value}
              onClick={() => setDuration(value)}
              className={cn(pillBase, pillColors['indigo-dark'])}
            >
              {label}
            </button>
          ))}
        </div>
        <Row className="justify-end gap-2">
          <Button color="ghost" onClick={() => setOpen(false)}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button color="primary" onClick={mute} loading={saving} disabled={saving}>
            {t('messages.mute.confirm', 'Mute')}
          </Button>
        </Row>
      </Col>
    </Modal>
  )
}
