import {ReactNode, useState} from 'react'

interface ShowMoreProps {
  labelClosed?: string
  labelOpen?: string
  children: ReactNode
  className?: string
  /** Shown at the right end of the toggle's line; drops under the toggle when the two do not fit. */
  aside?: ReactNode
}

export function ShowMore(props: ShowMoreProps) {
  const {labelClosed = 'Show more', labelOpen = 'Hide', children, className, aside} = props
  const [showMoreInfo, setShowMoreInfo] = useState(false)

  return (
    <div className={`mt-0 mb-4 ${className ?? ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <button
          type="button"
          onClick={() => setShowMoreInfo(!showMoreInfo)}
          className="text-accent-fg hover:text-accent-fg flex items-center"
        >
          {showMoreInfo ? labelOpen : labelClosed}
          <svg
            className={`size-icon-sm ml-1 transition-transform ${showMoreInfo ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {aside}
      </div>
      {showMoreInfo && <div className="mt-2 px-3 rounded-field">{children}</div>}
    </div>
  )
}
