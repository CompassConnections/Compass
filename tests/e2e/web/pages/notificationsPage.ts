import {expect, Locator, Page} from '@playwright/test'

export class NotificationPage {
  private readonly settingsLink: Locator

  constructor(public readonly page: Page) {
    // The gear beside the title: the settings are at `/notifications?tab=settings`, no longer a tab.
    this.settingsLink = page.getByRole('link', {name: 'Notification settings', exact: true})
  }

  async openSettings() {
    await expect(this.settingsLink).toBeVisible()
    await this.settingsLink.click()
    await expect(this.page.getByRole('heading', {name: 'Notification settings'})).toBeVisible()
  }
}
