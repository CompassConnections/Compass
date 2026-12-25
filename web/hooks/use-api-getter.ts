import {APIParams, APIPath, APIResponse} from 'common/api/schema'
import {APIError} from 'common/api/utils'
import {debug} from 'common/logger'
import {useEffect} from 'react'
import {api, apiRecent} from 'web/lib/api'

import {useEvent} from './use-event'
import {usePersistentInMemoryState} from './use-persistent-in-memory-state'

const promiseCache: Record<string, Promise<any> | undefined> = {}

export const useAPIGetter = <P extends APIPath>(
  path: P,
  props: APIParams<P> | undefined,
  ignoreDependencies?: string[],
) => {
  const propsStringToTriggerRefresh = JSON.stringify(
    deepCopyWithoutKeys(props, ignoreDependencies || []),
  )

  // Key caching and in-flight dedup on the dependency-filtered props so that
  // instances differing only in ignored deps (e.g. a volatile `lastUpdatedTime`)
  // share one cache bucket and one in-flight request instead of each firing
  // their own. The request itself still sends the full current `props`.
  const [data, setData] = usePersistentInMemoryState<APIResponse<P> | undefined>(
    undefined,
    `${path}-${propsStringToTriggerRefresh}`,
  )

  const key = `${path}-${propsStringToTriggerRefresh}-error`
  const [error, setError] = usePersistentInMemoryState<APIError | undefined>(undefined, key)

  // `recent`: the answer of the same call made less than a minute ago will do. That is the case when
  // the component is drawn, since every page change draws it again; a caller of `refresh` wants
  // what is true now.
  const load = useEvent(async (recent: boolean) => {
    if (!props) return

    const cachedPromise = promiseCache[key]
    if (cachedPromise) {
      await cachedPromise.then(setData).catch(setError)
    } else {
      debug('useAPIGetter use refresh')
      const promise = recent ? apiRecent(path, props) : api(path, props)
      promiseCache[key] = promise
      await promise.then(setData).catch(setError)
      promiseCache[key] = undefined
    }
  })
  const refresh = useEvent(() => load(false))

  useEffect(() => {
    load(true)
  }, [propsStringToTriggerRefresh])

  return {data, error, refresh}
}

function deepCopyWithoutKeys(obj: any, keysToRemove: string[]): any {
  if (Array.isArray(obj)) {
    return obj.map((item) => deepCopyWithoutKeys(item, keysToRemove))
  }

  if (typeof obj === 'object' && obj !== null) {
    const newObj: any = {}
    for (const key in obj) {
      if (!keysToRemove.includes(key)) {
        newObj[key] = deepCopyWithoutKeys(obj[key], keysToRemove)
      }
    }
    return newObj
  }

  return obj
}
