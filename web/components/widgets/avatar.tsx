import {UserIcon, UsersIcon} from '@heroicons/react/24/solid'
import {ownImageUrlOrUndefined} from 'common/util/image-url'
import {floor} from 'lodash'
import Image from 'next/image'
import {useRouter} from 'next/router'
import {memo, MouseEvent, useEffect, useState} from 'react'
import {cn} from 'web/lib/util/cn'

/** Spelled out in full so Tailwind sees every class; see the comment at its use. */
const AVATAR_SIZE_CLASS: Record<number, string> = {
  4: 'size-4',
  6: 'size-6',
  8: 'size-8',
  10: 'size-10',
  12: 'size-12',
  24: 'size-24',
}

export type AvatarSizeType = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export const Avatar = memo(
  (props: {
    username?: string
    avatarUrl?: string | null
    noLink?: boolean
    size?: AvatarSizeType
    className?: string
    preventDefault?: boolean
  }) => {
    const {username, noLink, size, className, preventDefault} = props
    const [avatarUrl, setAvatarUrl] = useState(props.avatarUrl)
    const router = useRouter()
    useEffect(() => setAvatarUrl(props.avatarUrl), [props.avatarUrl])
    const s =
      size == '2xs'
        ? 4
        : size == 'xs'
          ? 6
          : size == 'sm'
            ? 8
            : size == 'md'
              ? 10
              : size == 'lg'
                ? 12
                : size == 'xl'
                  ? 24
                  : 10
    const sizeInPx = s * 4

    const onClick = (e: MouseEvent) => {
      if (!noLink && username) {
        if (preventDefault) {
          e.preventDefault()
        }
        e.stopPropagation()
        router.push(`/${username}`)
      }
    }
    const fallbackInitial = (username || 'U')[0] // first character, not encoded string
    // Rows written before photo URLs were validated can still point anywhere; in the app build
    // next/image loads them straight from the viewer's device (see `isOwnImageUrl`).
    const url: string =
      ownImageUrlOrUndefined(avatarUrl) ??
      `https://ui-avatars.com/api/?name=${encodeURIComponent(fallbackInitial)}`
    // console.log(username, fallbackInitial, url)

    // there can be no avatar URL or username in the feed, we show a "submit comment"
    // item with a fake grey user circle guy even if you aren't signed in
    // return url ? (
    return (
      <div className="relative inline-block group">
        <Image
          width={sizeInPx}
          height={sizeInPx}
          className={cn(
            'bg-surface my-0 shrink-0 rounded-full object-cover',
            // Not `w-${s} h-${s}`: Tailwind only generates classes it finds spelled out in the source,
            // so an interpolated name silently produced no height for sizes nobody else used (`h-24`),
            // and an `xl` avatar took its photo's portrait aspect instead of a circle.
            AVATAR_SIZE_CLASS[s],
            !noLink && 'cursor-pointer',
            className,
          )}
          style={{maxWidth: `${s * 0.25}rem`}}
          src={url}
          onClick={onClick}
          alt={`${username ?? 'Unknown user'} avatar`}
          onError={() => setAvatarUrl('')}
        />

        {/*<div className="absolute -top-8 left-1/2 -translate-x-1/2*/}
        {/*          rounded-md bg-gray-800 px-2 py-1 text-xs text-white*/}
        {/*          opacity-0 group-hover:opacity-100 group-focus-within:opacity-100*/}
        {/*          transition-opacity pointer-events-none whitespace-nowrap">*/}
        {/*  {username ?? 'Unknown user'}*/}
        {/*</div>*/}
      </div>
    )

    // ) : (
    //   <UserCircleIcon
    //     className={cn(
    //       `bg-canvas-50 shrink-0 rounded-full w-${s} h-${s} text-ink-500`,
    //       className
    //     )}
    //     aria-hidden="true"
    //   />
    // )
  },
)

export function EmptyAvatar(props: {className?: string; size?: number; multi?: boolean}) {
  const {className, size = 8, multi} = props
  const insize = size - floor(size / 3)
  const Icon = multi ? UsersIcon : UserIcon

  return (
    <div
      className={cn(
        `flex shrink-0 h-${size} w-${size} bg-surface items-center justify-center rounded-full`,
        className,
      )}
    >
      <Icon className={`h-${insize} w-${insize} text-fg-subtle`} aria-hidden />
    </div>
  )
}
