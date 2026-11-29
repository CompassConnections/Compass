import {useRouter} from 'next/router'
import {useEffect} from 'react'

/**
 * The old address of `/contribute`, kept so a link that was already sent still lands.
 *
 * On the web this page is never reached: `web/next.config.ts` answers `/support` with a permanent
 * redirect before any page is looked up. It exists for the native apps, which are a static export
 * where no redirect runs. Without it `/support` would fall through to the `[username]` page and the
 * app would look for a member named "support".
 */
export default function SupportRedirect() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/contribute')
    // Once, on arrival: `router` is a new object on some renders and must not re-run this.
  }, [])
  return null
}
