import {APIError} from 'common/api/utils'
import {
  FIRST_MESSAGE_REJECTED_CODE,
  FIRST_MESSAGE_RULES,
  FirstMessageIssue,
  firstMessageIssueText,
  MIN_FIRST_MESSAGE_CHARS,
  OPENER_ABUSE_KINDS,
  OPENER_REVIEW_REJECTED_CODE,
  OpenerAbuseKind,
  openerAbuseText,
} from 'common/moderation/first-message'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * A first message refused by a fixed rule (`firstMessageIssue` in
 * `common/src/moderation/first-message.ts`): the exact reason in the member's language, and the
 * sentence saying the code checked it and no AI did. The composer shows the same two while the
 * member writes, and the conversation page under a message the API sent back.
 */

const RULES: FirstMessageIssue['rule'][] = FIRST_MESSAGE_RULES

/** The rule the API refused a first message on, from the detail of its error, or null. */
export function firstMessageIssueOfError(e: unknown): FirstMessageIssue | null {
  const details = (e as APIError)?.details
  const list = Array.isArray(details) ? details : details ? [details] : []
  const d = list.find((d) => d?.context === FIRST_MESSAGE_REJECTED_CODE)
  const rule = RULES.find((r) => r === d?.rule)
  if (!d || !rule) return null
  return {
    rule,
    counted: typeof d.counted === 'number' ? d.counted : undefined,
    found: typeof d.found === 'string' ? d.found : undefined,
  }
}

/** The explanation of an issue, translated: the same sentences `firstMessageIssueText` has in English. */
export function useFirstMessageIssueText() {
  const t = useT()
  return (issue: FirstMessageIssue) => {
    const vars = {
      min: MIN_FIRST_MESSAGE_CHARS,
      counted: issue.counted ?? 0,
      found: issue.found ?? '',
    }
    switch (issue.rule) {
      case 'too_short':
        return t(
          'first_message.rule.too_short',
          'A first message is at least {min} characters. Yours is {counted}.',
          vars,
        )
      case 'repetition':
        return t(
          'first_message.rule.repetition',
          'A first message is at least {min} characters, and repeated characters, words and sentences count once. Counted that way, yours is {counted}.',
          vars,
        )
      case 'link':
        return t(
          'first_message.rule.link.v2',
          'Your message contains a link ("{found}"). Links are kept out of first messages for everyone: a link from someone you have not talked to yet is how most scams reach people, and the person you are writing to cannot know yet that yours is safe. You can share it as soon as they have answered.',
          vars,
        )
      case 'threat':
        return t(
          'first_message.rule.threat',
          'Your message was not sent: it contains words that read as a threat ("{found}"). If that is not what you meant, rephrase it and send it again.',
          vars,
        )
      case 'slur':
        return t(
          'first_message.rule.slur',
          'Your message was not sent: it contains words that read as an insult or a slur ("{found}"). If that is not what you meant, rephrase it and send it again.',
          vars,
        )
      case 'explicit':
        return t(
          'first_message.rule.explicit',
          'Your message was not sent: it contains sexually explicit words ("{found}"). A first message on Compass is not the place for that. If that is not what you meant, rephrase it and send it again.',
          vars,
        )
      case 'scam':
        return t(
          'first_message.rule.scam',
          'Your message was not sent: it contains words that requests for money and paid offers are made of ("{found}"). A first message cannot ask for money or offer a way to earn some. If that is not what you meant, rephrase it and send it again.',
          vars,
        )
      default:
        return firstMessageIssueText(issue)
    }
  }
}

/** Under every refusal by a fixed rule: who checked. */
export function RuleCheckNote({className}: {className?: string}) {
  const t = useT()
  return (
    <p
      className={cn('text-caption leading-relaxed text-fg-muted', className)}
      data-testid="rule-check-note"
    >
      {t(
        'first_message.rule.checked_by_code',
        'This was checked by a fixed rule in our code, not by an AI.',
      )}
    </p>
  )
}

/** The kind of abuse the model review refused a first message for, from the error's detail. */
export function openerAbuseOfError(e: unknown): OpenerAbuseKind | undefined {
  const details = (e as APIError)?.details
  const list = Array.isArray(details) ? details : details ? [details] : []
  const d = list.find((d) => d?.context === OPENER_REVIEW_REJECTED_CODE)
  return OPENER_ABUSE_KINDS.find((k) => k === d?.abuse)
}

/** The fixed sentence of a refusal for abuse, translated (`openerAbuseText` in English). */
export function useOpenerAbuseText() {
  const t = useT()
  return (kind: OpenerAbuseKind) => {
    switch (kind) {
      case 'sexual':
        return t('first_message.abuse.sexual', openerAbuseText('sexual'))
      case 'hate':
        return t('first_message.abuse.hate', openerAbuseText('hate'))
      case 'harassment':
        return t('first_message.abuse.harassment', openerAbuseText('harassment'))
      case 'threat':
        return t('first_message.abuse.threat', openerAbuseText('threat'))
    }
  }
}

/**
 * Under a refusal the model review made: who judged. The opposite of `RuleCheckNote`, and as
 * plain: an AI read this message, and it can be wrong. `OpenerReviewNote` under it has the links
 * to contest it. Not shown today: its one use, in `PendingOpenerBubble`, is commented out.
 */
export function AiCheckNote({className}: {className?: string}) {
  const t = useT()
  return (
    <p
      className={cn('text-caption leading-relaxed text-fg-muted', className)}
      data-testid="ai-check-note"
    >
      {t(
        'first_message.review.by_ai',
        'This was judged by an AI model, not by a fixed rule, and it can be wrong.',
      )}
    </p>
  )
}
