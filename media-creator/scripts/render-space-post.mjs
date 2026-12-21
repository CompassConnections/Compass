// Renders the Instagram post about one space: the slides of its carousel as 4:5 stills, and the
// caption to paste under them.
//
//   npm run render:space vegan             -> out/space-vegan/01-cover.jpg … 05-address.jpg, caption.txt
//   npm run render:space impact            -> out/space-impact/
//   npm run render:space covid-conscious   -> out/space-covid-conscious/
//
// The numbers of the "Who you'd be joining" slide are read here from the live `stats` endpoint,
// at the moment of the render, and passed to the scene as props: none is written in the scene. They
// go through the same floors as the space's page (web/components/home/home-content.ts), so the post
// never prints a figure the page would leave out. If fewer than two figures pass, the slide is
// left out of the carousel.
//
// Render it the day it is posted: the figures are the ones of that moment, and the slide says the
// month. Extra Remotion flags go after a `--`: `npm run render:space vegan -- --jpeg-quality=100`.
//
// Another space is an entry in SPACES and a scene of its own (README, "Space posts").
import {execFileSync} from 'node:child_process'
import {mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'

// Public and read-only. Override to try a render against a local API.
const STATS_URL = process.env.STATS_URL ?? 'https://api.compassmeet.com/stats'

// The floors of the pages, copied: keep in step with them.
const MIN_MEMBERS_SHOWN = 30 // web/lib/marketing-stats.ts
const MIN_PROFILE_WORDS_SHOWN = 50 // web/lib/marketing-stats.ts
const MIN_COUNTRIES = 3 // web/components/widgets/country-spread.tsx
const MIN_SHARE_BASE = 50 // web/components/home/home-content.ts
const MIN_REPLY_RATE_PUBLISHED = 0.7 // common/src/stats.ts
const MIN_EFFECTIVE_ALTRUISTS_SHOWN = 1 // web/components/home/home-content.ts
const FREE_TEXT_CHARS_PER_WORD = 6 // common/src/stats.ts

const fmt = (n) => n.toLocaleString('en-US')
const pct = (count, base) => `${Math.round((count / base) * 100)}%`

// The figures a space's page prints under "Who you'd be joining", each under the page's condition
// (`whosHere.numbers` in home-content.ts). A space lists the ones its page has, in the page's order.

/** `membersLabel` is the page's word for the members: "vegans", "members". */
const membersFigure = (space, membersLabel) => ({
  kind: 'members',
  value: fmt(space.members),
  label: membersLabel,
})

const countriesFigure = (space) =>
  space.countries !== undefined && space.countries >= MIN_COUNTRIES
    ? {kind: 'countries', value: fmt(space.countries), label: 'countries'}
    : null

/** The Impact page's second number. No fall-back to the verified count, as on the page. */
const effectiveAltruistsFigure = (space) =>
  space.effectiveAltruists >= MIN_EFFECTIVE_ALTRUISTS_SHOWN
    ? {
        kind: 'effectiveAltruists',
        value: fmt(space.effectiveAltruists),
        label: 'effective altruists',
      }
    : null

const wordsFigure = (space) => {
  // To the nearest ten, as `averageFreeTextWords` does: it is an estimate.
  const words = Math.round((space.averageFreeTextChars ?? 0) / FREE_TEXT_CHARS_PER_WORD / 10) * 10
  return words >= MIN_PROFILE_WORDS_SHOWN
    ? {kind: 'words', value: fmt(words), label: 'words per profile, on average'}
    : null
}

/**
 * The reply rate between members of the space when it may be published, on the exact ratio; the
 * share looking for a relationship in its place otherwise, as on the page.
 */
const repliesFigure = (space) => {
  const replies = space.firstMessageReplies
  const seeking = space.seekingRelationship
  if (replies && replies.base > 0 && replies.replied / replies.base >= MIN_REPLY_RATE_PUBLISHED)
    return {
      kind: 'replies',
      value: pct(replies.replied, replies.base),
      label: 'of first messages get a reply',
    }
  if (seeking && seeking.base >= MIN_SHARE_BASE)
    return {
      kind: 'relationship',
      value: pct(seeking.count, seeking.base),
      label: 'looking for a relationship',
    }
  return null
}

/** Nothing at all under the members floor, as on the page; then each figure that passes its own. */
const figuresOf = (space, pick) =>
  !space || space.members < MIN_MEMBERS_SHOWN ? [] : pick(space).filter(Boolean)

/** "160 vegans in 25 countries so far.", from the same figures, or nothing. */
const countSentence = (figures) => {
  const members = figures.find((f) => f.kind === 'members')
  const countries = figures.find((f) => f.kind === 'countries')
  if (!members) return ''
  return ` ${members.value} ${members.label}${countries ? ` in ${countries.value} countries` : ''} so far.`
}

// Per space: the scene, its slides in upload order (name -> the scene's `slide` prop), the figures
// its page prints, and the text under the post. The caption follows the rule of the slides: the
// page's claims, and no number typed by hand. An address in a caption is not a link on Instagram,
// hence "link in bio".
const SPACES = {
  vegan: {
    still: 'SpacePostVegan',
    figures: (s) => [
      membersFigure(s, 'vegans'),
      countriesFigure(s),
      wordsFigure(s),
      repliesFigure(s),
    ],
    slides: [
      {name: '01-cover', slide: 1},
      {name: '02-dates', slide: 2},
      {name: '03-rule', slide: 3},
      {name: '04-numbers', slide: 4, needsFigures: true},
      {name: '05-address', slide: 5},
    ],
    caption: (figures) =>
      [
        'Vegan, and tired of explaining it on every first date? 🌱',
        '',
        'Compass has a Vegan space, where everyone you find is vegan. 🐷🐮🐔',
        '',
        `Members write a page about who they are, and a first message is a paragraph, not "hey".${countSentence(figures)}`,
        '',
        'Free, no ads, no paywall. Non-profit and open source. 💚',
        '',
        '👉 compassmeet.com/vegan (link in bio)',
        '',
        "Know a vegan who's looking? Send them this.",
        '',
        '#vegan #vegandating #veganlove #vegancommunity #plantbased',
      ].join('\n'),
  },
  // The people are described by what they do, never with a noun (docs/spaces.md §5), and joining is
  // a statement each member confirms: the caption does not say anyone is checked.
  impact: {
    still: 'SpacePostImpact',
    figures: (s) => [
      membersFigure(s, 'members'),
      effectiveAltruistsFigure(s),
      wordsFigure(s),
      repliesFigure(s),
    ],
    slides: [
      {name: '01-cover', slide: 1},
      {name: '02-statement', slide: 2},
      {name: '03-paths', slide: 3},
      {name: '04-numbers', slide: 4, needsFigures: true},
      {name: '05-address', slide: 5},
    ],
    caption: (figures) =>
      [
        'You built your life around helping others, and you want someone who did too. 🌍',
        '',
        'Compass has an Impact space. Everyone you find there acts on it: through their work, their giving or their time, or by preparing to. 🤝',
        '',
        `Members write a page about who they are, and a first message is a paragraph, not "hey".${countSentence(figures)}`,
        '',
        'Free, no ads, no paywall. Non-profit and open source.',
        '',
        '👉 compassmeet.com/impact (link in bio)',
        '',
        'Know someone like this? Send it to them.',
        '',
        '#socialimpact #nonprofitlife #effectivealtruism #volunteering #findyourpeople',
      ].join('\n'),
  },
  // The wording rules of docs/covid-conscious-space.md §6.1: the members and never the people
  // outside, no promise of safety, no health claim, nothing that implies illness.
  'covid-conscious': {
    still: 'SpacePostCovidConscious',
    figures: (s) => [
      membersFigure(s, 'members'),
      countriesFigure(s),
      wordsFigure(s),
      repliesFigure(s),
    ],
    slides: [
      {name: '01-cover', slide: 1},
      {name: '02-profile', slide: 2},
      {name: '03-rule', slide: 3},
      {name: '04-choice', slide: 4},
      {name: '05-numbers', slide: 5, needsFigures: true},
      {name: '06-address', slide: 6},
    ],
    caption: (figures) =>
      [
        'Still masking, and looking for someone who does too? 😷',
        '',
        'Compass has a Covid-conscious space, where everyone takes precautions against COVID. 💜',
        '',
        `Members say which precautions they take and what they need in a partner, so you know before you write.${countSentence(figures)}`,
        '',
        'We cannot check what anyone does day to day: it is an entry rule, and members can report someone who takes no precautions.',
        '',
        'Free, no ads, no paywall. Non-profit and open source.',
        '',
        '👉 compassmeet.com/covid-conscious (link in bio)',
        '',
        '#covidconscious #stillcoviding #covidcautious #covidconsciousdating #cleanair',
      ].join('\n'),
  },
}

const [slug, ...rest] = process.argv.slice(2)
const space = SPACES[slug]
if (!space) {
  console.error('Usage: npm run render:space <space> [-- <remotion flags>]')
  console.error(`  spaces: ${Object.keys(SPACES).join(', ')}`)
  process.exit(1)
}
const passThrough = rest.filter((arg) => arg !== '--')

const res = await fetch(STATS_URL)
if (!res.ok) {
  // No stale or typed-in numbers as a fallback: a post with wrong figures is worse than no post.
  console.error(`Could not read the live figures (${res.status} from ${STATS_URL}).`)
  process.exit(1)
}
const stats = await res.json()
const figures = figuresOf(stats.spaces?.[slug], space.figures)
const asOf = new Date().toLocaleDateString('en-US', {month: 'long', year: 'numeric'})

console.log(`Figures of the ${slug} space, ${asOf}:`)
for (const f of figures) console.log(`  ${f.value} ${f.label}`)
if (!figures.length) console.log("  none: the space is under the page's floor for showing numbers")

const outDir = join('out', `space-${slug}`)
mkdirSync(outDir, {recursive: true})

const bin = process.platform === 'win32' ? 'npx.cmd' : 'npx'
let rendered = 0
for (const {name, slide, needsFigures} of space.slides) {
  if (needsFigures && figures.length < 2) {
    console.warn(`Skipping ${name}: fewer than two figures pass the page's floors.`)
    continue
  }
  const output = join(outDir, `${name}.jpg`)
  console.log(`→ ${output}`)
  execFileSync(
    bin,
    [
      'remotion',
      'still',
      space.still,
      output,
      `--props=${JSON.stringify({slide, figures, asOf})}`,
      '--image-format=jpeg',
      '--jpeg-quality=95',
      ...passThrough,
    ],
    {stdio: 'inherit'},
  )
  rendered++
}

writeFileSync(join(outDir, 'caption.txt'), space.caption(figures) + '\n')
console.log(`→ ${join(outDir, 'caption.txt')}`)
console.log(`\nDone: ${rendered} slides in ${outDir}/`)
