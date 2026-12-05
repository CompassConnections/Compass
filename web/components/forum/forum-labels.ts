import {FORUM_CATEGORY_INFO, type ForumCategory, forumCategorySpace} from 'common/forum'
import {SPACES} from 'common/spaces'
import {type useT} from 'web/lib/locale'

type T = ReturnType<typeof useT>

/** A category's name. A space category is named as its space is everywhere else ("Vegan space"). */
export const forumCategoryName = (category: ForumCategory, t: T) => {
  const space = forumCategorySpace(category)
  if (space) return t(`spaces.${space}.name`, SPACES[space].name)
  return t(`forum.category.${category}.name`, FORUM_CATEGORY_INFO[category].name)
}

/** What a category holds, in one line. */
export const forumCategoryHolds = (category: ForumCategory, t: T) =>
  t(`forum.category.${category}.holds`, FORUM_CATEGORY_INFO[category].holds)
