import Link from 'next/link'
import {Avatar} from 'web/components/widgets/avatar'
import {useProfile} from 'web/hooks/use-profile'
import {User} from 'web/lib/firebase/users'
import {trackCallback} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

export function ProfileSummary(props: {user: User; className?: string; currentPage?: string}) {
  const {user, className, currentPage} = props

  const isSelected = currentPage === `/${user.username}`
  // console.log(isSelected, currentPage, `/${user.username}`)

  const profile = useProfile()

  return (
    <Link
      href={profile === null ? '/signup' : `/${user.username}`}
      onClick={trackCallback('sidebar: profile')}
      className={cn(
        'group flex w-full shrink-0 flex-row items-center truncate rounded-control py-2.5 transition-colors',
        className,
        isSelected && 'bg-accent/15',
      )}
    >
      <div className="w-2 shrink" />
      <Avatar avatarUrl={profile?.pinned_url ?? ''} username={user.username} noLink />
      <div className="mr-1 w-2 shrink-2" />
      <div className="min-w-0 grow" data-testid="sidebar-username">
        <div className={cn('truncate', isSelected ? 'text-accent' : 'text-fg-inverse')}>
          {user.name}
        </div>
      </div>
      <div className="w-2 shrink" />
    </Link>
  )
}
