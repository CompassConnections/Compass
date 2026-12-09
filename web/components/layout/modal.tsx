import {Dialog, Transition} from '@headlessui/react'
import {XMarkIcon} from '@heroicons/react/24/outline'
import {Fragment, ReactNode, useEffect, useRef} from 'react'
import {useOutsideDismiss} from 'web/hooks/use-outside-dismiss'
import {cn} from 'web/lib/util/cn'

export const MODAL_CLASS =
  'items-center gap-4 rounded-card bg-surface sm:px-8 px-4 pt-6 pb-2 text-fg h-[calc(100dvh-var(--hloss)-120px)] sm:h-[calc(95dvh-var(--hloss)-120px)] '
export const SCROLLABLE_MODAL_CLASS = 'overflow-auto!'

// From https://tailwindui.com/components/application-ui/overlays/modals
export function Modal(props: {
  children: ReactNode
  open: boolean
  setOpen?: (open: boolean) => void
  size?: 'sm' | 'md' | 'lg' | 'xl'
  position?: 'center' | 'top' | 'bottom'
  className?: string
  onClose?: () => void
  /**
   * For a small dialog (a confirmation, a short choice): centred in the viewport at every width and
   * as tall as its content. Without it a modal is a sheet: anchored to the bottom on a phone, with a
   * minimum height of 60vh.
   */
  compact?: boolean
}) {
  const {
    children,
    position = 'center',
    open,
    setOpen,
    size = 'md',
    className,
    onClose,
    compact,
  } = props

  const sizeClass = {
    sm: 'sm:max-w-sm',
    md: 'sm:max-w-md',
    lg: 'max-w-2xl',
    xl: 'max-w-5xl',
  }[size]

  const positionClass = {
    center: 'sm:items-center',
    top: 'sm:items-start',
    bottom: 'sm:items-end',
  }[position]

  const wasOpenRef = useRef(open)

  const {panelRef, overlayProps} = useOutsideDismiss(setOpen && (() => setOpen(false)))

  useEffect(() => {
    if (wasOpenRef.current && !open && onClose) {
      onClose()
    }
    wasOpenRef.current = open
  }, [open, onClose])

  return (
    <Transition.Root show={open} as={Fragment}>
      <Dialog
        // Pinned to the top of the viewport, with no height: everything in it is `fixed`, and the
        // element is only here to give that a stacking level. It was `relative`, which left it at
        // the end of the document, and it is the offset parent of whatever a child anchors with
        // Headless UI (the share panel under the profile card, a menu): when the page under the
        // modal grew, an image or a lazy section arriving, the open panel slid down by as much
        // and away from its button, since nothing tells floating-ui to place it again.
        className="text-fg fixed inset-x-0 top-0 z-50"
        onClose={setOpen ?? (() => {})}
        // prevent modal from re-opening from bubbled event if Modal is child of the open button
        onClick={(e: any) => e.stopPropagation()}
      >
        <Transition.Child
          as={Fragment}
          enter="ease-linear duration-(--duration-fast)"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-linear duration-(--duration-instant)"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          {/* background cover */}
          <div
            className="bg-page/60 fixed inset-0 backdrop-blur-lg"
            // Real blur rather than a heavier tint: a flat scrim just dims the page, while
            // defocusing it pushes it behind the dialog and makes the modal the only thing
            // the eye can resolve. The tint drops from /75 so the blur is actually visible
            // through it — at 75% opacity the backdrop-filter is almost entirely masked.
          />
        </Transition.Child>

        <Transition.Child
          as={Fragment}
          enter="ease-in sm:ease-out duration-(--duration-fast)"
          enterFrom="opacity-0 sm:scale-95"
          enterTo="opacity-100 sm:scale-100"
          leave="ease-out sm:ease-in duration-(--duration-instant)"
          leaveFrom="opacity-100 sm:scale-100"
          leaveTo="opacity-0 sm:scale-95"
        >
          <div className="fixed inset-0 overflow-y-auto pt-20 sm:p-0" {...overlayProps}>
            <div
              className={cn(
                'flex min-h-full items-end justify-center',
                positionClass,
                compact && 'items-center px-4 pb-20 sm:px-0 sm:pb-0',
              )}
            >
              <div
                className={cn(
                  'relative w-full transform transition-all',
                  'lg:mx-6 lg:my-8 mb-(--bnh)',
                  'max-h-[90vh] min-h-[60vh]', // 👈 add this
                  sizeClass,
                  compact && 'mb-0 min-h-0',
                  className,
                )}
              >
                <div className="sr-only" tabIndex={0}>
                  focus trap
                </div>
                <Dialog.Panel
                  ref={panelRef}
                  // A compact dialog is as tall as what is in it, whatever its content was styled
                  // with: `MODAL_CLASS` carries the sheet's fixed height, and most dialogs use it.
                  // Past 85% of the viewport it scrolls inside itself.
                  className={cn(
                    compact && '[&>*]:h-auto! [&>*]:max-h-[85dvh] [&>*]:overflow-y-auto',
                  )}
                >
                  {children}
                </Dialog.Panel>
                {setOpen && (
                  <button
                    onClick={() => setOpen(false)}
                    className={cn(
                      'text-fg-muted hover:text-accent-fg focus:text-accent-fg absolute -top-4 right-4 -translate-y-full cursor-pointer outline-hidden sm:right-0',
                      position === 'top' && 'sm:-bottom-4 sm:top-auto sm:translate-y-full',
                    )}
                  >
                    <XMarkIcon className="size-8" />
                    <div className="sr-only">Close</div>
                  </button>
                )}
              </div>
            </div>
          </div>
        </Transition.Child>
      </Dialog>
    </Transition.Root>
  )
}
