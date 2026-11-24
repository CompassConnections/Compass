import {expect, Locator, Page} from '@playwright/test'

/**
 * `/organization` is the index the native apps use in place of the footer, built from the footer's
 * own link data. Every locator is scoped to `main`: on the web the footer under the page carries the
 * same link names, so an unscoped `getByRole('link', {name: 'Press'})` matches two elements.
 */
export class OrganizationPage {
  private readonly main: Locator
  private readonly pageTitle: Locator

  constructor(public readonly page: Page) {
    this.main = page.getByRole('main')
    this.pageTitle = this.main.getByRole('heading', {name: 'Organization', level: 1})
  }

  async goToOrganizationPage() {
    await this.page.goto('/organization')
  }

  async verifyOrganizationPage() {
    await expect(this.page).toHaveURL(/\/organization$/)
    await expect(this.pageTitle).toBeVisible()
    for (const name of [
      'Explore',
      'Community',
      'Organization',
      'Support & safety',
      'Legal',
      'Elsewhere',
    ]) {
      await expect(this.main.getByRole('heading', {name, level: 2, exact: true})).toBeVisible()
    }

    await this.verifyOrganizationLinks()
  }

  async verifyOrganizationLinks() {
    const links: [string, string][] = [
      ['About', '/about'],
      ['Constitution', '/constitution'],
      ['Members and administrators', '/members'],
      ['Statistics', '/stats'],
      ['Press', '/press'],
      ['Financials', '/financials'],
      ['Contact', '/contact'],
      ['Help & support', '/help'],
      ['Safety guide', '/safety'],
      ['Security', '/security'],
      ['Terms of service', '/terms'],
      ['Privacy policy', '/privacy'],
    ]
    for (const [name, href] of links) {
      const link = this.main.getByRole('link', {name, exact: true})
      await expect(link).toBeVisible()
      await expect(link).toHaveAttribute('href', href)
    }
  }
}
