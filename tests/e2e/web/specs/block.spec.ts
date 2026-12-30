import {expect, test} from '../fixtures/signInFixture'

test.describe('blocking', () => {
  test('hides each person from the other, until unblocked', async ({
    app,
    app2: blockedApp,
    signedInAccount: blocker,
    signedOutAccount: blocked,
  }) => {
    await blockedApp.signinWithEmail(blocked)

    await app.profile.goTo(blocked.username)
    await app.profile.block(blocked.display_name)
    await expect(app.page.getByText('Blocked.', {exact: false})).toBeVisible()
    await expect(app.page.getByRole('dialog')).toHaveCount(0)
    // The profile gives way to the wall at once, without a reload.
    await expect(app.profile.blockWall).toContainText(`You blocked ${blocked.display_name}.`)

    // The search applies a moment after it is typed: each check below waits for what it expects.
    const searchFor = async (searcher: typeof app, name: string) => {
      await searcher.home.clickPeopleLink()
      await searcher.people.clearFilters()
      await searcher.people.useSearch(name)
    }

    await searchFor(app, blocked.display_name)
    await expect(app.people.noProfilesFound).toBeVisible()
    await searchFor(blockedApp, blocker.display_name)
    await expect(blockedApp.people.noProfilesFound).toBeVisible()

    await app.profile.goTo(blocked.username)
    // A blocked member's profile is the wall, and the way back is on it.
    await app.profile.unblockFromWall()
    await expect(app.page.getByText('Unblocked.', {exact: false})).toBeVisible()
    await expect(app.profile.blockWall).toHaveCount(0)

    // The card itself, and not the absence of the empty state: that is absent too before the search
    // has applied.
    await searchFor(app, blocked.display_name)
    await expect(app.people.profileCard(blocked.display_name)).toBeVisible()
  })
})
