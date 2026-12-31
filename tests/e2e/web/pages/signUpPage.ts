import {drinksFrequency} from 'common/drinks'
import {expect, Locator, Page} from '@playwright/test'
import {
  ConnectionTypeTuple,
  DietTuple,
  EducationTuple,
  EthnicityTuple,
  GenderTuple,
  InterestedInGenderTuple,
  LanguageTuple,
  PersonalityKey,
  PoliticalTuple,
  RelationshipStatusTuple,
  RelationshipStyleTuple,
  ReligionTuple,
} from 'common/choices'
import {birthYearFromStatedAge} from 'common/profiles/birth-date'

import {clickCheckbox, optionChip, optionChipInput} from '../utils/optionChip'

export type ChildrenExpectation =
  | ['Strongly against', 0]
  | ['Against', 1]
  | ['Neutral', 2]
  | ['For', 3]
  | ['Strongly for', 4]
export type Interests = 'Chess' | 'Games' | 'Joy' | 'Livres'
export type Causes = 'Animal Rights' | 'Feminism'
export type Platforms =
  | 'Website'
  | 'Twitter/X'
  | 'Discord'
  | 'Bluesky'
  | 'Mastodon'
  | 'Substack'
  | 'Paypal'
  | 'Instagram'
  | 'GitHub'
  | 'LinkedIn'
  | 'Facebook'
  | 'Patreon'
  | 'OkCupid'
  | 'Calendly'
  | 'Dating Doc'
  | 'Friendship Doc'
  | 'Connection Doc'
  | 'Work Doc'
  | 'Spotify'

export class SignUpPage {
  private readonly displayNameField: Locator
  private readonly displayNameError: Locator
  private readonly usernameField: Locator
  private readonly usernameError: Locator
  private readonly nextButton: Locator
  private readonly bioField: Locator
  private readonly locationField: Locator
  // private readonly birthPlaceField: Locator
  private readonly headlineField: Locator
  private readonly keywordsField: Locator
  private readonly ageField: Locator
  private readonly feetHeightField: Locator
  private readonly inchesHeightField: Locator
  private readonly centimetersHeightField: Locator
  private readonly interestedInWomenCheckbox: Locator
  private readonly interestedInMenCheckbox: Locator
  private readonly interestedInOtherCheckbox: Locator
  private readonly minAgeOption: Locator
  private readonly maxAgeOption: Locator
  private readonly currentNumberOfKidsField: Locator
  private readonly stronglyDisagreeOnWantingKids: Locator
  private readonly disagreeOnWantingKids: Locator
  private readonly neutralOnWantingKids: Locator
  private readonly agreeOnWantingKids: Locator
  private readonly stronglyAgreeOnWantingKids: Locator
  private readonly addInterestsField: Locator
  private readonly addInterestsButton: Locator
  private readonly addCausesField: Locator
  private readonly addCausesButton: Locator
  private readonly universityField: Locator
  private readonly jobTitleField: Locator
  private readonly companyField: Locator
  private readonly universityCheckbox: Locator
  private readonly interestsSection: Locator
  private readonly causesSection: Locator
  private readonly workAreaSection: Locator
  private readonly addWorkAreaField: Locator
  private readonly addWorkAreaButton: Locator
  private readonly politicalBeliefDetailsField: Locator
  private readonly religiousBeliefsDetailsField: Locator
  private readonly opennessPersonalitySlider: Locator
  private readonly opennessPersonalityValue: Locator
  private readonly conscientiousnessPersonalitySlider: Locator
  private readonly conscientiousnessPersonalityValue: Locator
  private readonly extraversionPersonalitySlider: Locator
  private readonly extraversionPersonalityValue: Locator
  private readonly agreeablenessPersonalitySlider: Locator
  private readonly agreeablenessPersonalityValue: Locator
  private readonly neuroticismPersonalitySlider: Locator
  private readonly neuroticismPersonalityValue: Locator
  private readonly smokerField: Locator
  private readonly nonSmokerField: Locator
  private readonly alcoholConsumedPerMonthField: Locator
  private readonly socialPlatformSelectionField: Locator
  private readonly socialPlatformSearchField: Locator
  private readonly addSocialPlatformField: Locator
  private readonly addSocialPlatformButton: Locator
  private readonly photoUploadButton: Locator
  private readonly saveButton: Locator

  constructor(public readonly page: Page) {
    this.displayNameField = page.getByPlaceholder('Display name')
    this.displayNameError = page.getByTestId('signup-display-name')
    this.usernameField = page.getByPlaceholder('Username')
    this.usernameError = page.getByTestId('signup-username')
    this.nextButton = page.getByRole('button', {name: 'Next', exact: true})
    // Anchored on the editor itself rather than on markup around the "Bio" heading: the heading now
    // sits inside its own `data-form-section` wrapper, so it no longer has the editor as a sibling.
    this.bioField = page.getByTestId('signup-bio').locator('.tiptap')
    this.locationField = page.getByPlaceholder('Search city...')
    this.headlineField = page.getByTestId('headline')
    this.keywordsField = page.getByTestId('keywords')
    this.ageField = page.getByTestId('birth-year')
    this.feetHeightField = page.getByTestId('height-feet')
    this.inchesHeightField = page.getByTestId('height-inches')
    this.centimetersHeightField = page.getByTestId('height-centimeters')
    this.interestedInWomenCheckbox = page.getByRole('checkbox', {name: 'Women', exact: true})
    this.interestedInMenCheckbox = page.getByRole('checkbox', {name: 'Men', exact: true})
    this.interestedInOtherCheckbox = page.getByRole('checkbox', {name: 'Other'}).nth(1)
    this.minAgeOption = page.getByTestId('pref-age-min')
    this.maxAgeOption = page.getByTestId('pref-age-max')
    this.currentNumberOfKidsField = page.getByTestId('current-number-of-kids')
    // Named after the answers themselves, which is what the form now offers in place of a
    // Strongly-disagree-to-Strongly-agree scale (`WANTS_KIDS_STRENGTH_NAMES`). Exact matching: the
    // five names share words, and `getByRole`'s default substring match would make "Wants children"
    // pick up "Does not want children" as well.
    const wantsKidsOption = (name: string) => page.getByRole('radio', {name, exact: true})
    this.stronglyDisagreeOnWantingKids = wantsKidsOption('Does not want children')
    this.disagreeOnWantingKids = wantsKidsOption('Leaning against')
    this.neutralOnWantingKids = wantsKidsOption('Neutral')
    this.agreeOnWantingKids = wantsKidsOption('Leaning towards')
    this.stronglyAgreeOnWantingKids = wantsKidsOption('Wants children')
    // Scoped to their own section rather than picked off the page by index: Work Area, Causes and
    // Interests are all `AddOptionEntry`s with an identically-labelled "Search or add" field, and the
    // positional locators had interests and work the wrong way round — so custom interests were being
    // typed into Work Area, which is how "Chess" ended up an option in both sections.
    this.interestsSection = page.getByTestId('option-entry-interests')
    this.causesSection = page.getByTestId('option-entry-causes')
    this.workAreaSection = page.getByTestId('option-entry-work')
    this.addInterestsField = this.interestsSection.getByRole('textbox', {name: 'Search or add'})
    this.addInterestsButton = this.interestsSection.getByRole('button', {name: 'Add'})
    this.addCausesField = this.causesSection.getByRole('textbox', {name: 'Search or add'})
    this.addCausesButton = this.causesSection.getByRole('button', {name: 'Add'})
    this.universityField = page.getByTestId('university')
    this.jobTitleField = page.getByTestId('job-title')
    this.companyField = page.getByTestId('company')
    this.universityCheckbox = page.getByRole('checkbox', {name: 'University'})
    this.addWorkAreaField = this.workAreaSection.getByRole('textbox', {name: 'Search or add'})
    this.addWorkAreaButton = this.workAreaSection.getByRole('button', {name: 'Add'})
    this.politicalBeliefDetailsField = page.getByTestId('political-belief-details')
    this.religiousBeliefsDetailsField = page.getByTestId('religious-belief-details')
    // Each trait's slider is found from its own value label (`Big5Slider` in
    // optional-profile-form.tsx: the label's row and the slider share one block), not by its place
    // among the sliders of the page: setting a trait adds the sliders of its two aspects below it,
    // which moved every later trait.
    const big5Slider = (trait: string) =>
      page.getByTestId(`${trait}-value`).locator('xpath=../..').getByRole('slider')
    this.opennessPersonalitySlider = big5Slider('openness')
    this.opennessPersonalityValue = page.getByTestId('openness-value')
    this.conscientiousnessPersonalitySlider = big5Slider('conscientiousness')
    this.conscientiousnessPersonalityValue = page.getByTestId('conscientiousness-value')
    this.extraversionPersonalitySlider = big5Slider('extraversion')
    this.extraversionPersonalityValue = page.getByTestId('extraversion-value')
    this.agreeablenessPersonalitySlider = big5Slider('agreeableness')
    this.agreeablenessPersonalityValue = page.getByTestId('agreeableness-value')
    this.neuroticismPersonalitySlider = big5Slider('neuroticism')
    this.neuroticismPersonalityValue = page.getByTestId('neuroticism-value')
    this.smokerField = page.getByText('Yes', {exact: true})
    this.nonSmokerField = page.getByText('No', {exact: true})
    this.alcoholConsumedPerMonthField = page.getByTestId('alcohol-consumed-per-month')
    this.socialPlatformSelectionField = page.getByRole('button', {name: 'Website'})
    this.socialPlatformSearchField = page.getByRole('textbox', {name: 'Search...'})
    this.addSocialPlatformField = page.getByRole('textbox', {name: 'URL'})
    // By test id: it was the fourth button containing "Add" on the page, which broke whenever the form
    // gained or lost another one.
    this.addSocialPlatformButton = page.getByTestId('social-link-add')
    this.photoUploadButton = page.getByTestId('profile-upload-photo')
    // Exact: the AI mark is a button too, and its label holds the word "saved".
    this.saveButton = page.getByRole('button', {name: 'Save', exact: true})
  }

  get nextButtonLocator(): Locator {
    return this.nextButton
  }

  async fillUsername(username: string) {
    await expect(this.usernameField).toBeVisible()
    await this.usernameField.fill(username)
  }

  async fillDisplayName(displayName: string) {
    await expect(this.displayNameField).toBeVisible()
    await this.displayNameField.fill(displayName)
  }

  async fillBio(bio: string | undefined) {
    if (!bio) return
    await expect(this.bioField).toBeVisible()
    await this.bioField.fill(bio)
  }

  async fillLocation(location: string | undefined) {
    if (!location) return
    await expect(this.locationField).toBeVisible()
    await this.locationField.fill(location)
  }

  async chooseGender(gender: GenderTuple | undefined) {
    if (!gender) return
    await expect(this.page.locator(`:text-is("${gender[0]}")`)).toBeVisible()
    await this.page.locator(`:text-is("${gender[0]}")`).click()
    await expect(this.page.locator(`:text-is("${gender[0]}")`)).toBeChecked()
  }

  /**
   * The form asks for a year of birth rather than an age, so that a profile does not go stale a year
   * after it is filled in — and never for a full date of birth. The fixtures still describe people
   * by age, so translate with the same rule the app uses, which keeps the assertions downstream
   * comparing the saved `age` with the fixture's age exact whatever time of year the suite runs.
   */
  async fillAge(age: string | undefined) {
    if (!age) return
    await expect(this.ageField).toBeVisible()
    await this.ageField.fill(String(birthYearFromStatedAge(Number(age))))
  }

  async fillHeight(height: {feet?: string; inches?: string; centimeters?: string}) {
    const {feet, inches, centimeters} = height

    if ((!feet || !inches) && !centimeters) return

    if (centimeters) {
      await expect(this.centimetersHeightField).toBeVisible()
      await this.centimetersHeightField.fill(centimeters)
    } else if (feet && inches) {
      await expect(this.feetHeightField).toBeVisible()
      await expect(this.inchesHeightField).toBeVisible()
      await this.feetHeightField.fill(feet)
      await this.inchesHeightField.fill(inches)
    }
  }

  async fillHeightFeetInches(feet: string | undefined, inches: string | undefined) {
    if (!feet || !inches) return
    await expect(this.feetHeightField).toBeVisible()
    await expect(this.inchesHeightField).toBeVisible()
    await this.feetHeightField.fill(feet)
    await this.inchesHeightField.fill(inches)
  }

  async fillHeightCentimeters(centimeters: string | undefined) {
    if (!centimeters) return
    await expect(this.centimetersHeightField).toBeVisible()
    await this.centimetersHeightField.fill(centimeters)
  }

  async fillEthnicity(ethnicity: EthnicityTuple | undefined) {
    if (!ethnicity) return
    if (ethnicity[0] === 'Other') {
      await expect(
        this.page
          .locator('label')
          .filter({hasText: `${ethnicity[0]}`})
          .first(),
      ).toBeVisible()
      await this.page
        .locator('label')
        .filter({hasText: `${ethnicity[0]}`})
        .first()
        .click()
      await expect(
        this.page
          .locator('label')
          .filter({hasText: `${ethnicity[0]}`})
          .first(),
      ).toBeChecked()
    } else {
      await expect(this.page.getByText(`${ethnicity[0]}`, {exact: true})).toBeVisible()
      await this.page.getByText(`${ethnicity[0]}`, {exact: true}).click()
      await expect(this.page.getByText(`${ethnicity[0]}`, {exact: true})).toBeChecked()
    }
  }

  async fillInterestedInConnectingWith(interestedIn: InterestedInGenderTuple | undefined) {
    if (!interestedIn) return
    if (interestedIn[0] === 'Men') {
      await expect(this.interestedInMenCheckbox).toBeVisible()
      await clickCheckbox(this.interestedInMenCheckbox)
      await expect(this.interestedInMenCheckbox).toBeChecked()
    } else if (interestedIn[0] === 'Women') {
      await expect(this.interestedInWomenCheckbox).toBeVisible()
      await clickCheckbox(this.interestedInWomenCheckbox)
      await expect(this.interestedInWomenCheckbox).toBeChecked()
    } else {
      await expect(this.interestedInOtherCheckbox).toBeVisible()
      await clickCheckbox(this.interestedInOtherCheckbox)
      await expect(this.interestedInOtherCheckbox).toBeChecked()
    }
  }

  async fillAgeRangeInterest(min: string | undefined, max?: string | undefined) {
    if (!min || !max) return
    await expect(this.minAgeOption).toBeVisible()
    await expect(this.maxAgeOption).toBeVisible()
    // Two typed numbers over a slider (`AgeRangeField`). Typing is the precise way in; leaving the
    // field settles the value.
    await this.minAgeOption.fill(min)
    await this.minAgeOption.blur()
    if (max) {
      await this.maxAgeOption.fill(max)
      await this.maxAgeOption.blur()
    }
  }

  async setConnectionType(type: ConnectionTypeTuple | undefined) {
    if (!type) return
    await expect(optionChip(this.page, type[0])).toBeVisible()
    await optionChip(this.page, type[0]).click()
    await expect(optionChipInput(this.page, type[0])).toBeChecked()
  }

  async setRelationshipStatus(status: RelationshipStatusTuple | undefined) {
    if (!status) return
    await expect(optionChip(this.page, status[0])).toBeVisible()
    await optionChip(this.page, status[0]).click()
    await expect(optionChipInput(this.page, status[0])).toBeChecked()
  }

  async setRelationshipStyle(style: RelationshipStyleTuple | undefined) {
    if (!style) return
    await expect(optionChip(this.page, style[0])).toBeVisible()
    await optionChip(this.page, style[0]).click()
    await expect(optionChipInput(this.page, style[0])).toBeChecked()
  }

  async fillCurrentNumberOfChildren(numberOfKids: string | undefined) {
    if (!numberOfKids) return
    await expect(this.currentNumberOfKidsField).toBeVisible()
    // A row of pills (None, 1, 2, 3, 4+), not a number box.
    const label = numberOfKids === '0' ? 'None' : Number(numberOfKids) >= 4 ? '4+' : numberOfKids
    await this.currentNumberOfKidsField.getByText(label, {exact: true}).click()
  }

  async setWantChildrenExpectation(expectation: ChildrenExpectation | undefined) {
    if (!expectation) return
    const [label, value] = expectation
    if (label === 'Strongly against') {
      await expect(this.stronglyDisagreeOnWantingKids).toBeVisible()
      await this.stronglyDisagreeOnWantingKids.click()
      await expect(this.stronglyDisagreeOnWantingKids).toBeChecked()
    } else if (label === 'Against') {
      await expect(this.disagreeOnWantingKids).toBeVisible()
      await this.disagreeOnWantingKids.click()
      await expect(this.disagreeOnWantingKids).toBeChecked()
    } else if (label === 'Neutral') {
      await expect(this.neutralOnWantingKids).toBeVisible()
      await this.neutralOnWantingKids.click()
      await expect(this.neutralOnWantingKids).toBeChecked()
    } else if (label === 'For') {
      await expect(this.agreeOnWantingKids).toBeVisible()
      await this.agreeOnWantingKids.click()
      await expect(this.agreeOnWantingKids).toBeChecked()
    } else {
      await expect(this.stronglyAgreeOnWantingKids).toBeVisible()
      await this.stronglyAgreeOnWantingKids.click()
      await expect(this.stronglyAgreeOnWantingKids).toBeChecked()
    }
  }

  /**
   * Picks an option in one `AddOptionEntry` section, adding it only if it does not already exist.
   *
   * Always types into the field first. The picker's default view is the most-used options rather
   * than the whole table, so an option that exists but is uncommon is simply not on screen until it
   * is searched for — checking for the chip before typing would send every such option down the
   * "create" path.
   *
   * `Add` then goes through /check-option-name, which may answer with a "did you mean" panel instead
   * of adding anything. That is the point of the feature, so the helper answers it explicitly: the
   * fixtures name the option they want, so "add it anyway" is the correct response.
   */
  private async pickOrAddOption(
    section: Locator,
    field: Locator,
    addButton: Locator,
    name: string,
  ) {
    await expect(field).toBeVisible()
    await field.fill(name)
    // Debounced remote search, plus the round trip.
    await this.page.waitForTimeout(700)

    const checkbox = optionChipInput(section, name)
    if ((await checkbox.count()) > 0) {
      await clickCheckbox(checkbox)
      await field.fill('')
    } else {
      await expect(addButton).toBeVisible()
      await addButton.click()
      const addAnyway = section.getByRole('button', {name: new RegExp('add "' + name + '"', 'i')})
      if (await addAnyway.isVisible().catch(() => false)) await addAnyway.click()
    }

    await expect(checkbox).toBeVisible()
    await expect(checkbox).toBeChecked()
  }

  async setInterests(interest: (Interests | string)[] | undefined) {
    if (!interest || interest.length === 0) return

    for (const name of interest) {
      await this.pickOrAddOption(
        this.interestsSection,
        this.addInterestsField,
        this.addInterestsButton,
        name,
      )
    }
  }

  async setCauses(cause: (Causes | string)[] | undefined) {
    if (!cause || cause?.length === 0) return

    for (const name of cause) {
      await this.pickOrAddOption(
        this.causesSection,
        this.addCausesField,
        this.addCausesButton,
        name,
      )
    }
  }

  async setHighestEducationLevel(education: EducationTuple | undefined) {
    if (!education) return
    await expect(this.page.getByText(`${education[0]}`, {exact: true})).toBeVisible()
    await this.page.getByText(`${education[0]}`, {exact: true}).click()
    await expect(this.page.getByText(`${education[0]}`, {exact: true})).toBeChecked()
  }

  async fillUniversity(university: string | undefined) {
    if (!university) return
    await expect(this.universityField).toBeVisible()
    await this.universityField.fill(university)
  }

  async fillJobTitle(jobTitle: string | undefined) {
    if (!jobTitle) return
    await expect(this.jobTitleField).toBeVisible()
    await this.jobTitleField.fill(jobTitle)
  }

  async fillCompany(company: string | undefined) {
    if (!company) return
    await expect(this.companyField).toBeVisible()
    await this.companyField.fill(company)
  }

  async setWorkArea(workArea: string[] | undefined) {
    if (!workArea || workArea?.length === 0) return

    for (const name of workArea) {
      await this.pickOrAddOption(
        this.workAreaSection,
        this.addWorkAreaField,
        this.addWorkAreaButton,
        name,
      )
    }
  }

  async setPoliticalBeliefs(
    politicalBeliefs?: PoliticalTuple | undefined,
    details?: string | undefined,
  ) {
    if (politicalBeliefs) {
      await expect(this.page.getByRole('checkbox', {name: `${politicalBeliefs[0]}`})).toBeVisible()
      await clickCheckbox(this.page.getByRole('checkbox', {name: `${politicalBeliefs[0]}`}))
      await expect(this.page.getByRole('checkbox', {name: `${politicalBeliefs[0]}`})).toBeChecked()
    }

    if (details) {
      await expect(this.politicalBeliefDetailsField).toBeVisible()
      await this.politicalBeliefDetailsField.fill(details)
    }
  }

  async setReligiousBeliefs(
    religiousBeliefs?: ReligionTuple | undefined,
    details?: string | undefined,
  ) {
    if (!religiousBeliefs) return
    if (religiousBeliefs[0] === 'Other') {
      await expect(
        this.page
          .locator('label')
          .filter({hasText: `${religiousBeliefs[0]}`})
          .nth(3),
      ).toBeVisible()
      await this.page
        .locator('label')
        .filter({hasText: `${religiousBeliefs[0]}`})
        .nth(3)
        .click()
      await expect(
        this.page
          .locator('label')
          .filter({hasText: `${religiousBeliefs[0]}`})
          .nth(3),
      ).toBeChecked()
    } else {
      await expect(this.page.getByRole('checkbox', {name: `${religiousBeliefs[0]}`})).toBeVisible()
      await clickCheckbox(this.page.getByRole('checkbox', {name: `${religiousBeliefs[0]}`}))
      await expect(this.page.getByRole('checkbox', {name: `${religiousBeliefs[0]}`})).toBeChecked()
    }

    if (details) {
      await expect(this.religiousBeliefsDetailsField).toBeVisible()
      await this.religiousBeliefsDetailsField.fill(details)
    }
  }

  async setPersonalityType(personalityType: PersonalityKey | undefined) {
    await expect(this.page.getByText(`${personalityType}`, {exact: true})).toBeVisible()
    await this.page.getByText(`${personalityType}`, {exact: true}).click()
    await expect(this.page.getByText(`${personalityType}`, {exact: true})).toBeChecked()
  }

  /**
   * Walk a Big Five slider to `value` with arrow keys.
   *
   * The value label reads "–", not a number, until the trait has been touched — the form
   * deliberately distinguishes "unset" from 50 (see `Big5Slider` in optional-profile-form.tsx).
   * Clicking the thumb doesn't clear that: Radix only emits onValueChange when the value actually
   * changes, and the thumb already sits at the default. So nudge it with a key press first,
   * otherwise `parseInt('–')` is NaN, every comparison below is false, and the trait is silently
   * left unset — which then shows up much later as a missing Big Five section on the profile.
   */
  private async setBig5Value(slider: Locator, valueLabel: Locator, value: number | undefined) {
    if (!value) return
    await expect(slider).toBeVisible()
    await expect(valueLabel).toBeVisible()
    await slider.click()

    const readValue = async () => parseInt((await valueLabel.textContent()) ?? '')
    if (isNaN(await readValue())) {
      await slider.press('ArrowRight')
      // The label follows the key press a render later: read at once, it could still be "–".
      await expect(valueLabel).toHaveText(/\d/)
    }

    const MAX_ITERATIONS = 200
    for (let i = 0; ; i++) {
      if (i > MAX_ITERATIONS) {
        throw new Error(`Big Five slider did not reach ${value} within ${MAX_ITERATIONS} presses`)
      }
      const actual = await readValue()
      if (isNaN(actual)) throw new Error('Big Five slider has no numeric value')
      if (actual === value) return
      await slider.press(actual < value ? 'ArrowRight' : 'ArrowLeft')
      // Wait for the label to move before reading it again, or the same value is read twice and
      // the slider goes one step too far.
      await expect.poll(readValue).not.toBe(actual)
    }
  }

  async setOpennessPersonalityValue(value: number | undefined) {
    await this.setBig5Value(this.opennessPersonalitySlider, this.opennessPersonalityValue, value)
  }

  async setConscientiousnessPersonalityValue(value: number | undefined) {
    await this.setBig5Value(
      this.conscientiousnessPersonalitySlider,
      this.conscientiousnessPersonalityValue,
      value,
    )
  }

  async setExtraversionPersonalityValue(value: number | undefined) {
    await this.setBig5Value(
      this.extraversionPersonalitySlider,
      this.extraversionPersonalityValue,
      value,
    )
  }

  async setAgreeablenessPersonalityValue(value: number | undefined) {
    await this.setBig5Value(
      this.agreeablenessPersonalitySlider,
      this.agreeablenessPersonalityValue,
      value,
    )
  }

  async setNeuroticismPersonalityValue(value: number | undefined) {
    await this.setBig5Value(
      this.neuroticismPersonalitySlider,
      this.neuroticismPersonalityValue,
      value,
    )
  }

  async setDietType(dietType: DietTuple | undefined) {
    if (!dietType) return
    if (dietType[0] === 'Other') {
      await expect(this.page.locator('label').filter({hasText: 'Other'}).nth(4)).toBeVisible()
      await this.page.locator('label').filter({hasText: 'Other'}).nth(4).click()
      await expect(this.page.locator('label').filter({hasText: 'Other'}).nth(4)).toBeChecked()
    } else {
      await expect(this.page.getByRole('checkbox', {name: `${dietType[0]}`})).toBeVisible()
      await clickCheckbox(this.page.getByRole('checkbox', {name: `${dietType[0]}`}))
      await expect(this.page.getByRole('checkbox', {name: `${dietType[0]}`})).toBeChecked()
    }
  }

  async setIsSmoker(bool: boolean | undefined) {
    if (bool) {
      await expect(this.smokerField).toBeVisible()
      await this.smokerField.click()
      await expect(this.smokerField).toBeChecked()
    } else {
      await expect(this.nonSmokerField).toBeVisible()
      await this.nonSmokerField.click()
      await expect(this.nonSmokerField).toBeChecked()
    }
  }

  async fillAlcoholPerMonth(amount: string | undefined) {
    if (!amount) return
    await expect(this.alcoholConsumedPerMonthField).toBeVisible()
    // Five pills (Never, Once a month, Once a week, ...), each standing for a monthly count.
    const label = drinksFrequency(Number(amount))!.label
    await this.alcoholConsumedPerMonthField.getByText(label, {exact: true}).click()
  }

  async setLanguages(language: LanguageTuple[] | undefined) {
    if (!language || language.length === 0) return
    await clickCheckbox(this.page.getByRole('checkbox', {name: `English`}))
    for (let i = 0; i < language.length; i++) {
      await expect(this.page.getByRole('checkbox', {name: `${language[i][0]}`})).toBeVisible()
      await clickCheckbox(this.page.getByRole('checkbox', {name: `${language[i][0]}`}))
      await expect(this.page.getByRole('checkbox', {name: `${language[i][0]}`})).toBeChecked()
    }
  }

  async addSocialMediaPlatform(
    socialMedia: {platform: Platforms; urlOrUsername: string}[] | undefined,
  ) {
    if (!socialMedia) return
    for (let i = 0; i < socialMedia.length; i++) {
      await expect(this.socialPlatformSelectionField).toBeVisible()
      await this.socialPlatformSelectionField.click()
      await expect(this.socialPlatformSearchField).toBeVisible()
      await this.socialPlatformSearchField.fill(socialMedia[i].platform)
      await expect(this.page.getByText(`${socialMedia[i].platform}`, {exact: true})).toBeVisible()
      await this.page.getByText(`${socialMedia[i].platform}`, {exact: true}).click()
      await this.addSocialPlatformField.fill(socialMedia[i].urlOrUsername)
      await this.addSocialPlatformButton.click()
      await expect(this.page.getByText(`${socialMedia[i].platform}`, {exact: true})).toBeVisible()
      await expect(
        this.page.locator(`input[value='${socialMedia[i].urlOrUsername}']`),
      ).toBeVisible()
    }
  }

  /**
   * The button under one of the signup steps that sit between the name and the rest of the form
   * (who can see it, auto-fill, basics, photos, profile card, who they are looking for). It reads
   * "Skip" over an empty step and "Next" over a filled one, hence the test id.
   */
  async clickStepNextButton() {
    const button = this.page.getByTestId('signup-step-next')
    await expect(button).toBeVisible()
    await button.click()
  }

  /** Go through `count` of those steps without filling anything in. All six by default. */
  async skipProfileSteps(count = 6) {
    for (let i = 0; i < count; i++) await this.clickStepNextButton()
    if (count === 6) await expect(this.page.getByTestId('signup-step-next')).toBeHidden()
  }

  /** The button that ends signup, at the bottom of the last step. */
  async clickCreateProfileButton() {
    const button = this.page.getByRole('button', {name: 'Create profile', exact: true})
    await expect(button).toBeVisible()
    await button.click()
  }

  async clickNextButton() {
    await expect(this.nextButton).toBeVisible()
    await this.nextButton.click()
  }

  async uploadProfilePhoto() {
    await expect(this.photoUploadButton).toBeVisible()
    await this.photoUploadButton.click()
  }

  async saveProfileChanges() {
    await expect(this.saveButton).toBeVisible()
    await this.saveButton.click()
  }

  async fillHeadline(headline: string | undefined) {
    if (!headline) return
    await expect(this.headlineField).toBeVisible()
    await this.headlineField.fill(headline)
  }

  async fillKeywords(keywords: string | undefined) {
    if (!keywords) return
    await expect(this.keywordsField).toBeVisible()
    await this.keywordsField.fill(keywords)
  }

  async verifyDisplayNameError() {
    await expect(this.displayNameError).toBeVisible()
  }

  async verifyUsernameError() {
    await expect(this.usernameError).toBeVisible()
  }
}
