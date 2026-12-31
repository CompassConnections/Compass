import {Switch} from '@headlessui/react'
import {Row} from 'web/components/layout/row'
import {fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import ShortToggle from 'web/components/widgets/short-toggle'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The words of the member's switch over third-party AI (`profiles.third_party_ai`,
 * docs/third-party-ai.md), in one place for the two screens that offer it: the signup step that asks
 * who can see the profile, and the Privacy section of the settings.
 *
 * Framed as what the AI does for the member (Martin, 2026-12-29): fewer abusive and scam first
 * messages, and a profile filled from a text, a link or their voice. And as what it is today, models
 * run by a third party. Nothing here promises a model we would host ourselves: that is an
 * intention, and the switch must describe what turning it on does now.
 *
 * Reworded by Martin on 2026-12-30, in two paragraphs: what AI brings, with "until we host our
 * own" (the intention is now said, as an intention) and that the providers do not train on what
 * they are sent; then how to refuse it. The second names what "off" stops as it is built, and no
 * more: a first message the member writes to someone who has the switch on is still read
 * (the tooltip says so), so it does not say that nothing of theirs ever reaches an AI.
 *
 * Since 2026-12-31 no first message goes to a model at all (`OPENER_REVIEW_MODE` is `off`): the
 * protection against bad actors is out of the first paragraph, and Martin's own sentence for the
 * second ("your full experience on Compass ... will never use AI") is true. If the check comes
 * back, the first paragraph gets its protection back and the second has to name the exception again.
 *
 * The sentences must agree with the FAQ ("Where does Compass use AI?") and the privacy policy,
 * provider names included: change them together.
 */
export function useThirdPartyAiText() {
  const t = useT()
  return {
    label: t('third_party_ai.label', 'AI features'),
    benefits: t(
      'third_party_ai.benefits',
      "With AI, you get a faster way to fill in your profile and quick answers about Compass. Until we host our own, it runs on third-party models that don't use your data for training.",
    ),
    off: t(
      'third_party_ai.off',
      'Prefer no AI? Turn it off: your full experience on Compass, including any data you enter, will never use AI.',
    ),
  }
}

/**
 * The switch as the signup step shows it, under the choice of who can see the profile: a new
 * member decides before the auto-fill step, which is skipped when it is off, and before anyone can
 * write to them. On unless they turn it off.
 */
export function ThirdPartyAiField(props: {checked: boolean; onChange: (checked: boolean) => void}) {
  const {checked, onChange} = props
  const t = useT()
  const text = useThirdPartyAiText()
  return (
    <Switch.Group
      as="div"
      className="mt-6 flex flex-col gap-1.5"
      data-testid="third-party-ai-field"
    >
      <Row className="items-center justify-between gap-4">
        {/* No "AI" mark beside the label (Martin, 2026-12-31): the label says it, and the mark's
            tooltip had nothing left to add to the two paragraphs below. */}
        <Switch.Label className={cn(fieldLabel, 'cursor-pointer')}>{text.label}</Switch.Label>
        <ShortToggle on={checked} setOn={onChange} testId="third-party-ai-toggle" />
      </Row>
      <p className={fieldHelp}>{text.benefits}</p>
      <p className={fieldHelp}>
        {text.off}{' '}
        {t('third_party_ai.change_later', 'You can change this later in Settings, under Privacy.')}
      </p>
    </Switch.Group>
  )
}
