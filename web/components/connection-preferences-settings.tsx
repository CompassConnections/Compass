import {CheckIcon} from '@heroicons/react/24/outline'
import {hasVerifiedMainPhoto, PHOTO_VERIFICATION_PATH} from 'common/photo-verification'
import Link from 'next/link'
import {useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import {buttonClass} from 'web/components/buttons/button'
import {Row} from 'web/components/layout/row'
import {SettingsRow} from 'web/components/settings/settings-card'
import {SwitchSetting} from 'web/components/switch-setting'
import {useThirdPartyAiText} from 'web/components/third-party-ai-setting'
import {useProfile} from 'web/hooks/use-profile'
import {updateProfile} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Renders as bare `SettingsRow`s so it can sit inside the Connections card on the settings page —
 * the card header now carries the title and the "control how others can connect with you" line that
 * this component used to print itself.
 */
export function ConnectionPreferencesSettings() {
  const t = useT()
  const profile = useProfile()

  // Each switch shows what the member just chose, and until then what the profile says. The profile
  // can arrive after this is first drawn (a reload of /settings), or be the copy kept in the browser
  // from before the last change: kept in state from the first draw, a switch turned off came back
  // "on" after a reload, although the change was saved.
  const [chosenDirectMessaging, setAllowDirectMessaging] = useState<boolean>()
  const allowDirectMessaging = chosenDirectMessaging ?? profile?.allow_direct_messaging !== false
  const [chosenInterestIndicating, setAllowInterestIndicating] = useState<boolean>()
  const allowInterestIndicating =
    chosenInterestIndicating ?? profile?.allow_interest_indicating !== false

  // "Only members with a verified main photo can write to me first" (docs/photo-verification.md
  // §5.2). Offered to a member whose own main photo is verified; the others get the way to verify.
  const photoVerified = hasVerifiedMainPhoto(profile)
  const [chosenVerifiedPhotoSendersOnly, setVerifiedPhotoSendersOnly] = useState<boolean>()
  const verifiedPhotoSendersOnly =
    chosenVerifiedPhotoSendersOnly ?? !!profile?.verified_photo_senders_only

  // Whether Compass may use third-party AI models for this member (docs/third-party-ai.md): the
  // check of the first messages written to them, auto-fill, the help assistant. On unless turned off.
  // What the member just chose wins; until then the row follows the profile, which can arrive after
  // this is first drawn (a reload of /settings). Kept in state from the first draw, the switch showed
  // "on" for a member who had turned it off, and the next tap sent "off" again.
  const [chosenThirdPartyAi, setThirdPartyAi] = useState<boolean>()
  const thirdPartyAi = chosenThirdPartyAi ?? profile?.third_party_ai !== false
  const aiText = useThirdPartyAiText()

  // The fields being saved. Only the switch that was tapped is held while its change is saved: the
  // others stay free. Two saves at once are safe, since each sends its own field alone and the API
  // writes only the fields it is sent; and the same switch cannot be tapped twice before its first
  // save answers, so two values of one field never race.
  const [updatingFields, setUpdatingFields] = useState<string[]>([])
  const isUpdating = (field: string) => updatingFields.includes(field)
  // A fresh object per save, not just the field name: flipping the same toggle twice must show the
  // confirmation twice, and a state value that compares equal to itself would not re-fire the effect
  // that shows it.
  const [saved, setSaved] = useState<{field: string; at: number} | null>(null)

  // Answers whether the change was saved, for a switch that must not stay where it was put when
  // it was not (the AI one: a member must not believe it is off while it is on).
  const handleUpdate = async (field: string, value: boolean) => {
    setUpdatingFields((fields) => [...fields, field])
    try {
      await updateProfile({[field]: value})
      // toast.success(t('settings.connection_preferences.updated', 'Preferences updated'))
      setSaved({field, at: Date.now()})
      return true
    } catch (error) {
      console.error('Error updating preferences:', error)
      toast.error(
        t('settings.connection_preferences.update_failed', 'Failed to update preferences'),
      )
      return false
    } finally {
      setUpdatingFields((fields) => fields.filter((f) => f !== field))
    }
  }

  const handleDirectMessagingChange = (checked: boolean) => {
    setAllowDirectMessaging(checked)
    handleUpdate('allow_direct_messaging', checked)
  }

  const handleVerifiedPhotoSendersOnlyChange = (checked: boolean) => {
    setVerifiedPhotoSendersOnly(checked)
    handleUpdate('verified_photo_senders_only', checked)
  }

  const handleThirdPartyAiChange = (checked: boolean) => {
    setThirdPartyAi(checked)
    // Not saved: back to what is stored, beside the error the toast gives.
    handleUpdate('third_party_ai', checked).then((ok) => {
      if (!ok) setThirdPartyAi(undefined)
    })
  }

  const handleInterestIndicatingChange = (checked: boolean) => {
    setAllowInterestIndicating(checked)
    handleUpdate('allow_interest_indicating', checked)
  }

  return (
    <>
      <SettingsRow
        label={t('settings.connection_preferences.direct_messaging', 'Direct messaging')}
        description={t(
          'settings.connection_preferences.dm_description',
          'Let anyone start a conversation with you immediately.',
        )}
      >
        {/* Reversed below `sm`, where the control sits under the label on the left: the flash is
            invisible most of the time but keeps its width, and in front of the switch it pushed
            these two switches 65px in from every other one on the page. */}
        <Row className="flex-row-reverse items-center justify-end gap-3 sm:flex-row">
          <SavedFlash field="allow_direct_messaging" saved={saved} />
          <SwitchSetting
            testId="settings-direct-message-toggle"
            checked={allowDirectMessaging}
            onChange={handleDirectMessagingChange}
            disabled={isUpdating('allow_direct_messaging')}
            colorMode={'primary'}
          />
        </Row>
      </SettingsRow>

      <SettingsRow
        label={t(
          'settings.connection_preferences.verified_photo_senders',
          'First messages from verified photos only',
        )}
        description={
          photoVerified
            ? t(
                'settings.connection_preferences.verified_photo_senders_description',
                'Only members whose main photo is verified with a live selfie can start a conversation with you. You can still write to anyone.',
              )
            : t(
                'settings.connection_preferences.verified_photo_senders_locked',
                'Verify your own main photo with a live selfie to ask the same of the people who write to you first.',
              )
        }
      >
        {photoVerified ? (
          <Row className="flex-row-reverse items-center justify-end gap-3 sm:flex-row">
            <SavedFlash field="verified_photo_senders_only" saved={saved} />
            <SwitchSetting
              testId="settings-verified-photo-senders-toggle"
              checked={verifiedPhotoSendersOnly}
              onChange={handleVerifiedPhotoSendersOnlyChange}
              disabled={isUpdating('verified_photo_senders_only')}
              colorMode={'primary'}
            />
          </Row>
        ) : (
          <Link
            href={PHOTO_VERIFICATION_PATH}
            className={buttonClass('sm', 'secondary')}
            data-testid="settings-verify-photo"
          >
            {t('settings.connection_preferences.verify_photo', 'Verify my photos')}
          </Link>
        )}
      </SettingsRow>

      <SettingsRow
        // No "AI" mark beside the label (Martin, 2026-12-31): see `third-party-ai-setting.tsx`.
        label={aiText.label}
        description={
          // Two paragraphs: what AI brings, then how to refuse it.
          <>
            <span className="block">{aiText.benefits}</span>
            <span className="mt-2 block">{aiText.off}</span>
          </>
        }
      >
        <Row className="flex-row-reverse items-center justify-end gap-3 sm:flex-row">
          <SavedFlash field="third_party_ai" saved={saved} />
          <SwitchSetting
            testId="settings-third-party-ai-toggle"
            checked={thirdPartyAi}
            onChange={handleThirdPartyAiChange}
            disabled={isUpdating('third_party_ai')}
            colorMode={'primary'}
          />
        </Row>
      </SettingsRow>

      <SettingsRow
        label={t('settings.connection_preferences.interest_indicator', 'Private interest signals')}
        description={t(
          'settings.connection_preferences.indicator_description',
          'Allow people to privately signal interest. You are only notified if the interest is mutual.',
        )}
      >
        {/* Reversed below `sm`, where the control sits under the label on the left: the flash is
            invisible most of the time but keeps its width, and in front of the switch it pushed
            these two switches 65px in from every other one on the page. */}
        <Row className="flex-row-reverse items-center justify-end gap-3 sm:flex-row">
          <SavedFlash field="allow_interest_indicating" saved={saved} />
          <SwitchSetting
            testId="settings-private-interest-signal-toggle"
            checked={allowInterestIndicating}
            onChange={handleInterestIndicatingChange}
            disabled={isUpdating('allow_interest_indicating')}
            colorMode={'primary'}
          />
        </Row>
      </SettingsRow>
    </>
  )
}

/**
 * These toggles write straight through with no confirmation of any kind — the success toast has been
 * commented out for a while — so flipping one and being told nothing is indistinguishable from
 * flipping one and having it fail silently. A checkmark that fades after two seconds is the smallest
 * thing that closes that loop without a toast covering the page on every tap.
 */
function SavedFlash(props: {field: string; saved: {field: string; at: number} | null}) {
  const {field, saved} = props
  const [visible, setVisible] = useState(false)
  const t = useT()

  useEffect(() => {
    if (saved?.field !== field) return
    setVisible(true)
    const timer = setTimeout(() => setVisible(false), 2000)
    return () => clearTimeout(timer)
  }, [saved, field])

  return (
    <span
      aria-hidden={!visible}
      className={cn(
        'text-fg-subtle flex items-center gap-1 text-caption transition-opacity duration-(--duration-base)',
        visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      <CheckIcon className="size-icon-xs" />
      {t('settings.saved', 'Saved')}
    </span>
  )
}
