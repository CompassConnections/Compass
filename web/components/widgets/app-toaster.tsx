import {difference} from 'lodash'
import {Check, CircleAlert, X} from 'lucide-react'
import {useEffect, useRef, useState} from 'react'
import {createPortal} from 'react-dom'
import toast, {ToastBar, Toaster, type ToasterProps, useToasterStore} from 'react-hot-toast'
import {hapticError} from 'web/lib/haptics'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The app's toaster: `react-hot-toast`, dressed as one of our floating panels.
 *
 * Out of the box the library draws a white box in both themes, with its own shadow, an 8px radius
 * and a bouncing green disc. Here a toast is the same layer as a menu or a modal (surface, hairline,
 * the one overlay shadow), with the tooltip's radius because error messages wrap to several lines.
 *
 * The status is carried by a flat line icon in its role colour and by nothing else: no tinted
 * background, no coloured bar. Errors stay up twice as long, since most of them are full sentences,
 * and can be dismissed by hand.
 *
 * Use this wherever a `<Toaster>` is mounted, so the two (app shell, signup) cannot drift apart.
 */
export function AppToaster(props: Pick<ToasterProps, 'position' | 'containerClassName'>) {
  const t = useT()
  // Rendered straight under <body>, beside the app root, not inside it. An open modal marks the
  // whole app root `inert`, so a toaster living in there could be seen above the modal but not
  // clicked: an error raised from a modal could not be dismissed until the modal was closed.
  // The body only exists in the browser, hence the mount check.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // An error toast is felt in the native apps as it appears (lib/haptics.ts): the phone says
  // "refused" before the eye has found the line. Here, so every error has it and no caller has to
  // remember. Once for each toast, and once for several raised together.
  const {toasts} = useToasterStore()
  const feltErrors = useRef<string[]>([])
  useEffect(() => {
    const errors = toasts.filter((item) => item.type === 'error').map((item) => item.id)
    if (difference(errors, feltErrors.current).length > 0) hapticError()
    feltErrors.current = errors
  }, [toasts])

  if (!mounted) return null

  return createPortal(
    <Toaster
      {...props}
      // `app-toaster`: named while a step card changes (globals.css), so a toast stays drawn over
      // the card as it is the rest of the time.
      containerClassName={cn('app-toaster', props.containerClassName)}
      gutter={8}
      toastOptions={{
        duration: 3000,
        // A hook for the reduced-motion rule in globals.css; it carries no styles of its own.
        className: 'app-toast',
        // Inline, because the library's own styles are a generated class that utilities cannot
        // reliably outrank. Every value is a theme variable, so it follows light and dark.
        style: {
          background: 'var(--color-surface)',
          color: 'var(--color-fg)',
          border: '1px solid var(--color-line)',
          borderRadius: 'var(--radius-field)',
          boxShadow: 'var(--shadow-overlay)',
          padding: '0.625rem 0.875rem',
          maxWidth: 'min(360px, calc(100vw - 2rem))',
          fontSize: 'var(--text-small)',
          lineHeight: 'var(--text-small--line-height)',
          textAlign: 'left',
        },
        success: {
          icon: <Check className="text-success-fg size-icon-sm shrink-0" aria-hidden />,
        },
        error: {
          duration: 6000,
          icon: <CircleAlert className="text-danger-fg size-icon-sm shrink-0" aria-hidden />,
        },
        loading: {
          // Stated, because the general `duration` above would otherwise apply here too and take a
          // loading toast down after 3s, before the thing it reports has finished.
          duration: Infinity,
          // The same turning arc as the loading screen, at icon size.
          icon: (
            <svg viewBox="0 0 20 20" className="size-icon-sm shrink-0 animate-spin" aria-hidden>
              <circle cx="10" cy="10" r="8" fill="none" strokeWidth="2" className="stroke-line" />
              <circle
                cx="10"
                cy="10"
                r="8"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="0.25 0.75"
                className="stroke-accent"
              />
            </svg>
          ),
        },
      }}
    >
      {(item) => (
        <ToastBar
          toast={item}
          // A short fade and a 4px slide in place of the library's bounce. The keyframes are in
          // globals.css, which also drops them under reduced motion.
          style={{
            ...item.style,
            animation: item.visible
              ? 'toast-in var(--duration-fast) ease-out both'
              : 'toast-out var(--duration-fast) ease-in both',
          }}
        >
          {({icon, message}) => (
            <>
              {icon}
              {message}
              {item.type === 'error' && (
                <button
                  type="button"
                  onClick={() => toast.dismiss(item.id)}
                  aria-label={t('common.dismiss', 'Dismiss')}
                  className="text-fg-subtle hover:text-fg hover:bg-surface-sunken -mr-1 shrink-0 rounded-full p-1 transition-colors"
                >
                  <X className="size-icon-sm" aria-hidden />
                </button>
              )}
            </>
          )}
        </ToastBar>
      )}
    </Toaster>,
    document.body,
  )
}
