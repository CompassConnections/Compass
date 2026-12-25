import {type Profile} from 'common/profiles/profile'
import {Col} from 'web/components/layout/col'
import {ProfileInfo} from 'web/components/profile/profile-info'

/**
 * A profile drawn from what its card in the grid holds, while the rest is on its way: the real page's
 * top, with its photo, name and headline, and the outline of what is under it.
 */
export function OpeningProfile({profile}: {profile: Profile}) {
  return (
    // The column of the page itself (`pages/[username]`), so that nothing moves when it comes in.
    <Col className="gap-4">
      <ProfileInfo
        profile={profile}
        user={profile.user}
        refreshProfile={() => {}}
        partial
        appear={false}
      />
    </Col>
  )
}
