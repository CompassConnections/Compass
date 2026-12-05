import Link from 'next/link'
import {useIsNativeApp} from 'web/hooks/use-is-native-app'

interface NewTabLinkProps {
  href: string
  children: React.ReactNode
  className?: string
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void
}

export function NewTabLink({href, children, className, onClick}: NewTabLinkProps) {
  // New tabs don't work on native apps
  // After mount, so the server's markup and the first client render agree (use-is-native-app.ts).
  const isNative = useIsNativeApp()
  return (
    <Link
      href={href}
      onClick={onClick}
      target={isNative ? undefined : '_blank'}
      className={className}
    >
      {children}
    </Link>
  )
}
