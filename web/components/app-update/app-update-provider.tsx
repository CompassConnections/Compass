import {ReactNode} from 'react'
import {AppUpdateContext, useAppUpdateCheck} from 'web/hooks/use-app-update'

import {RequiredUpdateScreen} from './required-update-screen'
import {UpdateNudge} from './update-nudge'

/**
 * Checks the installed app against the versions the API allows, and acts on the answer
 * (docs/app-updates.md):
 *
 * - below the minimum, the app is replaced by `RequiredUpdateScreen`, whatever page it was on and
 *   whether or not anyone is signed in;
 * - below the recommended version, `UpdateNudge` sits over the page until dismissed;
 * - otherwise it renders nothing of its own, and the not-found page reads the context
 *   (`useNeedsUpdateToSee`) to tell a member with an old app to update for a page added since.
 *
 * Nothing shows until the API has answered, so an app that passes never sees either one, and a
 * browser never runs the check at all.
 */
export function AppUpdateProvider(props: {children: ReactNode}) {
  const state = useAppUpdateCheck()

  return (
    <AppUpdateContext.Provider value={state}>
      {state.gate === 'required' ? (
        <RequiredUpdateScreen platform={state.platform} currentVersion={state.currentVersion} />
      ) : (
        <>
          {props.children}
          {state.gate === 'recommended' && (
            <UpdateNudge platform={state.platform} recommended={state.recommended} />
          )}
        </>
      )}
    </AppUpdateContext.Provider>
  )
}
