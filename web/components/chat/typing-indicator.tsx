import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'

/**
 * Three hopping dots in an incoming-message bubble, drawn where their next message will appear. The
 * animation lives in `globals.css` (`.typing-dot`).
 */
export function TypingIndicator(props: {names: string[]}) {
  const {names} = props
  const t = useT()
  const label =
    names.length === 1
      ? t('messages.typing_one', '{name} is typing…', {name: names[0]})
      : t('messages.typing_many', 'Several people are typing…')

  return (
    <Row className="mt-2 items-end" role="status">
      {/* Their bubble, still being written: its ground, hairline and corners (`MessageBubble`, with
          the top corner of a run's first message rounded). It was white with no edge on the near-white
          page, `rounded-media`, and its dots `surface-sunken`, 1.2:1 against it: close to invisible. */}
      <div
        className="bg-surface border border-line flex h-9 items-center gap-1 rounded-field rounded-bl-none px-4"
        title={label}
      >
        {/* `fg-muted`, 6.3:1 on the bubble in light and 8.8:1 in dark; at the animation's dimmest
            (`.typing-dot`, 75% opacity) still 3.6:1 and 5.4:1. */}
        {[0, 1, 2].map((i) => (
          <span key={i} aria-hidden className="typing-dot bg-fg-muted block size-2 rounded-full" />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </Row>
  )
}
