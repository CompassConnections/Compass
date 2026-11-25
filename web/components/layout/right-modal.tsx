import {Dialog, Transition} from '@headlessui/react'
import {Fragment, ReactNode} from 'react'
import {useOutsideDismiss} from 'web/hooks/use-outside-dismiss'
import {cn} from 'web/lib/util/cn'
// From https://tailwindui.com/components/application-ui/overlays/modals
export function RightModal(props: {
  children: ReactNode
  open: boolean
  setOpen: (open: boolean) => void

  noAutoFocus?: boolean
  className?: string
}) {
  const {children, open, setOpen, className, noAutoFocus} = props

  const {panelRef, overlayProps} = useOutsideDismiss(() => setOpen(false))

  return (
    <Transition.Root show={open} as={Fragment}>
      <Dialog
        className="text-fg relative z-50"
        onClose={setOpen}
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
          <div className="fixed inset-0 p-0" {...overlayProps}>
            <div className={cn('flex h-full flex-row justify-end overflow-hidden')}>
              <Dialog.Panel
                ref={panelRef}
                className={cn('grow-y transform transition-all ', className)}
              >
                {/* Hack to capture focus b/c headlessui dialog always focuses first element
                    and we don't want it to.
                */}
                {noAutoFocus && <div tabIndex={0} />}
                {children}
              </Dialog.Panel>
            </div>
          </div>
        </Transition.Child>
      </Dialog>
    </Transition.Root>
  )
}
