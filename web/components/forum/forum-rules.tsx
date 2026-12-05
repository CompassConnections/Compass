import {type ForumCategory} from 'common/forum'
import {forumCategoryHolds, forumCategoryName} from 'web/components/forum/forum-labels'
import {Col} from 'web/components/layout/col'
import {itemTitle} from 'web/components/widgets/headings'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * What not to post (docs/forum.md §5), above the form for a new thread and folded on `/forum`. What
 * to post and where is `ForumCategoryGuide`, always shown on `/forum` (Martin, 2026-12-05).
 */
export function ForumRules(props: {className?: string}) {
  const {className} = props
  const t = useT()

  const rules = [
    t(
      'forum.rules.no_personal_ads',
      'No personal ads. The profile does that job, and "looking for" threads would favour the loudest.',
    ),
    t(
      'forum.rules.no_members',
      'No talk about specific members, their profiles or conversations, and no screenshots of them. A complaint goes to a report; a moderation appeal stays private.',
    ),
    t(
      'forum.rules.no_decisions',
      'No decisions. What the forum agrees on binds nobody; a decision goes to Proposals.',
    ),
    t(
      'forum.rules.no_support',
      'No bug reports or support requests: they go to Help and the contact form.',
    ),
    t(
      'forum.rules.no_identity_debates',
      'No debating the identities themselves (veganism, religion, monogamy). The spaces exist for people who share them to meet.',
    ),
    t('forum.rules.no_promotion', 'No promotion of your own coaching, app or service.'),
  ]

  return (
    <Col className={cn('gap-4', className)}>
      <Col className="gap-2">
        <p className={cn(itemTitle, 'm-0')}>{t('forum.rules.not_title', 'What not to post')}</p>
        <ul className="list-disc space-y-1.5 pl-5 text-small text-fg-muted marker:text-fg-subtle">
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </Col>
    </Col>
  )
}

/**
 * What to post, and where (docs/forum.md §5): one line per category the member can see, a space
 * category only for its members. Always visible on `/forum` (Martin, 2026-12-05), above the form.
 */
export function ForumCategoryGuide(props: {categories: ForumCategory[]; className?: string}) {
  const {categories, className} = props
  const t = useT()
  if (!categories.length) return null

  return (
    <Col className={cn('gap-2', className)}>
      <p className={cn(itemTitle, 'm-0')}>
        {t('forum.rules.where_title', 'What to post, and where')}
      </p>
      {/* Label and value, no rules between them (docs/ui-guidelines.md §3): the category's name in a
          column of its own, what it holds beside it; stacked on a phone. */}
      <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1.5 text-small sm:grid-cols-[11rem_minmax(0,1fr)]">
        {categories.map((category) => (
          <div key={category} className="contents">
            <dt className="font-medium text-fg max-sm:mt-1">{forumCategoryName(category, t)}</dt>
            <dd className="m-0 text-fg-muted">{forumCategoryHolds(category, t)}</dd>
          </div>
        ))}
      </dl>
    </Col>
  )
}
