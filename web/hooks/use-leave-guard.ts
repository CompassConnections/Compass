import {useRouter} from 'next/router'
import {useEffect, useMemo, useRef, useState} from 'react'
import {isNativeApp} from 'web/lib/util/webview'

/** Where the member was going when they were asked: a link's address, or back through history. */
type Pending = {href?: string; pop?: boolean}

/**
 * Asks before a page with unsaved changes is left (docs/profile-drafts.md): "Leave without saving?".
 *
 * Three ways out, each held differently, since Next's router has no way to refuse a navigation:
 *  - a link to another page of the site: the click is taken before Next's `Link` sees it, and
 *    followed again if the member says leave;
 *  - Back or Forward: `allowPop` is the answer to `router.beforePopState`. Next then leaves the page
 *    alone, but the browser has already moved, so this page's history entry is put back on top;
 *  - closing the tab, a reload, a link to another site: the browser's own question (`beforeunload`),
 *    the only one a page may ask there.
 *
 * A navigation started in code (`router.push`) is not held. The draft covers it.
 *
 * `beforePopState` has one slot per router, so the page hands `allowPop` to whoever holds it
 * (`useBioGuideInPlace`). In the native app Back is not held: `_app.tsx` keeps its own list of the
 * routes gone through and has already shortened it by then.
 *
 * `hasChanges` is called when someone leaves, never while typing.
 */
export function useLeaveGuard(hasChanges: () => boolean) {
  const router = useRouter()
  const check = useRef(hasChanges)
  check.current = hasChanges
  const [pending, setPending] = useState<Pending | undefined>(undefined)
  // The member answered "leave": everything goes through from here on.
  const allowed = useRef(false)
  // This page's history entry, to put back when Back is held.
  const own = useRef<{state: unknown; url: string} | undefined>(undefined)

  useEffect(() => {
    const record = () => {
      own.current = {state: window.history.state, url: window.location.href}
    }
    record()

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (allowed.current || !check.current()) return
      e.preventDefault()
      // What Chrome and Safari looked at before `preventDefault` was enough.
      e.returnValue = ''
    }

    const onClick = (e: MouseEvent) => {
      if (allowed.current || e.defaultPrevented || e.button !== 0) return
      // A new tab or window: this page stays as it is.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const anchor = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!anchor || anchor.hasAttribute('download')) return
      if (anchor.target && anchor.target !== '_self') return
      const url = new URL(anchor.href, window.location.href)
      // Another site: the browser asks.
      if (url.origin !== window.location.origin) return
      // A place on this page (the form's index).
      if (url.pathname === window.location.pathname && url.search === window.location.search) return
      if (!check.current()) return
      e.preventDefault()
      e.stopPropagation()
      setPending({href: url.pathname + url.search + url.hash})
    }

    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('hashchange', record)
    // Capture, on the document: before React hands the click to the link.
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('hashchange', record)
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  return useMemo(
    () => ({
      open: !!pending,
      /** For `router.beforePopState`: whether Next may follow Back or Forward to `target`. */
      allowPop: (target: {as?: string}) => {
        if (allowed.current || isNativeApp() || !own.current || !check.current()) return true
        // The address bar already shows the page gone to. This page's entry goes back on top of it,
        // which is where it was when Back was pressed.
        window.history.pushState(own.current.state, '', own.current.url)
        setPending({pop: true, href: target.as})
        return false
      },
      stay: () => setPending(undefined),
      leave: () => {
        if (!pending) return
        allowed.current = true
        setPending(undefined)
        if (!pending.pop) {
          if (pending.href) void router.push(pending.href)
          return
        }
        const here = window.location.pathname
        const onPopped = () => {
          window.removeEventListener('popstate', onPopped)
          // It was Forward that was held: the entry put back took the place of the page gone to,
          // and Back has landed on this page's first entry.
          if (window.location.pathname === here && pending.href) void router.push(pending.href)
        }
        window.addEventListener('popstate', onPopped)
        window.history.back()
      },
    }),
    [pending, router],
  )
}
