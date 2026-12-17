import {Profile, ProfileWithoutUser} from 'common/profiles/profile'
import {ProfileInfo} from 'web/components/profile/profile-info'
import {ViewAsContext, ViewAsState} from 'web/hooks/use-user'
import {User} from 'web/lib/firebase/users'

/** Drawn as a signed-out reader gets it, whoever is signed in. */
const SIGNED_OUT: ViewAsState = {user: null, hidden: new Set()}

/**
 * A profile that has no account yet (docs/prebuilt-profiles.md), in the layout of a real profile page:
 * `ProfileInfo` itself, so a section added there is here too.
 *
 * A section that loads something by the member's id finds nothing here, and has to ask for nothing:
 * `tests/unit/draft-profile.test.ts` fails on any request.
 */
export function DraftProfile(props: {firstName: string; profile: Partial<ProfileWithoutUser>}) {
  const {firstName, profile} = props
  // The empty id is what tells the components that there is nobody to ask about.
  const user: User = {id: '', name: firstName, username: '', avatarUrl: '', createdTime: 0}
  return (
    <ViewAsContext.Provider value={SIGNED_OUT}>
      <ProfileInfo
        draft
        user={user}
        // The components read a whole row: what the import did not find is simply absent. With no `id`
        // the row would read as a members-only profile and lose its photos (`isIdentityOnlyProfile`).
        profile={{...(profile as ProfileWithoutUser), id: 0, user_id: '', user} as Profile}
        refreshProfile={() => {}}
      />
    </ViewAsContext.Provider>
  )
}
