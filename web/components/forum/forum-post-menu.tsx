import {EyeSlashIcon, FlagIcon, PencilIcon, TrashIcon} from '@heroicons/react/24/outline'
import {EllipsisHorizontalIcon} from '@heroicons/react/24/solid'
import {buildArray} from 'common/util/array'
import {useState} from 'react'
import DropdownMenu from 'web/components/comments/dropdown-menu'
import {ForumReportModal} from 'web/components/forum/forum-report-modal'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {useT} from 'web/lib/locale'

/**
 * The "..." of a thread or a reply: edit and delete for its author, report for everyone else, and
 * remove or restore for an admin, who can also confirm the removal of a post that reports hid
 * (docs/forum.md §3, §6). Each action is given only where it applies.
 */
export function ForumPostMenu(props: {
  threadId: number
  replyId?: number
  isAuthor: boolean
  isAdmin: boolean
  hidden: boolean
  /** Hidden by reports and not yet decided by a moderator: an admin can then confirm the removal. */
  hiddenByReports?: boolean
  onEdit?: () => void
  /** Absent when the post cannot be deleted (a thread others replied to). */
  onDelete?: () => Promise<unknown>
  onModerate?: (hidden: boolean) => Promise<unknown>
}) {
  const {
    threadId,
    replyId,
    isAuthor,
    isAdmin,
    hidden,
    hiddenByReports,
    onEdit,
    onDelete,
    onModerate,
  } = props
  const t = useT()
  const [reporting, setReporting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const items = buildArray(
    isAuthor &&
      !hidden &&
      onEdit && {
        name: t('forum.menu.edit', 'Edit'),
        icon: <PencilIcon className="size-icon" />,
        onClick: onEdit,
      },
    isAuthor &&
      !hidden &&
      onDelete && {
        name: t('forum.menu.delete', 'Delete'),
        icon: <TrashIcon className="size-icon text-danger-fg" />,
        onClick: () => setDeleting(true),
      },
    !isAuthor && {
      name: t('forum.menu.report', 'Report'),
      icon: <FlagIcon className="size-icon" />,
      onClick: () => setReporting(true),
    },
    isAdmin &&
      onModerate && {
        name: hidden
          ? t('forum.menu.restore', 'Restore')
          : t('forum.menu.remove', 'Remove as moderator'),
        icon: <EyeSlashIcon className="size-icon text-danger-fg" />,
        onClick: () => onModerate(!hidden),
      },
    // Hiding it again as a moderator turns "Hidden after reports" into "Removed by a moderator".
    isAdmin &&
      onModerate &&
      hidden &&
      hiddenByReports && {
        name: t('forum.menu.confirm_removal', 'Confirm removal'),
        icon: <EyeSlashIcon className="size-icon text-danger-fg" />,
        onClick: () => onModerate(true),
      },
  )
  if (!items.length) return null

  return (
    <>
      <DropdownMenu
        menuWidth="w-52"
        closeOnClick
        icon={<EllipsisHorizontalIcon className="size-icon-sm" aria-hidden />}
        items={items}
      />
      <ForumReportModal
        open={reporting}
        setOpen={setReporting}
        threadId={threadId}
        replyId={replyId}
      />
      {onDelete && (
        <ConfirmModal
          open={deleting}
          setOpen={setDeleting}
          tone="danger"
          title={
            replyId
              ? t('forum.delete.title_reply', 'Delete this reply?')
              : t('forum.delete.title_thread', 'Delete this thread?')
          }
          confirmLabel={t('forum.delete.confirm', 'Delete')}
          onConfirm={onDelete}
        >
          {replyId
            ? t('forum.delete.body_reply', 'It is removed from the thread for good.')
            : t(
                'forum.delete.body_thread',
                'It is removed from the forum for good, with your own replies in it.',
              )}
        </ConfirmModal>
      )}
    </>
  )
}
