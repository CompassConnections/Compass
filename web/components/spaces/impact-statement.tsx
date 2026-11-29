import {IMPACT_PATHS, type ImpactPath} from 'common/spaces'
import {useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Checkbox} from 'web/components/widgets/checkbox'
import {fieldHelp} from 'web/components/widgets/form-field'
import {itemTitle, sectionTitle} from 'web/components/widgets/headings'
import {useT} from 'web/lib/locale'

type T = ReturnType<typeof useT>

/** The four paths as a member picks them: how they say it, and what each one means. */
export const impactPathChoices = (t: T): {path: ImpactPath; label: string; help: string}[] => [
  {
    path: 'work',
    label: t('spaces.path.work', 'Through my work'),
    help: t('spaces.path.work.help', 'A job or career chosen for what it does for others.'),
  },
  {
    path: 'giving',
    label: t('spaces.path.giving', 'Through my giving'),
    help: t('spaces.path.giving.help', 'A standing commitment to give a share of what I earn.'),
  },
  {
    path: 'time',
    label: t('spaces.path.time', 'Through my time'),
    help: t(
      'spaces.path.time.help',
      'Regular unpaid work: volunteering, organising, running a project.',
    ),
  },
  {
    path: 'preparing',
    label: t('spaces.path.preparing', "I'm preparing to"),
    help: t(
      'spaces.path.preparing.help',
      'Studying, changing career or learning how to help, and not there yet.',
    ),
  },
]

/** The paths as tick boxes, several allowed. Used on joining, in settings and in onboarding. */
export function ImpactPathPicker(props: {
  value: ImpactPath[]
  onChange: (paths: ImpactPath[]) => void
  disabled?: boolean
}) {
  const {value, onChange, disabled} = props
  const t = useT()
  return (
    <Col className="gap-3">
      {impactPathChoices(t).map(({path, label, help}) => (
        <div key={path}>
          <Checkbox
            // No side padding: the boxes sit on the left edge of the labels above them.
            className="px-0"
            label={label}
            checked={value.includes(path)}
            disabled={disabled}
            toggle={(checked) =>
              onChange(IMPACT_PATHS.filter((p) => (p === path ? checked : value.includes(p))))
            }
          />
          {/* Under the label, not under the box: the checkbox and its gap. */}
          <p className={`${fieldHelp} pl-8`}>{help}</p>
        </div>
      ))}
    </Col>
  )
}

/**
 * How a member joins the Impact space (docs/spaces.md §5.1): one statement to confirm, and the ways
 * they act on it. Self-declared; no moderator is involved. "Not really" is an honest answer and is
 * given an honest reply by the caller.
 */
export function ImpactStatement(props: {
  busy?: boolean
  onConfirm: (paths: ImpactPath[]) => void
  onDecline: () => void
}) {
  const {busy, onConfirm, onDecline} = props
  const t = useT()
  const [paths, setPaths] = useState<ImpactPath[]>([])
  return (
    <Col className="gap-5" data-testid="impact-statement">
      <h2 className={sectionTitle}>{t('spaces.impact.statement.title', 'Is this you?')}</h2>
      <blockquote className="border-line-strong text-fg border-l-2 pl-4 text-lead">
        {t(
          'spaces.impact.statement.text',
          'Helping others is a central part of my life. I act on it through my work, my giving or my time, or I am preparing to.',
        )}
      </blockquote>
      <Col className="gap-3">
        <h3 className={itemTitle}>{t('spaces.impact.statement.how', 'How do you act on it?')}</h3>
        <ImpactPathPicker value={paths} onChange={setPaths} disabled={busy} />
      </Col>
      <Row className="flex-wrap gap-3">
        <Button
          color="primary"
          size="lg"
          onClick={() => onConfirm(paths)}
          disabled={busy || paths.length === 0}
          loading={busy}
        >
          {t('spaces.impact.statement.yes', 'Yes, this is me')}
        </Button>
        <Button color="secondary" size="lg" onClick={onDecline} disabled={busy}>
          {t('spaces.impact.statement.no', 'Not really')}
        </Button>
      </Row>
    </Col>
  )
}
