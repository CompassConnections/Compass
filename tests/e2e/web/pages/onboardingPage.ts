import {expect, Locator, Page} from '@playwright/test'

export class OnboardingPage {
  private readonly continueButton: Locator
  private readonly skipOnboardingLink: Locator
  private readonly backButton: Locator
  private readonly getStartedButton: Locator
  private readonly exploreProfilesNowButton: Locator
  private readonly refineProfileButton: Locator
  private readonly stepBar: Locator

  constructor(public readonly page: Page) {
    this.continueButton = page.getByRole('button', {name: 'Continue', exact: true})
    this.skipOnboardingLink = page.getByRole('button', {name: 'Skip onboarding', exact: true})
    this.backButton = page.getByRole('button', {name: 'Back'})
    this.getStartedButton = page.getByRole('button', {name: 'Get started'})
    this.exploreProfilesNowButton = page.getByRole('button', {
      name: 'Browse members',
      exact: true,
    })
    this.refineProfileButton = page.getByRole('button', {name: 'Edit my profile', exact: true})
    // By its range: the line at the top of the screen while a page opens (`RouteProgress`) is a
    // progressbar too, without a value, and both are on the screen right after a press.
    this.stepBar = page.locator('[role="progressbar"][aria-valuemax]')
  }

  /** The step of the screen that is shown, from 1, as the bar above its title states it. */
  private async shownStep() {
    return Number(await this.stepBar.getAttribute('aria-valuenow'))
  }

  /**
   * Waits until the screen has moved to `step`. A step is a history entry, so a press on Continue or
   * Back changes the address first and the screen follows it, with a slide: a press made right after
   * another one lands on the screen that is leaving. Back then Continue, pressed without this wait,
   * moved forward from the screen Back had not left yet, and the flow ended one step too far.
   */
  private async waitForStep(step: number) {
    await expect(this.stepBar).toHaveAttribute('aria-valuenow', String(step))
  }

  async clickContinueButton() {
    await expect(this.continueButton).toBeVisible()
    const step = await this.shownStep()
    await this.continueButton.click()
    await this.waitForStep(step + 1)
  }

  async clickBackButton() {
    await expect(this.backButton).toBeVisible()
    const step = await this.shownStep()
    await this.backButton.click()
    await this.waitForStep(step - 1)
  }

  async clickSkipOnboardingButton() {
    await expect(this.skipOnboardingLink).toBeVisible()
    await this.skipOnboardingLink.click()
  }

  async clickGetStartedButton() {
    await expect(this.getStartedButton).toBeVisible()
    await this.getStartedButton.click()
  }

  async clickExploreProfilesNowButton() {
    await expect(this.exploreProfilesNowButton).toBeVisible()
    await this.exploreProfilesNowButton.click()
  }

  async clickRefineProfileButton() {
    await expect(this.refineProfileButton).toBeVisible()
    await this.refineProfileButton.click()
  }
}
