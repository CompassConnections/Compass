import {PrivateUser} from 'common/user'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {unblockUser} from 'web/components/profile/block-user'
import {useAdmin} from 'web/hooks/use-admin'
import {isBlocked, usePrivateUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {withTracking} from 'web/lib/service/analytics'

/**
 * What stands in place of a profile when a block stands between it and the reader.
 *
 * - `'by-viewer'`: the reader blocked this member. They know, so the wall says so and offers the way
 *   back.
 * - `'unavailable'`: this member blocked the reader. One vague line, as the write guard's "You can
 *   no longer interact with this person" is vague: who blocked whom is a fact about the other member.
 *
 * When each blocked the other the reader's own block is the one named, and lifting it leaves the
 * vague line.
 */
export type BlockWall = 'by-viewer' | 'unavailable'

/** The profile page's wall: the line, and for the member who blocked, what it means and Unblock. */
export function ProfileBlockWall(props: {wall: BlockWall; user: {id: string; name: string}}) {
  const {wall, user} = props
  const t = useT()
  const text = useBlockWallText()
  return (
    <Col className="h-full items-center justify-center gap-3 text-center" data-testid="block-wall">
      <div className="text-lead mt-8 font-semibold">{text(wall, user.name)}</div>
      {wall === 'by-viewer' && (
        <>
          <p className="text-small text-fg-muted">
            {t(
              'userpage.blockedByYou.explain',
              'Neither of you can find, read or write to the other.',
            )}
          </p>
          <Button
            size="sm"
            color="primary"
            className="mt-2"
            onClick={withTracking(() => unblockUser(user.id, t), 'unblock')}
          >
            {/* Without the name the dialog's button carries: the line above has just said it. */}
            {t('block_user.unblock', 'Unblock')}
          </Button>
        </>
      )}
    </Col>
  )
}

/**
 * Which wall, if any, replaces `otherUserId`'s profile for this reader.
 *
 * The server already answers such a read with the name and nothing else (`get-user-and-profile.ts`).
 * This decides what to *draw* around that: a profile laid out over an empty row printed every absent
 * field as its default ("turned off direct messaging", "has disabled endorsements"), which the member
 * had not chosen, next to the activity line and the score, which a block is meant to hide.
 *
 * An administrator gets no wall: the server sends them the whole profile through a block, their own
 * included, since moderating means reading it.
 */
export const blockWallFor = (
  privateUser: PrivateUser | null | undefined,
  otherUserId: string,
  viewerIsAdmin: boolean,
): BlockWall | undefined => {
  if (viewerIsAdmin || !isBlocked(privateUser, otherUserId)) return undefined
  return (privateUser?.blockedUserIds ?? []).includes(otherUserId) ? 'by-viewer' : 'unavailable'
}

/** `blockWallFor`, for the signed-in reader. */
export const useBlockWall = (otherUserId: string | undefined) => {
  const privateUser = usePrivateUser()
  const isAdmin = useAdmin()
  return otherUserId ? blockWallFor(privateUser, otherUserId, isAdmin) : undefined
}

/** The one line a wall says, shared by the profile page and the profile panel beside a chat. */
export const useBlockWallText = () => {
  const t = useT()
  return (wall: BlockWall, name: string) =>
    wall === 'by-viewer'
      ? t('userpage.blockedByYou', 'You blocked {name}.', {name})
      : t('userpage.profileUnavailable', 'This profile is not available.')
}
