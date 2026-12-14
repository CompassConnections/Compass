import {
  FactorKey,
  FactorResult,
  getOverallCompatibility,
  getSharedOptions,
  ProfileForScoring,
} from 'common/profiles/compatibility-factors'
import {CompatibilityScore} from 'common/profiles/compatibility-score'
import {getTransLeftOut} from 'common/profiles/compatibility-util'
import {Profile} from 'common/profiles/profile'
import {clamp} from 'lodash'
import Link from 'next/link'
import {useMemo} from 'react'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS, SCROLLABLE_MODAL_CLASS} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {useCompatibilityFactorLabels} from 'web/components/profile/compatibility-factor-labels'
import {CompatibilityScoreBar, isLowScore} from 'web/components/widgets/compatible-badge'
import {linkClass} from 'web/components/widgets/site-link'
import {shortenName} from 'web/components/widgets/user-link'
import {useProfile} from 'web/hooks/use-profile'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Every factor behind the number, with its weight and likely range.
 *
 * Computed here, in the browser, from the two profiles already on the page plus the stored prompt
 * score — the same `getOverallCompatibility` the backend ran. Nothing is fetched to open it.
 *
 * The number at the top is the **stored** one, not the recompute. The backend scores each pair on
 * both members' whole profiles, while the browser only holds the fields this reader is allowed to
 * see (docs/profile-visibility.md): a field the other person keeps private arrives blank, so the rows
 * below show it as unknown and a total summed from them would drift from the score on the card. A
 * hidden field is deliberately indistinguishable from an unset one here, so the note under the rows
 * is always shown rather than only when something is hidden.
 */
export function CompatibilityBreakdownModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  profile: Profile
  compatibility: CompatibilityScore
  /**
   * The other side of the pair when it is not the signed-in member — the admin ranking page compares
   * two arbitrary members. Defaults to your own profile.
   */
  viewer?: Profile
}) {
  const {open, setOpen, profile, compatibility, viewer} = props
  const t = useT()
  const own = useProfile()
  const you = viewer ?? own
  const labels = useCompatibilityFactorLabels()

  const result = useMemo(() => {
    if (!you) return undefined
    const prompt = compatibility.prompt
      ? {...compatibility.prompt, sharedAnswers: compatibility.sharedAnswers}
      : undefined
    return getOverallCompatibility(you as ProfileForScoring, profile, prompt)
  }, [you, profile, compatibility])

  const shared = useMemo(
    () => (you ? getSharedOptions(you as ProfileForScoring, profile) : []),
    [you, profile],
  )

  const name = shortenName(profile.user.name)
  // The caveat below is worded for the band the number falls in — the stored number, which is the
  // one computed on both whole profiles and the one the card shows.
  const score = compatibility.score

  return (
    <Modal open={open} setOpen={setOpen} size="lg">
      {/* The scroll container is an inner column, never the Modal wrapper: the close button hangs
          above the wrapper's top edge, and an overflow on the wrapper clips it away. */}
      <Col className={cn(MODAL_CLASS, PANEL_CLASS, 'items-stretch!')}>
        <Col
          className={cn(
            'scrollbar-subtle min-h-0 w-full flex-1 gap-6 pb-4 pr-4',
            SCROLLABLE_MODAL_CLASS,
          )}
        >
          <h2 className="font-heading text-fg m-0 text-lead">
            {viewer
              ? t('compatibility.breakdown.title_pair', '{a} and {b}', {
                  a: shortenName(viewer.user.name),
                  b: name,
                })
              : t('compatibility.breakdown.title', 'Your compatibility with {name}', {name})}
          </h2>

          {result?.kind === 'scored' && (
            <>
              <CompatibilityScoreBar
                compatibility={{
                  score: compatibility.score,
                  low: compatibility.low ?? result.low,
                  high: compatibility.high ?? result.high,
                  sharedAnswers: compatibility.sharedAnswers ?? result.sharedAnswers,
                  confidence: compatibility.confidence ?? result.confidence,
                }}
              />

              <FactorList
                title={t('compatibility.breakdown.counted', 'What it is made of')}
                factors={ordered(result.factors).filter(([, f]) => !f.blank)}
                labels={labels.factor}
                sharedAnswers={result.sharedAnswers}
                sharedItems={shared.map((s) => s.name)}
              />

              <FactorList
                title={t('compatibility.breakdown.blank', 'Unknown: missing on one side')}
                intro={t(
                  'compatibility.breakdown.blank_intro',
                  'Counted at half weight with a wide range. Filling these in, on either profile, settles them.',
                )}
                factors={ordered(result.factors).filter(([, f]) => f.blank)}
                labels={labels.factor}
                sharedAnswers={result.sharedAnswers}
                muted
              />

              <p className="text-fg-muted m-0 text-small">
                {t(
                  'compatibility.breakdown.whole_profile_note',
                  'The score at the top is computed on the whole profiles. The rows only use what they let you see, so they may not add up to it exactly.',
                )}
              </p>
            </>
          )}

          {result?.kind === 'dealbreaker' && (
            <Col className="gap-2">
              <span className="text-fg font-semibold">
                {t('compatibility.not_a_match', 'Not a fit')}
              </span>
              <ul className="text-fg-muted m-0 list-disc pl-5 text-small">
                {result.dealbreakers.map((key) => (
                  <li key={key}>
                    {key === 'gender' && you
                      ? labels.genderDealbreaker(getTransLeftOut(you, profile))
                      : labels.dealbreaker[key]}
                  </li>
                ))}
              </ul>
            </Col>
          )}

          <p className="text-fg-muted m-0 text-small">
            {t(
              'compatibility.breakdown.formula',
              'The score is a weighted geometric mean of the rows above, so one bad row on something that matters pulls your compatibility down rather than averaging out.',
            )}{' '}
          </p>
          {/* The caveat the number needs, where the number is: a percentage with two decimals of
            breakdown reads as a measurement, and it is not one. */}
          <p className="text-fg-muted border-line m-0 border-t pt-4 text-small">
            {score < 0.5
              ? t(
                  'compatibility.breakdown.disclaimer_low',
                  'This is only a rough estimate. Since your score is below 50%, the two of you most likely clash on a dealbreaker: something one of you needs that the other does not offer. Still, the number is not a verdict. Stay open-minded and connect with different people to find out what works for you.',
                )
              : score <= 0.8
                ? t(
                    'compatibility.breakdown.disclaimer_mid',
                    'This is only a rough estimate. Since your score is between 50% and 80%, the two of you may or may not be compatible: the rows above show where you agree and where you differ, so make your own judgment. Stay open-minded and connect with different people to find out what works for you.',
                  )
                : t(
                    'compatibility.breakdown.disclaimer_high',
                    'This is only a rough estimate. Since your score is above 80%, this person looks like a good fit, but that does not mean you will get along for sure: it makes this person one promising candidate among many. So stay open-minded and connect with different people to find out what works for you.',
                  )}{' '}
            <Link href="/compatibility-score" className={cn('text-accent-fg', linkClass)}>
              {t(
                'compatibility.breakdown.how',
                'How the score is computed and the evidence behind',
              )}
            </Link>
          </p>
        </Col>
      </Col>
    </Modal>
  )
}

/**
 * Same height as the answer modal, the tallest in the app: the row list is long. On phones the
 * panel sits at the bottom and the 5rem it leaves above is where the Modal's close button lands,
 * below the status bar (--hloss already subtracts the native safe areas). On larger screens the
 * panel grows with its content up to 8rem short of the viewport, which keeps the button on screen
 * with the wrapper's vertical margins.
 */
const PANEL_CLASS =
  'h-[calc(100dvh-var(--hloss)-5rem)]! sm:h-auto! sm:max-h-[calc(100dvh-var(--hloss)-8rem)]'

const ordered = (factors: Record<FactorKey, FactorResult>) =>
  Object.entries(factors) as [FactorKey, FactorResult][]

function FactorList(props: {
  title: string
  intro?: string
  factors: [FactorKey, FactorResult][]
  labels: Record<FactorKey, string>
  sharedAnswers: number
  sharedItems?: string[]
  muted?: boolean
}) {
  const {title, intro, factors, labels, sharedAnswers, sharedItems, muted} = props
  const t = useT()
  if (!factors.length) return null
  return (
    <Col className="gap-3">
      <div>
        <h3 className="microcaps text-accent-fg font-dm-sans m-0 font-normal uppercase">{title}</h3>
        {intro && <p className="text-fg-subtle m-0 mt-1 text-caption">{intro}</p>}
      </div>
      <Col className={cn('gap-3', muted && 'opacity-70')}>
        {factors.map(([key, f]) => (
          <FactorRow
            key={key}
            label={
              key === 'prompts' && sharedAnswers > 0
                ? `${labels[key]} · ${t('compatibility.breakdown.shared_answers', '{count} shared', {count: String(sharedAnswers)})}`
                : labels[key]
            }
            factor={f}
            detail={key === 'shared_options' && sharedItems?.length ? sharedItems : undefined}
          />
        ))}
      </Col>
    </Col>
  )
}

/** One factor: label and weight, the point and its range, and a hairline track with the band. */
function FactorRow(props: {label: string; factor: FactorResult; detail?: string[]}) {
  const {label, factor, detail} = props
  const score = Math.round(clamp(factor.score, 0, 1) * 100)
  const low = Math.round(clamp(factor.low, 0, 1) * 100)
  const high = Math.round(clamp(factor.high, 0, 1) * 100)
  const lowScore = isLowScore(factor.score)
  return (
    <div className="flex flex-col gap-1.5" data-testid="compatibility-factor-row">
      <Row className="items-baseline justify-between gap-3">
        <span className="text-fg text-small">
          {label}{' '}
          <span className="text-fg-subtle text-caption tabular-nums">
            ×{formatWeight(factor.weight)}
          </span>
        </span>
        <span
          className={cn(
            'shrink-0 text-small tabular-nums',
            lowScore ? 'text-danger-fg font-medium' : 'text-fg-muted',
          )}
        >
          {score}%{' '}
          <span className="text-fg-subtle text-caption">
            {low}–{high}%
          </span>
        </span>
      </Row>
      {/* Same grammar as the score bar: a band for the range, a dot for the point. */}
      <div className="relative h-3 w-full" aria-hidden>
        <div className="bg-surface-sunken absolute inset-x-0 top-1/2 h-px -translate-y-1/2" />
        <div
          className={cn(
            'absolute top-1/2 h-1 -translate-y-1/2 rounded-full',
            lowScore ? 'bg-danger/30' : 'bg-accent/30',
          )}
          style={{left: `${low}%`, width: `${high - low}%`}}
        />
        <div
          className={cn(
            'ring-surface absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2',
            lowScore ? 'bg-danger' : 'bg-accent',
          )}
          style={{left: `${score}%`}}
        />
      </div>
      {detail && <span className="text-fg-subtle text-caption">{detail.join(' · ')}</span>}
    </div>
  )
}

const formatWeight = (w: number) => (Number.isInteger(w) ? String(w) : w.toFixed(1))
