import {Placement} from '@floating-ui/react'
import {SparklesIcon} from '@heroicons/react/24/outline'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The mark beside a feature that sends something to an AI model: a small "AI" with a tooltip that
 * says which model, what is sent to it and what its answer does.
 *
 * One mark for every such place, so a member learns it once: auto-fill (text, link and voice), the
 * check of a first message, the duplicate check of a new interest, cause or line of work, the help
 * assistant and a draft profile prepared from a public page. A feature that calls a model and has
 * no mark is a bug: add one where its result shows.
 *
 * A member can turn third-party AI off (docs/third-party-ai.md). The mark on a first message stands
 * only where the person written to has it on, and the features that would send the member's own
 * material are not drawn for them at all.
 *
 * The sentences must agree with the FAQ ("Where does Compass use AI?") and the privacy policy ("AI
 * features, and what we send them"), provider names included: change them together.
 *
 * A button, as in `StatBaseNote`: the tooltip opens on tap (there is no hover on a phone) and from
 * the keyboard, and the sentence is in the button's accessible name, so a screen reader hears it
 * without opening anything. `fg-muted`, not `fg-subtle`: text under 14px is never the quietest step.
 *
 * The focus outline sits on the button's edge (offset 0): the button's padding reaches 4px into the
 * gap to the label, and the usual 2px offset put the outline against the label's last letter.
 *
 * The open tooltip is a div drawn beside the button, so the mark cannot stand inside a `<p>`.
 */
export function AiMark(props: {
  /** What the tooltip says: the model, what it is sent, what its answer does. */
  text: string
  className?: string
  placement?: Placement
}) {
  const {text, className, placement} = props
  const t = useT()
  const label = t('ai_mark.label', 'AI')
  return (
    <Tooltip text={text} placement={placement} className={cn('inline-flex shrink-0', className)}>
      <button
        type="button"
        aria-label={`${label}. ${text}`}
        className="-m-1 inline-flex cursor-help items-center gap-0.5 rounded-full p-1 text-caption font-medium text-fg-muted transition-colors hover:text-fg focus-visible:text-fg focus-visible:outline-offset-0"
        data-testid="ai-mark"
      >
        <SparklesIcon className="size-icon-xs" aria-hidden />
        {label}
      </button>
    </Tooltip>
  )
}
