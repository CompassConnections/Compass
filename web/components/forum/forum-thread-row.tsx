import {type ForumThreadSummary} from 'common/forum'
import {Lock, MessageCircle} from 'lucide-react'
import Link from 'next/link'
import {ForumAuthor} from 'web/components/forum/forum-author'
import {
  forumCategoryName,
  forumHiddenAdminLabel,
  forumHiddenLabel,
} from 'web/components/forum/forum-labels'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {RelativeTimestamp} from 'web/components/relative-timestamp'
import {useT} from 'web/lib/locale'

/**
 * One thread in the list: a row between hairlines, like a proposal (docs/ui-guidelines.md §3). The
 * title is the permalink; under it the category, the author, the replies and the last activity, each
 * its own item rather than a string joined with dots.
 */
export function ForumThreadRow(props: {thread: ForumThreadSummary; showCategory: boolean}) {
  const {thread, showCategory} = props
  const t = useT()
  const replies =
    thread.replyCount === 1
      ? t('forum.list.replies_one', '1 reply')
      : t('forum.list.replies_other', '{count} replies', {count: thread.replyCount})

  return (
    <Col className="border-line gap-2 border-b py-4 first:pt-2">
      <Link
        href={`/forum/${thread.id}`}
        className="font-heading text-lead font-medium leading-snug text-fg hover:text-accent-fg"
      >
        {/* Only admins are sent a removed thread, with its title. */}
        {thread.title ?? forumHiddenLabel(thread, t)}
      </Link>
      <Row className="flex-wrap items-center gap-x-4 gap-y-1.5 text-small text-fg-muted">
        {showCategory && (
          <span className="rounded-full bg-surface-sunken px-2.5 py-0.5 text-caption text-fg-muted">
            {forumCategoryName(thread.category, t)}
          </span>
        )}
        <ForumAuthor author={thread.author} />
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <MessageCircle className="size-icon-sm shrink-0" aria-hidden />
          {replies}
        </span>
        <span className="inline-flex items-center whitespace-nowrap">
          {t('forum.list.active', 'Active')}
          <RelativeTimestamp time={thread.lastActivityTime} shortened />
        </span>
        {thread.locked && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Lock className="size-icon-xs shrink-0" aria-hidden />
            {t('forum.locked', 'Locked')}
          </span>
        )}
        {thread.hidden && (
          <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-caption text-danger-fg">
            {forumHiddenAdminLabel(thread, t)}
          </span>
        )}
      </Row>
    </Col>
  )
}
