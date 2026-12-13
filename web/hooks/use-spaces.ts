import {type APIResponse} from 'common/api/schema'
import {logApiError} from 'common/logger'
import {
  isSpaceSlug,
  SPACE_LIST,
  type SpaceMembership,
  type SpaceSlug,
  type SpaceStatus,
} from 'common/spaces'
import {safeJsonParse} from 'common/util/json'
import {useEffect, useSyncExternalStore} from 'react'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {safeLocalStorage} from 'web/lib/util/local'

type SpacesResponse = APIResponse<'get-spaces'>

/**
 * Where the signed-in member stands with each space (docs/spaces.md): their memberships, what they
 * can join, and their "who can find me" setting.
 *
 * One store for the whole app rather than a getter per component: the sidebar, the home page, the
 * settings block and the join prompts all read it, and joining or leaving in one of them has to show
 * in the others at once. It is kept in localStorage per member, so the page a space-only member
 * lands on is decided from the first render instead of after a request (§7.1: no flash of the general
 * directory). The server decides what they may find either way; this only picks the page.
 */
type Store = {key: string | null; data: SpacesResponse | undefined}

let store: Store = {key: null, data: undefined}
const listeners = new Set<() => void>()
let inFlight: Promise<void> | undefined

const storageKey = (userId: string | null) => `spaces-v1-${userId ?? 'signed-out'}`

const setStore = (next: Store) => {
  store = next
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const load = (key: string) => {
  if (inFlight) return inFlight
  inFlight = api('get-spaces', {})
    .then((data) => {
      // The member changed while the request was out: the answer is about someone else.
      if (store.key !== key) return
      safeLocalStorage?.setItem(key, JSON.stringify(data))
      setStore({key, data})
    })
    .catch((error) => logApiError('get-spaces', error))
    .finally(() => {
      inFlight = undefined
    })
  return inFlight
}

/** What the store holds now, for code that is not a component (after an awaited `refreshSpaces`). */
export const getSpacesSnapshot = () => store.data

/** Fetch again, after a join, a leave or a change of setting made anywhere in the app. */
export const refreshSpaces = async () => {
  if (store.key) await load(store.key)
}

/**
 * The space whose directory was this device's home, kept after sign-out: signed out, `/` opens that
 * space's page instead of the general one (docs/spaces.md §7.1).
 */
const HOME_SPACE_KEY = 'home-space-v1'

export const rememberHomeSpace = (space: SpaceSlug | undefined) => {
  if (space) safeLocalStorage?.setItem(HOME_SPACE_KEY, space)
  else safeLocalStorage?.removeItem(HOME_SPACE_KEY)
}

export const getRememberedHomeSpace = () => {
  const value = safeLocalStorage?.getItem(HOME_SPACE_KEY)
  return isSpaceSlug(value) ? value : undefined
}

const NO_SPACES: SpaceStatus[] = SPACE_LIST.map(({slug}) => ({space: slug, canJoin: false}))

export function useSpaces() {
  const user = useUser()
  // `undefined` while Firebase resolves: nothing is asked until we know who is asking.
  const key = user === undefined ? null : storageKey(user?.id ?? null)

  useEffect(() => {
    if (!key) return
    if (store.key !== key) {
      const cached = safeJsonParse(safeLocalStorage?.getItem(key)) as SpacesResponse | undefined
      setStore({key, data: cached?.spaces ? cached : undefined})
    }
    void load(key)
  }, [key])

  const snapshot = useSyncExternalStore(
    subscribe,
    () => store,
    () => store,
  )
  const data = snapshot.key === key ? snapshot.data : undefined
  // Only the spaces this build has. An installed app keeps its list of spaces for good, and the API
  // sends it those of today: a space opened after this build was made is left out here, since every
  // reader of this hook indexes `SPACES` with the slug. One unknown slug was a crash on every page
  // (2.1.0, when the Covid-conscious space opened; docs/app-updates.md, "Values a build does not know").
  const spaces = (data?.spaces ?? NO_SPACES).filter((status) => isSpaceSlug(status.space))
  const memberships = spaces
    .map((status) => status.membership)
    .filter((m): m is SpaceMembership => !!m)
    // The space joined first leads: it is the one a space-only member of two lands on (§7.1).
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
  const discoverableOutsideSpaces = data?.discoverableOutsideSpaces ?? true

  return {
    /** False until the first answer for this member, from the cache or the server. */
    loaded: !!data,
    spaces,
    memberships,
    discoverableOutsideSpaces,
    /** In a space and found only inside it: the general directory is not theirs (§7.1). */
    isSpaceOnly: memberships.length > 0 && !discoverableOutsideSpaces,
    /**
     * The one space of a member who is in a single space and found only inside it. For them that
     * space is all of Compass: its directory is their root page and its name stands where "People"
     * does in the navigation (Martin, 2026-11-29). A space-only member of two spaces has none: their
     * root is "People", holding everyone in at least one of their spaces.
     */
    soleSpace:
      memberships.length === 1 && !discoverableOutsideSpaces ? memberships[0].space : undefined,
    statusOf: (space: SpaceSlug) => spaces.find((status) => status.space === space),
    refresh: refreshSpaces,
  }
}
