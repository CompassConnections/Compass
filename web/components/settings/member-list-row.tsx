import Link from 'next/link'
import {ReactNode} from 'react'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Avatar} from 'web/components/widgets/avatar'

/**
 * One member in a settings list (the profiles you have hidden, the members you have blocked): who
 * they are, as a link to their profile, and at the right the one thing to do about them.
 */
export function MemberListRow(props: {
  user: {name: string; username: string; avatarUrl?: string | null}
  children: ReactNode
}) {
  const {user, children} = props
  return (
    <Row className="items-center justify-between py-2 gap-2">
      <Link className="w-full rounded-field hover:bg-surface-sunken p-2" href={'/' + user.username}>
        <Row className="items-center gap-3">
          <Avatar size="md" username={user.username} avatarUrl={user.avatarUrl ?? undefined} />
          <Col>
            <div className="font-medium">{user.name}</div>
            <div className="text-fg-subtle text-small">@{user.username}</div>
          </Col>
        </Row>
      </Link>
      {children}
    </Row>
  )
}
