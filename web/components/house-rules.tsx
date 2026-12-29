import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export type HouseRule = {title: string; text: string}

/**
 * The four rules for writing to someone on Compass, in one place so the onboarding, the about page
 * and the home page state the same thing in the same words.
 *
 * Framed as behaviour, not character. "Altruistic, introspective, not into looks" is who we hope
 * joins, but it is unverifiable and reads as gatekeeping, which scares off the shy genuine people
 * who worry they are not deep enough. What someone does in a first message is enforceable and sounds
 * fair, and each rule names its consequence — the enforcement is real (see
 * `common/src/moderation/first-message.ts` and `docs/first-messages.md`), and a rule without one
 * reads as a suggestion.
 *
 * The terms state these in the "Writing to someone" part of their "Community standards" section
 * (`web/public/md/terms.md` and its `fr/` and `de/` translations), in the same words (the terms add
 * what happens to a generic message) plus two rules
 * the app enforces elsewhere (write your own profile first, respect what they are looking for) and
 * the one on links, which the composer explains when it applies;
 * change one, change the other. Since 2026-12-29 the model review judges obvious abuse alone, so the code enforces
 * the third rule and the length only: the first, second and fourth rest on members' reports
 * (docs/first-messages.md, "What the rules do not catch"). `/values` no longer lists rules, it links to the terms.
 */
export function useHouseRules(): HouseRule[] {
  const t = useT()
  return [
    {
      title: t('house_rules.read.title', 'React to what they wrote'),
      text: t(
        'house_rules.read.text',
        'Your first message must pick up something specific from the profile: a value, a vision for their relationship, a prompt answer, a cause.',
      ),
    },
    {
      title: t('house_rules.values.title', 'Be curious about what they value'),
      text: t(
        'house_rules.values.text',
        'Ask what matters to them, what they believe and what they want from a relationship, not only what they do on weekends.',
      ),
    },
    {
      title: t('house_rules.once.title', "Don't send copy-pasted messages"),
      text: t(
        'house_rules.once.text',
        'A first message that matches one you already sent to someone else puts your account on hold for review.',
      ),
    },
    {
      title: t('house_rules.looks.title', 'Don’t open on looks'),
      // v2: the hold came from the model review, which judges obvious abuse alone since 2026-12-29. What is left is members'
      // reports, which do hold an account (docs/automatic-moderation.md).
      text: t(
        'house_rules.looks.text.v2',
        'Comments on someone’s appearance get reported, and reports put an account on hold.',
      ),
    },
  ]
}

/**
 * The rules as a numbered list. Numbered rather than ticked: the onboarding's `Bullets` marks
 * things you get, and these are things you do.
 *
 * `titlesOnly` drops the sentence under each rule, for the onboarding screen, which states the
 * consequence once in its footer.
 */
export function HouseRulesList({
  className,
  dense,
  titlesOnly,
}: {
  className?: string
  dense?: boolean
  titlesOnly?: boolean
}) {
  const rules = useHouseRules()
  return (
    <ol className={cn(dense ? 'space-y-3' : 'space-y-5', className)}>
      {rules.map((rule, i) => (
        <li key={rule.title} className="flex items-start gap-3">
          <span
            className={cn(
              'flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold tabular-nums text-accent-fg ring-1 ring-accent/30',
              dense ? 'mt-0.5 size-icon-lg text-caption' : 'size-8 text-small',
            )}
          >
            {i + 1}
          </span>
          <div className="min-w-0">
            {/* Semibold sets a title apart from its sentence. Alone, four bold lines in a row are just
                loud, so the titles drop to regular weight. */}
            <div className={cn('leading-snug text-fg', !titlesOnly && 'font-semibold')}>
              {rule.title}
            </div>
            {!titlesOnly && (
              <div
                className={cn(
                  'text-fg-muted leading-relaxed',
                  dense ? 'mt-0.5 text-small' : 'mt-1 text-small',
                )}
              >
                {rule.text}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
