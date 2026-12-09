import {useEffect} from 'react'
import {User} from 'web/lib/firebase/users'
import {keepSignupSource} from 'web/lib/signup-source'

/**
 * Keeps where a visitor came from across visits (`web/lib/signup-source.ts`), so it is still known
 * if they create their account another day. The source itself is read as that module loads; this
 * writes it to the device once Firebase has said nobody is signed in: a member has no sign-up ahead.
 */
export const useSaveSignupSource = (user: User | null | undefined) => {
  useEffect(() => {
    if (user === null) keepSignupSource()
  }, [user])
}
