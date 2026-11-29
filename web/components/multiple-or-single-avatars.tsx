import {Col} from 'web/components/layout/col'
import {Avatar, AvatarSizeType} from 'web/components/widgets/avatar'
import {cn} from 'web/lib/util/cn'

import {Row} from './layout/row'

export const MultipleOrSingleAvatars = (props: {
  avatars: Array<{
    avatarUrl: string
    id: string
    name: string
    username: string
  }>
  onClick?: () => void
  // For a row that is itself a link: the single avatar then stops linking to the profile, so the
  // row has one destination and no link nested in a link.
  noLink?: boolean
  size: AvatarSizeType
  // TODO: standardize these numbers so they are calculated from the size
  spacing?: number
  startLeft?: number
  className?: string
}) => {
  const {avatars, className, onClick, size, noLink} = props

  if (avatars.length === 0) return null

  if (avatars.length === 1) {
    return (
      <Avatar
        size={size}
        avatarUrl={avatars[0].avatarUrl}
        username={avatars[0].username}
        noLink={noLink}
      />
    )
  }

  const totalAvatars = avatars.length
  const maxToShow = Math.min(totalAvatars, 3)
  const avatarsToCombine = avatars.slice(totalAvatars - maxToShow, totalAvatars)
  const max = avatarsToCombine.length
  const startLeft = (props.startLeft ?? 0.1) * (max - 1)
  const spacing = props.spacing ?? 0.3

  return (
    <Col
      onClick={onClick}
      className={cn('relative items-center', !noLink && 'cursor-pointer', className)}
    >
      <Row>
        {avatarsToCombine.map((n, index) => (
          <div
            key={index}
            // `flex`, so the wrapper is exactly as tall as the face. As a plain block it held the
            // inline-block avatar on a text line, with room for descenders under it, and a row that
            // centred the stack centred that taller box: the faces sat a few pixels high.
            className="flex"
            style={
              index > 0
                ? {
                    marginLeft: `${-startLeft + index * spacing}rem`,
                  }
                : {}
            }
          >
            <Avatar size={size} avatarUrl={n.avatarUrl} />
          </div>
        ))}
      </Row>
    </Col>
  )
}
