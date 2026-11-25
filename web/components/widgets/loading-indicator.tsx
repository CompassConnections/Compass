import {useEffect, useRef} from 'react'
import FavIconBlack from 'web/components/FavIcon'
import {cn} from 'web/lib/util/cn'

export type SpinnerSize = 'sm' | 'md' | 'lg'

function getSizeClass(size: SpinnerSize) {
  switch (size) {
    case 'sm':
      return 'size-icon-sm border-2'
    case 'md':
      return 'size-icon-lg border-4'
    case 'lg':
    default:
      return 'size-8 border-4'
  }
}

export function LoadingIndicator(props: {
  className?: string
  spinnerClassName?: string
  size?: SpinnerSize
}) {
  const {className, spinnerClassName, size = 'lg'} = props
  return (
    <div className={cn('flex items-center justify-center', className)}>
      <div
        className={cn(
          'border-accent inline-block animate-spin rounded-full border-solid border-r-transparent',
          getSizeClass(size),
          spinnerClassName,
        )}
        role="status"
      />
    </div>
  )
}

export function CompassLoadingIndicator(props: {
  className?: string
  spinnerClassName?: string
  size?: 'sm' | 'md' | 'lg'
}) {
  const {className, spinnerClassName} = props
  const compassRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = compassRef.current
    if (!el) return

    let angle = 0
    let timeoutId: number

    const randomTurn = () => {
      // Randomly choose direction and angle
      const direction = Math.random() > 0.5 ? 1 : -1
      const delta = Math.random() * 75 + 5
      angle = direction * delta

      el.style.transform = `rotate(${angle}deg)`

      // Random delay before next movement
      const delay = Math.random() * 400 + 400
      timeoutId = window.setTimeout(randomTurn, delay)
    }

    randomTurn()
    return () => clearTimeout(timeoutId)
  }, [])

  return (
    <div className={cn('flex items-center justify-center mt-8', className)}>
      <div
        ref={compassRef}
        className={cn(
          'inline-block transition-transform duration-(--duration-slow) ease-in-out',
          // getSizeClass(size),
          spinnerClassName,
        )}
        role="status"
      >
        <FavIconBlack className="dark:invert size-20" />
      </div>
    </div>
  )
}
