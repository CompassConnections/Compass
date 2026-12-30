import {expect, Locator, Page} from '@playwright/test'
import {LocaleTuple} from 'common/constants'
import {FontsTuple} from 'web/components/font-picker'

export class SettingsPage {
  private readonly localePicker: Locator
  private readonly measurementSystemToggle: Locator
  private readonly themeToggle: Locator
  private readonly fontPicker: Locator
  private readonly downloadProfileJSONDataButton: Locator
  private readonly manageHiddenProfilesButton: Locator
  private readonly hiddenProfilesSection: Locator
  private readonly directMessagingPreferenceToggle: Locator
  private readonly privateInterestSignalsToggle: Locator
  private readonly sendVerificationEmailButton: Locator
  private readonly verifiedEmailLink: Locator
  private readonly changeEmailButton: Locator
  private readonly sendPasswordResetButton: Locator
  private readonly deleteAccountButton: Locator
  private readonly confirmDeleteAccountButton: Locator
  private readonly closeButton: Locator
  private readonly cancelButton: Locator
  private readonly deleteSurveyModal: Locator
  private readonly deleteSurveyReasons: Locator
  private readonly deleteSurveyDetails: Locator
  private readonly testimonialOptOut: Locator

  constructor(public readonly page: Page) {
    this.localePicker = page.getByTestId('sidebar-locale-picker')
    this.measurementSystemToggle = page.getByTestId('measurement-system-toggle')
    this.themeToggle = page.getByTestId('settings-dark-light-toggle')
    this.fontPicker = page.getByTestId('settings-font-picker')
    this.downloadProfileJSONDataButton = page.getByRole('button', {
      name: 'Download all my data',
    })
    this.manageHiddenProfilesButton = page.getByRole('button', {name: 'Manage hidden profiles'})
    this.hiddenProfilesSection = page.getByTestId('hidden-profiles')
    this.directMessagingPreferenceToggle = page.getByTestId('settings-direct-message-toggle')
    this.privateInterestSignalsToggle = page.getByTestId('settings-private-interest-signal-toggle')
    this.sendVerificationEmailButton = page.getByRole('button', {name: 'Send verification email'})
    this.verifiedEmailLink = page.getByRole('button', {name: 'I verified my email'}) // Need method for this
    this.changeEmailButton = page.getByRole('button', {name: 'Change email address'})
    this.sendPasswordResetButton = page.getByRole('button', {name: 'Send password reset email'})
    // The open button and the modal's confirm button share the label "Delete account", and the open
    // button stays in the accessibility tree while the modal is up. Scope each to its container so
    // neither resolves to both in strict mode.
    this.deleteAccountButton = page
      .locator('#settings-account')
      .getByRole('button', {name: 'Delete account'})
    this.confirmDeleteAccountButton = page
      .getByRole('dialog')
      .getByRole('button', {name: 'Delete account'})
    this.closeButton = page.getByRole('button', {name: 'Close', exact: true})
    this.cancelButton = page.getByRole('button', {name: 'Cancel'})
    this.deleteSurveyModal = page.getByTestId('delete-survey-modal')
    this.deleteSurveyReasons = page.getByTestId('delete-account-survey-reasons')
    // By test id rather than by role: the testimonial composer adds two more textboxes to this modal,
    // so `getByRole('textbox')` now resolves to several elements and fails strict-mode.
    this.deleteSurveyDetails = page.getByTestId('delete-survey-details')
    this.testimonialOptOut = page.getByTestId('testimonial-opt-out')
  }

  async setLocale(locale: LocaleTuple) {
    if (!locale) return
    await expect(this.localePicker).toBeVisible()
    // The picker is a custom listbox, not a native <select>: open it, then click the option.
    await this.localePicker.click()
    await this.page.locator(`[role="option"][data-value="${locale[0]}"]`).click()
  }

  async toggleMeasurementSystem() {
    await expect(this.measurementSystemToggle).toBeVisible()
    // Two pills now, not a switch: choose the other system by name.
    await this.measurementSystemToggle.getByRole('radio', {checked: false}).click()
  }

  /**
   * The theme control is three radio pills (Light / Dark / Auto), not the single cycling button it
   * used to be, so "toggle" means advancing to the next option rather than clicking one element.
   */
  async toggleDisplayTheme() {
    await expect(this.themeToggle).toBeVisible()
    const options = this.themeToggle.getByRole('radio')
    const count = await options.count()
    let checked = 0
    for (let i = 0; i < count; i++) {
      if ((await options.nth(i).getAttribute('aria-checked')) === 'true') checked = i
    }
    await options.nth((checked + 1) % count).click()
  }

  async setDisplayTheme(theme: 'light' | 'dark' | 'auto') {
    const option = this.page.getByTestId(`settings-theme-${theme}`)
    await expect(option).toBeVisible()
    await option.click()
  }

  async setFont(font: FontsTuple) {
    if (!font) return
    await expect(this.fontPicker).toBeVisible()
    // The picker is a custom listbox, not a native <select>: open it, then click the option.
    await this.fontPicker.click()
    await this.page.locator(`[role="option"][data-value="${font[0]}"]`).click()
  }

  async clickdownloadProfileDataButton() {
    await expect(this.downloadProfileJSONDataButton).toBeVisible()
    await this.downloadProfileJSONDataButton.click()
  }

  async clickManageHiddenProfilesButton() {
    await expect(this.manageHiddenProfilesButton).toBeVisible()
    await this.manageHiddenProfilesButton.click()
  }

  async clickCancelButton() {
    await expect(this.cancelButton).toBeVisible()
    await this.cancelButton.click()
  }

  async verifyHiddenProfiles(profiles: string[]) {
    await expect(this.hiddenProfilesSection).toBeVisible()
    for (const profile of profiles) {
      await expect(
        this.hiddenProfilesSection.getByRole('link', {name: profile}),
        `Profile ${profile} has not been hidden`,
      ).toBeVisible()
    }
  }

  /**
   * Unhides one member from the list, and waits for their row to leave it: the list is read again
   * once the server has agreed, so a test that moves on before that may still find them hidden.
   */
  async unhideProfiles(profile: string) {
    await expect(this.hiddenProfilesSection).toBeVisible()
    const link = this.hiddenProfilesSection.getByRole('link', {name: profile})
    // `has` is looked for inside each row, so it is built from the page and not from the section.
    await this.hiddenProfilesSection
      .locator('> *')
      .filter({has: this.page.getByRole('link', {name: profile})})
      .getByRole('button', {name: 'Unhide'})
      .click()
    await expect(link).toHaveCount(0)
  }

  async toggleDirectMessagingPreferences() {
    await expect(this.directMessagingPreferenceToggle).toBeVisible()
    await this.directMessagingPreferenceToggle.click()
  }

  async togglePrivateInterestSignalsPreferences() {
    await expect(this.privateInterestSignalsToggle).toBeVisible()
    await this.privateInterestSignalsToggle.click()
  }

  async clickSendVerificationEmailButton() {
    await expect(this.sendVerificationEmailButton).toBeVisible()
    await this.sendVerificationEmailButton.click()
  }

  async clickChangeEmailAddressButton() {
    await expect(this.changeEmailButton).toBeVisible()
    await this.changeEmailButton.click()
  }

  async clickSendPasswordResetEmailButton() {
    await expect(this.sendPasswordResetButton).toBeVisible()
    await this.sendPasswordResetButton.click()
  }

  /** Pausing moved here from the profile's "..." menu: the last row of the Account card. */
  async pauseProfile() {
    const toggle = this.page.getByTestId('settings-pause-profile-toggle')
    await expect(toggle).toBeVisible()
    await expect(toggle).toBeEnabled()
    await toggle.click()
  }

  async clickDeleteAccountButton() {
    await expect(this.deleteAccountButton).toBeVisible()
    await this.deleteAccountButton.click()
  }

  async clickConfirmDeleteAccountButton() {
    await expect(this.confirmDeleteAccountButton).toBeEnabled()
    await this.confirmDeleteAccountButton.click()
  }

  async clickCloseButton() {
    await expect(this.closeButton).toBeVisible()
    await this.closeButton.click()
  }

  async fillDeleteAccountSurvey(reason: string) {
    await expect(this.deleteSurveyModal).toBeVisible()
    await expect(this.deleteSurveyReasons).toBeVisible()
    await this.deleteSurveyReasons.locator('div').nth(1).click()
    await expect(this.deleteSurveyDetails).toBeVisible()
    await this.deleteSurveyDetails.fill(reason)

    // "I found a meaningful connection on Compass" — the first reason, and the one this helper
    // happens to pick — asks for a testimonial and blocks the submit until it is written or declined.
    // Declining is what a deletion test wants; the writing path has its own coverage.
    if (await this.testimonialOptOut.isVisible()) {
      await this.testimonialOptOut.check()
    }
  }
}
