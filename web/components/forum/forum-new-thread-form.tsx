import {APIError} from 'common/api/utils'
import {type ForumCategory, MAX_FORUM_THREAD_LENGTH, MAX_FORUM_TITLE_LENGTH} from 'common/forum'
import {useRouter} from 'next/router'
import {useEffect, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {linkifyUrls} from 'web/components/editor/autolink'
import {forumCategoryHolds, forumCategoryName} from 'web/components/forum/forum-labels'
import {ForumRules} from 'web/components/forum/forum-rules'
import {useEditorIsEmpty} from 'web/components/forum/use-editor-is-empty'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {TextEditor, useTextEditor} from 'web/components/widgets/editor'
import {fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {Select} from 'web/components/widgets/select'
import {surface} from 'web/components/widgets/surface'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {safeLocalStorage} from 'web/lib/util/local'

const DRAFT_KEY = 'forum-new-thread'

/**
 * The form for a new thread, with the rules above the fields (docs/forum.md §5): a composer already
 * in front of the writer is what makes them skip a link to guidelines. Kept mounted while closed, so
 * a draft survives a stray "Cancel"; the body is also saved as a draft by the editor.
 */
export function ForumNewThreadForm(props: {
  categories: ForumCategory[]
  /** The category the list is filtered on, picked by default when the member may post there. */
  defaultCategory?: ForumCategory
  /**
   * The page was opened on this form by a link (`/forum?new=1`): bring the fields into view, past
   * the rules. On a phone the rules fill the screen, and the form the link promised was below it.
   */
  startAtFields?: boolean
  className?: string
}) {
  const {categories, defaultCategory, startAtFields, className} = props
  const t = useT()
  const router = useRouter()
  const [category, setCategory] = useState<ForumCategory | undefined>(
    defaultCategory && categories.includes(defaultCategory) ? defaultCategory : undefined,
  )
  const [title, setTitle] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Once, when the form appears: opening it with the button afterwards leaves the page where it is.
  const fieldsRef = useRef<HTMLDivElement>(null)
  const startedAtFields = useRef(false)
  useEffect(() => {
    if (!startAtFields || startedAtFields.current) return
    startedAtFields.current = true
    fieldsRef.current?.scrollIntoView({block: 'start'})
  }, [startAtFields])

  // A new filter on the list picks the form's category too, until the writer chooses one.
  const [categoryTouched, setCategoryTouched] = useState(false)
  useEffect(() => {
    if (categoryTouched) return
    setCategory(
      defaultCategory && categories.includes(defaultCategory) ? defaultCategory : undefined,
    )
  }, [defaultCategory, categories, categoryTouched])

  const editor = useTextEditor({
    key: DRAFT_KEY,
    max: MAX_FORUM_THREAD_LENGTH,
    placeholder: t(
      'forum.form.body_placeholder',
      'What you want to talk about, and what you would like to hear from others',
    ),
  })
  const isBodyEmpty = useEditorIsEmpty(editor)

  const missing = !category
    ? t('forum.form.needs_category', 'Pick a category.')
    : !title.trim()
      ? t('forum.form.needs_title', 'Add a title.')
      : isBodyEmpty
        ? t('forum.form.needs_body', 'Write the post itself.')
        : undefined

  const submit = async () => {
    if (missing || isSubmitting || !editor || !category) return
    setIsSubmitting(true)
    linkifyUrls(editor)
    try {
      const {id} = await api('create-forum-thread', {
        category,
        title: title.trim(),
        content: editor.getJSON(),
      })
      editor.commands.clearContent(true)
      safeLocalStorage?.removeItem(`text ${DRAFT_KEY}`)
      setTitle('')
      toast.success(t('forum.form.posted', 'Thread posted'))
      await router.push(`/forum/${id}`)
    } catch (e) {
      // A ban, a hold or the space-only rule: "try again" would be wrong, so say why instead.
      toast.error(
        e instanceof APIError && (e.code === 403 || e.code === 429 || e.code === 400)
          ? e.message
          : t('forum.form.error', 'Could not post the thread. Try again.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Col className={cn(surface, 'gap-4 p-4 sm:p-5', className)}>
      {/* A rule instead of a panel, as on /vote: a box around the rules inside the card would make
          three nested rectangles before the first field. */}
      <ForumRules className="border-b border-line/70 pb-4" />

      {/* `scroll-mt`: room above the label when `startAtFields` scrolls here, under the phone's top
          bar. */}
      <Col ref={fieldsRef} className="scroll-mt-20 gap-1.5">
        <label id="forum-category-label" className={fieldLabel}>
          {t('forum.form.category_label', 'Category')}
        </label>
        <Select<ForumCategory>
          aria-labelledby="forum-category-label"
          value={category}
          placeholder={t('forum.form.category_placeholder', 'Select…')}
          onChange={(value) => {
            setCategoryTouched(true)
            setCategory(value)
          }}
          options={categories.map((c) => ({value: c, label: forumCategoryName(c, t)}))}
          className="w-full sm:max-w-sm"
        />
        {category && <p className={fieldHelp}>{forumCategoryHolds(category, t)}</p>}
      </Col>

      <Col className="gap-1.5">
        <label htmlFor="forum-thread-title" className={fieldLabel}>
          {t('forum.form.title_label', 'Title')}
        </label>
        <Input
          id="forum-thread-title"
          value={title}
          maxLength={MAX_FORUM_TITLE_LENGTH}
          placeholder={t('forum.form.title_placeholder', 'e.g. Anyone posted on r/vegan?')}
          className="w-full"
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
        />
      </Col>

      <Col className="gap-1.5">
        {/* Not a <label>: the editor is a contenteditable div, so a label would point at nothing. */}
        <p className={fieldLabel}>{t('forum.form.body_label', 'Post')}</p>
        <TextEditor editor={editor} />
        <p className={fieldHelp}>
          {t('forum.form.body_hint', 'Only members of Compass read it, signed in.')}
        </p>
      </Col>

      <Row className="flex-wrap items-center justify-end gap-3">
        {missing && <span className="text-caption text-fg-muted">{missing}</span>}
        <Button
          size="sm"
          color="primary"
          disabled={!!missing || isSubmitting}
          loading={isSubmitting}
          onClick={submit}
        >
          {t('forum.form.submit', 'Post thread')}
        </Button>
      </Row>
    </Col>
  )
}
