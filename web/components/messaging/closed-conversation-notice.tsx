import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * What replaces the composer in a closed 1:1 conversation (docs/closed-conversations.md).
 *
 * - `me`: the member closed it. They can read it and reopen it; the other side cannot write to them
 *   meanwhile.
 * - `other`: the other member closed it. The one sentence on what that means ("about fit") lives
 *   here and nowhere else in the thread, in one of two wordings: a close right after the first
 *   message (with or without a decline) is a no to the opener; a close after the closer had written
 *   is stopping after an exchange.
 */
export function ClosedConversationNotice(props: {
  closedBy: 'me' | 'other'
  /** The other member's first name. */
  name: string
  /** The closer wrote something other than a decline before closing. */
  afterExchange?: boolean
  onReopen?: () => void
  reopening?: boolean
  className?: string
}) {
  const {closedBy, name, afterExchange, onReopen, reopening, className} = props
  const t = useT()

  return (
    <Col
      className={cn(surface, 'p-4 m-2 items-center gap-2 text-center', className)}
      data-testid={closedBy === 'me' ? 'closed-by-me-notice' : 'closed-by-other-notice'}
    >
      {closedBy === 'me' ? (
        <>
          <p className="text-fg text-small font-medium">
            {t('messages.closed.by_me', 'You closed this conversation.')}
          </p>
          <p className="text-fg-muted text-small">
            {t('messages.closed.by_me_hint', "{name} can't write to you unless you reopen it.", {
              name,
            })}
          </p>
          <Button size="sm" color="secondary" onClick={onReopen} loading={reopening}>
            {t('messages.closed.reopen', 'Reopen')}
          </Button>
        </>
      ) : (
        <>
          <p className="text-fg-muted text-small">
            {afterExchange
              ? t(
                  'messages.closed.by_other_after_exchange',
                  "{name} closed this conversation, so you can't reply. Stopping after a few messages is usually about fit (shared goals and values) between you two, not about your worth. You gave it a real try, and that was worth doing.",
                  {name},
                )
              : t(
                  'messages.closed.by_other_right_away',
                  "{name} closed this conversation, so you can't reply. A no this early is about fit (shared goals and values) between you two, not about your worth. It took care to write to them, and that was worth doing.",
                  {name},
                )}
          </p>
          <p className="text-fg-muted text-small">
            {t('messages.closed.find_it', "You'll find it under Closed conversations.")}
          </p>
        </>
      )}
    </Col>
  )
}
