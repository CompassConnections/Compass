import {useRouter} from 'next/router'
import {useEffect} from 'react'
import {isDeletingAccount} from 'web/lib/account-deletion'

import {useUser} from './use-user'

export const useRedirectIfSignedOut = (redirect?: string) => {
  const user = useUser()
  const router = useRouter()
  useEffect(() => {
    if (user !== null) return
    // Signed out by deleting the account: `deleteAccount` takes them to the home page itself.
    if (isDeletingAccount()) return
    router.replace(`/signin?redirect=${redirect ?? router.asPath}`)
  }, [user])
}
