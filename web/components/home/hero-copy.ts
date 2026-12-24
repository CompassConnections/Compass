import {type SpaceSlug} from 'common/spaces'

/** `t` of `useT`, or of `useTFor` for a language that is not the reader's. */
export type Translate = (key: string, fallback: string, formatter?: any) => string

/**
 * The hero's sentence for the main page or for a space's page, with the words that get the line and
 * the words its second line starts with (`HomeContent['hero']`, where each is described). Apart from
 * `useHomeContent` (`home-content.ts`) since 2026-12-22, in a file that imports no component, for the flyer
 * a member prints (`web/lib/flyer/model.ts`): it prints the sentence of the page its code opens, so
 * the two are read from one place, and a flyer may be in another language than the page around it,
 * which is why this takes its `t`.
 */
export function heroHeadline(
  t: Translate,
  space?: SpaceSlug,
): {headline: string; headlineMark: string; headlineBreak: string} {
  if (space === 'vegan')
    return {
      headline: t(
        'vegan.hero.headline',
        "Find a partner and close friends who can't ignore the suffering of animals.",
      ),
      headlineMark: t('vegan.hero.headline_mark', 'suffering of animals'),
      headlineBreak: t('vegan.hero.headline_break', "who can't ignore"),
    }
  if (space === 'covid-conscious')
    return {
      headline: t(
        'covid-conscious.hero.headline',
        'Find a partner and close friends who still take COVID seriously.',
      ),
      headlineMark: t('covid-conscious.hero.headline_mark', 'still take COVID seriously'),
      headlineBreak: t('covid-conscious.hero.headline_break', 'who still take'),
    }
  if (space === 'impact')
    return {
      headline: t(
        'impact.hero.headline',
        'Find a partner and close friends who take doing good seriously.',
      ),
      headlineMark: t('impact.hero.headline_mark', 'take doing good seriously'),
      headlineBreak: t('impact.hero.headline_break', 'who take'),
    }
  // `.v2` keys (2026-12-24): the sentence now says what Compass is paid for, which is nothing while
  // a member is still looking, and the lead under it gives the proof (docs/positioning.md,
  // "2026-12-24"). Until then it said who the members are: "who say what they want".
  return {
    headline: t(
      'home.hero.headline.v2',
      // 'Find a partner and close friends who talk about fit before they get attached.',
      // 'Find a partner and close friends who say what they want.',
      'Find a partner and close friends where nobody profits while you look.',
    ),
    // Two words, not the whole clause: the marked words cannot wrap, and "nobody profits while
    // you look" is wider than a phone's column (`HeroHeadline` in `home-hero.tsx`).
    headlineMark: t('home.hero.headline_mark.v2', 'nobody profits'),
    headlineBreak: t('home.hero.headline_break.v2', 'where nobody'),
  }
}

/**
 * The three facts beside the hero's button, the same on the main page and on each space's page.
 * Apart from `useHomeContent` for the same reason as `heroHeadline`: the flyer prints them.
 */
export function heroFacts(t: Translate): string[] {
  return [
    // `.v2` (2026-12-12), the words a visitor uses and not ours: "swiping" for "feed", and
    // "no paywall" for "no investors", which meant little to someone outside the project. Why it
    // is free ("no investors") is said in block 4, under "We earn nothing while you're still looking".
    // t('home.hero.fact3.v2', 'Truly free. No ads, no paywall.'),
    // `.v3` (2026-12-24): the main page's lead now opens on "No ads, no subscription", so the third
    // fact stopped repeating it ("Truly free. No ads, no paywall.") and names the thing a visitor
    // has met behind a paywall elsewhere. It is also the one place of the hero that says "free".
    // t('home.hero.fact3.v3', 'Every filter is free. Nothing to buy.'),
    // `.v4` (2026-12-24, the same day): when Compass does ask for money, which is the headline's
    // other half. It is an invitation and not a count of who gave: what backs it is the leaving
    // screen, which asks a member who says they found someone here for a gift
    // (`DonateBeforeDelete`). It keeps "Free", the one place of the hero that says it.
    // t('home.hero.fact3.v4', 'Free. If you find someone, pay it forward.'),
    // `.v5` (2026-12-24, Martin's): back to what is free and why it can be said, now with
    // "no subscription", the word the lead had ("No ads, no subscription" left the lead for this
    // line). It comes first of the three, since it is the proof the headline asks for; the facts
    // are the same on the space pages, whose leads never said it.
    t('home.hero.fact3.v5', 'Truly free. No ads, no subscription.'),
    // t('home.hero.fact1.v2', 'No swiping. You search people yourself.'),
    // `.v3` (2026-12-24, Martin's): what the search covers, which an app that deals a daily
    // handful cannot print: every member, and every filter (none is behind a paid tier, there
    // being none). "Any filter" and not "every filter", which repeated "every" after "everyone", nor "all
    // filters", which can be read as all of them switched on;
    // not "freely", which said "free" again under the line above; not "without restrictions",
    // which a member's hidden fields and the limits on new accounts would make untrue.
    t('home.hero.fact1.v3', 'No swiping. Search everyone with any filter.'),
    t('home.hero.fact2', 'First messages must be a paragraph.'),
  ]
}
