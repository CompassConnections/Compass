import {JSONContent} from '@tiptap/core'
import {getLocationText} from 'common/geodb'
import {Profile} from 'common/profiles/profile'
import {User} from 'common/user'
import {buildOgUrl} from 'common/util/og'
import {parseJsonContentToText} from 'common/util/parse'
import {capitalize} from 'lodash'

// TODO: handle age, gender undefined better
export type ogProps = {
  // user props
  avatarUrl: string
  username: string
  name: string
  headline: string
  // profile props
  age: string
  city: string
  // Not sent by `getProfileOgProps`, whose `city` is the whole place already.
  country?: string
  gender: string
  interests: string | string[]
  keywords: string | string[]
}

type NestedStringArray = (string | NestedStringArray | undefined | null)[]

export const flatten = (arr: NestedStringArray): string[] =>
  arr
    .flatMap((item) => (Array.isArray(item) ? flatten(item) : [item]))
    .filter((item): item is string => item != null && item !== '')

/**
 * What the profile card shows of a member. The image of a link preview gets it in its address
 * (`getProfileOgImageUrl`), the card on screen gets it as props.
 */
export function getProfileOgProps(
  user: User,
  profile?: Profile | null,
  // choicesIdsToLabels?: Record<string, any> | null,
): ogProps {
  const headline =
    profile?.headline ||
    parseJsonContentToText(profile?.bio as JSONContent) ||
    flatten([
      // profile?.interests?.map((id: string) => choicesIdsToLabels?.['interests']?.[id]),
      // profile?.causes?.map((id: string) => choicesIdsToLabels?.['causes']?.[id]),
      // profile?.work?.map((id: string) => choicesIdsToLabels?.['work']?.[id]),
      profile?.occupation_title,
      profile?.education_level,
      profile?.university,
      profile?.mbti,
      profile?.religion,
      profile?.political_beliefs,
    ])
      .map(capitalize)
      .join(' • ')

  return {
    avatarUrl: profile?.pinned_url ?? '',
    username: user.username ?? '',
    name: user.name ?? '',
    age: profile?.age?.toString() ?? '',
    city: getLocationText(profile) ?? '',
    gender: profile?.gender ?? '',
    headline: headline.slice(0, 500) ?? '',
    interests: '',
    keywords: (profile?.keywords ?? []).join(',') ?? '',
  }
}

export function getProfileOgImageUrl(user: User, profile?: Profile | null) {
  return buildOgUrl(getProfileOgProps(user, profile) as any, 'profile')
}
