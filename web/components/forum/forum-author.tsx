import {type ForumAuthor as Author} from 'common/forum'
import Link from 'next/link'
import {Avatar, type AvatarSizeType} from 'web/components/widgets/avatar'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Who wrote a post, with a link to their profile (docs/forum.md §3); what the profile shows is still
 * decided by its own visibility. A post whose author deleted their account stays, under a neutral
 * label with no face and no link (§7).
 */
export function ForumAuthor(props: {
  author: Author | null
  size?: AvatarSizeType
  className?: string
}) {
  const {author, size = '2xs', className} = props
  const t = useT()
  if (!author) {
    return (
      <span className={cn('text-fg-muted', className)}>
        {t('forum.deleted_account', 'Deleted account')}
      </span>
    )
  }
  return (
    <Link
      href={`/${author.username}`}
      className={cn('flex min-w-0 items-center gap-1.5 text-fg hover:text-accent-fg', className)}
    >
      <Avatar username={author.username} avatarUrl={author.avatarUrl} size={size} noLink />
      <span className="truncate font-medium">{author.name}</span>
    </Link>
  )
}
