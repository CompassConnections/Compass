import {PlusIcon, XMarkIcon} from '@heroicons/react/24/solid'
import {ProfileWithoutUser} from 'common/profiles/profile'
import {
  getSocialEntries,
  getSocialLinkValues,
  isMultiValueSite,
  PLATFORM_LABELS,
  type Site,
  SITE_ORDER,
  Socials,
} from 'common/socials'
import {removeNullOrUndefinedProps} from 'common/util/object'
import {Fragment, useState} from 'react'
import {Button, IconButton} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Input} from 'web/components/widgets/input'
import {PlatformSelect} from 'web/components/widgets/platform-select'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {SocialIcon} from './user/social'

interface SocialLinksSectionProps {
  profile: ProfileWithoutUser
  setProfile: <K extends keyof ProfileWithoutUser>(key: K, value: ProfileWithoutUser[K]) => void
}

export function SocialLinksSection({profile, setProfile}: SocialLinksSectionProps) {
  const t = useT()
  const [newLinkPlatform, setNewLinkPlatform] = useState('site')
  const [newLinkValue, setNewLinkValue] = useState('')

  const setLinks = (links: Socials) => {
    setProfile('links', removeNullOrUndefinedProps(links))
  }

  const updateUserLink = (platform: string, value: string | null, index = 0) => {
    const links = {...((profile.links as Socials) ?? {})}
    const currentValue = links[platform]

    if (Array.isArray(currentValue)) {
      const nextValues = [...currentValue]
      if (value == null) {
        nextValues.splice(index, 1)
      } else {
        nextValues[index] = value
      }
      setLinks({...links, [platform]: nextValues.length > 0 ? nextValues : null})
      return
    }

    setLinks({...links, [platform]: value})
  }

  const addNewLink = () => {
    if (newLinkPlatform && newLinkValue) {
      const platform = newLinkPlatform.toLowerCase().trim()
      const value = newLinkValue.trim()
      const links = {...((profile.links as Socials) ?? {})}

      if (isMultiValueSite(platform) && links[platform] != null) {
        setLinks({
          ...links,
          [platform]: [...getSocialLinkValues(links[platform]).filter(Boolean), value],
        })
      } else {
        updateUserLink(platform, value)
      }

      setNewLinkPlatform('site')
      setNewLinkValue('')
    }
  }

  return (
    <Col className={cn('pb-4')}>
      <div className="grid w-full grid-cols-[8rem_1fr_auto] gap-2">
        {getSocialEntries((profile.links ?? {}) as Socials).map(({platform, value, index}) => (
          <Fragment key={`${platform}-${index}`}>
            <div className="col-span-3 mt-2 flex items-center gap-2 self-center sm:col-span-1">
              <SocialIcon site={platform as any} className="text-accent-fg size-icon-sm" />
              {PLATFORM_LABELS[platform as Site] ?? platform}
            </div>
            <Input
              type="text"
              value={value}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                updateUserLink(platform, e.target.value, index)
              }
              className="col-span-2 sm:col-span-1"
            />
            <IconButton onClick={() => updateUserLink(platform, null, index)}>
              <XMarkIcon className="size-icon-lg" />
              <div className="sr-only">{t('common.remove', 'Remove')}</div>
            </IconButton>
          </Fragment>
        ))}

        {/* Spacer */}
        <div className="col-span-3 h-4" />

        <PlatformSelect
          value={newLinkPlatform}
          onChange={setNewLinkPlatform}
          className="h-full w-full!"
        />
        <Input
          type="text"
          placeholder={
            newLinkPlatform === 'signal'
              ? t('profile.optional.signal_placeholder', 'Phone (+32777777777) or signal.me link')
              : SITE_ORDER.includes(newLinkPlatform as any) && newLinkPlatform != 'site'
                ? t('profile.optional.username_or_url', 'Username or URL')
                : t('profile.optional.site_url', 'Site URL')
          }
          value={newLinkValue}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewLinkValue(e.target.value)}
          // disable password managers
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          data-bwignore="true"
          data-protonpass-ignore="true"
          className="w-full"
        />
        <Button
          color="secondary"
          onClick={addNewLink}
          disabled={!newLinkPlatform || !newLinkValue}
          data-testid="social-link-add"
        >
          <PlusIcon className="size-icon-lg" />
          <div className="sr-only">{t('common.add', 'Add')}</div>
        </Button>
      </div>
    </Col>
  )
}
