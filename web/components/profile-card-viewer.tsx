import {getProfileOgImageUrl} from 'common/profiles/og-image'
import {Profile} from 'common/profiles/profile'
import {User} from 'common/user'
import Image from 'next/image'
import {useState} from 'react'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {useT} from 'web/lib/locale'

export const ProfileCardViewer = (props: {
  user: User
  profile: Profile
  width?: number
  height?: number
}) => {
  // The card is always drawn at 1200 x 630 (`getCardOptions` in `web/pages/api/og/profile.tsx`), so
  // the frame takes that shape from the start and the loading state sits inside it: nothing below
  // moves when the image arrives.
  const {user, profile, width = 1200, height = 630} = props
  const t = useT()
  const [loaded, setLoaded] = useState(false)

  const src = getProfileOgImageUrl(user, profile)

  return (
    <div className="relative w-full" style={{aspectRatio: `${width} / ${height}`}}>
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <CompassLoadingIndicator className="mt-0" />
          <p className={'text-fg/50 text-lead text-center'}>
            {t('profile_card.crafting', 'Crafting the profile card...')}
          </p>
        </div>
      )}
      <Image
        src={src}
        width={width}
        height={height}
        alt={t('profile_card.alt', "{username}'s profile card", {username: user.username})}
        className={`size-full rounded-card ring-1 ring-line/60 dark:ring-line/40 transition-opacity duration-(--duration-base) ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={() => setLoaded(true)}
        priority
        loading="eager"
        fetchPriority={'high'}
      />
    </div>
  )
}
