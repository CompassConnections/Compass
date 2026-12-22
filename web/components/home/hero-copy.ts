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
  return {
    headline: t(
      'home.hero.headline',
      // 'Find a partner and close friends who talk about fit before they get attached.',
      'Find a partner and close friends who say what they want.',
    ),
    headlineMark: t('home.hero.headline_mark', 'say what they want'),
    headlineBreak: t('home.hero.headline_break', 'who say'),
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
    // is free ("no investors") is said in block 4, under "We earn nothing by keeping you here".
    t('home.hero.fact1.v2', 'No swiping. You search people yourself.'),
    t('home.hero.fact2', 'First messages must be a paragraph.'),
    t('home.hero.fact3.v2', 'Truly free. No ads, no paywall.'),
  ]
}
