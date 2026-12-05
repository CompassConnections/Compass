import {APIError} from 'common/api/utils'
import {MAX_FORUM_REPORT_LENGTH} from 'common/forum'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Col} from 'web/components/layout/col'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {ExpandingInput} from 'web/components/widgets/expanding-input'
import {fieldLabel} from 'web/components/widgets/form-field'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'

/**
 * "Report" on a thread or a reply (docs/forum.md §6). It goes to the existing reports, which admins
 * read at /admin/reports with a link to the post.
 */
export function ForumReportModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  threadId: number
  replyId?: number
}) {
  const {open, setOpen, threadId, replyId} = props
  const t = useT()
  const [description, setDescription] = useState('')

  return (
    <ConfirmModal
      open={open}
      setOpen={setOpen}
      title={
        replyId
          ? t('forum.report.title_reply', 'Report this reply?')
          : t('forum.report.title_thread', 'Report this thread?')
      }
      confirmLabel={t('forum.report.confirm', 'Report')}
      onConfirm={async () => {
        try {
          await api('report-forum-post', {
            threadId,
            ...(replyId ? {replyId} : {}),
            ...(description.trim() ? {description: description.trim()} : {}),
          })
          setDescription('')
          toast.success(
            t('forum.report.sent', 'Reported. An admin will look at it within a business day.'),
          )
        } catch (e) {
          toast.error(
            e instanceof APIError
              ? e.message
              : t('forum.report.error', 'Could not send the report.'),
          )
          throw e
        }
      }}
    >
      <Col className="gap-3">
        <p>
          {t(
            'forum.report.body',
            'Admins read it and can remove the post. The author is not told who reported it.',
          )}
        </p>
        <Col className="gap-1.5">
          <label htmlFor="forum-report-description" className={fieldLabel}>
            {t('forum.report.description_label', 'What is wrong with it? (optional)')}
          </label>
          <ExpandingInput
            id="forum-report-description"
            value={description}
            maxLength={MAX_FORUM_REPORT_LENGTH}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Col>
      </Col>
    </ConfirmModal>
  )
}
