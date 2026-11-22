import {HeartIcon, UserIcon} from '@heroicons/react/24/solid'
import {Profile} from 'common/profiles/profile'
import Image from 'next/image'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {cn} from 'web/lib/util/cn'

export function MatchAvatars(props: {
  profileProfile: Profile
  matchedProfile: Profile
  className?: string
}) {
  const {profileProfile, matchedProfile, className} = props

  return (
    <Row className={cn('mx-auto items-center gap-1', className)}>
      {profileProfile.pinned_url ? (
        <Image
          src={profileProfile.pinned_url}
          // You must set these so we don't pay an extra $1k/month to vercel
          width={100}
          height={100}
          alt={profileProfile.user.username}
          className="size-24 rounded-full object-cover"
        />
      ) : (
        <Col className="bg-surface-sunken h-full w-full items-center justify-center">
          <UserIcon className="size-16" />
        </Col>
      )}

      <HeartIcon className="text-fg-subtle size-icon-lg" />
      {matchedProfile.pinned_url ? (
        <Image
          src={matchedProfile.pinned_url}
          // You must set these so we don't pay an extra $1k/month to vercel
          width={100}
          height={100}
          alt={matchedProfile.user.username}
          className="size-24 rounded-full object-cover"
        />
      ) : (
        <Col className="bg-surface-sunken h-full w-full items-center justify-center">
          <UserIcon className="size-16" />
        </Col>
      )}
    </Row>
  )
}
