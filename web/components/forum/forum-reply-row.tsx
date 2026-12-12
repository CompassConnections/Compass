import {type ForumReply} from 'common/forum'
import {useEffect, useRef, useState} from 'react'
import {BIO_TEXT_COLOR} from 'web/components/bio/editable-bio'
import {ForumAuthor} from 'web/components/forum/forum-author'
import {forumHiddenAdminLabel, forumHiddenLabel} from 'web/components/forum/forum-labels'
import {ForumPostEditor} from 'web/components/forum/forum-post-editor'
import {ForumPostMenu} from 'web/components/forum/forum-post-menu'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {RelativeTimestamp} from 'web/components/relative-timestamp'
import {Content} from 'web/components/widgets/editor'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {scrollIntoViewCentered} from 'web/lib/util/scroll'

/**
 * One reply: a row between hairlines, author, time and "(edited)" over the text. A reply a moderator
 * removed keeps its place and says so, without its text (the API does not send it).
 */
export function ForumReplyRow(props: {
  reply: ForumReply
  viewerId: string
  isAdmin: boolean
  highlighted: boolean
  onDelete: () => Promise<unknown>
  onModerate: (hidden: boolean) => Promise<unknown>
  onSaved: () => void
}) {
  const {reply, viewerId, isAdmin, highlighted, onDelete, onModerate, onSaved} = props
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const [isEditing, setIsEditing] = useState(false)
  const isAuthor = !!reply.author && reply.author.id === viewerId

  useEffect(() => {
    if (highlighted && ref.current) scrollIntoViewCentered(ref.current)
  }, [highlighted])

  return (
    <Col
      ref={ref}
      id={`reply-${reply.id}`}
      className={cn(
        'border-line scroll-mt-24 gap-2 border-b py-4',
        highlighted && 'border-l-2 border-l-accent pl-3',
      )}
    >
      <Row className="flex-wrap items-center gap-x-3 gap-y-1 text-small text-fg-muted">
        <ForumAuthor author={reply.author} size="xs" />
        <RelativeTimestamp time={reply.createdTime} shortened />
        {reply.editedTime && <span className="text-fg-muted">{t('forum.edited', '(edited)')}</span>}
        <div className="ml-auto">
          <ForumPostMenu
            threadId={reply.threadId}
            replyId={reply.id}
            isAuthor={isAuthor}
            isAdmin={isAdmin}
            hidden={reply.hidden}
            hiddenByReports={reply.hiddenByReports}
            onEdit={() => setIsEditing(true)}
            onDelete={onDelete}
            onModerate={onModerate}
          />
        </div>
      </Row>
      {reply.hidden && !reply.content ? (
        <p className="text-small italic text-fg-muted">{forumHiddenLabel(reply, t)}</p>
      ) : isEditing && reply.content ? (
        <ForumPostEditor
          kind="reply"
          id={reply.id}
          content={reply.content}
          onDone={() => setIsEditing(false)}
          onSaved={() => {
            setIsEditing(false)
            onSaved()
          }}
        />
      ) : (
        <>
          {reply.hidden && (
            <span className="w-fit rounded-full bg-danger-soft px-2.5 py-0.5 text-caption text-danger-fg">
              {forumHiddenAdminLabel(reply, t)}
            </span>
          )}
          {reply.content && <Content className={BIO_TEXT_COLOR} content={reply.content} />}
        </>
      )}
    </Col>
  )
}
