import {JSONContent} from '@tiptap/core'
import {
  AdminBlogPost,
  BLOG_POST_STATUS_LABELS,
  BlogPostStatus,
  formatBlogDate,
  getBlogPostDraftError,
  MAX_BLOG_EXCERPT_LENGTH,
  MAX_BLOG_NOTIFICATION_LENGTH,
  MAX_BLOG_TITLE_LENGTH,
  slugifyBlogTitle,
} from 'common/blog/blog'
import {IS_LOCAL} from 'common/hosting/constants'
import {groupBy} from 'lodash'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {
  AdminField,
  adminList,
  AdminNotAuthorized,
  AdminPage,
  adminRow,
  AdminSection,
} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {TextEditor, useTextEditor} from 'web/components/widgets/editor'
import {ExpandingInput} from 'web/components/widgets/expanding-input'
import {itemTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {linkClass} from 'web/components/widgets/site-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {api} from 'web/lib/api'
import {cn} from 'web/lib/util/cn'

/**
 * The blog desk. Write a post, edit it, publish it, announce it, take it down.
 *
 * Admins only — see `throwErrorIfNotAdmin`. Publishing under the Compass name is an editorial act,
 * not a moderation one, so the mod role does not reach here (same split as `/admin/spotlights`).
 *
 * Not translated, like every other page under `/admin`: only admins ever see it.
 *
 * The page is ordered by the workflow rather than by recency: the composer first, then drafts (work
 * owed), then what is live, then what has been taken down.
 */

const STATUS_ORDER: BlogPostStatus[] = ['draft', 'published', 'archived']

const GROUP_NOTE: Record<BlogPostStatus, string> = {
  draft: 'Written but unreachable: /blog/<slug> 404s for everyone. Publishing makes it public.',
  published: 'Live on /blog. Editing is fine; the URL and the publication date are fixed.',
  archived: 'Was live, then pulled. Publishing puts it back under the same URL and the same date.',
}

export default function AdminBlog() {
  const isAdmin = useAdmin()
  const {data, refresh} = useAPIGetter('get-blog-posts-admin', {})
  // Lifted so the page's one action, at the top right, opens and closes the composer. The form stays
  // mounted while closed, so a half-written post survives a "Cancel" (docs/ui-guidelines.md §3).
  const [composing, setComposing] = useState(false)

  if (!(isAdmin || IS_LOCAL)) return <AdminNotAuthorized />

  const posts = data?.posts ?? []
  const byStatus = groupBy(posts, 'status')

  return (
    <AdminPage
      title="Blog"
      meta={
        <>
          {posts.length} post{posts.length === 1 ? '' : 's'}.{' '}
          <a
            className={cn('text-fg underline', linkClass)}
            href="/blog"
            target="_blank"
            rel="noreferrer"
          >
            Open the blog
          </a>
        </>
      }
      intro={
        <>
          Two things here cannot be taken back, so both are one-way in the UI as well as in the API:
          the <strong className="text-fg font-medium">slug</strong> freezes the moment a post is
          first published, because it is in every link anyone has shared by then; and the{' '}
          <strong className="text-fg font-medium">announcement</strong> is sent to every member
          exactly once, ever.
        </>
      }
      onRefresh={refresh}
      action={
        <Button
          color={composing ? 'secondary' : 'primary'}
          size="sm"
          onClick={() => setComposing(!composing)}
        >
          {composing ? 'Cancel' : 'Write a post'}
        </Button>
      }
    >
      <NewPostForm open={composing} onClose={() => setComposing(false)} onCreated={refresh} />

      {STATUS_ORDER.map((status) => {
        const rows = byStatus[status] ?? []
        if (!rows.length) return null
        return (
          <AdminSection
            key={status}
            title={BLOG_POST_STATUS_LABELS[status]}
            count={rows.length}
            note={GROUP_NOTE[status]}
          >
            <div className={adminList}>
              {rows.map((p) => (
                <PostRow key={p.id} post={p} onChanged={refresh} />
              ))}
            </div>
          </AdminSection>
        )
      })}
    </AdminPage>
  )
}

/**
 * Compose a new post.
 *
 * Creates as a draft and nothing else — publishing is a deliberate second action taken on the row
 * below, once there is something rendered to look at.
 *
 * The slug box is prefilled from the title but stays editable, and once it has been touched the
 * title stops overwriting it. Prefilling and then silently re-deriving is the behaviour that
 * produces a URL nobody chose.
 */
function NewPostForm({
  open,
  onClose,
  onCreated,
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
}) {
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [excerpt, setExcerpt] = useState('')
  const [coverImageUrl, setCoverImageUrl] = useState('')
  const [busy, setBusy] = useState(false)

  // Autosaved under its own key, so closing the tab halfway through writing something does not lose
  // it. Cleared explicitly on a successful create — see `clearContent(true)` below.
  const editor = useTextEditor({
    key: 'blog-new-post',
    placeholder: 'Write the post…',
    className: BLOG_EDITOR_SPACING,
  })

  const error = getBlogPostDraftError({slug, title, excerpt})

  const create = async () => {
    setBusy(true)
    try {
      const {post} = await api('create-blog-post', {
        slug: slug.trim(),
        title: title.trim(),
        excerpt: excerpt.trim() || null,
        content: (editor?.getJSON() ?? {}) as JSONContent,
        coverImageUrl: coverImageUrl.trim() || null,
      })
      toast.success(`Draft created: ${post.title}`)
      // `true` also clears the autosave; without it the next new post opens with this one in it.
      editor?.commands.clearContent(true)
      setTitle('')
      setSlug('')
      setSlugTouched(false)
      setExcerpt('')
      setCoverImageUrl('')
      onClose()
      onCreated()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not create that post')
    } finally {
      setBusy(false)
    }
  }

  return (
    // A form standing alone on the page, so it is the one card here. `hidden` rather than unmounted:
    // closing it must not throw away what was typed.
    <Col
      className={cn(
        'bg-surface border-line gap-5 rounded-card border p-5 sm:p-6',
        !open && 'hidden',
      )}
    >
      <h2 className={itemTitle}>New post</h2>

      <AdminField label="Title">
        <Input
          className="w-full"
          maxLength={MAX_BLOG_TITLE_LENGTH}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            if (!slugTouched) setSlug(slugifyBlogTitle(e.target.value))
          }}
        />
      </AdminField>

      <AdminField
        label="Address"
        help={
          <>
            compassmeet.com/blog/<span className="font-mono">{slug || '…'}</span>. Fixed for good
            once this post is published.
          </>
        }
      >
        <Input
          className="w-full font-mono"
          placeholder="url-slug"
          value={slug}
          onChange={(e) => {
            setSlugTouched(true)
            setSlug(e.target.value)
          }}
        />
      </AdminField>

      <AdminField
        label="Excerpt (optional)"
        help={`The line that makes someone open it, up to ${MAX_BLOG_EXCERPT_LENGTH} characters. Shown on the blog card and used as the search-result description.`}
      >
        <ExpandingInput
          className="w-full"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          rows={2}
        />
      </AdminField>

      <AdminField
        label="Cover image URL (optional)"
        help="Also the preview image when the post is shared."
      >
        <Input
          className="w-full"
          value={coverImageUrl}
          onChange={(e) => setCoverImageUrl(e.target.value)}
        />
      </AdminField>

      <TextEditor editor={editor} toolbar="full" />

      <Row className="items-center gap-3">
        <Button color="primary" size="sm" disabled={!!error || busy} onClick={create}>
          Create draft
        </Button>
        {error && <span className="text-fg-muted text-small">{draftErrorText(error)}</span>}
      </Row>
    </Col>
  )
}

/** The validator returns snake_case codes; say them as a sentence. */
const draftErrorText = (error: string) => {
  const text = error.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1) + '.'
}

/**
 * `proseClass` zeroes paragraph margins at the default size, which is right for comments and chat
 * bubbles and wrong for an essay. Same override the bio editor uses, and `!` for the same reason: it
 * has to beat `prose-p:my-0` on the same element.
 */
const BLOG_EDITOR_SPACING = 'prose-p:my-3!'

/** One existing post: edit it, publish it, announce it, take it down. */
function PostRow({post: p, onChanged}: {post: AdminBlogPost; onChanged: () => void}) {
  const [expanded, setExpanded] = useState(false)
  const [title, setTitle] = useState(p.title)
  const [slug, setSlug] = useState(p.slug)
  const [excerpt, setExcerpt] = useState(p.excerpt ?? '')
  const [coverImageUrl, setCoverImageUrl] = useState(p.coverImageUrl ?? '')
  const [contentDirty, setContentDirty] = useState(false)
  const [notificationText, setNotificationText] = useState('')
  const [busy, setBusy] = useState(false)

  // Keyed by post id at the call site below, so opening a different row builds a new editor around
  // that post's body rather than reusing this one's. No autosave key: the saved copy of record is
  // the row itself, and a stale local draft silently winning over what is in the database is a much
  // worse failure here than losing a few unsaved keystrokes.
  const editor = useTextEditor({
    defaultValue: p.content,
    className: BLOG_EDITOR_SPACING,
    onChange: () => setContentDirty(true),
  })

  // The slug is the one field that stops being editable, and it stops the moment the post first goes
  // public — at which point it is already in the notification everyone received.
  const slugLocked = p.publishedTime !== null

  const fieldsDirty =
    title !== p.title ||
    slug !== p.slug ||
    excerpt !== (p.excerpt ?? '') ||
    coverImageUrl !== (p.coverImageUrl ?? '') ||
    contentDirty

  const error = getBlogPostDraftError({slug, title, excerpt})

  const patch = async (props: Parameters<typeof api<'update-blog-post'>>[1], done?: string) => {
    setBusy(true)
    try {
      const {notifiedCount} = await api('update-blog-post', props)
      if (notifiedCount) toast.success(`Notified ${notifiedCount} members`)
      else if (done) toast.success(done)
      setContentDirty(false)
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'That did not work')
    } finally {
      setBusy(false)
    }
  }

  const save = () =>
    patch(
      {
        id: p.id,
        title: title.trim(),
        // Omitted entirely once locked, rather than sent unchanged: the API rejects a changed slug on
        // a published post, and sending a field the server will only ever compare against itself is
        // how a harmless rename turns into a confusing error later.
        ...(slugLocked ? {} : {slug: slug.trim()}),
        excerpt: excerpt.trim() || null,
        coverImageUrl: coverImageUrl.trim() || null,
        ...(contentDirty ? {content: (editor?.getJSON() ?? {}) as JSONContent} : {}),
      },
      'Saved',
    )

  const publish = () =>
    patch(
      {
        id: p.id,
        status: 'published',
        // Only sent when something was typed. The API treats its presence as the request to
        // broadcast, so an empty box means "publish quietly" rather than "send an empty
        // notification" — which is the right default for re-publishing something taken down.
        ...(notificationText.trim() ? {notificationText: notificationText.trim()} : {}),
      },
      'Published',
    )

  return (
    <div className={adminRow}>
      <Row className="items-start gap-4">
        <div className={cn('min-w-0 flex-1', p.status === 'archived' && 'opacity-60')}>
          <div className="text-fg truncate font-medium">{p.title}</div>
          <div className="text-fg-muted truncate text-small">
            <span className="font-mono">/blog/{p.slug}</span>
            {', '}
            {p.publishedTime ? `published ${formatBlogDate(p.publishedTime)}` : 'not published'}
            {`, ${p.readingMinutes} min read`}
            {p.author ? `, by ${p.author.name}` : ''}
          </div>
          <div className="text-fg-muted mt-0.5 text-caption">
            {p.notifiedTime
              ? `Everyone was notified on ${formatBlogDate(p.notifiedTime)}.`
              : 'Nobody has been notified yet.'}
          </div>
        </div>
        <Row className="shrink-0 flex-wrap justify-end gap-2">
          {p.status === 'published' && (
            <a
              className="text-fg ring-line-control hover:bg-surface-sunken focus-visible:ring-focus inline-flex min-h-9 items-center rounded-control px-3.5 text-small font-medium ring-1 outline-hidden transition-colors duration-(--duration-fast) ring-inset focus-visible:ring-2"
              href={`/blog/${p.slug}`}
            >
              Open
            </a>
          )}
          {p.status === 'published' ? (
            <Button
              color="secondary"
              size="xs"
              disabled={busy}
              onClick={() => patch({id: p.id, status: 'archived'}, 'Taken down')}
            >
              Take down
            </Button>
          ) : null}
          <Button color="secondary" size="xs" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Close' : 'Edit'}
          </Button>
        </Row>
      </Row>

      {expanded && (
        <Col className="mt-5 gap-5">
          <AdminField label="Title">
            <Input
              className="w-full"
              maxLength={MAX_BLOG_TITLE_LENGTH}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </AdminField>

          <AdminField
            label="Address"
            help={
              slugLocked
                ? 'Fixed: this post has been published, so other people already have this link.'
                : 'Editable until the first publish.'
            }
          >
            <Input
              className="w-full font-mono"
              placeholder="url-slug"
              value={slug}
              disabled={slugLocked}
              onChange={(e) => setSlug(e.target.value)}
            />
          </AdminField>

          <AdminField
            label="Excerpt (optional)"
            help={`Up to ${MAX_BLOG_EXCERPT_LENGTH} characters.`}
          >
            <ExpandingInput
              className="w-full"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={2}
            />
          </AdminField>

          <AdminField label="Cover image URL (optional)">
            <Input
              className="w-full"
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
            />
          </AdminField>

          <TextEditor editor={editor} toolbar="full" />

          <Row className="items-center gap-3">
            <Button
              color="primary"
              size="sm"
              disabled={!!error || !fieldsDirty || busy}
              onClick={save}
            >
              Save changes
            </Button>
            {error && <span className="text-fg-muted text-small">{draftErrorText(error)}</span>}
          </Row>

          {/* A sub-block of the row, so a rule and a heading mark it, not a box inside the row
              (docs/ui-guidelines.md §3, "Never put a card inside a card"). */}
          {p.status !== 'published' && (
            <Col className="border-line-strong gap-3 border-l-2 pl-4">
              <h3 className={itemTitle}>{p.status === 'draft' ? 'Publish' : 'Put back up'}</h3>
              {p.notifiedTime ? (
                <div className="text-fg-muted text-small">
                  Everyone was already notified about this post, so publishing it again is silent.
                </div>
              ) : (
                <AdminField
                  label="Announcement (optional)"
                  help={
                    <>
                      Everyone gets one in-app notification titled{' '}
                      <span className="text-fg">“{p.title}”</span>, linking to /blog/{p.slug}. Leave
                      it empty to publish without notifying anyone. {notificationText.trim().length}
                      /{MAX_BLOG_NOTIFICATION_LENGTH} characters. Sent once, to everyone, and it
                      cannot be unsent.
                    </>
                  }
                >
                  <ExpandingInput
                    className="w-full"
                    placeholder="Say why this is worth reading today, not what the title already says."
                    value={notificationText}
                    onChange={(e) => setNotificationText(e.target.value)}
                    maxLength={MAX_BLOG_NOTIFICATION_LENGTH}
                    rows={3}
                  />
                </AdminField>
              )}
              <Row className="items-center gap-3">
                <Button
                  color="secondary"
                  size="sm"
                  disabled={busy || fieldsDirty}
                  onClick={publish}
                >
                  {notificationText.trim() ? 'Publish and notify everyone' : 'Publish quietly'}
                </Button>
                {fieldsDirty && (
                  <span className="text-fg-muted text-small">Save your changes first.</span>
                )}
              </Row>
            </Col>
          )}
        </Col>
      )}
    </div>
  )
}
