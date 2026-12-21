import React from 'react'
import {Emoji} from '../components/Emoji'
import {
  Footer as PostFooter,
  headline,
  Marked,
  Overline,
  Slide,
  SpaceFigure,
  SpacePostProps,
  text,
  Wordmark,
} from '../components/SpacePostParts'
import {spacePalettes} from '../theme'

// The Instagram post about the Impact space: a carousel of five 4:5 slides (1080×1350), rendered as
// stills by `npm run render:space impact` into out/space-impact/ (README, "Space posts").
//
//   1 cover      the page's headline, filling the slide
//   2 statement  the page's lead: you built your life around helping others
//   3 paths      everyone here is impact-driven, and the four ways members act on it
//   4 numbers    the people you'd be joining, from the live figures of the space
//   5 address    the page's last line, and where to go
//
// What a slide may say:
//  - The wording is the Impact page's (web/components/home/home-content.ts, `space === 'impact'`),
//    the paths as a profile describes them (`pathAbout` in web/lib/spaces/labels.ts) and the rule of
//    docs/spaces.md §5. The people are described by what they do, never with a noun ("altruists"),
//    and joining is a statement each member confirms: no slide says members are checked. "Verified"
//    is a badge some members have, and this post leaves it out.
//  - The numbers of slide 4 are not written here: the render script passes them as `figures`.
//  - No member's face or profile (README, "Profile scroll b-roll").
//
// What it looks like: the typographic one of the three posts. Three colours and paper
// (`spacePalettes.impact`), type that fills the slide, hairlines, and emoji only as small marks
// beside a line. No discs, no bubbles, no tiles: those are the Vegan post's.

const p = spacePalettes.impact

const ADDRESS = 'compassmeet.com/impact'

const Footer: React.FC<{color: string; arrowGround: string; arrowInk: string}> = (props) => (
  <PostFooter address={ADDRESS} {...props} />
)

// ---------------------------------------------------------------------------------------------
// 1. Cover
// ---------------------------------------------------------------------------------------------

const Cover: React.FC = () => (
  <Slide ground={p.navy}>
    <div
      style={{
        alignSelf: 'flex-start',
        padding: '14px 30px',
        borderRadius: 999,
        border: `2.5px solid ${p.gold}`,
        ...text(30, p.gold, 700),
        letterSpacing: '0.08em',
      }}
    >
      THE IMPACT SPACE
    </div>

    {/* The page's headline (`impact.hero.headline`). Its marked words, "take doing good seriously",
        do not fit one line at this size: they are set in gold over two lines, with the curve under
        the last. */}
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        ...headline(112, p.paper),
        whiteSpace: 'nowrap',
      }}
    >
      <div>Find a partner</div>
      <div>and close friends</div>
      <div>
        who <span style={{color: p.gold}}>take doing</span>
      </div>
      <div style={{color: p.gold}}>
        <Marked color={p.coral}>good seriously</Marked>.
      </div>
    </div>

    <Footer color={p.paper} arrowGround={p.gold} arrowInk={p.navy} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 2. The statement
// ---------------------------------------------------------------------------------------------

const Statement: React.FC = () => (
  <Slide ground={p.coral}>
    {/* `spaces.impact.statement.title`, the question the space asks on joining */}
    <Overline color={p.navy}>Is this you?</Overline>

    {/* `impact.hero.lead.v2`, its first sentence */}
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        ...headline(110, p.navy),
        whiteSpace: 'nowrap',
      }}
    >
      <div>You built your</div>
      <div>life around</div>
      <div>helping others,</div>
      <div>and you want</div>
      <div>someone who</div>
      <div>
        <Marked color={p.paper}>did too</Marked>.
      </div>
    </div>

    <Footer color={p.navy} arrowGround={p.navy} arrowInk={p.gold} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 3. The paths
// ---------------------------------------------------------------------------------------------

/**
 * The four paths of docs/spaces.md §5.1, each with the sentence a profile explains it by (`pathAbout`
 * in web/lib/spaces/labels.ts, the "them" forms).
 */
const PATHS: {label: string; about: string; emoji: string}[] = [
  {
    label: 'Through their work',
    about: 'A job or career chosen for what it does for others.',
    emoji: 'Briefcase',
  },
  {
    label: 'Through their giving',
    about: 'A standing commitment to give a share of what they earn.',
    emoji: 'Wrapped gift',
  },
  {
    label: 'Through their time',
    about: 'Regular unpaid work: volunteering, organising, running a project.',
    emoji: 'Hourglass not done',
  },
  {
    label: 'Or preparing to',
    about: 'Studying, changing career or learning how to help, and not there yet.',
    emoji: 'Books',
  },
]

const Paths: React.FC = () => (
  <Slide ground={p.paper}>
    {/* `impact.steps.search` */}
    <div style={{...headline(78, p.navy), whiteSpace: 'nowrap'}}>
      <div>Everyone you find here</div>
      <div>
        is <Marked color={p.coral}>impact-driven</Marked>.
      </div>
    </div>

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        marginTop: 30,
      }}
    >
      {PATHS.map((path, i) => (
        <div
          key={path.label}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 32,
            padding: '30px 0',
            borderTop: i ? `2px solid ${p.onPaperLine}` : undefined,
          }}
        >
          <div>
            <div style={{...headline(54, p.navy), lineHeight: 1.1}}>{path.label}</div>
            <div style={{...text(31, p.onPaperMuted), marginTop: 10, maxWidth: 740}}>
              {path.about}
            </div>
          </div>
          <Emoji name={path.emoji} size={84} />
        </div>
      ))}
    </div>

    <Footer color={p.navy} arrowGround={p.navy} arrowInk={p.gold} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 4. The numbers
// ---------------------------------------------------------------------------------------------

const Numbers: React.FC<{figures: SpaceFigure[]; asOf: string}> = ({figures, asOf}) => (
  <Slide ground={p.navy}>
    {/* `impact.whos_here.heading` */}
    <div style={{...headline(70, p.paper), whiteSpace: 'nowrap'}}>The people you'd be joining</div>

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        marginTop: 20,
      }}
    >
      {figures.slice(0, 4).map((f, i) => (
        <div
          key={f.kind}
          style={{
            display: 'flex',
            alignItems: 'baseline',
            gap: 36,
            padding: '30px 0 28px',
            borderTop: i ? `2px solid ${p.onNavyLine}` : undefined,
          }}
        >
          {/* One column for the numerals, so the labels start on one line down the slide. */}
          <div style={{...headline(150, p.gold), lineHeight: 1, width: 380, flexShrink: 0}}>
            {f.value}
          </div>
          <div style={{...text(40, p.paper, 500), lineHeight: 1.2}}>{f.label}</div>
        </div>
      ))}
    </div>

    <div style={{...text(26, p.onNavyMuted), marginBottom: 40}}>
      Figures of the Impact space, {asOf}: compassmeet.com/stats
    </div>

    <Footer color={p.paper} arrowGround={p.gold} arrowInk={p.navy} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 5. The address
// ---------------------------------------------------------------------------------------------

const Address: React.FC = () => (
  <Slide ground={p.gold}>
    <Wordmark color={p.navy} />

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      {/* `impact.last_call.line` */}
      <div style={{...headline(118, p.navy), whiteSpace: 'nowrap'}}>
        <div>Nobody here</div>
        <div>asks why</div>
        <div>
          <Marked color={p.paper}>you bother</Marked>
        </div>
      </div>

      <div
        style={{
          alignSelf: 'flex-start',
          marginTop: 96,
          padding: '26px 48px',
          borderRadius: 999,
          background: p.navy,
          ...text(46, p.gold, 700),
        }}
      >
        {ADDRESS}
      </div>
    </div>

    {/* The standing facts, as the link cards and the footer of the site state them. */}
    <div style={text(32, p.onPaperMuted)}>Free, no ads, no paywall. Non-profit, open source.</div>
  </Slide>
)

export const SpacePostImpact: React.FC<SpacePostProps> = ({slide, figures, asOf}) => {
  if (slide === 1) return <Cover />
  if (slide === 2) return <Statement />
  if (slide === 3) return <Paths />
  if (slide === 4) return <Numbers figures={figures} asOf={asOf} />
  return <Address />
}
