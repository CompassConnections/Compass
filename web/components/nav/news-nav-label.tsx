import {useNewsUnread} from 'web/hooks/use-news-unread'
import {useT} from 'web/lib/locale'

/**
 * The sidebar's "What's new" label, with a dot when a release has come out since the member last
 * opened /news. A dot rather than a count: one release or three, the thing to do is the same.
 */
export function NewsNavLabel() {
  const t = useT()
  const {unread} = useNewsUnread()

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      {t('nav.news', "What's new")}
      {unread && (
        <span className="bg-accent size-2 rounded-full">
          <span className="sr-only">{t('news.unread', 'New release')}</span>
        </span>
      )}
    </span>
  )
}
