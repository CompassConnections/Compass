import React from 'react'
import {AbsoluteFill} from 'remotion'
import '../components/BrandFonts'
import {CompassMark} from '../components/CompassMark'
import {brand, fonts} from '../theme'

// The social preview cards: what WhatsApp, X, Slack, LinkedIn and Facebook show for a shared
// compassmeet.com link. 1200×630, the 1.91:1 `summary_large_image` slot. One component, three
// cards (README, "Social preview card"). Four since 2026-12-10, with the Covid-conscious space's:
//
//   default  og-card-v4.jpg          every page that sets no image of its own (v4 since
//                                    2026-12-24: the headline became "where nobody profits while
//                                    you look"; v3 said "who say what they want")
//   vegan    og-card-vegan-v2.jpg    /vegan
//   impact   og-card-impact-v3.jpg   /impact (v2 since 2026-12-07: the headline became "who take
//                                    doing good seriously"; v1 said "who do good")
//   covid-conscious  og-card-covid-conscious-v2.jpg   /covid-conscious
//
// All four went up one version on 2026-12-12, with the line under the headline: "Profiles a page
// long" where it said "Long written profiles" (the length with its unit, since "long" alone reads as
// a chore to someone who has not seen a profile), and "no paywall" where it said "no investors", as
// in the hero's third fact (`home.hero.fact3.v2`).
//
// Rendered as stills, uploaded to R2, and pulled into web/public/images at build time. The meta
// tags read OG_CARD and OG_SPACE_CARDS in common/src/hosting/constants.ts.
//
// Design notes, since a preview card is read in under a second at thumbnail size:
//  - The sentence is the page's own hero headline (web/components/home/home-content.ts), in the
//    site's display face (Newsreader 600, tracking-tight, the `displayTitle` of the home hero), with
//    the same gold curve under the same marked words. A card cannot promise what its page does not
//    say; if a headline changes, re-render and bump the file name.
//  - "Find a partner and close friends" stands on one line on every card, at one size on all of them.
//    That line is the widest thing on the card, so it sets the headline size, and the dial on the
//    right is as large as what is left beside it.
//  - The compass mark in its dial is the one piece of imagery. No faces, no photos: those read as a
//    swiping app at a glance, which is the opposite of the pitch.
//  - Navy and gold, the site's tokens (web/styles/tokens.css), on the light grey page colour: navy
//    text, gold only as the curve and the lines. Flat ground, hairlines, no gradient,
//    no grain, no glow.

export type OgCardVariant = 'default' | 'vegan' | 'impact' | 'covid-conscious'

/**
 * `light` ships (Martin's choice, 2026-11-29): light grey ground, navy text, gold as the curve and
 * lines alone, never as text, since gold on a light ground is 2.2:1. `navy` is kept as the
 * alternative: navy ground, white headline, gold curve, ticks and small accents.
 */
export type OgCardSurface = 'navy' | 'light'

export type OgCardProps = {variant: OgCardVariant; surface: OgCardSurface}

/** The headline's first line, the same on every card. */
const FIRST_LINE = 'Find a partner and close friends'

/**
 * The rest of each headline, a line per string, and the words of it that get the curve (exactly as
 * they stand in it). Then the line under the headline, broken by hand at a sentence end so that it
 * never leaves one word alone on its second line.
 */
const COPY: Record<OgCardVariant, {lines: string[]; mark: string; sub: [string, string]}> = {
  default: {
    // lines: ['who say what they want.'],
    // mark: 'say what they want',
    // Two lines, as on the Vegan card: on one, "where nobody profits while you look." is 939px
    // wide at this size and runs under the dial. The mark is the home hero's.
    lines: ['where nobody profits', 'while you look.'],
    mark: 'nobody profits',
    sub: ['Profiles a page long. First messages of a paragraph.', 'Free, no ads, no paywall.'],
  },
  vegan: {
    // Straight apostrophe, as the home page writes it (`vegan.hero.headline`).
    lines: ["who can't ignore", 'the suffering of animals.'],
    mark: 'suffering of animals',
    sub: ['Everyone is vegan. Profiles a page long.', 'Free, no ads, no paywall.'],
  },
  impact: {
    lines: ['who take doing good seriously.'],
    mark: 'take doing good seriously',
    sub: [
      'They dedicate their lives to others.',
      'Profiles a page long. Free, no ads, no paywall.',
    ],
  },
  // docs/covid-conscious-space.md §6.1. The line under the headline is the page's first caption
  // ("Everyone here takes precautions against COVID."): what members do, with no promise of safety,
  // since nothing is checked.
  'covid-conscious': {
    lines: ['who still take COVID seriously.'],
    mark: 'still take COVID seriously',
    sub: [
      'Everyone here takes precautions against COVID.',
      'Profiles a page long. Free, no ads, no paywall.',
    ],
  },
}

const DOMAIN = 'compassmeet.com'
const FOOTNOTE = 'Non-profit, open source'

const SURFACES = {
  navy: {
    ground: brand.navy,
    headline: brand.white,
    sub: brand.onDarkMuted,
    curve: brand.gold,
    line: brand.onDarkLine,
    domain: brand.white,
    footnote: brand.onDarkMuted,
    ring: brand.onDarkLine,
    ringInner: 'rgba(255, 255, 255, 0.24)',
    tickCardinal: brand.gold,
    tick: 'rgba(197, 173, 129, 0.5)', // the gold at half, for the minor bearings
    disc: brand.logoPaper,
    discEdge: 'transparent',
  },
  light: {
    ground: brand.page,
    headline: brand.navy,
    sub: brand.grey600,
    curve: brand.gold,
    line: brand.onLightLine,
    domain: brand.navy,
    footnote: brand.grey600,
    ring: brand.onLightLine,
    ringInner: 'rgba(0, 16, 38, 0.2)',
    tickCardinal: brand.gold,
    tick: 'rgba(197, 173, 129, 0.7)',
    // White with a hairline, not the logo's cream: on the light grey the cream disc had no edge and
    // read as a smudge. On white, the cream face shows as it does on any white tab bar.
    disc: brand.white,
    discEdge: brand.onLightLine,
  },
} as const

type Surface = (typeof SURFACES)[OgCardSurface]

// The grid. One margin all round, so the text, the dial and the strip sit in the same frame.
const MARGIN = 64
const HEADLINE_SIZE = 58
const HEADLINE_LEADING = 1.08
const SUB_SIZE = 32
const DIAL = 208
const STRIP_TEXT = 26

/**
 * One line of the headline, with the curve under the marked words when the line holds them. The
 * curve is the home hero's (`HeroHeadline` in web/components/home/home-hero.tsx): the same path,
 * stretched to the words' width, in `em` so it follows the type. Its stroke is about twice the
 * site's, because at a thumbnail's size the site's 3px line is under one pixel and disappears.
 */
const HeadlineLine: React.FC<{text: string; mark: string; s: Surface}> = ({text, mark, s}) => {
  const at = text.indexOf(mark)
  if (at < 0) return <div>{text}</div>
  return (
    <div>
      {text.slice(0, at)}
      <span style={{position: 'relative', display: 'inline-block', whiteSpace: 'nowrap'}}>
        {mark}
        <svg
          viewBox="0 0 540 10"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 'calc(100% - 0.06em)',
            width: '100%',
            height: '0.16em',
            overflow: 'visible',
          }}
        >
          <path
            d="M4 7 C 130 2, 310 1.5, 536 5.5"
            fill="none"
            stroke={s.curve}
            strokeWidth={5.5}
            strokeLinecap="round"
          />
        </svg>
      </span>
      {text.slice(at + mark.length)}
    </div>
  )
}

/**
 * The compass mark inside two rings and sixteen bearing ticks. The mark sits on a disc of its own
 * paper colour, the cream of its face: the artwork is navy-blue on that cream, and set straight on
 * the navy ground its rose (#1D384B) all but vanished (1.5:1). On the disc it reads as the logo
 * does everywhere else.
 * Note (2026-11-29): that is the navy surface. On the light surface, which ships, the disc is white
 * with a hairline edge (`disc`, `discEdge` in SURFACES).
 */
const Dial: React.FC<{size: number; s: Surface}> = ({size, s}) => {
  const middle = Math.round(size * 0.86)
  const disc = Math.round(size * 0.72)
  const ticks = 16

  const ring = (d: number, color: string): React.CSSProperties => ({
    position: 'absolute',
    width: d,
    height: d,
    borderRadius: '50%',
    border: `1.5px solid ${color}`,
    boxSizing: 'border-box',
  })

  return (
    <div
      style={{
        position: 'relative',
        flexShrink: 0,
        width: size,
        height: size,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={ring(size, s.ring)} />
      <div style={ring(middle, s.ringInner)} />
      {/* Bearing ticks on the outer ring, N/E/S/W longer than the rest */}
      {Array.from({length: ticks}).map((_, i) => {
        const cardinal = i % 4 === 0
        const length = cardinal ? 22 : 11
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              width: cardinal ? 3 : 2,
              height: length,
              borderRadius: 1,
              background: cardinal ? s.tickCardinal : s.tick,
              transform: `rotate(${(360 / ticks) * i}deg) translateY(${-size / 2 + length / 2}px)`,
            }}
          />
        )
      })}
      <div
        style={{
          position: 'relative',
          width: disc,
          height: disc,
          borderRadius: '50%',
          background: s.disc,
          border: `1.5px solid ${s.discEdge}`,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CompassMark
          size={Math.round(disc * 0.8)}
          ink={brand.logoInk}
          paper={brand.logoPaper}
          red={brand.logoRed}
        />
      </div>
    </div>
  )
}

export const OgCard: React.FC<OgCardProps> = ({variant, surface}) => {
  const s = SURFACES[surface]
  const copy = COPY[variant]

  return (
    <AbsoluteFill
      style={{
        background: s.ground,
        padding: MARGIN,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{display: 'flex', flexDirection: 'column'}}>
          <div
            style={{
              fontFamily: fonts.heading,
              fontSize: HEADLINE_SIZE,
              fontWeight: 600,
              lineHeight: HEADLINE_LEADING,
              // tracking-tight, as the site's `displayTitle`
              letterSpacing: '-0.025em',
              color: s.headline,
              whiteSpace: 'nowrap',
            }}
          >
            <div>{FIRST_LINE}</div>
            {copy.lines.map((line) => (
              <HeadlineLine key={line} text={line} mark={copy.mark} s={s} />
            ))}
          </div>

          <div
            style={{
              fontFamily: fonts.text,
              fontSize: SUB_SIZE,
              fontWeight: 400,
              lineHeight: 1.35,
              color: s.sub,
              marginTop: 34,
              whiteSpace: 'nowrap',
            }}
          >
            <div>{copy.sub[0]}</div>
            <div>{copy.sub[1]}</div>
          </div>
        </div>

        <Dial size={DIAL} s={s} />
      </div>

      <div style={{display: 'flex', flexDirection: 'column'}}>
        <div style={{height: 1.5, background: s.line, marginBottom: 20}} />
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            fontFamily: fonts.text,
            fontSize: STRIP_TEXT,
          }}
        >
          <div style={{fontWeight: 600, color: s.domain}}>{DOMAIN}</div>
          <div style={{fontWeight: 400, color: s.footnote}}>{FOOTNOTE}</div>
        </div>
      </div>
    </AbsoluteFill>
  )
}
