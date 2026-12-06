import {ArrowDownTrayIcon} from '@heroicons/react/24/outline'
import {CheckBadgeIcon} from '@heroicons/react/24/solid'
import {logApiError} from 'common/logger'
import {PrivateUser} from 'common/src/user'
import {updateEmail} from 'firebase/auth'
import {useState} from 'react'
import {useForm} from 'react-hook-form'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {ConnectionPreferencesSettings} from 'web/components/connection-preferences-settings'
import {EmailVerificationButton} from 'web/components/email-verification-button'
import {FontPicker} from 'web/components/font-picker'
import {LanguagePicker} from 'web/components/language/language-picker'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import MeasurementSystemToggle from 'web/components/measurement-system-toggle'
import {DeleteAccountSurveyModal} from 'web/components/profile/delete-account-survey-modal'
import {ExportProfileModal} from 'web/components/profile/export-profile-modal'
import {AnalyticsConsentSetting} from 'web/components/settings/analytics-consent-setting'
import BlockedMembersModal from 'web/components/settings/blocked-members-modal'
import {DonorBadgeSetting} from 'web/components/settings/donor-badge-setting'
import HiddenProfilesModal from 'web/components/settings/hidden-profiles-modal'
import {PauseProfileSetting} from 'web/components/settings/pause-profile-setting'
import {SettingsCard, SettingsRow} from 'web/components/settings/settings-card'
import {SpacesSettings} from 'web/components/settings/spaces-settings'
import {SpotlightConsentSetting} from 'web/components/settings/spotlight-consent-setting'
import {ThemePicker} from 'web/components/settings/theme-picker'
import {WithPrivateUser} from 'web/components/user/with-user'
import {Input} from 'web/components/widgets/input'
import {useFirebaseUser} from 'web/hooks/use-firebase-user'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {sendPasswordReset} from 'web/lib/firebase/password'
import {useT} from 'web/lib/locale'
import {downloadTextFile} from 'web/lib/util/download'

export const GeneralSettings = () => (
  <WithPrivateUser>{(user) => <LoadedGeneralSettings privateUser={user} />}</WithPrivateUser>
)

/** Cards enter in sequence rather than all at once, so the eye is led down the column. */
// const enter = (index: number) => ({animationDelay: `${index * 60}ms`})
// Off: a staggered fade on every section is motion as decoration (docs/ui-guidelines.md §7).

const LoadedGeneralSettings = (props: {privateUser: PrivateUser}) => {
  const {privateUser} = props

  const [isChangingEmail, setIsChangingEmail] = useState(false)
  const [showHiddenProfiles, setShowHiddenProfiles] = useState(false)
  const [showBlockedMembers, setShowBlockedMembers] = useState(false)
  const {
    register,
    handleSubmit,
    formState: {errors},
    reset,
  } = useForm<{newEmail: string}>()
  const t = useT()

  const firebaseUser = useFirebaseUser()
  if (!firebaseUser) return null

  const changeUserEmail = async (newEmail: string) => {
    if (!firebaseUser) return

    try {
      await updateEmail(firebaseUser, newEmail)
      // Firebase now signs them in with the new address, but the emails Compass sends go to the copy
      // in `private_users`. The API reads the address from Firebase itself, so nothing is passed.
      // A failure here is logged, not thrown into the catch below: the change itself went through,
      // and "Failed to update email" would be untrue.
      await api('me/sync-email').catch((e) => logApiError('me/sync-email', e))
      toast.success(t('settings.email.updated_success', 'Email updated successfully'))
      setIsChangingEmail(false)
      reset()
      // Force a reload to update the UI with the new email
      // window.location.reload()
    } catch (error: any) {
      console.error('Error updating email:', error)
      toast.error(error.message || t('settings.email.update_failed', 'Failed to update email'))
    }
  }

  const onSubmitEmailChange = (data: {newEmail: string}) => {
    if (!firebaseUser) return
    if (data.newEmail === firebaseUser.email) {
      toast.error(t('settings.email.same_as_current', 'New email is the same as current email'))
      return
    }
    changeUserEmail(data.newEmail)
  }

  const isEmailVerified = firebaseUser.emailVerified

  return (
    <>
      {/* Three sections, down from six cards. "People" held one row and "Connection preferences"
          two; who can reach you, what Compass may show of you and whom you have hidden are one
          subject, so they share Privacy. Exporting your data is something you do with your account,
          and deleting it is that section's last row instead of a red-ringed "Danger Zone" card with
          a red icon above a red button. */}
      <Col className="mt-8 w-full gap-12" data-settings-sections>
        <SettingsCard
          id="settings-appearance"
          title={t('settings.section.appearance', 'Appearance & language')}
        >
          <SettingsRow
            htmlFor="locale-picker"
            label={t('settings.general.language', 'Language')}
            description={t(
              'settings.general.language_description',
              'The language of the interface.',
            )}
          >
            <LanguagePicker className={'w-full min-w-40 sm:w-fit'} />
          </SettingsRow>

          <SettingsRow
            label={t('settings.general.theme', 'Theme')}
            description={t(
              'settings.general.theme_description',
              'Auto follows your device’s light or dark setting.',
            )}
          >
            <ThemePicker />
          </SettingsRow>

          <SettingsRow
            htmlFor="font-picker"
            label={t('settings.general.font', 'Font')}
            description={t(
              'settings.general.font_description',
              'Atkinson Hyperlegible is designed for easier reading.',
            )}
          >
            <FontPicker className={'w-full min-w-50 bg-surface! sm:w-fit'} />
          </SettingsRow>

          <SettingsRow
            // `units`, not `measurement`: the label changed from "Measurement System".
            label={t('settings.general.units', 'Units')}
            description={t(
              'settings.general.measurement_description',
              'Used for heights and distances.',
            )}
          >
            <MeasurementSystemToggle />
          </SettingsRow>
        </SettingsCard>

        <SettingsCard id="settings-privacy" title={t('settings.section.privacy', 'Privacy')}>
          <SpotlightConsentSetting />
          <DonorBadgeSetting />
          <ConnectionPreferencesSettings />
          <SettingsRow
            // Its own key: `settings.hidden_profiles.title` is also the modal's title, "Profiles
            // you've hidden", and in French the row took that whole clause beside "Membres bloqués".
            label={t('settings.hidden_profiles.label', 'Hidden profiles')}
            description={t(
              'settings.hidden_profiles.description',
              "Hidden profiles stay out of your browsing and search results. They aren't told and still see you.",
            )}
          >
            <Button
              color={'quiet'}
              onClick={() => setShowHiddenProfiles(true)}
              className="w-full sm:w-fit"
            >
              {t('settings.hidden_profiles.manage', 'Manage hidden profiles')}
            </Button>
          </SettingsRow>
          {/* The other way to stop seeing someone, beside the first so the two are told apart where
              both are undone: hiding is yours alone, a block cuts both ways. */}
          <SettingsRow
            label={t('settings.blocked_members.label', 'Blocked members')}
            description={t(
              'settings.blocked_members.description',
              "Neither of you can find, read or write to the other. They aren't told.",
            )}
          >
            <Button
              color={'quiet'}
              onClick={() => setShowBlockedMembers(true)}
              className="w-full sm:w-fit"
            >
              {t('settings.blocked_members.manage', 'Manage blocked members')}
            </Button>
          </SettingsRow>
          <AnalyticsConsentSetting />
        </SettingsCard>

        <SpacesSettings />

        <SettingsCard id="settings-account" title={t('settings.general.account', 'Account')}>
          {/* The address itself, not just buttons that act on it. The old layout offered "Change
              email address" without ever saying what the current one was. */}
          <SettingsRow
            stacked={isChangingEmail}
            label={t('settings.general.email', 'Email')}
            description={
              <Row className="flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-fg-muted break-all">{privateUser?.email}</span>
                {isEmailVerified ? (
                  <span className="text-fg-subtle inline-flex items-center gap-1 text-caption">
                    <CheckBadgeIcon className="size-icon-sm text-success-fg" aria-hidden />
                    {t('settings.email.verified_short', 'Verified')}
                  </span>
                ) : (
                  <span className="text-danger-fg text-caption">
                    {t('settings.email.unverified_short', 'Not verified')}
                  </span>
                )}
              </Row>
            }
          >
            {!isChangingEmail ? (
              <Button
                color={'quiet'}
                onClick={() => setIsChangingEmail(true)}
                className="w-full sm:w-fit"
              >
                {t('settings.email.change', 'Change email address')}
              </Button>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmitEmailChange)}
                className="flex w-full flex-col gap-2 sm:max-w-sm"
              >
                <Col>
                  <Input
                    type="email"
                    placeholder={t('settings.email.new_placeholder', 'New email address')}
                    {...register('newEmail', {
                      required: 'Email is required',
                      pattern: {
                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                        message: t('settings.email.invalid', 'Invalid email address'),
                      },
                    })}
                    disabled={!firebaseUser}
                  />
                  {errors.newEmail && (
                    <span className="text-danger-fg text-small">
                      {errors.newEmail.message === 'Email is required'
                        ? t('settings.email.required', 'Email is required')
                        : errors.newEmail.message}
                    </span>
                  )}
                </Col>
                <div className="flex gap-2">
                  <Button type="submit" color="primary" className="w-fit">
                    {t('settings.action.save', 'Save')}
                  </Button>
                  <Button
                    type="button"
                    color="quiet"
                    onClick={() => {
                      setIsChangingEmail(false)
                      reset()
                    }}
                    className="w-fit"
                  >
                    {t('settings.action.cancel', 'Cancel')}
                  </Button>
                </div>
              </form>
            )}
          </SettingsRow>

          {/* Only worth a row while there is something to do about it. */}
          {!isEmailVerified && (
            <SettingsRow
              label={t('settings.email.verify', 'Verify your email')}
              description={t(
                'settings.email.verify_description',
                'Some features stay locked until your address is confirmed.',
              )}
            >
              <EmailVerificationButton />
            </SettingsRow>
          )}

          <SettingsRow
            label={t('settings.general.password', 'Password')}
            description={t(
              'settings.password.description',
              'We’ll email you a link to choose a new one.',
            )}
          >
            <Button
              onClick={() => sendPasswordReset(privateUser?.email)}
              className="w-full sm:w-fit"
              color={'quiet'}
            >
              {t('settings.password.send_reset', 'Send password reset email')}
            </Button>
          </SettingsRow>

          <ExportProfileSetting />

          {/* Last in Account, so it is the row directly above the Danger Zone: the reversible option
              in view right before the irreversible one. */}
          <DataPrivacySettings />

          {/* Last but one in Account, so it is the row directly above deleting the account: the
              reversible option in view right before the irreversible one. */}
          <PauseProfileSetting />

          {/* One plain row. The button is the only red thing on it. */}
          <SettingsRow
            label={t('settings.delete_account', 'Delete account')}
            description={t(
              'settings.delete_account.description.v2',
              'Removes your profile, messages and answers, and cannot be undone. You’ll be asked why first.',
            )}
          >
            <DeleteAccountSurveyModal />
          </SettingsRow>
        </SettingsCard>
      </Col>

      {/* Hidden profiles modal */}
      <HiddenProfilesModal open={showHiddenProfiles} setOpen={setShowHiddenProfiles} />
      <BlockedMembersModal open={showBlockedMembers} setOpen={setShowBlockedMembers} />
    </>
  )
}

/**
 * The profile as a readable file (PDF, Word, Markdown, text, JSON), as opposed to the row below it,
 * which is every piece of account data as raw JSON. See docs/profile-export.md.
 */
const ExportProfileSetting = () => {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <SettingsRow
      label={t('settings.export_profile', 'Export your profile')}
      description={t(
        'settings.export_profile.description',
        'Save your profile as a PDF, a Word file, Markdown, text or JSON, to keep, print or use elsewhere.',
      )}
    >
      <Button color="quiet" onClick={() => setOpen(true)} className="w-full sm:w-fit">
        <ArrowDownTrayIcon className="mr-2 size-icon-sm" aria-hidden />
        {t('settings.export_profile.button', 'Export profile')}
      </Button>
      <ExportProfileModal open={open} setOpen={setOpen} />
    </SettingsRow>
  )
}

const DataPrivacySettings = () => {
  const t = useT()
  const user = useUser()
  const [isDownloading, setIsDownloading] = useState(false)

  const handleDownload = async () => {
    if (isDownloading) return

    try {
      setIsDownloading(true)
      const data = await api('me/data', {})
      const jsonString = JSON.stringify(data, null, 2)
      const filename = `compass-data-export${user?.username ? `-${user.username}` : ''}.json`
      await downloadTextFile(filename, jsonString, 'application/json')
      toast.success(
        t('settings.data_privacy.download.success', 'Your data export has been downloaded.'),
      )
    } catch (e) {
      console.error('Error downloading data export', e)
      toast.error(
        t(
          'settings.data_privacy.download.error',
          'Failed to download your data. Please try again.',
        ),
      )
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <SettingsRow
      label={t('settings.data_privacy.export', 'Export your data')}
      description={t(
        'settings.data_privacy.description',
        'Download a JSON file containing all your information: profile, account, messages, compatibility answers, starred profiles, votes, endorsements, search bookmarks, etc.',
      )}
    >
      <Button
        color="quiet"
        onClick={handleDownload}
        className="w-full sm:w-fit"
        disabled={isDownloading}
        loading={isDownloading}
      >
        <ArrowDownTrayIcon className="mr-2 size-icon-sm" aria-hidden />
        {isDownloading
          ? t('settings.data_privacy.downloading', 'Downloading...')
          : t('settings.data_privacy.download', 'Download all my data')}
      </Button>
    </SettingsRow>
  )
}
