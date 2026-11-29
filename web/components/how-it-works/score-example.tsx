import {ReactNode} from 'react'
import {AboutFigure} from 'web/components/about/about-layout'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/** A pill as the prompt form draws them: filled gold for what you chose, outlined for the rest. */
function Pill(props: {children: ReactNode; chosen?: boolean}) {
  return (
    <span
      className={cn(
        'inline-flex w-fit whitespace-nowrap rounded-full border px-3 py-1 text-caption',
        props.chosen
          ? 'border-accent/30 bg-accent-soft text-accent-fg'
          : 'border-line bg-surface text-fg-muted',
      )}
    >
      {props.children}
    </span>
  )
}

function Input(props: {label: string; children: ReactNode}) {
  return (
    <div>
      <div className="mb-1.5 text-caption text-fg-muted">{props.label}</div>
      <div className="flex flex-wrap gap-1.5">{props.children}</div>
    </div>
  )
}

/**
 * The three inputs of the compatibility score, on one question from the prompt set: your answer, the
 * answers you would accept, and how much it matters. The last row works the example through, with
 * the same numbers as the scoring code in `common/src/profiles/compatibility-score.ts` (25 points
 * for "very important", none when their answer is not one you accept).
 *
 * It began as a copy of the diagram on the old home page. That one ended on a made-up "92%"; this
 * one ends on what the scoring code returns for these inputs, so the figure and the code agree.
 * (A few lines of that code used to be quoted under the text, kept in step by a test. They went in
 * 2026-11-27: the sentence beside this figure links to the file instead.)
 */
export function ScoreExample() {
  const t = useT()
  return (
    <AboutFigure
      caption={t(
        'about.how.score_caption',
        'One question, as the score reads it. The answers shown are an example.',
      )}
    >
      <div className={cn(surface, 'p-5')}>
        <p className="m-0 text-small font-medium text-fg">
          {t('about.how.score_question', 'How far would you move for the right partner?')}
        </p>
        {/* Your answer and how much it matters side by side where there is room, the accepted
            answers on a row of their own: there can be several, and a pill must hold one line. */}
        <div className="mt-4 grid gap-x-10 gap-y-3.5 sm:grid-cols-[auto_1fr]">
          <Input label={t('about.how.score_you', 'Your answer')}>
            <Pill chosen>{t('about.how.score_you_value', 'Anywhere in my country')}</Pill>
          </Input>
          <Input label={t('about.how.score_weight', 'How much it matters')}>
            <Pill chosen>{t('about.how.score_weight_value', 'Very important')}</Pill>
          </Input>
          <div className="sm:col-span-2">
            <Input label={t('about.how.score_accept', 'Answers you would accept')}>
              <Pill>{t('about.how.score_accept1', 'Anywhere in the world')}</Pill>
              <Pill>{t('about.how.score_accept2', 'Anywhere in my country')}</Pill>
            </Input>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3 border-t border-line pt-4">
          <Input label={t('about.how.score_them', 'Their answer')}>
            <Pill>{t('about.how.score_them_value', 'Only a short move nearby')}</Pill>
          </Input>
          <p className="m-0 min-w-40 flex-1 text-caption text-fg-muted">
            {t(
              'about.how.score_result',
              'Not an answer you accept, so this question gives 0 of its 25 points.',
            )}
          </p>
        </div>
      </div>
    </AboutFigure>
  )
}
