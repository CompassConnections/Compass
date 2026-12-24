import {useT} from 'web/lib/locale'
import {usePendingNavigation} from 'web/lib/navigation-pending'

/**
 * A thin line at the top of the screen while a page is taking a moment to open.
 *
 * For every page change that has no sign of its own: a row of the menu, a link in a page, a button
 * that leads somewhere, Back. A profile card has its line along its top edge and says so
 * (`showsOwnNavigationFeedback`), and this one stays out: one moving element at a time
 * (docs/ui-guidelines.md, "Waiting is quiet").
 *
 * Drawn as soon as the page change starts and invisible for its first 300ms (`.route-progress` in
 * globals.css), so that it can appear on time while the next page is being drawn.
 */
export function RouteProgress() {
  const pending = usePendingNavigation()
  const t = useT()
  if (!pending || pending.ownFeedback) return null
  return (
    <div
      // `top-(--tnh)`: under the status bar in the apps, where the page itself starts.
      // Above the bottom bar, the menus and the dialogs (z-50): a page can be opened from any of them.
      className="route-progress bg-fg/15 pointer-events-none fixed inset-x-0 top-(--tnh) z-60 h-0.5 overflow-hidden"
      role="progressbar"
      aria-label={t('nav.opening_page', 'Opening page')}
    >
      <div className="card-opening-bar bg-fg h-full w-1/3" />
    </div>
  )
}
