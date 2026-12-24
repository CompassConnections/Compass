import {type SpaceSlug} from 'common/spaces'
import {type GroupShare, isReplyRatePublished, type ReplyRate, type Stats} from 'common/stats'
import {heroFacts, heroHeadline} from 'web/components/home/hero-copy'
import {MIN_COUNTRIES} from 'web/components/widgets/country-spread'
import {useLocale, useT} from 'web/lib/locale'
import {groupShareOf, MIN_MEMBERS_SHOWN, profileWordsShown} from 'web/lib/marketing-stats'

/**
 * What the home page says, as data. The page is seven blocks that take their content as props
 * (docs/ui-redesign-plan.md, phase 6), because a space's landing page is the same page with different
 * words: `/vegan` and `/impact` are derivations, not copies. This file is the one place the wording of
 * all three lives, so the three can be read side by side.
 *
 * English is written here; French resolves through the same keys.
 */
export type HomeContent = {
  /** Set on a space's landing page: its sign-up buttons carry the space into onboarding. */
  space?: SpaceSlug
  hero: {
    headline: string
    /**
     * The words of the headline that get the drawn underline, exactly as they stand in it (the
     * hero finds them there, so a translation that words them differently just gets no line).
     * One passage per page: "nobody profits" on the main page, "suffering of animals" on the
     * Vegan one, "take doing good seriously" on the Impact one.
     */
    headlineMark?: string
    /**
     * The words the headline's second line starts with, exactly as they stand in it. On a wide
     * screen, where the headline is sized to stand on two lines, the break is put there rather
     * than left to the browser: both ways of cutting this sentence in two are within a few pixels
     * of each other, and which one a browser chose depended on its zoom.
     */
    headlineBreak?: string
    /**
     * How wide the wider of the headline's two lines is, in times the font size, with a little
     * room, when that is not the first line ("Find a partner and close friends", 14.1, which the
     * hero assumes without this). The hero sizes the headline and its column from it, so the
     * sentence stands on two lines on a wide screen. Measured on the English sentence.
     */
    headlineLine?: number
    lead: string
    /** Three short facts beside the button. */
    facts: string[]
    /** Under the profile: says the person is real and agreed to be there. */
    profileNote: string
  }
  howItGoes: {
    heading: string
    /** One caption per step: search, read, write, get a reply. */
    captions: [string, string, string, string]
    closing: string
    /** Under the stage until the closing line takes its place: the story follows the scroll. */
    scrollHint: string
    /** Says the people in it are made up. */
    disclaimer: string
    variant: 'main' | SpaceSlug
  }
  whosHere: {
    heading: string
    /** Each a sentence a visitor could repeat. A number below its floor is absent, not shown small. */
    numbers: string[]
    rowNote: string
  }
  lastCall: {line: string}
}

/** A share is published only when enough members answered the field for it to mean something. */
const MIN_SHARE_BASE = 50
// The members floor and the words-per-profile floor (`MIN_MEMBERS_SHOWN`, `MIN_PROFILE_WORDS_SHOWN`)
// live in `web/lib/marketing-stats.ts`: /stats shows the words figure under the same conditions.
/** Effective altruists in the Impact space: fewer than this reads as a handful, and is left out. */
const MIN_EFFECTIVE_ALTRUISTS_SHOWN = 1

export function useHomeContent(stats: Stats | null | undefined, space?: SpaceSlug): HomeContent {
  const t = useT()
  // Grouped as the reader's language writes numbers: "1,040" in English, "1 040" in French.
  const {locale} = useLocale()
  const fmt = (n: number) => n.toLocaleString(locale)
  const s = stats ?? undefined

  const shared = {
    // The three facts beside the button, the same on the home page and on every space's page: they
    // are about how Compass works (search, first messages, money), which no space changes. What a
    // space adds (who gets in, who can find you) is said by its own block of rules further down.
    // Written once here, so the pages cannot drift apart.
    facts: heroFacts(t),
    profileNote: t('home.hero.profile_note', 'One of our members, shown with their permission.'),
    captions: [
      t('home.steps.search', 'Search for what matters to you.'),
      t('home.steps.read', 'Profiles are long. People read them.'),
      t('home.steps.write', 'Messages answer what they wrote.'),
      // Says which questions: whether it would work (docs/positioning.md, "Caption 4").
      t('home.steps.reply.v2', 'Whether it would work comes first.'),
    ] as [string, string, string, string],
    closing: t('home.steps.closing', 'Most couples get to this months later.'),
    scrollHint: t('home.steps.scroll_hint', 'Keep scrolling at your pace'),
    disclaimer: t(
      'home.steps.disclaimer',
      'The people in this example are made up, and so are their portraits.',
    ),
    howHeading: t('home.steps.heading', 'How it goes'),
  }

  // Each page prints the rate of its own members: the home page the one of all of Compass
  // (`firstMessageReplies`), a space's page the one of the conversations between two members of
  // that space (`spaces.<slug>.firstMessageReplies`), never the one of all of Compass.
  // The API leaves either off the payload under `MIN_REPLY_RATE_PUBLISHED` (70% of first messages
  // answered), and when the window holds too few conversations. The check is repeated here so a
  // payload cached from before that floor cannot print a low figure.
  const replyRateLine = (replies: ReplyRate | undefined) =>
    replies && isReplyRatePublished(replies)
      ? t('home.whos_here.reply_rate', '{pct}% of first messages get a reply', {
          pct: Math.round((replies.replied / replies.base) * 100),
        })
      : ''
  // What stands in the reply rate's place when it is not published: the share of members looking
  // for a relationship, of those who said what they are looking for. Under `MIN_SHARE_BASE`
  // answers it is left out too, and the row is one number shorter.
  const replyRateOr = (replies: ReplyRate | undefined, seeking: GroupShare | undefined) =>
    replyRateLine(replies) ||
    (seeking && seeking.base >= MIN_SHARE_BASE
      ? t('home.whos_here.relationship', '{pct}% looking for a relationship', {
          pct: Math.round((seeking.count / seeking.base) * 100),
        })
      : '')
  // How much members write, on the main page and on a space's page alike (there over the space's
  // own members). An average under the floor is left out, like every other number here.
  const wordsLine = (averageChars: number | undefined) => {
    const words = profileWordsShown(averageChars)
    return words !== undefined
      ? t('home.whos_here.profile_words', '{words} words per profile, on average', {
          words: fmt(words),
        })
      : ''
  }
  const countriesLine = (countries: number | undefined) =>
    countries !== undefined && countries >= MIN_COUNTRIES
      ? t('home.whos_here.countries', '{countries} countries', {countries: fmt(countries)})
      : ''

  if (space === 'vegan') {
    const v = s?.spaces?.vegan
    const shown = !!v && v.members >= MIN_MEMBERS_SHOWN
    // const seeking =
    //   v && v.seekingRelationship.base >= MIN_SHARE_BASE
    //     ? Math.round((v.seekingRelationship.count / v.seekingRelationship.base) * 100)
    //     : undefined
    return {
      space,
      hero: {
        ...heroHeadline(t, space),
        lead: t(
          'vegan.hero.lead.v2',
          "Here you don't have to compromise or explain why you're vegan. Members write at length about who they are and discuss early whether your values go together. When it doesn't fit, they tell you kindly instead of going quiet.",
        ),
        facts: shared.facts,
        profileNote: t(
          'vegan.hero.profile_note',
          'A member of the Vegan space, shown with their permission.',
        ),
      },
      howItGoes: {
        heading: shared.howHeading,
        captions: [
          t('vegan.steps.search', 'Everyone you find here is vegan.'),
          shared.captions[1],
          shared.captions[2],
          shared.captions[3],
        ],
        closing: shared.closing,
        scrollHint: shared.scrollHint,
        disclaimer: shared.disclaimer,
        variant: 'vegan',
      },
      whosHere: {
        heading: t('vegan.whos_here.heading', "Who you'd be joining"),
        numbers: [
          shown ? t('vegan.whos_here.members', '{members} vegans', {members: fmt(v.members)}) : '',
          shown ? countriesLine(v.countries) : '',
          // The share looking for a relationship gave way to how much members write, as on the
          // main page: what they are here for is on every profile, how much they say is not.
          // seeking !== undefined
          //   ? t('vegan.whos_here.relationship', '{pct}% looking for a relationship', {pct: seeking})
          //   : '',
          shown ? wordsLine(v.averageFreeTextChars) : '',
          // The reply rate between members of the space. The share looking for a relationship is
          // back as its stand-in, over the space's own members.
          shown ? replyRateOr(v.firstMessageReplies, v.seekingRelationship) : '',
        ].filter(Boolean),
        rowNote: t(
          'vegan.whos_here.row_note',
          'Members of the Vegan space, shown with their permission.',
        ),
      },
      lastCall: {line: t('vegan.last_call.line', 'Dinner without the debate')},
    }
  }

  if (space === 'covid-conscious') {
    // docs/covid-conscious-space.md §6.1. The page describes its members and never the people
    // outside, promises no safety (nothing is checked), and makes no health claim.
    const c = s?.spaces?.['covid-conscious']
    const shown = !!c && c.members >= MIN_MEMBERS_SHOWN
    return {
      space,
      hero: {
        ...heroHeadline(t, space),
        lead: t(
          'covid-conscious.hero.lead',
          'Here nobody asks you to take your mask off, or why you still wear one. Members write at length about who they are, their precautions included, and discuss early whether your lives go together.',
        ),
        facts: shared.facts,
        profileNote: t(
          'covid-conscious.hero.profile_note',
          'A member of the Covid-conscious space, shown with their permission.',
        ),
      },
      howItGoes: {
        heading: shared.howHeading,
        captions: [
          t('covid-conscious.steps.search', 'Everyone here takes precautions against COVID.'),
          shared.captions[1],
          shared.captions[2],
          shared.captions[3],
        ],
        closing: shared.closing,
        scrollHint: shared.scrollHint,
        disclaimer: shared.disclaimer,
        variant: 'covid-conscious',
      },
      whosHere: {
        heading: t('covid-conscious.whos_here.heading', "Who you'd be joining"),
        // Each number is left out under its floor, so on the first days the block holds the row of
        // members alone.
        numbers: [
          shown
            ? t('covid-conscious.whos_here.members', '{members} members', {
                members: fmt(c.members),
              })
            : '',
          shown ? countriesLine(c.countries) : '',
          shown ? wordsLine(c.averageFreeTextChars) : '',
          shown ? replyRateOr(c.firstMessageReplies, c.seekingRelationship) : '',
        ].filter(Boolean),
        rowNote: t(
          'covid-conscious.whos_here.row_note',
          'Members of the Covid-conscious space, shown with their permission.',
        ),
      },
      lastCall: {
        line: t('covid-conscious.last_call.line', "Nobody here asks when you'll stop masking"),
      },
    }
  }

  if (space === 'impact') {
    const i = s?.spaces?.impact
    const shown = !!i && i.members >= MIN_MEMBERS_SHOWN
    return {
      space,
      hero: {
        ...heroHeadline(t, space),
        lead: t(
          'impact.hero.lead.v2',
          "You built your life around helping others, and you want someone who did too. Members write at length about who they are and discuss early whether your values go together. When it doesn't fit, they tell you kindly instead of going quiet.",
        ),
        facts: shared.facts,
        profileNote: t(
          'impact.hero.profile_note',
          'A member of the Impact space, shown with their permission.',
        ),
      },
      howItGoes: {
        heading: shared.howHeading,
        captions: [
          t('impact.steps.search', 'Everyone you find here is impact-driven.'),
          shared.captions[1],
          shared.captions[2],
          shared.captions[3],
        ],
        closing: shared.closing,
        scrollHint: shared.scrollHint,
        disclaimer: shared.disclaimer,
        variant: 'impact',
      },
      whosHere: {
        heading: t('impact.whos_here.heading', "The people you'd be joining"),
        numbers: [
          ...(shown
            ? [
                t('impact.whos_here.members', '{members} members', {members: fmt(i.members)}),
                i.effectiveAltruists >= MIN_EFFECTIVE_ALTRUISTS_SHOWN
                  ? t('impact.whos_here.effective_altruists', '{count} effective altruists', {
                      count: fmt(i.effectiveAltruists),
                    })
                  : // No fall-back to the verified count: a small one reads as "the rest are not".
                    '',
                wordsLine(i.averageFreeTextChars),
                // t(
                //   'impact.whos_here.paths',
                //   '{work} through their work, {giving} through giving, {time} through their time, {preparing} preparing',
                //   i.paths,
                // ),
              ]
            : []),
          // As on the Vegan page: the rate between members of this space, or the same stand-in
          // over this space's own members.
          shown ? replyRateOr(i.firstMessageReplies, i.seekingRelationship) : '',
        ].filter(Boolean),
        rowNote: t(
          'impact.whos_here.row_note',
          'Members of the Impact space, shown with their permission.',
        ),
      },
      lastCall: {line: t('impact.last_call.line', 'Nobody here asks why you bother')},
    }
  }

  // const secular = groupShareOf(s, 'secular')
  const plantBased = groupShareOf(s, 'plantBased')
  return {
    hero: {
      ...heroHeadline(t),
      // "where nobody profits while you look." is 16.19 times the font size wide, more than the
      // first line (13.81). That is the English sentence. In French the second half ("là où
      // personne ne profite de votre recherche.") is wider than the column at any size, and a
      // break put before it left "recherche." alone on a fourth line: there the hero gets no
      // break, and at this width the browser balances three lines (four at 14.1). The flyer still
      // cuts the French sentence at its break, which is why the translation keeps one
      // (`heroHeadline`).
      headlineLine: 16.5,
      ...(locale === 'en' ? {} : {headlineBreak: undefined}),
      // Opens on what members write (length, and what has to match), which no other app can
      // print; the sentence about values follows it (docs/positioning.md, "Lead").
      // `.v3` (2026-12-24): the proof of the headline comes first (what Compass is paid by, and
      // what follows from it), then what members write. "When it doesn't fit, they tell you kindly
      // instead of going quiet" left this lead to hold its length; the space pages keep it.
      // "Funded by donations" and no more: who the donors are is not said, since nothing on
      // /financials shows it, and block 4 says on this same page that the founder pays the rest.
      // lead: t(
      //   'home.hero.lead.v2',
      //   "Members write at length about who they are and discuss early whether your values go together. When it doesn't fit, they tell you kindly instead of going quiet.",
      // ),
      // lead: t(
      //   'home.hero.lead.v3',
      //   'No ads, no subscription. We are a non-profit funded by donations, so nothing is built to keep you scrolling. Members write at length about who they are and discuss early whether your values go together.',
      // ),
      // `.v4` (2026-12-24, Martin's): "No ads, no subscription" moved to the first of the three
      // facts (`heroFacts`), and the lead names Compass in place of "We".
      lead: t(
        'home.hero.lead.v4',
        'Compass is a non-profit funded by donations, so nothing is built to keep you scrolling. Members write at length about who they are and discuss early whether your values go together.',
      ),
      facts: shared.facts,
      profileNote: shared.profileNote,
    },
    howItGoes: {
      heading: shared.howHeading,
      captions: shared.captions,
      closing: shared.closing,
      scrollHint: shared.scrollHint,
      disclaimer: shared.disclaimer,
      variant: 'main',
    },
    whosHere: {
      heading: t('home.whos_here.heading', "Who you'd be joining"),
      numbers: [
        s && s.profiles >= MIN_MEMBERS_SHOWN
          ? t('home.whos_here.members', '{members} members', {members: fmt(s.profiles)})
          : '',
        // How much members write, in place of the share who are atheist or agnostic: that one
        // named a belief, which told a religious visitor they would be the odd one out and gave a
        // secular one nothing to recognise. Effort is what members here have in common.
        // secular && secular.base >= MIN_SHARE_BASE
        //   ? t('home.whos_here.secular', '{pct}% atheist or agnostic', {pct: secular.pct})
        //   : '',
        s && s.profiles >= MIN_MEMBERS_SHOWN ? wordsLine(s.averageFreeTextChars) : '',
        plantBased && plantBased.base >= MIN_SHARE_BASE
          ? t('home.whos_here.plant_based', '{pct}% vegetarian or vegan', {pct: plantBased.pct})
          : '',
        replyRateOr(s?.firstMessageReplies, s?.groupShares?.seekingRelationship),
      ].filter(Boolean),
      rowNote: t('home.whos_here.row_note', 'Members of Compass, shown with their permission.'),
    },
    lastCall: {line: t('home.last_call.line', 'Your turn to say what you want')},
  }
}
