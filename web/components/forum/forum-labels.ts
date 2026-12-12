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

/**
 * What stands in place of a hidden post's text (docs/forum.md §6). A post hidden by reports has
 * not been read by a moderator yet, so it is not said to be removed by one.
 */
export const forumHiddenLabel = (post: {hiddenByReports?: boolean}, t: T) =>
  post.hiddenByReports
    ? t('forum.hidden_by_reports', 'Hidden after reports, until a moderator has read it')
    : t('forum.removed', 'Removed by a moderator')

/**
 * The mark an admin reads on a hidden post, whose text they are still sent. Short, as it sits in a
 * pill: what to do about a post hidden by reports is in its menu (Restore, Confirm removal).
 */
export const forumHiddenAdminLabel = (post: {hiddenByReports?: boolean}, t: T) =>
  post.hiddenByReports
    ? t('forum.hidden_by_reports_admin', 'Hidden after reports (yours to decide)')
    : t('forum.removed_admin', 'Removed (visible to admins)')
