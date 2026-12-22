import {Profile} from 'common/profiles/profile'
import {
  IMPACT_GIVING_CHOICES,
  type ImpactPath,
  type RuleSpaceSlug,
  shownCovidPrecautions,
  type SpaceSlug,
  VEGAN_ACTIVISM_CHOICES,
  VEGAN_SCOPE_CHOICES,
  yearsSince,
} from 'common/spaces'
import {invert} from 'lodash'
import {DOT_SEPARATOR} from 'web/lib/util/dot-separator'

/**
 * The words for spaces and their profile fields, as pure functions of a translator: used by
 * components, and by the profile's detail rows and exports, which are not components.
 */
type T = (key: string, fallback: string, params?: Record<string, any>) => string

/** "Vegan space", "Impact space": how a space is named in the navigation, on a profile, in settings. */
export const spaceName = (space: SpaceSlug, t: T) =>
  space === 'vegan'
    ? t('spaces.vegan.name', 'Vegan space')
    : space === 'covid-conscious'
      ? t('spaces.covid-conscious.name', 'Covid-conscious space')
      : t('spaces.impact.name', 'Impact space')

/**
 * A space in the bottom bar of a phone, where the item is a fifth of the screen wide and "Vegan
 * space" took two lines beside four items of one: "Vegans", the people the item leads to, as
 * "People" names the general directory. The Impact space has no such word and keeps its name.
 */
export const spaceBarName = (space: SpaceSlug, t: T) =>
  space === 'vegan'
    ? t('spaces.vegan.bar_name', 'Vegans')
    : space === 'covid-conscious'
      ? // The initials, for the same width: "Covid-conscious space" took two lines, and so did
        // "Covid-conscious", which breaks at its hyphen.
        t('spaces.covid-conscious.bar_name', 'CC space')
      : spaceName(space, t)

/** With the article, for a sentence: "the Vegan space". */
export const theSpaceName = (space: SpaceSlug, t: T) =>
  space === 'vegan'
    ? t('spaces.vegan.the_name', 'the Vegan space')
    : space === 'covid-conscious'
      ? t('spaces.covid-conscious.the_name', 'the Covid-conscious space')
      : t('spaces.impact.the_name', 'the Impact space')

/**
 * A path as a member reads it of someone else: one word, for a card or a label.
 *
 * The time path is "Volunteering", not "Time" (2026-12-03): alone on a card, "Time" said nothing to
 * a reader who did not already know the four paths. The member still picks it as "Through my time".
 */
export const pathLabel = (path: ImpactPath, t: T) =>
  path === 'work'
    ? t('spaces.path.work.label', 'Work')
    : path === 'giving'
      ? t('spaces.path.giving.label', 'Giving')
      : path === 'time'
        ? t('spaces.path.time.label', 'Volunteering')
        : t('spaces.path.preparing.label', 'Preparing')

/**
 * What a path means, in a sentence that holds for the member picking it and for a reader of someone
 * else's card. Three of the four are the help under the tick box; the giving one says "I" there, so
 * a card has its own.
 */
export const pathAbout = (path: ImpactPath, t: T, of: 'me' | 'them' = 'them') =>
  path === 'work'
    ? t('spaces.path.work.help', 'A job or career chosen for what it does for others.')
    : path === 'giving'
      ? of === 'me'
        ? t('spaces.path.giving.help', 'A standing commitment to give a share of what I earn.')
        : t('spaces.path.giving.about', 'A standing commitment to give a share of what they earn.')
      : path === 'time'
        ? t(
            'spaces.path.time.help',
            'Regular unpaid work: volunteering, organising, running a project.',
          )
        : t(
            'spaces.path.preparing.help',
            'Studying, changing career or learning how to help, and not there yet.',
          )

const ACTIVISM_LABELS = invert(VEGAN_ACTIVISM_CHOICES)
const SCOPE_LABELS = invert(VEGAN_SCOPE_CHOICES)
const GIVING_LABELS = invert(IMPACT_GIVING_CHOICES)

/**
 * A reason as the end of "For ...": "the animals", "my health". Only for `veganReasonsSentence`; the
 * form's tick boxes and the search filter keep "For the animals" (`spaces.vegan.reason.*`).
 */
const REASON_FRAGMENTS: Record<string, string> = {
  animals: 'the animals',
  environment: 'the environment',
  health: 'my health',
  religion_culture: 'religion or culture',
}
export const veganReasonFragment = (value: string, t: T) =>
  t(`spaces.vegan.reason_fragment.${value}`, REASON_FRAGMENTS[value] ?? value)

/**
 * The locale `Intl.ListFormat` is asked for. Every English variant gets en-US, the one with the serial
 * comma ("the animals, the environment, and my health"): en-GB leaves it out, and the comma is the
 * house style whatever the reader's region.
 */
const listLocale = (locale: string) => (/^en\b/i.test(locale) ? 'en-US' : locale)

/** "a, b, and c" in the reader's language, or ", "-joined where `Intl.ListFormat` is missing. */
export const conjunctionList = (items: string[], locale: string) => {
  if (typeof Intl === 'undefined' || !('ListFormat' in Intl)) return items.join(', ')
  return new Intl.ListFormat(listLocale(locale), {style: 'long', type: 'conjunction'}).format(items)
}

/**
 * Why someone is vegan, as one sentence (2026-12-05): "For the animals", "For the animals and my
 * health", "For the animals, the environment, and my health". It was a run of labels that each began
 * with "For" ("For the animals, For the environment"). One template per language ("For {reasons}") and
 * one fragment per reason, joined by the reader's language's list rule. Undefined with no reasons.
 * Read on the profile, in the export and on a card in the Vegan space.
 */
export const veganReasonsSentence = (
  reasons: readonly string[] | null | undefined,
  t: T,
  locale: string,
) => {
  if (!reasons?.length) return undefined
  const fragments = reasons.map((r) => veganReasonFragment(r, t))
  return t('spaces.vegan.reasons_sentence', 'For {reasons}', {
    reasons: conjunctionList(fragments, locale),
  })
}

export const veganActivismLabel = (value: string, t: T) =>
  t(`spaces.vegan.activism.${value}`, ACTIVISM_LABELS[value] ?? value)

/**
 * How far it goes, as a reader reads it on someone's profile: one word per item, under "Applies to"
 * (2026-12-05). The form keeps the long labels, which say what is meant to the member ticking them.
 */
const SCOPE_SHORT_LABELS: Record<string, string> = {
  food: 'Food',
  clothing: 'Clothing',
  cosmetics: 'Cosmetics',
  entertainment: 'Entertainment',
}
export const veganScopeShortLabel = (value: string, t: T) =>
  t(`spaces.vegan.scope_short.${value}`, SCOPE_SHORT_LABELS[value] ?? SCOPE_LABELS[value] ?? value)

/**
 * The giving answer on the member's profile, under "Giving" in the Impact section: first person, like
 * the section, and whole on its own in all three cases (2026-12-05). The form's options stay "5 to
 * 10%" and "More than 10%", which read as answers under the form's question.
 */
const GIVING_LINE_LABELS: Record<string, string> = {
  under_5: 'Less than 5% of my income',
  '5_to_10': '5 to 10% of my income',
  over_10: 'More than 10% of my income',
}
export const impactGivingLineLabel = (value: string, t: T) =>
  t(
    `spaces.impact.giving_line.${value}`,
    GIVING_LINE_LABELS[value] ?? GIVING_LABELS[value] ?? value,
  )

/** "Vegan for 6 years"; "Vegan since this year" in the first one. */
export const veganForText = (since: number | null | undefined, t: T) => {
  const years = yearsSince(since)
  if (years === undefined) return undefined
  if (years === 0) return t('spaces.vegan.since_this_year', 'Vegan since this year')
  return years === 1
    ? t('spaces.vegan.for_one_year', 'Vegan for 1 year')
    : t('spaces.vegan.for_years', 'Vegan for {n} years', {n: years})
}

/**
 * "for 6 years": the duration without the word vegan, for the Diet row of a member whose diet is only
 * vegan. "Vegan" is the value right above it, and "Vegan" / "Vegan for 6 years" read as a stutter.
 */
export const veganForShortText = (since: number | null | undefined, t: T) => {
  const years = yearsSince(since)
  if (years === undefined) return undefined
  if (years === 0) return t('spaces.vegan.since_this_year_short', 'since this year')
  return years === 1
    ? t('spaces.vegan.for_one_year_short', 'for 1 year')
    : t('spaces.vegan.for_years_short', 'for {n} years', {n: years})
}

export const impactForText = (since: number | null | undefined, t: T) => {
  const years = yearsSince(since)
  if (years === undefined) return undefined
  if (years === 0) return t('spaces.impact.since_this_year', 'since this year')
  return years === 1
    ? t('spaces.impact.for_one_year', 'for 1 year')
    : t('spaces.impact.for_years', 'for {n} years', {n: years})
}

/**
 * A precaution in a few words, for the "Precautions" line of the profile's covid-conscious section
 * and of a card in the space: "Masks indoors". The form asks them as two lead-ins and their endings
 * (`COVID_MASK_INDOORS_CHOICES`, `COVID_ALSO_CHOICES`), which do not stand alone in a line of several.
 *
 * The ones about masks name the place and not the mask, as the form does since 2026-12-11; the
 * first two were "Respirator indoors" and "Masks in crowds". "Masks indoors" with nothing after it
 * is the wide answer, in all public places.
 */
const PRECAUTION_SHORT_LABELS: Record<string, string> = {
  respirator_indoors: 'Masks indoors',
  mask_crowded: 'Masks indoors in some places',
  mask_outdoor_crowds: 'Masks in outdoor crowds',
  no_indoor_dining: 'No indoor dining',
  clean_air: 'Clean air at home',
}
export const covidPrecautionShortLabel = (value: string, t: T) =>
  t(`spaces.covid-conscious.precaution_short.${value}`, PRECAUTION_SHORT_LABELS[value] ?? value)

/**
 * The ticked precautions as short labels, in the form's order whatever order they were ticked in,
 * with one answer about masks indoors at most (`shownCovidPrecautions`).
 */
export const covidPrecautionShortLabels = (values: readonly string[] | null | undefined, t: T) =>
  shownCovidPrecautions(values).map((value) => covidPrecautionShortLabel(value, t))

/**
 * "Open to COVID precautions" in a few words, where the context already says COVID. Beside
 * "Covid-conscious" it is "Open to more precautions" (`more`): that member takes some already.
 */
export const covidOpenShortLabel = (t: T, more = false) =>
  more
    ? t('profile.covid_open_more_short', 'Open to more precautions')
    : t('profile.covid_open_short', 'Open to precautions')

/**
 * What a card leads with inside a space, above the bio excerpt (docs/spaces.md §8.1): a short line
 * of facts, and the member's own words about it. Either may be missing. The card shows the words
 * only when the member has no bio to show; with a bio, the bio stays (2026-12-06).
 *
 * The Impact paths come as a list beside the facts, not inside them (2026-12-03): the card draws
 * each with its icon. As one line of text ("Work", "Work, time") above the bio, it read as the
 * bio's heading.
 */
export const spaceCardText = (
  profile: Profile,
  space: SpaceSlug,
  t: T,
  locale: string,
): {paths: ImpactPath[]; facts: string; words: string | undefined} => {
  if (space === 'vegan') {
    // "Vegan for 6 years · For the animals and religion or culture" (2026-12-05). The reasons were
    // comma-joined labels beside the years: "Vegan for 6 years, For the animals, Religion or culture".
    const facts = [
      veganForText(profile.vegan_since, t),
      veganReasonsSentence(profile.vegan_reasons, t, locale),
    ].filter(Boolean)
    return {
      paths: [],
      facts: facts.join(DOT_SEPARATOR),
      words: profile.diet_details?.trim() || undefined,
    }
  }
  if (space === 'covid-conscious') {
    // The precautions, in the few words of the profile's section: "Masks indoors · No indoor
    // dining" (docs/covid-conscious-space.md §6). Someone who ticked "Open to COVID precautions"
    // and not "Covid-conscious" is not in the space; they are listed here when the searcher asked
    // for them too (§5.1), with none to list, and the card says which of the two they are: in
    // this directory that is the first thing its reader wants to know.
    const openOnly = !!profile.covid_open && !profile.covid_conscious
    return {
      paths: [],
      facts: openOnly
        ? covidOpenShortLabel(t)
        : covidPrecautionShortLabels(profile.covid_precautions, t).join(DOT_SEPARATOR),
      words: profile.covid_details?.trim() || undefined,
    }
  }
  const membership = profile.spaces?.find((s) => s.space === 'impact')
  // One line in sentence case: "Giving, preparing, for 4 years".
  // const paths = (membership?.paths ?? [])
  //   .map((p, i) => (i === 0 ? pathLabel(p, t) : pathLabel(p, t).toLocaleLowerCase()))
  //   .join(', ')
  // const facts = [paths, impactForText(profile.impact_since, t)].filter(Boolean)
  return {
    paths: membership?.paths ?? [],
    facts: impactForText(profile.impact_since, t) ?? '',
    words: profile.impact_details?.trim() || undefined,
  }
}

/**
 * What the app says about a space a member enters by an answer of their profile (`RULE_SPACE_SLUGS`:
 * vegan in the diet, the Covid-conscious tick): the offer to join at the moment of the answer, the
 * warning before an answer that leaves it, and the rule as one sentence. One place for both spaces,
 * read by the profile form, the space's page, its directory header and `/spaces`.
 */
export const ruleSpaceCopy = (space: RuleSpaceSlug, t: T) =>
  space === 'vegan'
    ? {
        prompt: t('spaces.vegan.prompt', 'Compass has a space reserved for vegans. Join it?'),
        signupPrompt: t('spaces.vegan.signup_prompt', 'Compass has a space reserved for vegans.'),
        keepsOpen: t(
          'spaces.vegan.join_keeps_open',
          'Non-vegans can still find you. You can change that in your settings.',
        ),
        joinButton: t('spaces.vegan.join_button', 'Join the Vegan space'),
        signupJoin: t(
          'spaces.vegan.signup_join',
          'Join the Vegan space when my profile is created',
        ),
        saveJoin: t('spaces.vegan.save_join', 'Join the Vegan space'),
        joined: t('spaces.vegan.joined', "You're in the Vegan space."),
        saveFirst: t(
          'spaces.vegan.save_first',
          'Save your profile first, then join the Vegan space.',
        ),
        leaveWarning: t(
          'spaces.vegan.leave_warning',
          'If you save this, you will leave the Vegan space.',
        ),
        notOpen: t('spaces.vegan.not_open', 'Not open to you yet.'),
        rule: t('spaces.vegan.rule', 'The rule: your profile says you are vegan.'),
        accessRule: t('spaces.vegan.access_rule', 'Access rule: your profile says you are vegan.'),
      }
    : {
        prompt: t(
          'spaces.covid-conscious.prompt',
          'Compass has a space reserved for covid-conscious people. Join it?',
        ),
        signupPrompt: t(
          'spaces.covid-conscious.signup_prompt',
          'Compass has a space reserved for covid-conscious people.',
        ),
        keepsOpen: t(
          'spaces.covid-conscious.join_keeps_open',
          'Everyone else can still find you. You can change that in your settings.',
        ),
        joinButton: t('spaces.covid-conscious.join_button', 'Join the Covid-conscious space'),
        signupJoin: t(
          'spaces.covid-conscious.signup_join',
          'Join the Covid-conscious space when my profile is created',
        ),
        saveJoin: t('spaces.covid-conscious.save_join', 'Join the Covid-conscious space'),
        joined: t('spaces.covid-conscious.joined', "You're in the Covid-conscious space."),
        saveFirst: t(
          'spaces.covid-conscious.save_first',
          'Save your profile first, then join the Covid-conscious space.',
        ),
        leaveWarning: t(
          'spaces.covid-conscious.leave_warning',
          'If you save this, you will leave the Covid-conscious space.',
        ),
        notOpen: t('spaces.covid-conscious.not_open', 'Not open to you yet.'),
        rule: t(
          'spaces.covid-conscious.rule',
          'The rule: your profile says you are covid-conscious.',
        ),
        accessRule: t(
          'spaces.covid-conscious.access_rule',
          'Access rule: your profile says you take precautions against COVID and other airborne illness.',
        ),
      }
