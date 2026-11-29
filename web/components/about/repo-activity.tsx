import {ReactNode} from 'react'
import {AboutFigure} from 'web/components/about/about-layout'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useT} from 'web/lib/locale'

/**
 * Open-source activity as evidence for "Community Owned / no VC" (A6 in docs/marketing-visuals.md).
 *
 * A2 — a genuine photo of the people behind the project — is the better version of this claim and is
 * still open, because it needs consent only Martin can collect. This is the half that needs nobody's
 * consent: the repo is public, so its contributor count, stars and commit recency are already facts a
 * reader can check, and they say the thing the card asserts.
 *
 * **Our components, not a screenshot of GitHub.** H2 rejected embedding a third-party contributor
 * graph for two reasons that still hold: it is stale the moment it is captured, and it is not Compass
 * pixels on a page whose other visuals are. Rendering live numbers in our own type also survives a
 * restyle and translates properly.
 *
 * **Proxied through our API** (`repo-stats`), not fetched from the browser. Unauthenticated GitHub
 * allows 60 requests/hour per IP; a public page calling it directly would spend that budget on its
 * own visitors and start rendering nothing. The endpoint caches for six hours.
 *
 * Renders nothing when the upstream call fails, and each number is independently omitted when only
 * that one is missing — a fabricated or zeroed count would undercut the exact claim being made.
 *
 * Since the about page became a letter with a margin (docs/ui-redesign-plan.md, phase 6) this is a
 * figure in that margin: label and value pairs and the link to the source. The heading and the
 * sentence it used to carry are now the page's own prose, and the icon tile beside each number is
 * gone with the rest of the page's icons.
 */

function Metric({value, label}: {value: ReactNode; label: string}) {
  return (
    // A label and its value on one line, with no rule between the pairs: the column lines them up
    // (docs/ui-guidelines.md §3, "label-and-value pairs").
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-small text-fg-muted">{label}</dt>
      <dd className="m-0 min-w-0">
        <div className="flex items-center gap-2 text-small font-semibold tabular-nums text-fg">
          {/* The recency stat is the one signal that survives when the counts are still under their
              display floors, so it carries the "the project is alive" claim on its own. The pulse makes
              that read at a glance instead of asking the reader to parse a date. motion-safe so
              reduced-motion visitors just get the static dot.
              The pulse went with the redesign of the page as a letter: nothing on it moves by
              itself, and a blinking dot in the margin pulled the eye from the paragraph beside it.
              The dot stays, still.
              The dot is gone too: still, it read as a "live" light beside a figure that may say
              "9 days ago", and the accent is not for decoration. */}
          {value}
        </div>
      </dd>
    </div>
  )
}

/** "3 days ago" / "today" — enough to show the project is alive without implying more precision. */
function daysAgoLabel(date: Date, t: ReturnType<typeof useT>) {
  const days = Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000))
  if (days <= 0) return t('about.decides.repo_today', 'today')
  if (days === 1) return t('about.decides.repo_yesterday', 'yesterday')
  return t('about.decides.repo_days_ago', '{count} days ago', {count: days})
}

export function RepoActivity() {
  const t = useT()
  const {data} = useAPIGetter('repo-stats', {})

  if (!data) return null

  // The Date survives the wire as a Date via the schema's Zod serialization, but a cached response
  // rehydrated from a string would not — normalise rather than trust it.
  const lastCommit = data.lastCommitTime ? new Date(data.lastCommitTime) : null
  const hasValidCommit = !!lastCommit && !isNaN(lastCommit.getTime())

  // A contributor or star count only supports the "community owned" claim once it is large enough to
  // read as momentum; below these floors the honest move is to omit the number rather than sit a small
  // one next to a sentence about being community-owned. Recency has no floor — "changed this week" is
  // proof of life whatever the other two say — so in practice this block is usually just that one stat,
  // and the layout below treats one metric as its normal case, not a degenerate one.
  const CONTRIBUTORS_FLOOR = 10
  const STARS_FLOOR = 50
  const metrics: {value: ReactNode; label: string}[] = []
  if (data.contributors !== null && data.contributors >= CONTRIBUTORS_FLOOR)
    metrics.push({
      value: data.contributors,
      label: t('about.decides.repo_contributors', 'Contributors'),
    })
  if (data.stars !== null && data.stars >= STARS_FLOOR)
    metrics.push({
      value: data.stars,
      label: t('about.decides.repo_stars', 'GitHub stars'),
    })
  if (hasValidCommit)
    metrics.push({
      value: daysAgoLabel(lastCommit as Date, t),
      label: t('about.decides.repo_last_commit', 'Last change to the code'),
    })

  // Every count fell below its display floor and there is no commit date — nothing here earns a heading.
  if (metrics.length === 0) return null

  // {
  //   /* Section and label live in here rather than in the page, so that a failed GitHub call takes
  //         the whole section with it instead of leaving a heading over nothing. */
  // }
  return (
    // <Section>
    // <SectionLabel>{t('about.repo.label', 'Built in the open')}</SectionLabel>
    // Unframed, and at the page's one 24px heading size. Boxed, this sat directly under `VoteEvidence`'s box — two
    // identical rectangles closing the governance section, which is the shape the rest of the page just
    // shed. The rule-topped metric row below already gives the block its own edge.
    <AboutFigure>
      {/* A footer bar, not a grid: the metric count is usually one (the counts sit below their display
          floors), and one cell in a three-column grid reads as broken. In the margin that became a
          short list of pairs under a hairline, which reads the same with one row or three. */}
      <dl className="m-0 flex flex-col gap-2 border-t border-line pt-3">
        {metrics.map((m) => (
          <Metric key={m.label} value={m.value} label={m.label} />
        ))}
      </dl>
    </AboutFigure>
    // </Section>
  )
}
