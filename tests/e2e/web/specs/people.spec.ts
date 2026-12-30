import {expect, test} from '../fixtures/signInFixture'
import {App} from '../pages/app'
import {getCardAgeGender, PeoplePage} from '../pages/peoplePage'

// One filter each, set through the page object. The check is the same for all of them: the count
// moves away from the whole directory's, or the search finds nobody.
const FILTERS: {name: string; apply: (people: PeoplePage) => Promise<void>}[] = [
  {name: 'gender', apply: (people) => people.setGenderTypeFilter(['Woman', 'female'])},
  {
    name: 'education level',
    apply: (people) => people.setBackgroundFilter({education: ['College', 'some-college']}),
  },
  {name: 'diet', apply: (people) => people.setLifestyleFilter({diet: ['Vegetarian', 'veg']})},
  {name: 'smoking preference', apply: (people) => people.setLifestyleFilter({smoker: 'Yes'})},
  {
    name: 'psychedelics preference',
    apply: (people) => people.setLifestyleFilter({psychedelics: ['Weekly+', 'regularly']}),
  },
  {
    name: 'cannabis preference',
    apply: (people) =>
      people.setLifestyleFilter({cannabis: ['A few times a year', 'occasionally']}),
  },
  {
    name: 'political preference',
    apply: (people) =>
      people.setValuesAndBeliefsFilter({political: ['Progressive', 'progressive']}),
  },
  {
    name: 'religion preference',
    apply: (people) => people.setValuesAndBeliefsFilter({religious: ['Jewish', 'jewish']}),
  },
]

test.describe('the people page', () => {
  test('should be able to save/favorite people', async ({app, signedOutAccount: account}) => {
    await app.signinWithEmail(account)
    await app.home.clickPeopleLink()
    await app.people.clearFilters()
    const name = await app.people.saveFirstProfile()
    await app.people.clickSavedPeopleButton()
    await app.people.verifySavedPerson(name)
  })

  test.describe('the applied filter should', () => {
    test('update the profile count', async ({app, signedInAccount: _account}) => {
      await app.home.clickPeopleLink()
      await app.people.clearFilters()

      const totalProfiles = await app.people.readProfileCount()
      await app.people.setConnectionTypeFilter(['Collaboration', 'collaboration'])
      await app.people.setDisplayFilter({cardSize: 'Large'})

      // The count and the cards update some time after the filter is set, so both checks wait.
      await app.people.verifyProfileCount(totalProfiles)

      // The seeking line only renders on the Large card, which this test selects above. Every line
      // is read at once rather than from a card picked by index: the grid is still re-rendering
      // after the filter, and a card counted a moment ago (nth(5)) may be gone when it is read.
      // The line is a sentence ("Friendship and collaboration with people of any age"), so the
      // type is capitalised only when it comes first.
      const seekingLines = app.page.getByTestId('people-profile-seeking')
      await expect
        .poll(async () => {
          const lines = await seekingLines.allTextContents()
          return lines.length > 0 && lines.every((line) => /collaboration/i.test(line))
        })
        .toBe(true)
    })

    test('show profiles with the correct age', async ({app, signedInAccount: _account}) => {
      await app.home.clickPeopleLink()
      await app.people.clearFilters()
      await app.people.setDisplayFilter({filters: {Age: true}})

      const totalProfiles = await app.people.readProfileCount()
      // Not every profile gives an age (the seeded founder stand-in has none), so take one that does.
      const profile = await app.people.getProfileInfo(
        app.page.getByTestId('people-profile-age-gender').filter({hasText: /\d/}),
      )
      const ageGender = await getCardAgeGender(profile)
      if (!ageGender) throw new Error('Age not found')
      const profileAge = parseInt(ageGender.match(/\d+/)?.[0] ?? '0')
      const age = profileAge <= 60 ? profileAge : 60

      await app.people.setAgeRangeFilter({min: String(age), max: String(age)})

      await app.people.verifyProfileCount(totalProfiles)
    })

    for (const filter of FILTERS) {
      test(`show profiles with the correct ${filter.name}`, async ({
        app,
        signedInAccount: _account,
      }) => {
        await app.home.clickPeopleLink()
        await app.people.clearFilters()

        const totalProfiles = await app.people.readProfileCount()
        await filter.apply(app.people)
        await app.people.setDisplayFilter({cardSize: 'Large'})
        await app.people.verifyProfileCount(totalProfiles)
      })
    }
  })

  // Each test hides `signedOutAccount` — a profile the fixture seeds and deletes for this test alone —
  // rather than a permanent seeded member, so the tests neither depend on `seed-test-data` having been
  // run against the database nor leave a hidden-profile row behind on a shared account.
  test.describe('the hide profile feature', () => {
    // Searches for the member, hides their card and waits for the notice that says so. The card is
    // found by its name, which waits for the search to apply.
    const hide = async (app: App, name: string) => {
      await app.home.clickPeopleLink()
      await app.people.clearFilters()
      await app.people.useSearch(name)
      const hideProfileButton = app.people
        .profileCard(name)
        .getByRole('button', {name: 'Hide this profile'})
      await expect(hideProfileButton).toBeVisible()
      await hideProfileButton.click()
      const hiddenNotice = app.page.getByText(
        `Hidden from your results. ${name} isn't told and still sees you.`,
      )
      await expect(hiddenNotice).toBeVisible()
      return hiddenNotice
    }

    test('should correctly hide a profile', async ({
      app,
      signedInAccount: _account,
      signedOutAccount,
    }) => {
      await hide(app, signedOutAccount.display_name)
    })

    test('should be reversible using undo', async ({
      app,
      signedInAccount: _account,
      signedOutAccount,
    }) => {
      const name = signedOutAccount.display_name
      const hiddenNotice = await hide(app, name)
      await app.page.getByRole('button', {name: 'Undo'}).click()
      await expect(hiddenNotice).not.toBeVisible()
      await expect(app.page.getByRole('heading', {name})).toBeVisible()
    })

    test('should be reversible using manage hidden profiles feature in settings', async ({
      app,
      signedInAccount: _account,
      signedOutAccount,
    }) => {
      const name = signedOutAccount.display_name
      await hide(app, name)
      await app.home.clickSettingsLink()
      await app.settings.clickManageHiddenProfilesButton()
      await app.settings.verifyHiddenProfiles([name])
      await app.settings.unhideProfiles(name)
      await app.settings.clickCloseButton()
      await app.home.clickPeopleLink()
      await app.people.clearFilters()
      await expect(app.page.getByRole('heading', {name})).toBeVisible()
    })
  })
})
