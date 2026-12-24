import {DisplayUser} from 'common/api/user-types'
import {MessageAvatar} from 'web/components/chat/chat-message'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {getFirstName} from 'web/lib/util/first-name'

/**
 * Three hopping dots in an incoming-message bubble, drawn where their next message will appear. The
 * animation lives in `globals.css` (`.typing-dot`).
 *
 * In a 1:1 conversation there is one bubble and nothing beside it: there is only one person it could
 * be. In a group (`showAvatars`) each person typing has their own, with the avatar their messages
 * carry, so the dots say who is writing as their message will.
 */
export function TypingIndicator(props: {
  /** The other members with a message on its way, in the order they started. */
  typers: DisplayUser[]
  /** A group: the transcript draws avatars beside messages, so the dots get them too. */
  showAvatars?: boolean
  /** Who wrote the last message of the transcript. Their dots continue that run of messages:
   *  closer to it, left corners square, and the run's one avatar is beside the dots (the page hides
   *  the one beside their last message meanwhile). */
  lastSenderId?: string
  /** Given beside a group's members panel: the avatar shows that member there instead of leaving
   *  the conversation for their profile page, as the avatars beside messages do. */
  onSelectMember?: (userId: string) => void
}) {
  const {typers, showAvatars, lastSenderId, onSelectMember} = props
  const t = useT()
  if (typers.length === 0) return null

  const labelFor = (typer: DisplayUser) =>
    t('messages.typing_one', '{name} is typing…', {name: getFirstName(typer.name)})

  if (showAvatars) {
    return (
      <Col role="status">
        {typers.map((typer, i) => {
          const label = labelFor(typer)
          const continuesRun = i === 0 && typer.id === lastSenderId
          return (
            <Row
              key={typer.id}
              // The gaps of the transcript: `mt-1` inside a run, `mt-2` between two people.
              className={cn('items-end gap-1', continuesRun ? 'mt-1' : 'mt-2')}
              data-testid="typing-indicator-row"
              data-entering="other"
            >
              {/* The avatar stands on the bubble's bottom edge, as beside a message, so it does not
                  move when the dots turn into one. (It had `pb-1.5`, which centred the 24px avatar
                  on the 36px bubble, as `pb-2` centred it on the last line of a message.) */}
              <MessageAvatar
                beforeSameUser={false}
                username={typer.username}
                userAvatarUrl={typer.avatarUrl}
                userId={typer.id}
                onSelect={onSelectMember ? () => onSelectMember(typer.id) : undefined}
                selectLabel={t('messages.members_panel.show_profile', "Show {name}'s profile", {
                  name: getFirstName(typer.name),
                })}
              />
              <TypingDots label={label} continuesRun={continuesRun} />
              <span className="sr-only">{label}</span>
            </Row>
          )
        })}
      </Col>
    )
  }

  const label =
    typers.length === 1
      ? labelFor(typers[0])
      : t('messages.typing_many', 'Several people are typing…')

  return (
    <Row className="mt-2 items-end" role="status" data-entering="other">
      <TypingDots label={label} />
      <span className="sr-only">{label}</span>
    </Row>
  )
}

function TypingDots(props: {label: string; continuesRun?: boolean}) {
  const {label, continuesRun} = props
  return (
    // Their bubble, still being written: its ground, hairline and corners (`MessageBubble`, with
    // the top corner of a run's first message rounded). It was white with no edge on the near-white
    // page, `rounded-media`, and its dots `surface-sunken`, 1.2:1 against it: close to invisible.
    // After their own messages it is one more bubble of that run, both left corners square.
    <div
      className={cn(
        'bg-surface border border-line flex h-9 items-center gap-1 rounded-field px-4',
        // Grows in from the corner their message will grow from (`MessageBubble`).
        'bubble-in origin-bottom-left',
        continuesRun ? 'rounded-l-none' : 'rounded-bl-none',
      )}
      title={label}
    >
      {/* `fg-muted`, 6.3:1 on the bubble in light and 8.8:1 in dark; at the animation's dimmest
          (`.typing-dot`, 75% opacity) still 3.6:1 and 5.4:1. */}
      {[0, 1, 2].map((i) => (
        <span key={i} aria-hidden className="typing-dot bg-fg-muted block size-2 rounded-full" />
      ))}
    </div>
  )
}
