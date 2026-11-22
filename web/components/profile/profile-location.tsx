import {getGoogleMapsUrl, getLocationText} from 'common/geodb'
import {Profile} from 'common/profiles/profile'
import React from 'react'
import {IoLocationOutline} from 'react-icons/io5'
import {IconWithInfo} from 'web/components/icons'
import {CustomLink} from 'web/components/links'
import {cn} from 'web/lib/util/cn'

export function ProfileLocation(props: {
  profile: Profile
  prefix?: string
  /** Drop the pin icon and let the caller size the text — used on profile cards. */
  hideIcon?: boolean
  /** Render the location as plain text. Grid cards are already a link to the profile. */
  noLink?: boolean
  className?: string
}) {
  const {profile, prefix, hideIcon, noLink, className} = props

  const text = getLocationText(profile, prefix)

  if (!text) {
    return null
  }

  const link = noLink ? (
    text
  ) : (
    <CustomLink href={getGoogleMapsUrl(text)} className={'hover:text-accent-fg'}>
      {text}
    </CustomLink>
  )

  if (hideIcon) {
    return <span className={cn('truncate', className)}>{link}</span>
  }

  return (
    <IconWithInfo icon={<IoLocationOutline className="text-fg-subtle size-icon-xs" />}>
      {link}
    </IconWithInfo>
  )
}
