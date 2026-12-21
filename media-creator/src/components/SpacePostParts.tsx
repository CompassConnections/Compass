// What the three Instagram space posts share (scenes/SpacePostVegan.tsx, SpacePostImpact.tsx,
// SpacePostCovidConscious.tsx): the canvas and its margin, the two type styles, the hero's curve,
// the Compass mark and the strip at the foot of a slide. Colours are always passed in: each post
// has a palette of its own (`spacePalettes` in theme.ts), and nothing here decides how a slide
// looks beyond the frame. Layouts stay in the scenes, so the posts do not look alike.
import React from 'react'
import {AbsoluteFill} from 'remotion'
import './BrandFonts'
import {CompassMark} from './CompassMark'
import {brand, fonts} from '../theme'

/** The profile grid crops a 4:5 post to 3:4, about 34px off each side: nothing sits closer. */
export const MARGIN = 84

/** One figure of a "Who you'd be joining" slide, built by scripts/render-space-post.mjs. */
export type SpaceFigure = {
  kind: 'members' | 'countries' | 'effectiveAltruists' | 'words' | 'replies' | 'relationship'
  /** "160", "73%" */
  value: string
  /** "vegans", "of first messages get a reply" */
  label: string
}

/** The props of every space post: which slide, and the live figures with their month. */
export type SpacePostProps = {
  slide: number
  figures: SpaceFigure[]
  /** When the figures were read, as the slide prints it: "December 2026". */
  asOf: string
}

/** The site's display face (Newsreader 600, tracking-tight, the `displayTitle` of the home hero). */
export const headline = (size: number, color: string): React.CSSProperties => ({
  fontFamily: fonts.heading,
  fontSize: size,
  fontWeight: 600,
  lineHeight: 1.06,
  letterSpacing: '-0.025em',
  color,
})

/** The site's body face (Atkinson Hyperlegible Next). */
export const text = (size: number, color: string, weight = 400): React.CSSProperties => ({
  fontFamily: fonts.text,
  fontSize: size,
  fontWeight: weight,
  lineHeight: 1.3,
  color,
})

/** A small line of capitals over a slide: what the slide is about. */
export const Overline: React.FC<{children: string; color: string}> = ({children, color}) => (
  <div style={{...text(30, color, 700), letterSpacing: '0.08em', textTransform: 'uppercase'}}>
    {children}
  </div>
)

/**
 * Words with the home hero's curve under them (`HeroHeadline` in web/components/home/home-hero.tsx,
 * the same path as on the link cards). The words must stand on one line.
 */
export const Marked: React.FC<{children: string; color: string}> = ({children, color}) => (
  <span style={{position: 'relative', display: 'inline-block', whiteSpace: 'nowrap'}}>
    {children}
    <svg
      viewBox="0 0 540 10"
      preserveAspectRatio="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 'calc(100% - 0.05em)',
        width: '100%',
        height: '0.16em',
        overflow: 'visible',
      }}
    >
      <path
        d="M4 7 C 130 2, 310 1.5, 536 5.5"
        fill="none"
        stroke={color}
        strokeWidth={6.5}
        strokeLinecap="round"
      />
    </svg>
  </span>
)

/** The Compass mark on a white disc, as it sits in a browser tab. */
export const MarkDisc: React.FC<{size: number}> = ({size}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: '50%',
      background: brand.white,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <CompassMark
      size={Math.round(size * 0.78)}
      ink={brand.logoInk}
      paper={brand.logoPaper}
      red={brand.logoRed}
    />
  </div>
)

/** The mark with the wordmark, at the top of a post's last slide. */
export const Wordmark: React.FC<{color: string}> = ({color}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 20}}>
    <MarkDisc size={76} />
    <div style={{fontFamily: fonts.wordmark, fontSize: 60, fontWeight: 500, color, lineHeight: 1}}>
      Compass
    </div>
  </div>
)

/** The strip at the foot of every slide but the last: the mark with the address, and the arrow to swipe. */
export const Footer: React.FC<{
  /** "compassmeet.com/vegan" */
  address: string
  color: string
  arrowGround: string
  arrowInk: string
}> = ({address, color, arrowGround, arrowInk}) => (
  <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
    <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
      <MarkDisc size={60} />
      <div style={text(32, color, 600)}>{address}</div>
    </div>
    <div
      style={{
        width: 68,
        height: 68,
        borderRadius: '50%',
        background: arrowGround,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg width={32} height={32} viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5"
          stroke={arrowInk}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  </div>
)

/** The canvas of a slide: a flat ground, the margin, and a column to lay the slide out in. */
export const Slide: React.FC<{ground: string; children: React.ReactNode}> = ({
  ground,
  children,
}) => (
  <AbsoluteFill
    style={{
      background: ground,
      padding: MARGIN,
      paddingBottom: 72,
      display: 'flex',
      flexDirection: 'column',
    }}
  >
    {children}
  </AbsoluteFill>
)
