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

// The Instagram post about the Covid-conscious space: a carousel of 4:5 slides (1080×1350), rendered
// as stills by `npm run render:space covid-conscious` into out/space-covid-conscious/ (README,
// "Space posts").
//
//   1 cover    the page's headline, under the precautions as a profile prints them
//   2 profile  precautions are on the profile, so you know before you write
//   3 rule     everyone here takes precautions, and nothing is checked
//   4 choice   you decide who can find you
//   5 numbers  who you'd be joining; left out while the space is under the page's floors
//   6 address  the page's last line, and where to go
//
// What a slide may say: the wording rules of docs/covid-conscious-space.md §6.1 hold here as on the
// page, since the post speaks to the same people.
//  - Describe the members, never the people outside: nothing about anyone who "moved on".
//  - Promise no safety. Never "safe", "verified" or "covid-safe": nothing is checked, and slide 3
//    says so in the page's words.
//  - No health claim: not what a precaution prevents, not what COVID does.
//  - Practice, not illness: nothing implies a member is ill.
//  - "COVID" for the illness, "covid-conscious" for the people, "Covid-conscious space" for the name.
//  The sentences are the page's (web/components/home/home-content.ts, `space === 'covid-conscious'`)
//  and its rules block (web/components/spaces/space-rules.tsx); the precautions are the short forms a
//  profile prints (docs/covid-conscious-space.md §4).
//  - No member's face or profile (README, "Profile scroll b-roll"). The card of slide 2 is a drawing
//    of the section, with the form's own choices and no person's words.
//
// What it looks like: the checklist one of the three posts. Ticks, a profile card and a switch, in
// cool colours (`spacePalettes['covid-conscious']`). No animals in discs and no speech bubbles (the
// Vegan post's), no slide of type alone (the Impact post's).

const p = spacePalettes['covid-conscious']

const ADDRESS = 'compassmeet.com/covid-conscious'

const Footer: React.FC<{color: string; arrowGround: string; arrowInk: string}> = (props) => (
  <PostFooter address={ADDRESS} {...props} />
)

/** A tick in a disc: the mark of this post. */
const Tick: React.FC<{size: number; ground: string; ink: string}> = ({size, ground, ink}) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: '50%',
      background: ground,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke={ink}
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
)

// ---------------------------------------------------------------------------------------------
// 1. Cover
// ---------------------------------------------------------------------------------------------

/**
 * Precautions as a profile and a card in the space print them (docs/covid-conscious-space.md §4,
 * "On the profile and the card"), set like stickers.
 */
const STICKERS: {label: string; ground: string; x: number; y: number; rotate: number}[] = [
  {label: 'Masks indoors', ground: p.white, x: 268, y: 26, rotate: 3},
  {label: 'No indoor dining', ground: p.sun, x: 352, y: 150, rotate: -4},
  {label: 'Clean air at home', ground: p.aqua, x: 96, y: 284, rotate: 2},
  {label: 'Masks in outdoor crowds', ground: p.violet, x: 250, y: 408, rotate: -2},
]

const Cover: React.FC = () => (
  <Slide ground={p.lilac}>
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 14,
        padding: '14px 30px 14px 20px',
        borderRadius: 999,
        background: p.indigo,
      }}
    >
      <Emoji name="Face with medical mask" size={44} />
      <div style={text(34, p.lilac, 700)}>The Covid-conscious space</div>
    </div>

    <div style={{flex: 1, display: 'flex', alignItems: 'center'}}>
      <div style={{position: 'relative', width: 912, height: 500}}>
        <Emoji
          name="Face with medical mask"
          size={236}
          rotate={-8}
          style={{position: 'absolute', left: 0, top: 6}}
        />
        {STICKERS.map((sticker) => (
          <div
            key={sticker.label}
            style={{
              position: 'absolute',
              left: sticker.x,
              top: sticker.y,
              transform: `rotate(${sticker.rotate}deg)`,
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              padding: '18px 36px 18px 20px',
              borderRadius: 999,
              background: sticker.ground,
              whiteSpace: 'nowrap',
            }}
          >
            <Tick size={52} ground={p.indigo} ink={p.white} />
            <div style={text(40, p.indigo, 700)}>{sticker.label}</div>
          </div>
        ))}
      </div>
    </div>

    {/* The page's headline (`covid-conscious.hero.headline`), broken so the marked words share a line. */}
    <div style={{...headline(75, p.indigo), whiteSpace: 'nowrap', marginBottom: 76}}>
      <div>Find a partner and</div>
      <div>close friends who</div>
      <div>
        <Marked color={p.teal}>still take COVID seriously</Marked>.
      </div>
    </div>

    <Footer color={p.indigo} arrowGround={p.indigo} arrowInk={p.aqua} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 2. The profile
// ---------------------------------------------------------------------------------------------

const CARD_PRECAUTIONS = ['Masks indoors', 'No indoor dining', 'Clean air at home']

const cardLabel: React.CSSProperties = {
  ...text(26, p.onLightMuted, 700),
  letterSpacing: '0.08em',
}

const Profile: React.FC = () => (
  <Slide ground={p.teal}>
    {/* `spaces.covid-conscious.rules.profile.title` */}
    <Overline color={p.aqua}>Precautions are on the profile</Overline>

    <div style={{flex: 1, display: 'flex', alignItems: 'center'}}>
      {/* A drawing of the section, not a member's: the form's own choices, and bars where a member's
          words would be. */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          background: p.white,
          borderRadius: 44,
          padding: '44px 48px 48px',
          transform: 'rotate(-1.5deg)',
        }}
      >
        <Emoji
          name="Face with medical mask"
          size={132}
          rotate={12}
          style={{position: 'absolute', right: -22, top: -62}}
        />
        <div style={cardLabel}>PRECAUTIONS</div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 20, marginTop: 24}}>
          {CARD_PRECAUTIONS.map((line) => (
            <div key={line} style={{display: 'flex', alignItems: 'center', gap: 20}}>
              <Tick size={50} ground={p.teal} ink={p.white} />
              <div style={text(42, p.indigo, 500)}>{line}</div>
            </div>
          ))}
        </div>

        <div style={{height: 2, background: 'rgba(35, 31, 92, 0.12)', margin: '36px 0 32px'}} />

        <div style={cardLabel}>WHAT I NEED IN A PARTNER</div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 16, marginTop: 24}}>
          {[100, 92, 58].map((width) => (
            <div
              key={width}
              style={{height: 22, width: `${width}%`, borderRadius: 11, background: p.lilac}}
            />
          ))}
        </div>
      </div>
    </div>

    {/* The end of `spaces.covid-conscious.rules.profile.text`: "so you know before you write." */}
    <div style={{...headline(88, p.lilac), whiteSpace: 'nowrap', marginBottom: 72}}>
      <div>You know</div>
      <div>
        <Marked color={p.sun}>before you write</Marked>.
      </div>
    </div>

    <Footer color={p.lilac} arrowGround={p.aqua} arrowInk={p.indigo} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 3. The rule
// ---------------------------------------------------------------------------------------------

const Rule: React.FC = () => (
  <Slide ground={p.violet}>
    <Overline color={p.onLightMuted}>The entry rule</Overline>

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <Emoji name="Check mark button" size={150} rotate={-6} style={{marginBottom: 40}} />

      {/* `covid-conscious.steps.search` */}
      <div style={{...headline(104, p.indigo), whiteSpace: 'nowrap'}}>
        <div>Everyone here</div>
        {/* Room under the curve, which the next line's capitals would otherwise run into. */}
        <div style={{marginBottom: 18}}>
          <Marked color={p.teal}>takes precautions</Marked>
        </div>
        <div>against COVID.</div>
      </div>

      {/* `spaces.covid-conscious.rules.honest.text`, word for word: it promises no safety. */}
      <div style={{...text(40, p.indigo), marginTop: 56, maxWidth: 880}}>
        We cannot check what anyone does day to day. If someone here takes no precautions, any
        member can report it.
      </div>
    </div>

    <Footer color={p.indigo} arrowGround={p.indigo} arrowInk={p.aqua} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 4. The choice
// ---------------------------------------------------------------------------------------------

const Choice: React.FC = () => (
  <Slide ground={p.lilac}>
    <Overline color={p.onLightMuted}>Your choice</Overline>

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      {/* `spaces.covid-conscious.rules.find.title` */}
      <div style={{...headline(104, p.indigo), whiteSpace: 'nowrap'}}>
        <div>You decide who</div>
        <div>
          <Marked color={p.teal}>can find you</Marked>.
        </div>
      </div>

      {/* The switch of the settings (`settings.spaces.find.only_switch`), drawn on. */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 32,
          marginTop: 72,
          padding: '40px 44px',
          borderRadius: 40,
          background: p.white,
        }}
      >
        <div style={text(42, p.indigo, 700)}>Only my spaces can find me</div>
        <div
          style={{
            position: 'relative',
            width: 116,
            height: 64,
            borderRadius: 32,
            background: p.teal,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              position: 'absolute',
              right: 7,
              top: 7,
              width: 50,
              height: 50,
              borderRadius: '50%',
              background: p.white,
            }}
          />
        </div>
      </div>

      {/* `spaces.covid-conscious.rules.find.text` */}
      <div style={{...text(40, p.indigo), marginTop: 40, maxWidth: 860}}>
        Meet only covid-conscious people, or stay open to everyone on Compass.
      </div>
    </div>

    <Footer color={p.indigo} arrowGround={p.indigo} arrowInk={p.aqua} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 5. The numbers
// ---------------------------------------------------------------------------------------------

const BAR_GROUNDS = [p.white, p.aqua, p.sun, p.violet]

const Numbers: React.FC<{figures: SpaceFigure[]; asOf: string}> = ({figures, asOf}) => (
  <Slide ground={p.teal}>
    {/* `covid-conscious.whos_here.heading` */}
    <div style={headline(88, p.lilac)}>Who you'd be joining</div>

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 22,
      }}
    >
      {figures.slice(0, 4).map((f, i) => (
        <div
          key={f.kind}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 32,
            // More above than below: the numerals have no descender, and sat high in an even box.
            padding: '32px 40px 16px',
            borderRadius: 36,
            background: BAR_GROUNDS[i],
          }}
        >
          <div style={{...headline(112, p.indigo), lineHeight: 1, width: 290, flexShrink: 0}}>
            {f.value}
          </div>
          <div style={{...text(36, p.indigo, 500), lineHeight: 1.2}}>{f.label}</div>
        </div>
      ))}
    </div>

    <div style={{...text(26, p.onDarkMuted), marginBottom: 40}}>
      Figures of the Covid-conscious space, {asOf}: compassmeet.com/stats
    </div>

    <Footer color={p.lilac} arrowGround={p.aqua} arrowInk={p.indigo} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 6. The address
// ---------------------------------------------------------------------------------------------

const Address: React.FC = () => (
  <Slide ground={p.indigo}>
    <Wordmark color={p.lilac} />

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <div style={{position: 'relative', width: 380, height: 230}}>
        <Emoji
          name="Face with medical mask"
          size={220}
          rotate={-6}
          style={{position: 'absolute', left: 0, top: 0}}
        />
        <Emoji
          name="Sparkling heart"
          size={112}
          rotate={12}
          style={{position: 'absolute', left: 206, top: 0}}
        />
      </div>

      {/* `covid-conscious.last_call.line` */}
      <div style={{...headline(76, p.lilac), whiteSpace: 'nowrap', marginTop: 44}}>
        <div>Nobody here asks</div>
        <div>
          <Marked color={p.aqua}>when you'll stop masking</Marked>
        </div>
      </div>

      <div
        style={{
          alignSelf: 'flex-start',
          marginTop: 84,
          padding: '26px 46px',
          borderRadius: 999,
          background: p.aqua,
          ...text(44, p.indigo, 700),
        }}
      >
        {ADDRESS}
      </div>
    </div>

    {/* The standing facts, as the link cards and the footer of the site state them. */}
    <div style={text(32, p.onDarkMuted)}>Free, no ads, no paywall. Non-profit, open source.</div>
  </Slide>
)

export const SpacePostCovidConscious: React.FC<SpacePostProps> = ({slide, figures, asOf}) => {
  if (slide === 1) return <Cover />
  if (slide === 2) return <Profile />
  if (slide === 3) return <Rule />
  if (slide === 4) return <Choice />
  if (slide === 5) return <Numbers figures={figures} asOf={asOf} />
  return <Address />
}
