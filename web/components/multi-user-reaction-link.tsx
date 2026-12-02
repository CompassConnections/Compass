import {StoredNotification} from 'common/notifications'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'

import {UserAvatarAndBadge} from './widgets/user-link'

export function MultiUserReactionModal(props: {
  similarNotifications: StoredNotification[]
  modalLabel: string
  open: boolean
  setOpen: (open: boolean) => void
}) {
  const {similarNotifications, modalLabel, open, setOpen} = props
  return (
    <Modal open={open} setOpen={setOpen} size={'sm'} compact>
      <Col className="bg-surface items-start gap-4 rounded-field p-6">
        <span className={'text-lead'}>{modalLabel}</span>
        {similarNotifications.map((notif) => (
          <UserAvatarAndBadge
            key={notif.sourceUserUsername}
            className="w-full"
            user={{
              id: notif.userId,
              name: notif.sourceUserName ?? 'Name',
              username: notif.sourceUserUsername ?? 'Username',
            }}
          />
        ))}
      </Col>
    </Modal>
  )
}
