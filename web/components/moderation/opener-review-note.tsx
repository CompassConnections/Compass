import Link from 'next/link'
import {Col} from 'web/components/layout/col'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Shown under a first message the model review sent back. The refusal itself says what to fix; this
 * says what the check is for, keeping connections deep, and that its decision can be contested. A member
 * who thinks it got it wrong is the signal we need to tune it, so the note asks them to tell us
 * rather than just rewrite and move on — and points at the rules the message was checked against
 * (the terms' "Community standards") and at `/values`, so "unfair" has something concrete to be
 * measured against.
 *
 * Two sentences in one paragraph since 2026-12-23. It used to open with the check being a new feature
 * in testing, not perfect yet, and with "you can edit your message and try again": the button under
 * the note says the last, and the rest made a card of five blocks out of a message sent back.
 *
 * The rules link is a translation key because section anchors derive from the translated heading
 * (see `slugify` in `web/lib/markdown-doc.ts`), so each locale's terms has its own.
 *
 * Whole sentences per key, links as their own labels: splitting one sentence around a link leaves
 * translators fragments whose word order they cannot change.
 */
export function OpenerReviewNote({className}: {className?: string}) {
  const t = useT()
  const link = 'font-semibold text-accent-fg transition-colors hover:text-accent-fg'
  return (
    <Col className={cn('gap-1.5 text-caption leading-relaxed text-fg-muted', className)}>
      <p>
        {t(
          'messages.review_note.text',
          'First-message checks help keep connections on Compass deep.',
        )}{' '}
        {t(
          'messages.review_note.unfair',
          'If this decision seems unfair or out of line with our values, please tell us.',
        )}
      </p>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <Link
          href={t('terms.community_standards.href', '/terms#community-standards')}
          className={link}
        >
          {t('messages.review_note.rules', 'Community standards')}
        </Link>
        <Link href="/values" className={link}>
          {t('messages.review_note.values', 'Our values')}
        </Link>
        <Link href="/contact" className={link}>
          {t('messages.review_note.contact', 'Contact us')}
        </Link>
      </p>
    </Col>
  )
}
