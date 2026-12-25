import {useEffect} from 'react'
import {useProfile} from 'web/hooks/use-profile'
import {useIsAuthorized} from 'web/hooks/use-user'
import {api} from 'web/lib/api'

// "Online" is shown to the minute at best: one call a minute says it, where every page change sent
// one or two, each counted by the API's rate limiter as a change (docs/rate-limiting.md).
const SAY_ONLINE_EVERY_MS = 60_000
let saidOnline: {profileId: number; at: number} | undefined

export const useOnline = () => {
  const profile = useProfile()
  const isAuthed = useIsAuthorized()
  useEffect(() => {
    if (!profile || !isAuthed) return
    if (saidOnline?.profileId === profile.id && Date.now() - saidOnline.at < SAY_ONLINE_EVERY_MS)
      return
    saidOnline = {profileId: profile.id, at: Date.now()}
    void (async () => {
      // const date = new Date().toISOString()
      // const result = await run(
      //   db
      //     .from('profiles')
      //     .update({ last_online_time: date })
      //     .eq('id', profile.id)
      // )
      api('set-last-online-time')
      // console.log('set last online time for', profile.id, date)
    })()
  }, [profile?.id, isAuthed])
}
