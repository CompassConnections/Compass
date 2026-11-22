import {
  getSocialEntries,
  getSocialUrl,
  PLATFORM_LABELS,
  Site,
  SITE_ORDER,
  Socials,
} from 'common/socials'
import {sortBy} from 'lodash'
import {cn} from 'web/lib/util/cn'

import {Row} from '../layout/row'
import {SocialIcon} from './social'

const LABELS_TO_RENDER = [
  'signal',
  'okcupid',
  'calendly',
  'datingdoc',
  'friendshipdoc',
  'connectiondoc',
  'workdoc',
]

export function UserHandles(props: {links: Socials; className?: string}) {
  const {links, className} = props

  const display = sortBy(
    getSocialEntries(links),
    ({platform}) => -[...SITE_ORDER].reverse().indexOf(platform as Site),
  )
    .filter(({platform, value}) => !!value && !!platform)
    .map(({platform, value, index}) => {
      let renderedLabel: string = LABELS_TO_RENDER.includes(platform)
        ? PLATFORM_LABELS[platform as Site]
        : value
      renderedLabel = renderedLabel?.replace(/\/+$/, '') // remove trailing slashes
      renderedLabel = renderedLabel?.replace(/^(https?:\/\/)?(www\.)?/, '') // remove protocol and www
      return {
        platform,
        label: renderedLabel,
        url: getSocialUrl(platform as any, value),
        key: `${platform}-${index}`,
      }
    })

  if (display.length === 0) {
    return null
  }

  return (
    <Row
      className={cn('flex-wrap items-center gap-2', className)}
      data-testid="profile-social-media-accounts"
    >
      {display.map(({platform, label, url, key}) => (
        <a
          key={key}
          target="_blank"
          href={url}
          className="border-line bg-surface flex items-center gap-1.5 rounded-field border px-3 py-1.5 text-small text-fg-subtle transition-colors hover:border-accent hover:text-accent-fg"
        >
          <SocialIcon site={platform as any} className="text-fg-subtle size-icon-sm" />
          <span>{label}</span>
        </a>
      ))}
    </Row>
  )
}
