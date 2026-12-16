/**
 * Spaces: parts of Compass reserved for people who share one identity (docs/spaces.md). They are
 * defined here, in code: two rows do not need a table, and each one comes with a landing page, copy
 * and an entry rule that a table could not hold anyway.
 *
 * This file is the single source for what a space is and who may be in it. Who can *find* whom is
 * decided on the server (`backend/shared/src/spaces.ts`), from the rule stated in `canReach` below.
 */
import {DAY_MS} from 'common/util/time'

export const SPACE_SLUGS = ['vegan', 'impact', 'covid-conscious'] as const
export type SpaceSlug = (typeof SPACE_SLUGS)[number]

export const isSpaceSlug = (value: unknown): value is SpaceSlug =>
  typeof value === 'string' && (SPACE_SLUGS as readonly string[]).includes(value)

/** How a member came to be in a space (docs/spaces.md §3). */
export const SPACE_SOURCES = ['landing', 'moved', 'invited', 'self'] as const
export type SpaceSource = (typeof SPACE_SOURCES)[number]

/** The four ways of belonging to the Impact space (docs/spaces.md §5.1). */
export const IMPACT_PATHS = ['work', 'giving', 'time', 'preparing'] as const
export type ImpactPath = (typeof IMPACT_PATHS)[number]

export type SpaceDef = {
  slug: SpaceSlug
  /** Its landing page and its directory, at one top-level path (docs/spaces.md §9.1). */
  href: string
  /** English name, the fallback of the `spaces.<slug>.name` translation key. */
  name: string
  /** Whether members can ask for the Verified badge. Nothing proves a diet, so Vegan cannot. */
  verifiable: boolean
  /** Whether joining asks the member to pick paths. */
  hasPaths: boolean
  /**
   * The day the space opened to members, as a UTC date (`YYYY-MM-DD`): the day of the release that
   * brought it (`CHANGELOG.md`). The banner of its directory prints it, and it is what makes the
   * space "very new" for a while (`isNewSpace`).
   */
  openedOn: string
}

export const SPACES: Record<SpaceSlug, SpaceDef> = {
  vegan: {
    slug: 'vegan',
    href: '/vegan',
    name: 'Vegan space',
    verifiable: false,
    hasPaths: false,
    openedOn: '2026-11-30',
  },
  impact: {
    slug: 'impact',
    href: '/impact',
    name: 'Impact space',
    verifiable: true,
    hasPaths: true,
    openedOn: '2026-11-30',
  },
  // docs/covid-conscious-space.md §6: modelled on the Vegan space throughout. Its rule is a tick of
  // the profile, nothing proves a precaution, and it has no paths.
  'covid-conscious': {
    slug: 'covid-conscious',
    href: '/covid-conscious',
    name: 'Covid-conscious space',
    verifiable: false,
    hasPaths: false,
    openedOn: '2026-12-13',
  },
}

export const SPACE_LIST: SpaceDef[] = SPACE_SLUGS.map((slug) => SPACES[slug])

/** Error code of a write refused because the two members cannot reach each other (docs/spaces.md §6). */
export const SPACE_ONLY_CODE = 'SPACE_ONLY'

/**
 * Error code of a new conversation refused because one of its recipients takes first messages only
 * from members verified in a space, and the sender is not one (docs/spaces.md §5.3).
 */
export const VERIFIED_SENDERS_ONLY_CODE = 'VERIFIED_SENDERS_ONLY'

/**
 * Error code of a save that would take a space-only member out of their last space without saying
 * what happens next: the client asks ("show me to everyone" or "pause my profile") and sends again.
 */
export const SPACE_EXIT_CHOICE_CODE = 'SPACE_EXIT_CHOICE_REQUIRED'

/** How long a member removed by a moderator waits before they can join again. */
export const SPACE_REJOIN_BLOCK_MONTHS = 3

/**
 * A count of members is shown only where it flatters: a space that reads as empty breaks its promise
 * on the first visit (docs/spaces.md §2). Below this the pages leave the number out.
 */
export const MIN_SPACE_COUNT_SHOWN = 30

/**
 * A space is "very new" for this many days after it opened (`SpaceDef.openedOn`). The banner of its
 * directory then says so, and that finding few people there is normal, where it later gives how
 * many join every month.
 *
 * 60 days (Martin, 2026-12-16; it was first 30). It cannot be under the 30 days of that figure's
 * window (`MONTHLY_JOINERS_DAYS` in `common/src/stats.ts`): until those have passed, everyone in
 * the space joined inside the window, the existing members placed in it on its first day included,
 * so "joining every month" would only repeat the member count.
 */
export const NEW_SPACE_DAYS = 60

/** Whether `space` opened less than `NEW_SPACE_DAYS` days before `now`. */
export const isNewSpace = (space: SpaceSlug, now: Date) =>
  now.getTime() - new Date(SPACES[space].openedOn).getTime() < NEW_SPACE_DAYS * DAY_MS

/**
 * "38 vegans on Compass only meet other vegans": the line shown in the general directory to an
 * eligible member who has not joined. It gives a count and no names, and is not shown when the count
 * is small enough to point at people.
 */
export const MIN_SPACE_ONLY_COUNT_SHOWN = 5

/**
 * The entry rule of the Vegan space: the diet says vegan and does not say omnivore. Other values
 * beside vegan are fine: some members tick both vegan and vegetarian, and they belong.
 */
export const isVeganDiet = (diet: readonly string[] | null | undefined) =>
  !!diet && diet.includes('vegan') && !diet.includes('omnivore')

/** The profile columns the entry rules read. A query that tests a rule selects these. */
export type SpaceRuleProfile = {
  diet?: readonly string[] | null
  covid_conscious?: boolean | null
}

/**
 * Whether a profile meets the entry rule of a space. The Vegan space reads the diet and the
 * Covid-conscious space its tick (docs/covid-conscious-space.md §6). The Impact space has no rule a
 * profile can be tested against: joining it is a statement the member confirms, so everyone may
 * make it.
 */
export const meetsSpaceRule = (space: SpaceSlug, profile: SpaceRuleProfile | null | undefined) =>
  space === 'vegan'
    ? isVeganDiet(profile?.diet)
    : space === 'covid-conscious'
      ? !!profile?.covid_conscious
      : true

/**
 * The profile field a space's rule reads, as `common/src/profiles/visibility.ts` names it. Being in
 * such a space tells its members what that field says, whatever audience the member gave it
 * (docs/spaces.md §3): its label is shown to them, and its directory lists only those who pass. So
 * nobody is placed there without choosing while they keep the field from members.
 *
 * Also the spaces a member enters by an answer of their profile form, where the form offers the space
 * at the moment of the answer and warns before an answer that leaves it.
 */
export const RULE_SPACE_SLUGS = ['vegan', 'covid-conscious'] as const satisfies readonly SpaceSlug[]
export type RuleSpaceSlug = (typeof RULE_SPACE_SLUGS)[number]
export const SPACE_RULE_FIELD = {
  vegan: 'diet',
  'covid-conscious': 'covid_conscious',
} as const satisfies Record<RuleSpaceSlug, keyof SpaceRuleProfile>
export const isRuleSpace = (space: unknown): space is RuleSpaceSlug =>
  (RULE_SPACE_SLUGS as readonly unknown[]).includes(space)

/**
 * Whether a profile, as its reader receives it, says its member is vegan: the diet shown has vegan
 * ticked, or the member is in the Vegan space, which says so whatever the audience of the diet field
 * (docs/spaces.md §3). The report reason "Is not vegan" is offered on these profiles only (§4): a
 * member who never said they were vegan has made no statement to report.
 */
export const saysVegan = (
  profile:
    | {diet?: readonly string[] | null; spaces?: readonly {space: string}[] | null}
    | null
    | undefined,
) =>
  !!profile &&
  (!!profile.diet?.includes('vegan') || !!profile.spaces?.some((s) => s.space === 'vegan'))

/** Vegan fields of the profile (docs/spaces.md §8.1). Label → stored value, like `common/choices`. */
/**
 * The same for the Covid-conscious space and its report reason, "Is not covid-conscious": the tick
 * as the reader is shown it, or membership of the space (docs/covid-conscious-space.md §6).
 */
export const saysCovidConscious = (
  profile:
    | {covid_conscious?: boolean | null; spaces?: readonly {space: string}[] | null}
    | null
    | undefined,
) =>
  !!profile &&
  (!!profile.covid_conscious || !!profile.spaces?.some((s) => s.space === 'covid-conscious'))

export const VEGAN_REASON_CHOICES = {
  'For the animals': 'animals',
  'For the environment': 'environment',
  'For my health': 'health',
  'Religion or culture': 'religion_culture',
} as const

export const VEGAN_ACTIVISM_CHOICES = {
  'Quietly vegan': 'quiet',
  'Involved in the community': 'community',
  'Full-time advocate': 'advocate',
} as const

export const VEGAN_SCOPE_CHOICES = {
  Food: 'food',
  'Clothing and materials': 'clothing',
  'Cosmetics and products tested on animals': 'cosmetics',
  'Entertainment that uses animals': 'entertainment',
} as const

export const IMPACT_PATH_CHOICES = {
  'Through my work': 'work',
  'Through my giving': 'giving',
  'Through my time': 'time',
  "I'm preparing to": 'preparing',
} as const satisfies Record<string, ImpactPath>

export const IMPACT_GIVING_CHOICES = {
  'Less than 5% of my income': 'under_5',
  '5 to 10%': '5_to_10',
  'More than 10%': 'over_10',
} as const

/**
 * The precautions a covid-conscious member can tick (docs/covid-conscious-space.md §4), in two
 * groups (a member's review, 2026-12-11, then Martin, 2026-12-12). Few on purpose: what else a
 * member does, they say in their own words (`covid_precautions_other`). Adding one later is a new
 * value; removing one is not free, since members will have ticked it.
 *
 * They were one list of four, two of them about masks: "I wear a respirator (N95, FFP2) in indoor
 * public places" and "I mask in some places: transport, healthcare, crowds". One named a kind of
 * mask and the other did not, so a reader could not tell whether the question was the mask, the
 * place or both, nor whether to tick one or the two. Now:
 *
 * - **"Indoors, I mask"** is one question with one answer, `COVID_MASK_INDOORS_CHOICES`: in all
 *   public places, or in some. Both are bounded by "indoors" and "public", so the first holds the
 *   second, and a member is never both.
 * - **"I also"** holds what is independent of that answer and of each other, `COVID_ALSO_CHOICES`.
 *   Masking outdoors in crowds is there, and not a third answer of the first question: someone
 *   masks outdoors in a crowd whether they mask in every indoor public place or in some.
 *
 * All are stored in the one column, `covid_precautions`. The two stored values of the first
 * question are kept from the first wording, since members had ticked them: `respirator_indoors` is
 * "in all public places" and `mask_crowded` is "in some public places or situations".
 */
export const COVID_MASK_INDOORS_CHOICES = {
  'In all public places': 'respirator_indoors',
  'In some public places or situations': 'mask_crowded',
} as const

export const COVID_ALSO_CHOICES = {
  'Mask outdoors in crowds': 'mask_outdoor_crowds',
  "Don't eat indoors at restaurants": 'no_indoor_dining',
  'Clean the air at home (filters, ventilation)': 'clean_air',
} as const

/** Every value `covid_precautions` can hold, in the form's order. */
export const COVID_PRECAUTION_CHOICES = {
  ...COVID_MASK_INDOORS_CHOICES,
  ...COVID_ALSO_CHOICES,
} as const

export type CovidPrecaution =
  (typeof COVID_PRECAUTION_CHOICES)[keyof typeof COVID_PRECAUTION_CHOICES]
export type CovidMaskIndoors =
  (typeof COVID_MASK_INDOORS_CHOICES)[keyof typeof COVID_MASK_INDOORS_CHOICES]

const MASK_INDOORS_VALUES: readonly string[] = Object.values(COVID_MASK_INDOORS_CHOICES)

/**
 * The answer to "Indoors, I mask", or null when the member gave none. A profile saved under the
 * first wording may hold both values, and then the wider one is the one read.
 */
export const covidMaskIndoors = (
  values: readonly string[] | null | undefined,
): CovidMaskIndoors | null =>
  Object.values(COVID_MASK_INDOORS_CHOICES).find((value) => values?.includes(value)) ?? null

/** The precautions with "Indoors, I mask" set to `choice`, or cleared: never the two values. */
export const withCovidMaskIndoors = (
  values: readonly CovidPrecaution[] | null | undefined,
  choice: CovidMaskIndoors | null,
): CovidPrecaution[] => {
  const rest = (values ?? []).filter((value) => !MASK_INDOORS_VALUES.includes(value))
  return choice ? [choice, ...rest] : rest
}

/**
 * The precautions to show, in the form's order whatever order they were ticked in: one answer to
 * "Indoors, I mask" at most, then the rest.
 */
export const shownCovidPrecautions = (
  values: readonly string[] | null | undefined,
): CovidPrecaution[] => {
  const mask = covidMaskIndoors(values)
  return Object.values(COVID_PRECAUTION_CHOICES).filter(
    (value) => values?.includes(value) && (!MASK_INDOORS_VALUES.includes(value) || value === mask),
  )
}

/** The earliest year the "since" fields accept. */
export const MIN_SINCE_YEAR = 1930

export const isSinceYear = (year: number, now = new Date()) =>
  Number.isInteger(year) && year >= MIN_SINCE_YEAR && year <= now.getFullYear()

/** "Vegan for 6 years": whole years since `since`, or undefined when it is unset or in the future. */
export const yearsSince = (since: number | null | undefined, now = new Date()) => {
  if (!since) return undefined
  const years = now.getFullYear() - since
  return years >= 0 ? years : undefined
}

/**
 * What a member reads when a moderator, or a move script, placed them in a space (docs/spaces.md
 * §10). One wording for the notice in the app and for the push, which is why it lives here and takes
 * the caller's `t`: the web's `useT()` or the backend's `createT(locale)`.
 */
export const spaceAddedText = (
  t: (key: string, fallback: string, formatter?: any) => string,
  space: SpaceSlug,
  paths: readonly ImpactPath[],
) => {
  if (space === 'vegan') {
    return t(
      'notifications.space.added.vegan',
      "You're now in the Vegan space. Everyone can still find you but you can now see people who are only looking for vegans.",
    )
  }
  if (space === 'covid-conscious') {
    return t(
      'notifications.space.added.covid-conscious',
      "You're now in the Covid-conscious space. Everyone can still find you but you can now see people who are only looking for covid-conscious people.",
    )
  }
  const pathNames: Record<ImpactPath, string> = {
    work: t('spaces.path.work.short', 'work'),
    giving: t('spaces.path.giving.short', 'giving'),
    time: t('spaces.path.time.short', 'time'),
    preparing: t('spaces.path.preparing.short', 'preparing'),
  }
  return paths.length
    ? t(
        'notifications.space.added.impact',
        "You're now in the Impact space, for people who give their work or money to others. Change that if we got it wrong.",
        {paths: paths.map((path) => pathNames[path]).join(', ')},
      )
    : t(
        'notifications.space.added.impact_no_paths',
        "You're now in the Impact space, for people who give their work or money to others. Everyone can still find you but you can now see people who are only looking within that space.",
      )
}

/**
 * What a member reads when a moderator took them out of a space. Shared by the notice in the app and
 * by the fallback the server sends with it (`common/src/notification-fallback.ts`).
 */
export const spaceRemovedText = (
  t: (key: string, fallback: string, formatter?: any) => string,
  space: SpaceSlug,
) =>
  space === 'vegan'
    ? t(
        'notifications.space.removed.vegan',
        'You have been removed from the Vegan space, because your profile does not meet its rule. You can join again in {months} months. If this seems unfair to you, write to us and a person will read it.',
        {months: SPACE_REJOIN_BLOCK_MONTHS},
      )
    : space === 'covid-conscious'
      ? t(
          'notifications.space.removed.covid-conscious',
          'You have been removed from the Covid-conscious space, because you do not meet its rule. You can join again in {months} months. If this seems unfair to you, write to us and a person will read it.',
          {months: SPACE_REJOIN_BLOCK_MONTHS},
        )
      : t(
          'notifications.space.removed.impact',
          'You have been removed from the Impact space. You can join again in {months} months. If this seems unfair to you, write to us and a person will read it.',
          {months: SPACE_REJOIN_BLOCK_MONTHS},
        )

/**
 * The answer to a verification request (docs/spaces.md §5.2), with the moderator's reason when a
 * decline has one. Shared like `spaceRemovedText`.
 */
export const spaceVerificationText = (
  t: (key: string, fallback: string, formatter?: any) => string,
  approved: boolean,
  declineReason: unknown,
) => {
  if (approved) {
    return t('notifications.space.verification_approved', "You're verified in the Impact space.")
  }
  const reason = String(declineReason ?? '')
    .trim()
    // The sentence ends with its own full stop.
    .replace(/\.+$/, '')
  return reason
    ? t(
        'notifications.space.verification_declined',
        'Your verification request was declined: {reason}. You can send another one.',
        {reason},
      )
    : t(
        'notifications.space.verification_declined_no_reason',
        'Your verification request was declined. You can send another one.',
      )
}

/** A member's own membership of one space, as their settings and the admin page read it. */
export type SpaceMembership = {
  space: SpaceSlug
  source: SpaceSource
  joinedAt: string
  paths: ImpactPath[]
  verifiedPaths: ImpactPath[]
  verifiedAt: string | null
  /**
   * The member's own choice, in a verifiable space: only members verified in it can start a
   * conversation with them (docs/spaces.md §5.3).
   */
  verifiedSendersOnly: boolean
}

/** One membership row as the admin page reads it, removed ones included. */
export type SpaceMemberAdmin = SpaceMembership & {
  userId: string
  name: string
  username: string
  avatarUrl?: string
  diet: string[] | null
  verifiedVia: 'request' | 'manual' | null
  verificationNote: string | null
  /** Set when a moderator removed the member; they are not in the space until then. */
  removedUntil: string | null
}

/**
 * A space as shown on someone's profile or card: the label, the paths and the badge. `verified` is
 * always sent with the profile page, and on a card only inside the space (docs/spaces.md §5.2); the
 * server decides, so a consumer just renders what it gets.
 */
export type ProfileSpace = {
  space: SpaceSlug
  /** The member's picked paths together with the verified ones. Empty for the Vegan space. */
  paths: ImpactPath[]
  verified: boolean
}

/** Where a member stands with one space, for `/spaces`, settings and the navigation. */
export type SpaceStatus = {
  space: SpaceSlug
  /** Active members. Left out when below `MIN_SPACE_COUNT_SHOWN`. */
  memberCount?: number
  /** Present when the caller is signed in and in the space. */
  membership?: SpaceMembership
  /** Signed in, not in the space, and meets its rule. */
  canJoin: boolean
  /** Set when a moderator removed the caller: they can join again after this date. */
  removedUntil?: string
  /** Whether the caller has a verification request waiting for a decision. */
  verificationPending?: boolean
  /**
   * Members of the space who chose "only my spaces" and whom the caller therefore cannot find from
   * outside. Sent only to a signed-in caller who can join, and only above `MIN_SPACE_ONLY_COUNT_SHOWN`.
   */
  spaceOnlyCount?: number
}

/**
 * The rule of docs/spaces.md §6, in one place: A can find and write to B when they share a space, or
 * when both are open. It is symmetric, so "can A reach B" and "can B reach A" are one question.
 *
 * A member is open unless they chose "only my spaces" *and* are in a space: the setting means nothing
 * once the last space is left, so someone in no space is always open.
 */
export const canReach = (
  a: {spaces: readonly string[]; discoverableOutsideSpaces: boolean},
  b: {spaces: readonly string[]; discoverableOutsideSpaces: boolean},
) => {
  if (a.spaces.some((space) => b.spaces.includes(space))) return true
  const isOpen = (m: typeof a) => m.discoverableOutsideSpaces || m.spaces.length === 0
  return isOpen(a) && isOpen(b)
}
