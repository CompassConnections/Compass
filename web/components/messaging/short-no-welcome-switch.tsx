import {fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import ShortToggle from 'web/components/widgets/short-toggle'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The sender's half of the kind decline (docs/closed-conversations.md, docs/reply-rates.md §4 B5):
 * shown wherever the first message of a 1:1 conversation is written. When on, the receiver reads
 * "{name} says a short "no" is a fine answer." under the message, beside "Not for me".
 *
 * A switch, like every other yes/no option in the app (the settings, the yes/no filters); a checkbox
 * is for picking several from a list. Laid out like `FilterSwitchRow`, without its padding and hover
 * fill: the text starts on the editor's left edge and the switch ends on its right one. It was a
 * checkbox at first, and its box sat against the left edge of the composer's scroller, which clips
 * sideways and cut the box's focus ring.
 *
 * A `<label>`, so a press anywhere on the row flips the switch and the switch is named by the text.
 */
export function ShortNoWelcomeSwitch(props: {
  /** The recipient's first name, as every other line of the composer names them. */
  name: string
  checked: boolean
  onChange: (checked: boolean) => void
  className?: string
}) {
  const {name, checked, onChange, className} = props
  const t = useT()
  return (
    <label
      className={cn(
        'flex w-full cursor-pointer select-none items-center justify-between gap-3 text-small',
        className,
      )}
      data-testid="short-no-welcome"
    >
      {/* `min-w-0`: the German label is long, and the name makes it longer; on a phone it wraps. */}
      <span className="min-w-0">
        {/* The same ink on and off: the switch alone says which. `FilterSwitchRow` dims an off row so
            the filters that are on stand out in a long list; here there is one row, and a dimmed
            label beside a pale track read as disabled. */}
        <span className={cn(fieldLabel, 'block')}>
          {t('send_message.short_no_welcome', 'Tell {name} a short "no" is a fine answer', {name})}
        </span>
        {/* Says what turning it on does: the line the recipient reads (`DeclineOffer`). */}
        <span className={cn(fieldHelp, 'block')}>
          {t('send_message.short_no_welcome_help', 'Shown under your message')}
        </span>
      </span>
      <ShortToggle on={checked} setOn={onChange} size="sm" />
    </label>
  )
}
