import {useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS, SCROLLABLE_MODAL_CLASS} from 'web/components/layout/modal'
import {unblockUser} from 'web/components/profile/block-user'
import {MemberListRow} from 'web/components/settings/member-list-row'
import {Title} from 'web/components/widgets/title'
import {usePrivateUser} from 'web/hooks/use-user'
import {useUsersInStore} from 'web/hooks/use-user-supabase'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Everyone the member has blocked, each with its Unblock. Until this list, a block could only be
 * lifted from the blocked person's profile or from the conversation with them: someone blocked from
 * their profile, with no conversation, could be unblocked only by a member who had kept the link.
 *
 * The ids are the member's own `blockedUserIds`. No endpoint of its own: names and photos are the
 * display rows any member list reads.
 *
 * A row leaves the list when its unblock has succeeded, from what this component did and not from
 * `blockedUserIds` changing: in the browser the row stayed on "Unblocking..." after the toast had
 * said "Unblocked", because the member's own record had not been read again by then.
 */
export function BlockedMembersModal(props: {open: boolean; setOpen: (open: boolean) => void}) {
  const {open, setOpen} = props
  const t = useT()
  const privateUser = usePrivateUser()
  const blockedIds = privateUser?.blockedUserIds ?? []
  // Asked for only once the list is opened: most members never open it.
  const users = useUsersInStore(open ? blockedIds : [], 'blocked-members')
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({})
  // Kept for as long as the settings page is up, not reset when the list closes: reopening it must
  // not bring back someone unblocked a moment ago. Blocking them again takes a visit to their
  // profile, which leaves this page.
  const [unblockedIds, setUnblockedIds] = useState<string[]>([])

  const unblock = async (userId: string) => {
    if (busyIds[userId]) return
    setBusyIds((b) => ({...b, [userId]: true}))
    try {
      // The toast says what happened, failure included.
      await unblockUser(userId, t)
      setUnblockedIds((ids) => [...ids, userId])
    } catch {
      // Nothing to add: the row stays, with its button back.
    } finally {
      setBusyIds((b) => ({...b, [userId]: false}))
    }
  }

  const listed = users?.filter((u) => !unblockedIds.includes(u.id))
  // An id whose account is gone has no row to show, so "empty" is judged on the rows, not the ids.
  const empty = blockedIds.length === 0 || listed?.length === 0

  return (
    <Modal open={open} setOpen={setOpen} size="lg">
      <Col className={cn(MODAL_CLASS, 'mx-0 sm:mx-24')}>
        <Title className="mb-2">
          {t('settings.blocked_members.title', "Members you've blocked")}
        </Title>
        {!empty && listed && (
          <Col
            className={cn('divide-y divide-line w-full pr-4', SCROLLABLE_MODAL_CLASS)}
            data-testid="blocked-members"
          >
            {listed.map((u) => (
              <MemberListRow key={u.id} user={u}>
                <Button
                  size="sm"
                  color="secondary"
                  onClick={() => unblock(u.id)}
                  disabled={busyIds[u.id]}
                >
                  {busyIds[u.id]
                    ? t('settings.blocked_members.unblocking', 'Unblocking...')
                    : t('block_user.unblock', 'Unblock')}
                </Button>
              </MemberListRow>
            ))}
          </Col>
        )}
        {empty && (
          <div className="text-fg-subtle py-6 text-center">
            {t('settings.blocked_members.empty', "You haven't blocked anyone.")}
          </div>
        )}
      </Col>
    </Modal>
  )
}

export default BlockedMembersModal
