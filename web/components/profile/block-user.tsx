import {PrivateUser, User} from 'common/user'
import {toast} from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {invalidateProfilesCache, removeProfileFromCache} from 'web/hooks/use-profiles'
import {refreshPrivateUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {withTracking} from 'web/lib/service/analytics'

// Shared by the profile page's more-options modal and the chat header's dropdown, so blocking does
// the same thing (same toast, same cache patch) wherever it's triggered from.
//
// The grid the blocker came from is unmounted, but its result set is still in memory and would be
// handed straight back on the way there, blocked profile included — so patch it here rather than
// making them reload to see the block take effect. Unblocking cannot be patched the same way (the
// profiles to put back are not on the client), so it just forces the next visit to refetch.
//
// Both then read the member's own record again before resolving (`refreshPrivateUser`): the page they
// are on draws the block from it (the wall on a profile, the composer of a conversation, the inbox
// row), and waiting for the broadcast left it on the state before the press.
export const blockUser = async (userId: string, t: ReturnType<typeof useT>) => {
  await toast.promise(api('user/by-id/:id/block', {id: userId}), {
    loading: t('block_user.toast.loading', 'Blocking...'),
    success: t(
      'block_user.toast.success',
      'Blocked. Neither of you can find, read or write to the other.',
    ),
    error: t('block_user.toast.error', 'Error blocking user'),
  })
  removeProfileFromCache(userId)
  await refreshPrivateUser()
}

export const unblockUser = async (userId: string, t: ReturnType<typeof useT>) => {
  await toast.promise(api('user/by-id/:id/unblock', {id: userId}), {
    loading: t('block_user.toast.unblock.loading', 'Unblocking...'),
    success: t(
      'block_user.toast.unblock.success',
      'Unblocked. The two of you can find, read and write to each other again.',
    ),
    error: t('block_user.toast.unblock.error', 'Error unblocking user'),
  })
  invalidateProfilesCache()
  await refreshPrivateUser()
}

export const BlockUser = (props: {
  user: User
  currentUser: PrivateUser
  closeModal: () => void
}) => {
  const {user, currentUser, closeModal} = props
  const {id: userId} = user
  const t = useT()

  const isBlocked = currentUser.blockedUserIds?.includes(userId)

  // Closed only on success: if the request fails, the toast says so and the button stays to retry.
  const onUnblock = () => unblockUser(userId, t).then(closeModal)
  const onBlock = () => blockUser(userId, t).then(closeModal)
  return (
    <Col className="gap-4">
      {/* What the button does, before it is pressed: the tab used to be a lone red button. */}
      <p className="text-small text-fg-muted">
        {isBlocked
          ? t(
              'block_user.explain_unblock',
              'The two of you can find, read and write to each other again.',
            )
          : t(
              'block_user.explain',
              "Neither of you can find, read or write to the other. They aren't told. You can unblock them later, here or in your settings.",
            )}
      </p>
      <Row className={'justify-end'}>
        {/*<Button onClick={closeModal} color={'gray-white'}>*/}
        {/*  {t('settings.action.cancel', 'Cancel')}*/}
        {/*</Button>*/}
        <Row className={'gap-4'}>
          {isBlocked ? (
            <Button
              size="sm"
              color="primary"
              className="my-auto"
              onClick={withTracking(onUnblock, 'unblock')}
            >
              {t('block_user.unblock', 'Unblock')} {user.name}
            </Button>
          ) : (
            <Button
              size="sm"
              color="danger"
              className="my-auto"
              onClick={withTracking(onBlock, 'block')}
            >
              {t('block_user.block', 'Block')} {user.name}
            </Button>
          )}
        </Row>
      </Row>
    </Col>
  )
}
