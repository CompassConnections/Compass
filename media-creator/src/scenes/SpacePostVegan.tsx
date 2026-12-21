import React from 'react'
import {Emoji} from '../components/Emoji'
import {
  Footer as PostFooter,
  headline,
  Marked,
  Slide,
  SpaceFigure,
  SpacePostProps,
  text,
  Wordmark,
} from '../components/SpacePostParts'
import {spacePalettes} from '../theme'

// The Instagram post about the Vegan space: a carousel of five 4:5 slides (1080×1350), rendered as
// stills by `npm run render:space vegan` into out/space-vegan/ (README, "Space posts").
//
//   1 cover    the page's headline over the animals
//   2 dates    three questions a vegan hears on a first date, then the page's answer
//   3 rule     everyone here is vegan, and every reason is welcome
//   4 numbers  who you'd be joining, from the live figures of the space
//   5 address  the page's last line, and where to go
//
// What a slide may say:
//  - The wording is the Vegan page's (web/components/home/home-content.ts, `space === 'vegan'`) and
//    the rule of docs/spaces.md §4. A slide cannot promise what the page does not say. "Vegan" is the
//    entry rule, read from the profile: never "verified vegans".
//  - The numbers of slide 4 are not written here. The render script reads them from the live `stats`
//    endpoint under the same floors as the page, and passes them as `figures`.
//  - No member's face or profile. That needs both halves of "Let Compass feature your profile"
//    (README, "Profile scroll b-roll"), and a carousel does not need it.
//
// What it looks like, and why it is not the link card (scenes/OgCard.tsx):
//  - Its own palette (`spacePalettes.vegan`), flat grounds that change from slide to slide, and
//    emoji as large stickers. The headlines keep the site's display face and its curve under the
//    marked words; the Compass mark is on every slide. Those are what ties it to the site.
//  - 84px of margin: the profile grid crops a 4:5 post to 3:4, about 34px off each side.
//  - Each of the three space posts gets a scene and a palette of its own, so they do not look like
//    one post three times. What they share is `Emoji`, the frame and type of
//    components/SpacePostParts.tsx, and the order of the slides. This one is the illustrated one:
//    animals in discs, speech bubbles, tiles of colour.

const p = spacePalettes.vegan

const ADDRESS = 'compassmeet.com/vegan'

const Footer: React.FC<{color: string; arrowGround: string; arrowInk: string}> = (props) => (
  <PostFooter address={ADDRESS} {...props} />
)

/** A rounded label with an emoji in front: the name of the space on the cover, a reason on slide 3. */
const Pill: React.FC<{
  emoji: string
  children: string
  ground: string
  color: string
  size?: number
}> = ({emoji, children, ground, color, size = 34}) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: Math.round(size * 0.36),
      padding: `${Math.round(size * 0.42)}px ${Math.round(size * 0.82)}px`,
      paddingLeft: Math.round(size * 0.6),
      borderRadius: 999,
      background: ground,
    }}
  >
    <Emoji name={emoji} size={Math.round(size * 1.24)} />
    <div style={text(size, color, 700)}>{children}</div>
  </div>
)

// ---------------------------------------------------------------------------------------------
// 1. Cover
// ---------------------------------------------------------------------------------------------

/** The animals of the cover: who the headline is about. A disc each, set like stickers. */
const ANIMALS: {
  name: string
  ground: string
  d: number
  x: number
  y: number
  rotate: number
}[] = [
  {name: 'Pig face', ground: p.pink, d: 300, x: 0, y: 34, rotate: -8},
  {name: 'Cow face', ground: p.sky, d: 250, x: 262, y: 150, rotate: 6},
  {name: 'Chicken', ground: p.sun, d: 270, x: 448, y: 0, rotate: -4},
  {name: 'Ewe', ground: p.cream, d: 236, x: 676, y: 176, rotate: 7},
]

const Cover: React.FC = () => (
  <Slide ground={p.forest}>
    <Pill emoji="Seedling" ground={p.lime} color={p.forest}>
      The Vegan space
    </Pill>

    <div style={{flex: 1, display: 'flex', alignItems: 'center'}}>
      <div style={{position: 'relative', width: 912, height: 420}}>
        {ANIMALS.map((a) => (
          <div
            key={a.name}
            style={{
              position: 'absolute',
              left: a.x,
              top: a.y,
              width: a.d,
              height: a.d,
              borderRadius: '50%',
              background: a.ground,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Emoji name={a.name} size={Math.round(a.d * 0.68)} rotate={a.rotate} />
          </div>
        ))}
        <Emoji
          name="Sparkles"
          size={84}
          rotate={10}
          style={{position: 'absolute', left: 318, top: 26}}
        />
        <Emoji
          name="Green heart"
          size={78}
          rotate={-12}
          style={{position: 'absolute', left: 740, top: 62}}
        />
      </div>
    </div>

    {/* The page's headline (`vegan.hero.headline`), broken by hand so the marked words share a line. */}
    <div style={{...headline(79, p.cream), whiteSpace: 'nowrap', marginBottom: 76}}>
      <div>Find a partner and close</div>
      <div>friends who can't ignore</div>
      <div>
        the <Marked color={p.lime}>suffering of animals</Marked>.
      </div>
    </div>

    <Footer color={p.cream} arrowGround={p.lime} arrowInk={p.forest} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 2. The first dates
// ---------------------------------------------------------------------------------------------

const QUESTIONS: {
  line: string
  emoji: string
  ground: string
  side: 'left' | 'right'
  rotate: number
}[] = [
  {
    line: 'But where do you get your protein?',
    emoji: 'Thinking face',
    ground: p.pink,
    side: 'left',
    rotate: -2,
  },
  {
    line: 'I could never give up cheese.',
    emoji: 'Cheese wedge',
    ground: p.sun,
    side: 'right',
    rotate: 1.5,
  },
  {
    line: 'So you just eat salad?',
    emoji: 'Green salad',
    ground: p.sky,
    side: 'left',
    rotate: -1,
  },
]

const Dates: React.FC = () => (
  <Slide ground={p.cream}>
    <div style={{...text(30, p.onCreamMuted, 700), letterSpacing: '0.08em'}}>
      ON EVERY OTHER FIRST DATE
    </div>

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        // Wider than the part of a sticker that stands above its bubble, so it never touches the
        // bubble before.
        gap: 76,
      }}
    >
      {QUESTIONS.map((q) => (
        <div
          key={q.line}
          style={{
            position: 'relative',
            alignSelf: q.side === 'left' ? 'flex-start' : 'flex-end',
            transform: `rotate(${q.rotate}deg)`,
            background: q.ground,
            padding: '34px 46px',
            // A speech bubble: the corner on the speaker's side stays almost square.
            borderRadius: q.side === 'left' ? '46px 46px 46px 10px' : '46px 46px 10px 46px',
            ...text(46, p.forest, 500),
            whiteSpace: 'nowrap',
          }}
        >
          {q.line}
          <Emoji
            name={q.emoji}
            size={100}
            rotate={q.side === 'left' ? 10 : -10}
            style={{
              position: 'absolute',
              top: -44,
              ...(q.side === 'left' ? {right: -60} : {left: -60}),
            }}
          />
        </div>
      ))}
    </div>

    {/* The page's lead: "Here you don't have to compromise or explain why you're vegan." */}
    <div style={{...headline(76, p.forest), whiteSpace: 'nowrap', marginBottom: 72}}>
      <div>Here, you don't have to</div>
      <div>
        explain <Marked color={p.leaf}>why you're vegan</Marked>.
      </div>
    </div>

    <Footer color={p.forest} arrowGround={p.forest} arrowInk={p.lime} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 3. The rule
// ---------------------------------------------------------------------------------------------

/** docs/spaces.md §4: "Every vegan is welcome, whatever their reason: animals, the environment, health." */
const REASONS: {emoji: string; label: string}[] = [
  {emoji: 'Pig face', label: 'The animals'},
  {emoji: 'Globe showing europe-africa', label: 'The planet'},
  {emoji: 'Green heart', label: 'Your health'},
]

const Rule: React.FC = () => (
  <Slide ground={p.lime}>
    <div style={{...text(30, p.onCreamMuted, 700), letterSpacing: '0.08em'}}>THE ENTRY RULE</div>

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      {/* `vegan.steps.search`: "Everyone you find here is vegan." */}
      <div style={{...headline(118, p.forest), whiteSpace: 'nowrap', position: 'relative'}}>
        <Emoji
          name="Seedling"
          size={230}
          rotate={12}
          style={{position: 'absolute', right: 0, top: 150}}
        />
        <div>Everyone you</div>
        <div>find here</div>
        <div>
          <Marked color={p.leaf}>is vegan</Marked>.
        </div>
      </div>

      {/* docs/spaces.md §4: the rule is read from the profile, and "Is not vegan" is a report
          reason inside the space. */}
      <div style={{...text(40, p.forest), marginTop: 56, maxWidth: 860}}>
        Not a filter to remember: the rule to get in. If someone isn't vegan, members can report it.
      </div>

      <div style={{...text(30, p.onCreamMuted, 700), letterSpacing: '0.08em', marginTop: 72}}>
        WHATEVER YOUR REASON
      </div>
      <div style={{display: 'flex', gap: 16, marginTop: 24}}>
        {REASONS.map((r) => (
          <Pill key={r.label} emoji={r.emoji} ground={p.cream} color={p.forest} size={32}>
            {r.label}
          </Pill>
        ))}
      </div>
    </div>

    <Footer color={p.forest} arrowGround={p.forest} arrowInk={p.lime} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 4. The numbers
// ---------------------------------------------------------------------------------------------

const FIGURE_LOOK: Record<SpaceFigure['kind'], {emoji: string; ground: string}> = {
  members: {emoji: 'Seedling', ground: p.lime},
  countries: {emoji: 'Globe showing europe-africa', ground: p.sky},
  words: {emoji: 'Writing hand', ground: p.sun},
  replies: {emoji: 'Speech balloon', ground: p.pink},
  relationship: {emoji: 'Green heart', ground: p.pink},
  // Not a figure of this space; here so the table covers every kind.
  effectiveAltruists: {emoji: 'Sparkles', ground: p.sky},
}

const Numbers: React.FC<{figures: SpaceFigure[]; asOf: string}> = ({figures, asOf}) => (
  <Slide ground={p.cream}>
    {/* `vegan.whos_here.heading` */}
    <div style={headline(88, p.forest)}>Who you'd be joining</div>

    <div
      style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gridAutoRows: '1fr',
        gap: 24,
        marginTop: 52,
        marginBottom: 30,
      }}
    >
      {figures.slice(0, 4).map((f, i) => {
        const look = FIGURE_LOOK[f.kind]
        // An odd figure out takes the full width, so the grid never ends on a hole.
        const alone = figures.length % 2 === 1 && i === Math.min(figures.length, 4) - 1
        return (
          <div
            key={f.kind}
            style={{
              position: 'relative',
              gridColumn: alone ? '1 / -1' : undefined,
              background: look.ground,
              borderRadius: 44,
              padding: '36px 40px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
            }}
          >
            <Emoji
              name={look.emoji}
              size={104}
              rotate={i % 2 ? 8 : -8}
              style={{position: 'absolute', top: 32, right: 34}}
            />
            <div style={{...headline(132, p.forest), lineHeight: 1}}>{f.value}</div>
            <div style={{...text(36, p.forest, 500), marginTop: 10}}>{f.label}</div>
          </div>
        )
      })}
    </div>

    <div style={{...text(26, p.onCreamMuted), marginBottom: 40}}>
      Figures of the Vegan space, {asOf}: compassmeet.com/stats
    </div>

    <Footer color={p.forest} arrowGround={p.forest} arrowInk={p.lime} />
  </Slide>
)

// ---------------------------------------------------------------------------------------------
// 5. The address
// ---------------------------------------------------------------------------------------------

const Address: React.FC = () => (
  <Slide ground={p.forest}>
    <Wordmark color={p.cream} />

    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <div style={{position: 'relative', width: 420, height: 270}}>
        <Emoji
          name="Fork and knife with plate"
          size={250}
          style={{position: 'absolute', left: 0}}
        />
        <Emoji
          name="Avocado"
          size={128}
          rotate={-14}
          style={{position: 'absolute', left: 226, top: 6}}
        />
        <Emoji
          name="Carrot"
          size={116}
          rotate={12}
          style={{position: 'absolute', left: 290, top: 140}}
        />
      </div>

      {/* `vegan.last_call.line` */}
      <div style={{...headline(100, p.cream), whiteSpace: 'nowrap', marginTop: 36}}>
        <div>Dinner</div>
        <div>
          <Marked color={p.lime}>without the debate</Marked>
        </div>
      </div>

      <div
        style={{
          alignSelf: 'flex-start',
          marginTop: 84,
          padding: '26px 48px',
          borderRadius: 999,
          background: p.lime,
          ...text(46, p.forest, 700),
        }}
      >
        {ADDRESS}
      </div>
    </div>

    {/* The standing facts, as the link cards and the footer of the site state them. */}
    <div style={text(32, p.onForestMuted)}>Free, no ads, no paywall. Non-profit, open source.</div>
  </Slide>
)

export const SpacePostVegan: React.FC<SpacePostProps> = ({slide, figures, asOf}) => {
  if (slide === 1) return <Cover />
  if (slide === 2) return <Dates />
  if (slide === 3) return <Rule />
  if (slide === 4) return <Numbers figures={figures} asOf={asOf} />
  return <Address />
}
