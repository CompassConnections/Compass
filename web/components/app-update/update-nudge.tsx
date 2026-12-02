import type {AppPlatform} from 'common/app-version'
import {buttonClass} from 'web/components/buttons/button'
import {appStoreUrl} from 'web/hooks/use-app-update'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The suggestion to update, for an app below the recommended version but above the minimum
 * (docs/app-updates.md). A small card like the consent prompt, at the top of the screen so the two
 * never sit on each other, and the page under it stays usable.
 *
 * "Not now" is remembered for the recommendation it answered: the card stays away on every page and
 * every launch until the recommended version is raised again.
 */
export function UpdateNudge(props: {platform?: AppPlatform; recommended?: string}) {
  const {platform, recommended} = props
  const t = useT()
  const [dismissedFor, setDismissedFor] = usePersistentLocalState<string | null>(
    null,
    'app-update-nudge-dismissed-v1',
  )
  if (!recommended || dismissedFor === recommended) return null

  return (
    <section
      aria-label={t('app_update.nudge.label', 'App update')}
      className={cn(
        'fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-40 mx-auto max-w-md',
        'rounded-card bg-surface p-4 ring-1 ring-line shadow-overlay',
      )}
    >
      <p className="m-0 text-small text-fg">
        {t('app_update.nudge.text', 'A newer version of Compass is available.')}
      </p>
      {/* Same row as the consent prompt: the action takes the room, the dismissal keeps its own. */}
      <div className="mt-3 flex items-stretch gap-2">
        <a
          href={appStoreUrl(platform)}
          className={cn(buttonClass('md', 'primary'), 'min-w-0 flex-1')}
        >
          {t('app_update.button', 'Update Compass')}
        </a>
        <button
          type="button"
          onClick={() => setDismissedFor(recommended)}
          className={cn(buttonClass('md', 'secondary'), 'shrink-0')}
        >
          {t('app_update.nudge.dismiss', 'Not now')}
        </button>
      </div>
    </section>
  )
}
