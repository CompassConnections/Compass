import {SPACES, type SpaceSlug} from 'common/spaces'
import {heroFacts, heroHeadline, type Translate} from 'web/components/home/hero-copy'

import {flyerLink, flyerTypedAddress} from './link'

/**
 * What a flyer says, as data (docs/invite-flyers.md §4): the choices of the form in, the lines to
 * print out. `paint.ts` draws it and knows no wording; this file knows no drawing.
 *
 * Every printed sentence is the site's own, read through `t` in the language chosen for the flyer,
 * which may not be the member's. Only the note is the member's, and it is printed in quotation marks
 * with a signature, so it reads as one person speaking and not as Compass.
 */

/** The sentence in display type: the one of the page the code opens, or the question about what an
 *  app is paid for (docs/user-acquisition.md §10.1). */
export type FlyerHeadline = 'page' | 'question'

/** One flyer on the sheet, or four to cut apart and hand out. */
export type FlyerLayout = 'poster' | 'handouts'

export type FlyerPaper = 'a4' | 'letter'

export const MAX_NOTE_LENGTH = 180
export const MAX_NAME_LENGTH = 40

export type FlyerOptions = {
  /** The space the code opens, or nothing for Compass itself. */
  space?: SpaceSlug
  headline: FlyerHeadline
  /** A sentence or two in the member's words. Empty for none. */
  note: string
  /** How the flyer is signed. Empty for no name. */
  name: string
  /** Where it will hang. Empty for no place. */
  place: string
  /** The member the sign-ups are credited to, when they ask for it. */
  username?: string
}

export type FlyerModel = {
  headline: string
  /** The words of the headline that get the gold line, as they stand in it. */
  mark: string
  /** The words the headline's second part starts with, as they stand in it: a line ends before them. */
  breakBefore: string
  /** The sentence under the question that says where Compass stands. Absent under the page's own. */
  answer?: string
  /** Short lines, one fact each. */
  facts: string[]
  /** The member's note, already in quotation marks. */
  note?: string
  /** Under the note: "Priya, a member", or "A member". */
  signature?: string
  /** Without a note: "Invited by Priya". */
  invitedBy?: string
  /** On the code's frame. */
  scan: string
  /** The address in letters, for a reader who does not scan. */
  address: string
  closing: string
  /** What the code encodes. */
  url: string
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The note as typed, on one line, without the quotation marks a member may have put round it (the
 *  flyer adds its own), cut to length. */
export const cleanNote = (note: string) =>
  oneLine(note)
    .replace(/^["“”«»„']+\s*|\s*["“”«»']+$/g, '')
    .slice(0, MAX_NOTE_LENGTH)
    .trim()

export const cleanName = (name: string) => oneLine(name).slice(0, MAX_NAME_LENGTH).trim()

/** What a space adds to the facts: who is in it. Said first, as on the space's link card. */
function spaceFact(t: Translate, space: SpaceSlug) {
  if (space === 'vegan')
    return t('flyer.print.space.vegan', 'Everyone in the Vegan space is vegan.')
  if (space === 'impact')
    return t(
      'flyer.print.space.impact',
      'The Impact space is for people who give their work, money or time to others.',
    )
  return t(
    'flyer.print.space.covid-conscious',
    'Everyone in the Covid-conscious space takes precautions against COVID.',
  )
}

export function flyerModel(options: FlyerOptions, t: Translate, domain: string): FlyerModel {
  const {space, username, place} = options
  const path = space ? SPACES[space].href : '/'
  const note = cleanNote(options.note)
  const name = cleanName(options.name)

  const page = heroHeadline(t, space)
  const question = options.headline === 'question'
  // const [noSwiping, paragraph, free] = heroFacts(t)
  // The hero lists "free" first since 2026-12-24; the flyer keeps its own order below.
  const [free, noSwiping, paragraph] = heroFacts(t)

  return {
    headline: question
      ? t(
          'flyer.print.question',
          'When do dating apps earn money: when you find someone, or while you’re still looking?',
        )
      : page.headline,
    mark: question ? t('flyer.print.question_mark', 'still looking') : page.headlineMark,
    breakBefore: question ? t('flyer.print.question_break', 'when you find') : page.headlineBreak,
    answer: question
      ? t(
          'flyer.print.question_answer',
          'Compass earns nothing either way. Donations are its only income.',
        )
      : undefined,
    facts: [
      ...(space ? [spaceFact(t, space)] : []),
      // "A page", the length with its unit: "long" alone reads as a chore to someone who has not
      // seen a profile (docs/positioning.md, 2026-12-12).
      t('flyer.print.fact_profiles', 'Profiles are a page long.'),
      paragraph,
      noSwiping,
      free,
    ],
    note: note ? t('flyer.print.quote', '“{note}”', {note}) : undefined,
    signature: note
      ? name
        ? t('flyer.print.member', '{name}, a member', {name})
        : t('flyer.print.a_member', 'A member')
      : undefined,
    invitedBy: !note && name ? t('flyer.print.invited_by', 'Invited by {name}', {name}) : undefined,
    scan: t('flyer.print.scan', 'Scan to read who is here'),
    address: flyerTypedAddress(domain, path),
    // Under the question the sheet already says that donations are the only income: the closing
    // line then leaves the money out, so the sheet does not say it twice.
    closing: question
      ? t('flyer.print.closing_short', 'Non-profit, open source. Run by volunteers.')
      : t(
          'flyer.print.closing',
          'Non-profit, open source. Run by volunteers, paid for by donations.',
        ),
    url: flyerLink({domain, path, username, place}),
  }
}

/** Every printed line in reading order: the text alternative of the drawing. */
export const flyerText = (model: FlyerModel) =>
  [
    'Compass',
    model.headline,
    model.answer,
    ...model.facts,
    model.note,
    model.signature,
    model.closing,
    model.scan,
    model.invitedBy,
    model.address,
  ].filter((line): line is string => !!line)

/** `compass-flyer.pdf`, `compass-vegan-flyer.pdf`: named after what the code opens. */
export const flyerFilename = (space: SpaceSlug | undefined, extension: 'pdf' | 'png') =>
  `compass${space ? `-${space}` : ''}-flyer.${extension}`
