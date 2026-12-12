import {APIError} from 'common/api/utils'
import {
  FORUM_CATEGORIES,
  type ForumCannotReplyReason,
  type ForumCategory,
  type ForumThread,
} from 'common/forum'
import {ArrowLeft, Lock} from 'lucide-react'
import Link from 'next/link'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import {BIO_TEXT_COLOR} from 'web/components/bio/editable-bio'
import {Button} from 'web/components/buttons/button'
import {ForumAuthor} from 'web/components/forum/forum-author'
import {
  forumCategoryName,
  forumHiddenAdminLabel,
  forumHiddenLabel,
} from 'web/components/forum/forum-labels'
import {ForumMembersOnly} from 'web/components/forum/forum-members-only'
import {ForumPostEditor} from 'web/components/forum/forum-post-editor'
import {ForumPostMenu} from 'web/components/forum/forum-post-menu'
import {ForumReplyInput} from 'web/components/forum/forum-reply-input'
import {ForumReplyRow} from 'web/components/forum/forum-reply-row'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {NoSEO} from 'web/components/NoSEO'
import {PageBase} from 'web/components/page-base'
import {RelativeTimestamp} from 'web/components/relative-timestamp'
import {Content} from 'web/components/widgets/editor'
import {screenTitle, sectionTitle} from 'web/components/widgets/headings'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {Select} from 'web/components/widgets/select'
import ShortToggle from 'web/components/widgets/short-toggle'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useForumLiveUpdates} from 'web/hooks/use-forum-live-updates'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * One thread and its replies (docs/forum.md §3). Members only: a signed-out visitor gets the sign-in
 * prompt and no request is made, so they learn nothing, not even whether the thread exists. A thread
 * of a space the member is not in answers "not found", as one that does not exist.
 *
 * No `getStaticProps`, unlike `/vote/[id]`: nothing of the thread is rendered on the server, so
 * nothing reaches the HTML, a crawler or a link preview. In the native export this is a plain
 * client page, as `/messages/[channelId]` is.
 */
export default function ForumThreadPage() {
  const t = useT()
  const user = useUser()
  const router = useRouter()
  const rawId = router.query.id
  const id = typeof rawId === 'string' ? Number(rawId) : NaN

  return (
    <PageBase trackPageView={'forum thread page'} className={'relative p-2 sm:pt-0'}>
      <NoSEO title={t('forum.title', 'Forum')} />
      {user === undefined || !router.isReady ? (
        <CompassLoadingIndicator />
      ) : user === null ? (
        <ForumMembersOnly />
      ) : Number.isInteger(id) && id > 0 ? (
        <ThreadView id={id} viewerId={user.id} />
      ) : (
        <NotFound />
      )}
    </PageBase>
  )
}

function NotFound() {
  const t = useT()
  return (
    <Col className="mx-auto mt-10 w-full max-w-3xl items-start gap-2 px-2">
      <p className="font-heading text-lead text-fg">{t('forum.not_found', 'Thread not found')}</p>
      <Link href="/forum" className="text-small text-accent-fg hover:underline">
        {t('forum.back', 'Back to the forum')}
      </Link>
    </Col>
  )
}

function ThreadView(props: {id: number; viewerId: string}) {
  const {id, viewerId} = props
  const t = useT()
  const router = useRouter()
  const isAdmin = useAdmin()
  const {data, error, refresh} = useAPIGetter('get-forum-thread', {id})
  useForumLiveUpdates(refresh, true)
  const [isEditing, setIsEditing] = useState(false)

  // The reply a notification points at (/forum/12#reply-34), read once.
  const [anchor, setAnchor] = useState<number>()
  useEffect(() => {
    const match = window.location.hash.match(/^#reply-(\d+)$/)
    if (match) setAnchor(Number(match[1]))
  }, [])

  if (error && !data) {
    if (error.code === 404) return <NotFound />
    return (
      <p className="mx-auto mt-10 max-w-3xl px-2 text-small text-danger-fg">
        {error.code === 403
          ? error.message
          : t('forum.thread.error', 'Could not load this thread. Reload the page to try again.')}
      </p>
    )
  }
  if (!data) return <CompassLoadingIndicator />

  const {thread, replies, muted, cannotReplyReason} = data
  const isAuthor = !!thread.author && thread.author.id === viewerId
  const othersReplied = replies.some((reply) => reply.author?.id !== viewerId)

  const moderateThread = async (change: {
    hidden?: boolean
    locked?: boolean
    category?: ForumCategory
  }) => {
    try {
      await api('moderate-forum-thread', {id, ...change})
      await refresh()
    } catch (e) {
      toast.error(e instanceof APIError ? e.message : t('forum.admin.error', 'Could not save.'))
    }
  }

  return (
    <Col className="mx-auto w-full max-w-3xl gap-6 px-2 pb-10">
      <Link
        href="/forum"
        className="flex items-center gap-1.5 text-small text-fg-muted hover:text-fg"
      >
        <ArrowLeft className="size-icon-sm" aria-hidden />
        {t('forum.back', 'Back to the forum')}
      </Link>

      <Col className="border-line gap-3 border-b pb-6">
        <Row className="flex-wrap items-center gap-2">
          <span className="rounded-full bg-surface-sunken px-2.5 py-0.5 text-caption text-fg-muted">
            {forumCategoryName(thread.category, t)}
          </span>
          {thread.locked && (
            <span className="inline-flex items-center gap-1 text-caption text-fg-muted">
              <Lock className="size-icon-xs" aria-hidden />
              {t('forum.locked', 'Locked')}
            </span>
          )}
          {thread.hidden && thread.title && (
            <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-caption text-danger-fg">
              {forumHiddenAdminLabel(thread, t)}
            </span>
          )}
          {/* The thread's "..." sits on this row, at the right, rather than beside a title that
              can run to several lines. */}
          {!isEditing && (
            <div className="ml-auto">
              <ForumPostMenu
                threadId={thread.id}
                isAuthor={isAuthor}
                isAdmin={isAdmin}
                hidden={thread.hidden}
                hiddenByReports={thread.hiddenByReports}
                onEdit={() => setIsEditing(true)}
                onDelete={
                  othersReplied
                    ? undefined
                    : async () => {
                        try {
                          await api('delete-forum-thread', {id})
                          await router.push('/forum')
                        } catch (e) {
                          toast.error(
                            e instanceof APIError
                              ? e.message
                              : t('forum.delete.error', 'Could not delete it.'),
                          )
                          throw e
                        }
                      }
                }
                onModerate={(hidden) => moderateThread({hidden})}
              />
            </div>
          )}
        </Row>

        {isEditing && thread.title && thread.content ? (
          <ForumPostEditor
            kind="thread"
            id={thread.id}
            title={thread.title}
            content={thread.content}
            onDone={() => setIsEditing(false)}
            onSaved={() => {
              setIsEditing(false)
              void refresh()
            }}
          />
        ) : (
          <>
            <h1 className={cn(screenTitle, 'min-w-0 break-words')}>
              {thread.title ?? forumHiddenLabel(thread, t)}
            </h1>
            <Byline thread={thread} />
            {thread.content && (
              // `fg`, not the muted default of `Content`: this is the body text of the page, as the bio is.
              <Content className={cn('w-full', BIO_TEXT_COLOR)} content={thread.content} />
            )}
          </>
        )}

        {isAdmin && <AdminBar thread={thread} onChange={moderateThread} />}

        <MuteToggle threadId={thread.id} muted={muted} />
      </Col>

      <Col>
        <h2 className={cn(sectionTitle, 'mb-1')}>
          {replies.length === 0
            ? t('forum.thread.no_replies', 'No replies yet')
            : replies.length === 1
              ? t('forum.list.replies_one', '1 reply')
              : t('forum.list.replies_other', '{count} replies', {count: replies.length})}
        </h2>
        {replies.map((reply) => (
          <ForumReplyRow
            key={reply.id}
            reply={reply}
            viewerId={viewerId}
            isAdmin={isAdmin}
            highlighted={anchor === reply.id}
            onSaved={() => void refresh()}
            onDelete={async () => {
              try {
                await api('delete-forum-reply', {id: reply.id})
                await refresh()
              } catch (e) {
                toast.error(
                  e instanceof APIError
                    ? e.message
                    : t('forum.delete.error', 'Could not delete it.'),
                )
                throw e
              }
            }}
            onModerate={async (hidden) => {
              try {
                await api('moderate-forum-reply', {id: reply.id, hidden})
                await refresh()
              } catch (e) {
                toast.error(
                  e instanceof APIError ? e.message : t('forum.admin.error', 'Could not save.'),
                )
              }
            }}
          />
        ))}
      </Col>

      {cannotReplyReason ? (
        <CannotReply reason={cannotReplyReason} hiddenByReports={thread.hiddenByReports} />
      ) : (
        <ForumReplyInput threadId={thread.id} onPosted={() => void refresh()} />
      )}
    </Col>
  )
}

function Byline(props: {thread: ForumThread}) {
  const {thread} = props
  const t = useT()
  return (
    <Row className="flex-wrap items-center gap-x-3 gap-y-1 text-small text-fg-muted">
      <ForumAuthor author={thread.author} size="xs" />
      <RelativeTimestamp time={thread.createdTime} shortened />
      {thread.editedTime && <span className="text-fg-muted">{t('forum.edited', '(edited)')}</span>}
    </Row>
  )
}

function CannotReply(props: {reason: ForumCannotReplyReason; hiddenByReports?: boolean}) {
  const {reason, hiddenByReports} = props
  const t = useT()
  const text =
    reason === 'locked'
      ? t('forum.cannot_reply.locked', 'A moderator locked this thread: it takes no new reply.')
      : reason === 'removed'
        ? hiddenByReports
          ? t(
              'forum.cannot_reply.hidden_by_reports',
              'This thread is hidden after reports, until a moderator has read it.',
            )
          : t('forum.cannot_reply.removed', 'A moderator removed this thread.')
        : reason === 'space_only'
          ? t(
              'forum.cannot_reply.space_only',
              'You chose to be found only in your spaces, so you post only in the categories of your spaces. You can change this in Settings.',
            )
          : t('forum.cannot_reply.restricted', 'Your account cannot post in the forum.')
  return <p className="text-small text-fg-muted">{text}</p>
}

/**
 * For admins only, under the thread: lock, remove and move (docs/forum.md §6). The API checks the
 * admin again; this only draws the controls.
 */
function AdminBar(props: {
  thread: ForumThread
  onChange: (change: {
    hidden?: boolean
    locked?: boolean
    category?: ForumCategory
  }) => Promise<void>
}) {
  const {thread, onChange} = props
  const t = useT()
  const [saving, setSaving] = useState(false)
  const run = async (change: Parameters<typeof onChange>[0]) => {
    setSaving(true)
    try {
      await onChange(change)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Row className="flex-wrap items-center gap-2 rounded-field border border-dashed border-line px-3 py-2 text-small">
      <span className="text-fg-muted">{t('forum.admin.label', 'Moderation:')}</span>
      <Button
        size="xs"
        color="secondary"
        disabled={saving}
        onClick={() => run({locked: !thread.locked})}
      >
        {thread.locked ? t('forum.admin.unlock', 'Unlock') : t('forum.admin.lock', 'Lock')}
      </Button>
      <Button
        size="xs"
        color="secondary"
        disabled={saving}
        onClick={() => run({hidden: !thread.hidden})}
      >
        {thread.hidden ? t('forum.admin.restore', 'Restore') : t('forum.admin.remove', 'Remove')}
      </Button>
      {/* Hidden by reports: removing it as a moderator is the other way to settle it. */}
      {thread.hidden && thread.hiddenByReports && (
        <Button size="xs" color="secondary" disabled={saving} onClick={() => run({hidden: true})}>
          {t('forum.admin.confirm_removal', 'Confirm removal')}
        </Button>
      )}
      <span id="forum-move-label" className="text-fg-muted">
        {t('forum.admin.move', 'Move to:')}
      </span>
      <Select<ForumCategory>
        aria-labelledby="forum-move-label"
        size="sm"
        value={thread.category}
        disabled={saving}
        onChange={(category) => {
          if (category !== thread.category) void run({category})
        }}
        options={FORUM_CATEGORIES.map((c) => ({value: c, label: forumCategoryName(c, t)}))}
      />
    </Row>
  )
}

function MuteToggle(props: {threadId: number; muted: boolean}) {
  const {threadId} = props
  const t = useT()
  const [muted, setMuted] = useState(props.muted)
  useEffect(() => setMuted(props.muted), [props.muted])

  return (
    <Row className="items-center gap-2 text-small text-fg-muted">
      <ShortToggle
        on={muted}
        setOn={(next: boolean) => {
          setMuted(next)
          toast
            .promise(api('set-forum-mute', {threadId, muted: next}), {
              loading: next
                ? t('forum.mute.muting', 'Muting this thread...')
                : t('forum.mute.unmuting', 'Unmuting this thread...'),
              success: next
                ? t('forum.mute.muted', 'Muted: you will not be notified about this thread')
                : t('forum.mute.unmuted', 'Unmuted: you will hear about new replies'),
              error: t('forum.mute.error', 'Could not update. Try again.'),
            })
            .catch(() => setMuted(!next))
        }}
      />
      <span>{t('forum.mute.label', 'Mute this thread')}</span>
    </Row>
  )
}
