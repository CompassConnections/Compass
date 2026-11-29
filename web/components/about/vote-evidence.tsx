import {AboutFigure} from 'web/components/about/about-layout'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * A real proposal from /vote, on the about page (A1 in docs/marketing-visuals.md).
 *
 * The page asserts that the community governs the project and links to /vote in plain text. This is
 * the evidence for that assertion: a contested ballot — 11 for, 1 against, so it was a real vote and
 * not a formality — that ended in `Implemented`. Proposal → vote → shipped, and this particular
 * decision is one a reader can verify by trying to message someone from an unverified account.
 *
 * It used to be a screenshot of the live page, captured in both themes and at two widths. The
 * redesign (docs/ui-redesign-plan.md, phase 6) keeps the tally and drops the picture: a capture
 * cannot follow the theme or a restyle of the vote card, and its text was a few pixels tall on a
 * phone. So the ballot is set in the page's own type, with the numbers as they stand on /vote. They
 * are a record of a closed vote, written here once; if the proposal is ever reopened, change them
 * here too.
 *
 * The proposal's title is English only, as its author wrote it: translating it would mean
 * fabricating it. The labels around it are translated, so the point still lands in every locale.
 */
const PROPOSAL = {
  title: 'Require email verification before interacting with other people',
  for: 11,
  abstain: 0,
  against: 1,
}

export function VoteEvidence() {
  const t = useT()
  const total = PROPOSAL.for + PROPOSAL.abstain + PROPOSAL.against

  const tally = [
    {label: t('about.decides.vote_for', 'For'), count: PROPOSAL.for},
    {label: t('about.decides.vote_abstain', 'Abstain'), count: PROPOSAL.abstain},
    {label: t('about.decides.vote_against', 'Against'), count: PROPOSAL.against},
  ]

  return (
    <AboutFigure>
      <div className={cn(surface, 'p-5')}>
        <p lang="en" className="m-0 text-small font-medium leading-snug text-fg">
          {PROPOSAL.title}
        </p>
        <dl className="mb-0 mt-4 flex flex-col gap-2.5">
          {tally.map((row) => (
            <div key={row.label}>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-small text-fg-muted">{row.label}</dt>
                <dd className="m-0 text-small font-semibold tabular-nums text-fg">{row.count}</dd>
              </div>
              {/* The same bar as the distributions on /stats: a track, and the share of the ballots
                  cast. The width comes from the data, so it is set inline. */}
              <div
                aria-hidden
                className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-sunken"
              >
                <div
                  className="h-full rounded-full bg-accent-fg"
                  style={{width: `${(row.count / total) * 100}%`}}
                />
              </div>
            </div>
          ))}
        </dl>
        <p className="mb-0 mt-4 border-t border-line pt-3 text-small text-fg">
          {t('about.decides.vote_status', 'Status: implemented')}
        </p>
      </div>
    </AboutFigure>
  )
}
