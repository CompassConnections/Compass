import {expect, Locator, Page} from '@playwright/test'
import {escapeRegExp} from 'lodash'
import {
  CannabisTuple,
  ConnectionTypeTuple,
  DietTuple,
  EducationTuple,
  GenderTuple,
  LanguageTuple,
  LastActiveTuple,
  PersonalityKey,
  PoliticalTuple,
  PsychedelicsTuple,
  ReligionTuple,
} from 'common/choices'

import {MinMaxNumbers} from '../utils/accountInformation'
import {optionChip} from '../utils/optionChip'

export type BackgroundFilter = {
  location?: string
  education?: EducationTuple
  work?: string
}

export type LifestyleFilter = {
  interest?: string
  cause?: string
  diet?: DietTuple
  alcohol?: MinMaxNumbers
  smoker?: 'Yes' | 'No' | 'Either'
  psychedelics?: PsychedelicsTuple
  cannabis?: CannabisTuple
  language?: LanguageTuple
}

export type BeliefsFilter = {
  political?: PoliticalTuple
  religious?: ReligionTuple
}

export type PersonalityFilter = {
  mbti?: PersonalityKey
  bigFive?: BigFive
}

type BigFive = {
  openness?: MinMaxNumbers
  conscientiousness?: MinMaxNumbers
  extraversion?: MinMaxNumbers
  agreeableness?: MinMaxNumbers
  neuroticism?: MinMaxNumbers
}

export type AdvancedFilter = {
  lastActive?: LastActiveTuple
  photos?: boolean
}

export type DisplayFilter = {
  cardSize?: 'Small' | 'Medium' | 'Large'
  filters?: {
    Gender?: boolean
    City?: boolean
    Age?: boolean
    Headline?: boolean
    Keywords?: boolean
    'What they seek'?: boolean
    Work?: boolean
    Interests?: boolean
    Causes?: boolean
    Diet?: boolean
    Smoking?: boolean
    Drinks?: boolean
    MBTI?: boolean
    Languages?: boolean
    Bio?: boolean
    'Profile photo'?: boolean
  }
}

export type PeoplePageFilter = {
  connectionFilter?: ConnectionTypeTuple
  ageFilter?: MinMaxNumbers
  genderFilter?: GenderTuple
  backgroundFilter?: BackgroundFilter
  lifestyleFilter?: LifestyleFilter
  valuesAndBeliefsFilter?: BeliefsFilter
  personalityFilter?: PersonalityFilter
}

export class PeoplePage {
  private readonly savedPeopleHeading: Locator
  private readonly savedPeopleList: Locator
  private readonly searchBox: Locator
  private readonly savedPeopleButton: Locator
  private readonly profileCount: Locator
  private readonly filtersButton: Locator
  private readonly filtersPanel: Locator
  private readonly resetFilters: Locator
  private readonly lookingForCheckbox: Locator
  private readonly incompleteProfilesCheckbox: Locator
  private readonly connectionTypeDropdown: Locator
  private readonly locationDropdown: Locator
  private readonly ageRangeDropdown: Locator
  private readonly genderDropdown: Locator
  private readonly backgroundDropdown: Locator
  private readonly backgroundLocation: Locator
  private readonly backgroundEducation: Locator
  private readonly backgroundWork: Locator
  private readonly lifestyleDropdown: Locator
  private readonly lifestyleInterests: Locator
  private readonly lifestyleCauses: Locator
  private readonly lifestyleDiet: Locator
  private readonly lifestyleAlcohol: Locator
  private readonly lifestyleSmoker: Locator
  private readonly lifestylePsychedelics: Locator
  private readonly lifestyleCannabis: Locator
  private readonly lifestyleLanguages: Locator
  private readonly valuesAndBeliefsDropdown: Locator
  private readonly valuesAndBeliefsPolitics: Locator
  private readonly valuesAndBeliefsReligion: Locator
  private readonly personalityDropdown: Locator
  private readonly personalityMbti: Locator
  private readonly personalityBigFive: Locator
  private readonly advancedDropdown: Locator
  private readonly advancedActive: Locator
  private readonly advancedPhotos: Locator
  private readonly displayDropdown: Locator
  private readonly profileGrid: Locator
  private readonly profileResults: Locator
  private readonly profileHide: Locator
  private readonly profileStar: Locator
  private readonly profileMessage: Locator
  private readonly messageInput: Locator
  private readonly messageSubmit: Locator
  private readonly profileName: Locator
  private readonly profileAgeGender: Locator
  private readonly profileSeeking: Locator

  constructor(public readonly page: Page) {
    this.savedPeopleHeading = page.getByRole('heading', {name: 'Saved People'})
    this.savedPeopleList = page.getByTestId('saved-person')
    this.searchBox = page.getByRole('textbox', {name: 'Search anything...'})
    this.savedPeopleButton = page.getByRole('button', {name: 'Saved People'})
    this.profileCount = page.getByTestId('people-profile-count')
    this.filtersButton = page.getByTestId('open-filters-button')
    this.filtersPanel = page.getByTestId('people-filters')
    this.resetFilters = page.getByRole('button', {name: 'Reset filters'})
    this.lookingForCheckbox = page.getByText("Who I'm looking for", {exact: true})
    this.incompleteProfilesCheckbox = page.getByText('Include incomplete profiles', {exact: true})
    this.connectionTypeDropdown = page.getByRole('button', {name: 'Connection'})
    this.locationDropdown = page.getByRole('button', {name: 'Location'})
    this.ageRangeDropdown = page.getByRole('button', {name: 'Age'})
    this.genderDropdown = page.getByRole('button', {name: 'Gender'})
    this.backgroundDropdown = page.getByRole('button', {name: 'Background'})
    this.backgroundLocation = page.getByRole('button', {name: 'Grew up'})
    this.backgroundEducation = page.getByText('Education', {exact: true})
    this.backgroundWork = page.getByText('Work', {exact: true})
    this.lifestyleDropdown = page.getByRole('button', {name: 'Lifestyle'})
    this.lifestyleInterests = page.getByRole('button', {name: 'Interests'})
    this.lifestyleCauses = page.getByRole('button', {name: 'Causes'})
    this.lifestyleDiet = page.getByRole('button', {name: 'Diet'})
    this.lifestyleAlcohol = page.getByRole('button', {name: 'Drinks'})
    this.lifestyleSmoker = page.getByTestId('lifestyle-smoker')
    this.lifestylePsychedelics = page.getByRole('button', {name: 'Psychedelics'})
    this.lifestyleCannabis = page.getByRole('button', {name: 'Cannabis'})
    this.lifestyleLanguages = page.getByRole('button', {name: 'Language'})
    this.valuesAndBeliefsDropdown = page.getByRole('button', {name: 'Values & Beliefs'})
    this.valuesAndBeliefsPolitics = page.getByRole('button', {name: 'Politics'})
    this.valuesAndBeliefsReligion = page.getByRole('button', {name: 'Religion'})
    this.personalityDropdown = page.getByRole('button', {name: 'Personality'})
    this.personalityMbti = page.getByRole('button', {name: 'MBTI'})
    this.personalityBigFive = page.getByRole('button', {name: 'Big 5'})
    this.advancedDropdown = page.getByRole('button', {name: 'Advanced'})
    this.advancedActive = page.getByTestId('advanced-active')
    this.advancedPhotos = page.getByText('Photos', {exact: true})
    this.displayDropdown = page.getByRole('button', {name: 'Display'})
    this.profileGrid = page.getByTestId('people-profile-grid')
    this.profileResults = page.getByTestId('people-profile-results')
    this.profileHide = page.getByTestId('hide-profile-button')
    this.profileStar = page.getByTestId('star-profile-button')
    this.profileMessage = page.getByTestId('message-profile-button')
    this.messageInput = page.locator('.tiptap')
    this.messageSubmit = page.getByTestId('send-message-submit')
    this.profileName = page.getByTestId('people-profile-name')
    this.profileAgeGender = page.getByTestId('people-profile-age-gender')
    this.profileSeeking = page.getByTestId('people-profile-seeking')
  }

  get profileCountLocator(): Locator {
    return this.profileCount
  }
  get profileNameLocator(): Locator {
    return this.profileName
  }
  get profileAgeGenderLocator(): Locator {
    return this.profileAgeGender
  }
  get profileSeekingLocator(): Locator {
    return this.profileSeeking
  }

  async sliderHelper(range: MinMaxNumbers, locator?: Locator) {
    let minSlider
    let maxSlider
    if (locator) {
      minSlider = await locator.getByRole('slider', {name: 'Minimum'})
      maxSlider = await locator.getByRole('slider', {name: 'Maximum'})
    } else {
      minSlider = await this.page.getByRole('slider', {name: 'Minimum'})
      maxSlider = await this.page.getByRole('slider', {name: 'Maximum'})
    }

    await expect(minSlider).toBeVisible()
    await expect(maxSlider).toBeVisible()
    if (range.min === null || range.max === null) return

    const minRange = Number(range.min)
    const maxRange = Number(range.max)
    const currentMinValue = Number(await minSlider.getAttribute('aria-valuenow'))
    const currentMaxValue = Number(await maxSlider.getAttribute('aria-valuenow'))

    if (isNaN(currentMinValue) || isNaN(currentMaxValue)) return

    if (minRange > currentMinValue) {
      await minSlider.click()
      let iterations = 0
      const MAX_ITERATIONS = 100
      while (true) {
        if (iterations++ > MAX_ITERATIONS) {
          throw new Error(`Slider adjustment exceeded ${MAX_ITERATIONS} iterations`)
        }
        const changedMinValue = Number(await minSlider.getAttribute('aria-valuenow'))

        if (isNaN(changedMinValue)) break
        if (minRange <= changedMinValue) break
        await this.page.keyboard.press('ArrowRight')
      }
    }

    if (maxRange < currentMaxValue) {
      await maxSlider.click()
      let iterations = 0
      const MAX_ITERATIONS = 100
      while (true) {
        if (iterations++ > MAX_ITERATIONS) {
          throw new Error(`Slider adjustment exceeded ${MAX_ITERATIONS} iterations`)
        }
        const changedMaxValue = Number(await maxSlider.getAttribute('aria-valuenow'))
        if (isNaN(changedMaxValue)) break
        if (maxRange >= changedMaxValue) break
        await this.page.keyboard.press('ArrowLeft')
      }
    }
  }

  /** See {@link optionChip} — filter options are chips, not clickable checkboxes. */
  optionChip(label: string): Locator {
    return optionChip(this.page, label)
  }

  async selectOption(trigger: Locator, label: string) {
    await expect(trigger).toBeVisible()
    await trigger.click()

    const option = this.optionChip(label)
    await expect(option).toBeVisible()
    await option.click()
  }

  async verifyPeoplePage() {
    // The grid has no "People" heading any more; the search box is the page's landmark.
    await expect(this.searchBox).toBeVisible()
  }

  async clickSavedPeopleButton() {
    await expect(this.savedPeopleButton).toBeVisible()
    await this.savedPeopleButton.click()
  }

  async useSearch(item: string) {
    await expect(this.searchBox).toBeVisible()
    await this.searchBox.click()
    // No fixed wait: the search applies half a second after the last key, so what follows has to be
    // a check that waits (a card by its name with `profileCard`, or the empty state), never a
    // snapshot of the grid.
    await this.searchBox.fill(item)
  }

  /**
   * The card of the member with this display name. A locator, so a check on it waits for the search
   * or the filter that brings the card in, where a card read from the grid at one moment may be
   * gone the next.
   */
  profileCard(displayName: string): Locator {
    return this.profileResults
      .filter({
        has: this.page
          .getByTestId('people-profile-name')
          .getByText(new RegExp(`^${escapeRegExp(displayName)}$`, 'i')),
      })
      .first()
  }

  get noProfilesFound(): Locator {
    return this.page.getByText('No profiles found', {exact: true})
  }

  /** The number of people the search finds, once the count is on screen. */
  async readProfileCount(): Promise<number> {
    await expect(this.profileCount).toBeVisible()
    return parseInt((await this.profileCount.textContent()) ?? '')
  }

  /**
   * Saves the first profile of the grid, waits for the server to agree, and returns its name.
   *
   * The name is read and the star pressed on the card of that name, and both are tried again if the
   * grid was drawn anew in between (it is, some time after the filters are cleared): "the first
   * card" a moment later can be someone else, and the test then looked for the wrong person. The
   * wait for the server is there because the saved list is read when it is opened, so opening it
   * before the request has landed showed a list without the person.
   */
  async saveFirstProfile(): Promise<string> {
    await expect(this.profileGrid).toBeVisible()
    const saved = this.page.waitForResponse(
      (response) => response.url().includes('star-profile') && response.ok(),
    )
    // Reported by the block below if the star is never pressed.
    saved.catch(() => undefined)
    let name = ''
    await expect(async () => {
      name = (await getCardName(this.profileResults.first(), 5000)) ?? ''
      await this.profileCard(name).getByTestId('star-profile-button').click({timeout: 5000})
    }).toPass()
    await saved
    return name
  }

  /**
   * The filters panel starts closed, and the "Filters" button toggles it — so clicking it
   * unconditionally would close an already-open panel. Everything below that reaches into the panel
   * calls this first; it is a no-op when the panel is already open.
   */
  async openFilters() {
    if (await this.filtersPanel.isVisible()) return
    await expect(this.filtersButton).toBeVisible()
    await this.filtersButton.click()
    await expect(this.filtersPanel).toBeVisible()
  }

  async closeFilters() {
    if (!(await this.filtersPanel.isVisible())) return
    await this.filtersButton.click()
    await expect(this.filtersPanel).not.toBeVisible()
  }

  async resetFilter() {
    await this.openFilters()
    await expect(this.resetFilters).toBeVisible()
    await this.resetFilters.click()
  }

  /**
   * Start from the whole directory rather than from whatever the account happens to be looking for.
   *
   * A first visit seeds the search from the member's own "Who I'm looking for" preferences (see
   * `getLookingForFilters` in web/components/filters/use-filters.ts), and a seeded test account gets a
   * single random preferred gender, one connection type and a narrow age band — so the People page
   * frequently opens on "No profiles found", and anything that reads the profile count or picks a card
   * fails for reasons that have nothing to do with what the test is checking.
   *
   * The reset button only renders when something is actually selected, hence the count check.
   */
  async clearFilters() {
    await this.openFilters()
    if ((await this.resetFilters.count()) > 0) await this.resetFilters.click()
    await this.closeFilters()
    await expect(this.profileGrid).toBeVisible()
  }

  async setLookingForFilters() {
    await this.openFilters()
    await expect(this.lookingForCheckbox).toBeVisible()
    await this.lookingForCheckbox.click()
  }

  async setIncludeIncompleteProfiles() {
    await this.openFilters()
    await expect(this.incompleteProfilesCheckbox).toBeVisible()
    await this.incompleteProfilesCheckbox.click()
  }

  async setConnectionTypeFilter(connectionType: ConnectionTypeTuple) {
    await this.openFilters()
    await this.selectOption(this.connectionTypeDropdown, connectionType[0])
    // await expect(this.connectionTypeDropdown).toBeVisible()
    // await this.connectionTypeDropdown.click()
    // await expect(this.page.getByLabel(connectionType[0])).toBeVisible()
    // await this.page.getByLabel(connectionType[0]).click()
  }

  async setLocationFilter(location: string) {
    await this.openFilters()
    await expect(this.locationDropdown).toBeVisible()
    await this.locationDropdown.click()
    // One field for city and country now ("Living" only; "Grew up" still searches cities).
    await expect(this.page.getByRole('textbox', {name: 'City or country'})).toBeVisible()
    await this.page.getByRole('textbox', {name: 'City or country'}).fill(location)
  }

  async setAgeRangeFilter(ageRange: MinMaxNumbers) {
    await this.openFilters()
    await expect(this.ageRangeDropdown).toBeVisible()
    await this.ageRangeDropdown.click()
    await this.sliderHelper(ageRange)
  }

  async setGenderTypeFilter(genderType: GenderTuple) {
    await this.openFilters()
    await this.selectOption(this.genderDropdown, genderType[0])
    // await expect(this.genderDropdown).toBeVisible()
    // await this.genderDropdown.click()
    // await expect(this.page.getByLabel(genderType[0], {exact: true})).toBeVisible()
    // await this.page.getByLabel(genderType[0], {exact: true}).click()
  }

  async setBackgroundFilter(background: BackgroundFilter) {
    await this.openFilters()
    await expect(this.backgroundDropdown).toBeVisible()
    await this.backgroundDropdown.click()
    if (background.location) {
      await expect(this.backgroundLocation).toBeVisible()
      await this.backgroundLocation.click()
      await this.page.getByPlaceholder('Search city...', {exact: true}).fill(background.location)
    }

    if (background.education) {
      await expect(this.backgroundEducation).toBeVisible()
      await this.backgroundEducation.click()
      const education = this.optionChip(background.education[0])
      await expect(education).toBeVisible()
      await education.click()
    }

    if (background.work) {
      await expect(this.backgroundWork).toBeVisible()
      await this.backgroundWork.click()
      // The work rail now shows the most-used options rather than all of them, and has a search box
      // for the rest — so search for the one we want instead of assuming it is on the first page.
      const search = this.page.getByRole('textbox', {name: 'Search'}).last()
      if (await search.isVisible().catch(() => false)) {
        await search.fill(background.work)
        await this.page.waitForTimeout(700)
      }
      const work = this.optionChip(background.work)
      await expect(work).toBeVisible()
      await work.click()
    }
  }

  async setLifestyleFilter(lifestyle: LifestyleFilter) {
    await this.openFilters()
    await expect(this.lifestyleDropdown).toBeVisible()
    await this.lifestyleDropdown.click()

    if (lifestyle.interest) await this.selectOption(this.lifestyleInterests, lifestyle.interest)
    if (lifestyle.cause) await this.selectOption(this.lifestyleCauses, lifestyle.cause)
    if (lifestyle.diet) await this.selectOption(this.lifestyleDiet, lifestyle.diet[0])

    if (lifestyle.alcohol) {
      await expect(this.lifestyleAlcohol).toBeVisible()
      await this.lifestyleAlcohol.click()
      await this.sliderHelper(lifestyle.alcohol)
    }

    if (lifestyle.smoker) {
      await expect(this.lifestyleSmoker).toBeVisible()
      await this.lifestyleSmoker.click()
      await expect(this.page.getByText(lifestyle.smoker, {exact: true})).toBeVisible()
      await this.page.getByText(lifestyle.smoker, {exact: true}).click()
    }

    if (lifestyle.psychedelics)
      await this.selectOption(this.lifestylePsychedelics, lifestyle.psychedelics[0])
    if (lifestyle.cannabis) await this.selectOption(this.lifestyleCannabis, lifestyle.cannabis[0])
    if (lifestyle.language) await this.selectOption(this.lifestyleLanguages, lifestyle.language[0])
  }

  async setValuesAndBeliefsFilter(values: BeliefsFilter) {
    await this.openFilters()
    await expect(this.valuesAndBeliefsDropdown).toBeVisible()
    await this.valuesAndBeliefsDropdown.click()

    if (values.political)
      await this.selectOption(this.valuesAndBeliefsPolitics, values.political[0])
    if (values.religious)
      await this.selectOption(this.valuesAndBeliefsReligion, values.religious[0])
  }

  async setPersonalityFilter(personality: PersonalityFilter) {
    await this.openFilters()
    await expect(this.personalityDropdown).toBeVisible()
    await this.personalityDropdown.click()

    if (personality.mbti) await this.selectOption(this.personalityMbti, personality.mbti)

    if (personality.bigFive) {
      await this.personalityBigFive.click()
      if (personality.bigFive?.openness) {
        await this.sliderHelper(
          personality.bigFive.openness,
          this.page.getByTestId('big-five-openness'),
        )
      }
      if (personality.bigFive?.conscientiousness) {
        await this.sliderHelper(
          personality.bigFive.conscientiousness,
          this.page.getByTestId('big-five-conscientiousness'),
        )
      }
      if (personality.bigFive?.extraversion) {
        await this.sliderHelper(
          personality.bigFive.extraversion,
          this.page.getByTestId('big-five-extraversion'),
        )
      }
      if (personality.bigFive?.agreeableness) {
        await this.sliderHelper(
          personality.bigFive.agreeableness,
          this.page.getByTestId('big-five-agreeableness'),
        )
      }
      if (personality.bigFive?.neuroticism) {
        await this.sliderHelper(
          personality.bigFive.neuroticism,
          this.page.getByTestId('big-five-neuroticism'),
        )
      }
    }
  }

  async setAdvancedFilter(advanced: AdvancedFilter) {
    await this.openFilters()
    await expect(this.advancedDropdown).toBeVisible()
    await this.advancedDropdown.click()

    if (advanced.lastActive) {
      await this.advancedActive.click()
      await this.page.getByRole('button', {name: `${advanced.lastActive[1]}`}).click()
    }

    if (advanced.photos) {
      // A switch row in the list now, not a section holding a checkbox.
      await this.page.getByRole('switch', {name: 'Has photos'}).click()
    }
  }

  // Display options live in the toolbar, not the filters panel — no need to open filters first.
  async setDisplayFilter(display: DisplayFilter) {
    await expect(this.displayDropdown).toBeVisible()
    await this.displayDropdown.click()

    if (display.cardSize) await this.page.getByRole('button', {name: `${display.cardSize}`}).click()

    if (!display.filters) return
    if (display.filters) {
      for (const [name, shouldBeChecked] of Object.entries(display.filters)) {
        const filter = await this.page.getByRole('checkbox', {name, exact: true})
        await expect(filter).toBeVisible()
        const isChecked = await filter.isChecked()

        if (shouldBeChecked && !isChecked) await filter.click()
        if (!shouldBeChecked && isChecked) await filter.click()
      }
    }
  }

  /**
   * The first card of the grid. Pass `has` to take the first card that contains it, e.g. one that
   * shows an age: not every profile gives one. The first and not a random one, so that a failure
   * can be run again on the same card.
   */
  async getProfileInfo(has?: Locator) {
    await expect(this.profileGrid).toBeVisible()
    const results = has ? this.profileResults.filter({has}) : this.profileResults
    const firstProfile = results.first()
    await expect(firstProfile, 'No profiles found').toBeVisible()
    return firstProfile
  }

  /**
   * The count has moved away from `totalProfiles`, or the search found nobody. Both arrive some time
   * after the filter is set, so this waits for one of them.
   */
  async verifyProfileCount(totalProfiles: number) {
    await expect
      .poll(
        async () => {
          if (await this.noProfilesFound.isVisible()) return 'no profiles'
          if (!(await this.profileCount.isVisible())) return 'loading'
          const filteredProfiles = parseInt((await this.profileCount.textContent()) ?? '')
          return filteredProfiles === totalProfiles ? 'unchanged' : 'changed'
        },
        {message: `The filter left the count at ${totalProfiles}`},
      )
      .toMatch(/^(changed|no profiles)$/)
  }

  async selectProfile(displayName: string) {
    await expect(this.profileGrid).toBeVisible()
    await this.profileName.getByText(displayName).click()
  }

  async messageProfile(displayName: string, message: string) {
    await expect(this.profileGrid).toBeVisible()
    // Find the card by its name rather than walking a snapshot of the results: the search applies a
    // moment after it is typed, and a card read from the unfiltered list is gone by the time its
    // name is asked for, which left `textContent()` waiting until the test timed out.
    const card = this.profileCard(displayName)
    await expect(card, `No profile card found for ${displayName}`).toBeVisible()
    // Card actions are revealed on hover (opacity-0 until lg:group-hover), so hover the card
    // before reaching for the button rather than relying on the click's implicit hover.
    await card.hover()
    await card.getByTestId('message-profile-button').click()
    await expect(this.messageInput).toBeVisible()
    await this.messageInput.fill(message)
    // The modal composer passes `hideSubmitButton` and renders its own send control in a pinned
    // footer, so this is `send-message-submit` — not the `conversation-message-submit` used by
    // the in-conversation composer on the messages page.
    await this.messageSubmit.click()
  }

  async verifySavedPerson(displayName: string | null | undefined) {
    if (!displayName) throw new Error('No display name provided')
    await expect(this.savedPeopleHeading).toBeVisible()
    // The list is fetched again after the star is clicked, so wait for the person's own row. The name
    // is matched on its own element: the whole row's text also holds the username.
    await expect(
      this.savedPeopleList
        .getByTestId('saved-person-display-name')
        .filter({hasText: new RegExp(`^${escapeRegExp(displayName)}$`, 'i')})
        .first(),
      `${displayName} is not in the saved people list`,
    ).toBeVisible()
  }
}

export async function getCardName(profile: Locator, timeout?: number) {
  return await profile.getByTestId('people-profile-name').textContent({timeout})
}

export async function getCardAgeGender(profile: Locator) {
  return await profile.getByTestId('people-profile-age-gender').textContent()
}

export async function getCardSeekingInfo(profile: Locator) {
  return await profile.getByTestId('people-profile-seeking').textContent()
}

export async function getCardHide(profile: Locator) {
  return await profile.getByTestId('hide-profile-button')
}

export async function getCardStar(profile: Locator) {
  return await profile.getByTestId('star-profile-button')
}

export async function getCardMessage(profile: Locator) {
  return await profile.getByTestId('message-profile-button')
}
