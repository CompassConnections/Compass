import {compatibilityCategoryLabel} from 'common/profiles/compatibility-categories'
import {Select} from 'web/components/widgets/select'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * A stored category rendered in the reader's language, falling back to the raw stored value.
 *
 * `compatibility_prompts.category` is free text and only partly populated, so anything not in
 * `COMPATIBILITY_CATEGORIES` is shown as it is stored rather than hidden — a mislabelled prompt
 * should be visible, not invisible.
 */
export const useCategoryLabel = () => {
  const t = useT()
  return (category: string) =>
    t(`compatibility.category.${category}`, compatibilityCategoryLabel(category))
}

/**
 * The domain a prompt belongs to, as a quiet outlined pill.
 *
 * Deliberately not in the primary amber: on both surfaces that show it, the loud colours already
 * mean something else (the answer you picked, what you accept), and a category is context rather
 * than a value — so it stays in the neutral ink ramp with the same small uppercase treatment the
 * other metadata labels in a prompt row use.
 */
export function CompatibilityCategoryTag(props: {category: string; className?: string}) {
  const {category, className} = props
  const label = useCategoryLabel()
  return (
    <span
      className={cn(
        // Sentence case at caption size, in `fg-muted`: it was 11px tracked capitals in `fg-subtle`,
        // which is under AA at that size and runs long in German.
        'border-line text-fg-muted w-fit shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-caption',
        className,
      )}
    >
      {label(category)}
    </span>
  )
}

/**
 * Category filter, matching `CompatibilitySortWidget` so the two read as one row of controls.
 *
 * Renders nothing when the loaded questions carry no categories at all — the column is largely
 * unpopulated, and a filter whose only option is "All" is furniture.
 */
const ALL = '__all__'

export function CompatibilityCategoryFilter(props: {
  category: string | null
  setCategory: (category: string | null) => void
  categories: string[]
  className?: string
  /** `toolbar` beside a search field, `sm` (the default) anywhere else. */
  size?: 'sm' | 'toolbar'
}) {
  const {category, setCategory, categories, className, size = 'sm'} = props
  const t = useT()
  const label = useCategoryLabel()

  if (categories.length === 0) return null

  const allLabel = t('compatibility.category.all', 'All categories')

  return (
    // The shared toolbar pill. `ALL` stands for "no filter": a `Select` value is a string, and an
    // empty one is its "no answer" placeholder.
    <Select
      size={size}
      aria-label={t('compatibility.category.label', 'Category')}
      className={cn('max-w-full min-w-0', className)}
      value={category ?? ALL}
      onChange={(value) => setCategory(value === ALL ? null : value)}
      options={[
        {value: ALL, label: allLabel},
        ...categories.map((c) => ({value: c, label: label(c)})),
      ]}
    />
  )
}

export const matchesCategory = (
  question: {category?: string | null} | undefined,
  category: string | null,
) => !category || question?.category === category
