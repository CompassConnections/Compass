import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {ownImageUrlOrUndefined} from 'common/util/image-url'
import React, {type CSSProperties, type ReactNode} from 'react'
import {createT} from 'shared/locale'

/**
 * The shared design system for every Compass email.
 *
 * Every email is a letter: no painted surface, everything on the left margin, one heading that says
 * what happened, at most one filled button, a small footer. It is the mail-safe translation of
 * `docs/ui-guidelines.md` and the tokens in `web/styles/tokens.css`: navy ink, the gold accent used
 * once (the rule beside a quote), Newsreader over Atkinson Hyperlegible Next, pill buttons, hairlines
 * instead of boxes. Templates compose the components below rather than re-typing inline styles — the
 * reason the old templates drifted (an olive `#dee5b2` border in a palette with no olive in it, three
 * different quote treatments, boxes nested inside boxes) is that every one of them specced its own
 * chrome from scratch.
 *
 * What these emails used to be, and must not grow back into: a bordered card centred in the reading
 * pane, a tracked-out uppercase badge above a "Hi {name}," headline above a lead that repeated the
 * subject line, and a row of eight social logos underneath. That is the template-kit look, and the
 * anti-pattern list in the guidelines names most of it.
 *
 * Mail constraints that shape all of this:
 *  - Inline styles only. Class names exist solely as hooks for the dark-mode media query below.
 *  - No flexbox, no gradients that need to survive Outlook, no box-shadow worth relying on.
 *  - No boxes. Someone else's words get a rule (`Quote`), a person gets a photo (`Person`), a group
 *    gets a heading and a hairline (`SectionTitle`).
 */

// ─── Tokens ───────────────────────────────────────────────────────────────────

/**
 * Light-theme values of the site's palette (`web/styles/tokens.css`, the navy and gold theme),
 * mirrored here because mail cannot read CSS variables. The keys keep the names of the old ramps,
 * which the templates use throughout; the comment on each says which role it stands for.
 */
export const palette = {
  canvas0: '#ffffff',
  canvas50: '#ffffff', // surface: cards / the email sheet
  canvas100: '#f5f5f5', // page background
  canvas200: '#e3e5e8', // line: tags, borders (navy at 12% over white, precomputed)
  canvas300: '#d6d9dd',
  canvas950: '#272e3a', // surface-inverse: the slate band
  ink500: '#667079', // fg-subtle
  ink600: '#59616a', // fg-muted: body
  ink800: '#1c2632', // running text on an unpainted ground
  ink900: '#001026', // fg: headings
  primary50: '#f8f5ee', // accent-soft, precomputed over white
  primary100: '#f1ead9',
  primary200: '#e3d6bb',
  primary300: '#c5ad81',
  primary500: '#c5ad81', // accent: the gold. Never text on a light ground (2.2:1)
  primary600: '#001026', // = --color-primary, the button fill; white on this is 19:1
  primary700: '#715b37', // = --color-accent-fg; the eyebrow and link colour, 6.5:1 on white
  /** `line` over the sheet, precomputed because mail has no alpha. For rules drawn *on* the sheet. */
  hairline: '#e3e5e8',
  /** The lighter divider used inside a card. */
  rule: '#eeeeee',
} as const

/**
 * Newsreader for headings and Atkinson Hyperlegible Next for everything else — the same pairing the
 * site uses (`web/pages/_document.tsx`). It was DM Sans here until the site moved its body face. Both are
 * requested in `EmailShell`'s <Head/>; the fallbacks matter more than the request does, since only Apple
 * Mail and a handful of others will actually fetch a webfont.
 *
 * Note this is a deliberate change from the old templates, which asked for Cormorant Garamond. The site
 * moved its headings to Newsreader (see the note in `web/pages/_document.tsx`) and kept Cormorant only
 * for the wordmark, which the emails no longer carry: the sender line says Compass, and the heading
 * is the first thing in the message.
 */
export const fonts = {
  heading: "'Newsreader', Georgia, 'Times New Roman', Times, serif",
  body: "'Atkinson Hyperlegible Next', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
} as const

/**
 * The picture to show for a member, falling back to the same placeholder the web app draws when someone
 * has no photo (`web/components/widgets/avatar.tsx`): their initial on a flat ground, served as a PNG by
 * ui-avatars.
 *
 * Mail clients render `<img>` and essentially nothing else reliably — a CSS-drawn initial is not an
 * option — so the fallback has to be an image too. It used to be `/images/default-avatar.png`, a blank
 * silhouette that reads as an empty circle sitting next to members who do have a photo.
 */
export const avatarSrc = (avatarUrl: string | null | undefined, name?: string | null) =>
  ownImageUrlOrUndefined(avatarUrl) ??
  `https://ui-avatars.com/api/?name=${encodeURIComponent((name || 'U')[0])}&size=128&format=png`

// ─── Shell ────────────────────────────────────────────────────────────────────

/**
 * No background on the page itself, and no painted surface anywhere in the message.
 *
 * It used to be canvas-100, mirroring the site's page ground. In a browser that reads as a page; in a
 * mail client it reads as a wash across the entire reading pane, because the client's own chrome
 * is what surrounds it and the colour has nothing to be the edge of. Leaving it unset lets the client's
 * ground show through in both themes.
 */
export const main: CSSProperties = {
  fontFamily: fonts.body,
  color: palette.ink800,
  margin: '0',
  padding: '0',
  wordSpacing: 'normal',
}

interface ShellProps {
  /** The inbox preview line. */
  preview: string
  children: ReactNode
  /**
   * Where the footer's unsubscribe link goes. Leave it out and there is no footer at all: for the one
   * notice sent to someone who is not a member, who has no subscription to end (`unfinished-signup`).
   */
  unsubscribeUrl?: string
  email?: string
  locale?: string
}

/** The letter's column: 560px so 16px body copy stays under ~75 characters. */
export const plainContainer: CSSProperties = {
  margin: '0 auto',
  maxWidth: '560px',
  width: '100%',
  padding: '32px 20px 24px 20px',
}

/**
 * Html + Head + Body + the letter column + the footer, in the one arrangement all of these emails want.
 *
 * Every template used to repeat this stack, which is how two of them ended up without the dark-mode
 * stylesheet and one ended up with a private copy of `main`/`container`/`content` that had drifted from
 * the shared one. There used to be a second arrangement as well (a bordered sheet with a centred
 * wordmark and an icon footer); it is gone, so there is one way for an email to look.
 */
export const EmailShell = ({preview, children, unsubscribeUrl, email, locale}: ShellProps) => (
  <Html>
    <Head>
      {/* Tells the client we have a real dark rendering, so it does not invent one by inverting ours. */}
      <meta name="color-scheme" content="light dark" />
      <meta name="supported-color-schemes" content="light dark" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Atkinson+Hyperlegible+Next:wght@400;500;600&display=swap"
      />
      <style>{DARK_MODE_CSS}</style>
    </Head>
    <Preview>{preview}</Preview>
    <Body style={main} className="cm-body">
      <Container style={plainContainer}>
        <Section style={{textAlign: 'left' as const}}>{children}</Section>
        {unsubscribeUrl && <Footer unsubscribeUrl={unsubscribeUrl} email={email} locale={locale} />}
      </Container>
    </Body>
  </Html>
)

// ─── Typography ───────────────────────────────────────────────────────────────

/**
 * The one h1, and it says what happened: "James sent you a message", not "Hi Martin,". The greeting
 * headline pushed the news down to the third line, under a badge that had already said it once.
 */
export const Heading = ({children, style}: {children: ReactNode; style?: CSSProperties}) => (
  <Text
    className="cm-heading"
    style={{
      fontFamily: fonts.heading,
      fontSize: '24px',
      fontWeight: 600,
      color: palette.ink900,
      letterSpacing: '-0.01em',
      lineHeight: '1.25',
      textAlign: 'left' as const,
      margin: '0 0 16px 0',
      ...style,
    }}
  >
    {children}
  </Text>
)

/**
 * The name of a group inside an email: one saved search above the people it found. `sectionTitle` on
 * the site, with the hairline a section heading keeps there too.
 */
export const SectionTitle = ({children, style}: {children: ReactNode; style?: CSSProperties}) => (
  <Text
    className="cm-heading cm-rule"
    style={{
      fontFamily: fonts.heading,
      fontSize: '18px',
      fontWeight: 600,
      color: palette.ink900,
      lineHeight: '1.35',
      textAlign: 'left' as const,
      margin: '28px 0 14px 0',
      padding: '0 0 8px 0',
      borderBottom: `1px solid ${palette.canvas200}`,
      ...style,
    }}
  >
    {children}
  </Text>
)

/**
 * Running text. ink-800 at 16px: the copy sits on the client's own white, and ink-600 is a
 * secondary-text colour that misses the 7:1 body target in `docs/ui-guidelines.md`.
 */
export const letterParagraph: CSSProperties = {
  fontFamily: fonts.body,
  fontSize: '16px',
  lineHeight: '1.6',
  color: palette.ink800,
  margin: '0 0 16px 0',
}

export const LetterParagraph = ({
  children,
  style,
}: {
  children: ReactNode
  style?: CSSProperties
}) => (
  <Text className="cm-letter" style={{...letterParagraph, ...style}}>
    {children}
  </Text>
)

/**
 * Fine print: the daily-limit note, the community note, the "you can change your vote" line. 14px in
 * fg-muted, not smaller and not fg-subtle: under 14px the quietest grey falls below AA.
 */
export const Muted = ({children, style}: {children: ReactNode; style?: CSSProperties}) => (
  <Text
    className="cm-muted"
    style={{
      fontFamily: fonts.body,
      fontSize: '14px',
      lineHeight: '1.6',
      color: palette.ink600,
      textAlign: 'left' as const,
      margin: '24px 0 0 0',
      ...style,
    }}
  >
    {children}
  </Text>
)

/**
 * A link inside a sentence: underlined, regular weight, primary-700. A bold un-underlined link is a
 * button impersonating a word; in a letter a link should look like one.
 */
export const TextLink = ({
  href,
  children,
  style,
}: {
  href: string
  children: ReactNode
  style?: CSSProperties
}) => (
  <Link
    href={href}
    className="cm-link"
    style={{color: palette.primary700, textDecoration: 'underline', ...style}}
  >
    {children}
  </Link>
)

// ─── Content ──────────────────────────────────────────────────────────────────

/**
 * A member: their photo, their name and at most one line of facts, all one link to their profile.
 *
 * No ring and no card around it. The round photo is the only shape a person needs; the gold ring it
 * used to wear was the accent spent on decoration, and the box before that was a boundary around a
 * boundary. A table rather than floats or flex, because that is what every client lays out the same.
 */
export const Person = ({
  href,
  avatarUrl,
  name,
  meta,
  size = 56,
  style,
}: {
  href: string
  avatarUrl?: string | null
  name: string
  /** One line under the name, e.g. "32, San Francisco" or "@handle". */
  meta?: string
  size?: number
  style?: CSSProperties
}) => (
  <Link
    href={href}
    style={{display: 'block', textDecoration: 'none', margin: '0 0 24px 0', ...style}}
  >
    <table
      role="presentation"
      cellPadding={0}
      cellSpacing={0}
      border={0}
      style={{borderCollapse: 'collapse'}}
    >
      <tbody>
        <tr>
          {/* Always an avatar, falling back to the same initial placeholder the web app draws.
              Rendering the picture only when there is one left avatarless members sitting a line
              higher than their neighbours, since the row's height is the photo's. */}
          <td style={{paddingRight: size > 40 ? '14px' : '12px', verticalAlign: 'middle'}}>
            <Img
              src={avatarSrc(avatarUrl, name)}
              alt=""
              width={size}
              height={size}
              style={{
                width: `${size}px`,
                height: `${size}px`,
                borderRadius: '9999px',
                objectFit: 'cover',
                display: 'block',
                backgroundColor: palette.canvas200,
              }}
            />
          </td>
          <td style={{verticalAlign: 'middle'}}>
            <span
              className="cm-name"
              style={{
                display: 'block',
                fontFamily: fonts.body,
                color: palette.ink900,
                fontWeight: 600,
                fontSize: '16px',
                lineHeight: '1.35',
              }}
            >
              {name}
            </span>
            {meta && (
              <span
                className="cm-muted"
                style={{
                  display: 'block',
                  fontFamily: fonts.body,
                  color: palette.ink600,
                  fontSize: '14px',
                  lineHeight: '1.4',
                }}
              >
                {meta}
              </span>
            )}
          </td>
        </tr>
      </tbody>
    </table>
  </Link>
)

/**
 * Quoted text — a comment, an endorsement, the reader's own objection.
 *
 * A rule and an indent rather than a filled box, which is the fix for the boxed-quote-inside-a-boxed-card
 * that these emails all had. Two nested rounded rectangles read as two separate things the reader has to
 * relate; a rule reads as "this part is someone else's words", which is the entire job. The rule is the
 * one place an email spends the gold accent.
 *
 * `label` is the quote's caption ("Argument against"): it sits on the rule with the words it describes,
 * in sentence case and the body face, not as an uppercase badge in a pill of its own.
 */
export const Quote = ({
  children,
  label,
  style,
}: {
  children: ReactNode
  label?: string
  style?: CSSProperties
}) => (
  <div
    className="cm-quote"
    style={{
      borderLeft: `3px solid ${palette.primary300}`,
      padding: '2px 0 2px 18px',
      margin: '4px 0 24px 0',
      textAlign: 'left' as const,
      ...style,
    }}
  >
    {label && (
      <Text
        className="cm-name"
        style={{
          fontFamily: fonts.body,
          fontSize: '14px',
          fontWeight: 600,
          lineHeight: '1.4',
          color: palette.ink900,
          margin: '0 0 6px 0',
        }}
      >
        {label}
      </Text>
    )}
    <Text
      className="cm-heading"
      style={{
        fontFamily: fonts.heading,
        fontSize: '18px',
        lineHeight: '1.55',
        color: palette.ink900,
        margin: '0',
      }}
    >
      {children}
    </Text>
  </div>
)

// ─── Actions ──────────────────────────────────────────────────────────────────

/**
 * The filled button: navy with a white label, a pill, as on the site (`primary` in
 * `web/styles/tokens.css`). In a dark-mode client it turns white with a dark label: see DARK_MODE_CSS.
 * Weight 500, the weight of every control label on the site; it was 700, and bold on a filled pill is
 * emphasis twice.
 */
export const button: CSSProperties = {
  backgroundColor: palette.primary600,
  borderRadius: '999px',
  color: '#ffffff',
  fontFamily: fonts.body,
  fontSize: '16px',
  fontWeight: 500,
  textDecoration: 'none',
  textAlign: 'center' as const,
  display: 'inline-block',
  // A slate edge, one step lighter than the fill. On a white ground it disappears into the navy. It is
  // there for mail clients that force their own dark mode and ignore DARK_MODE_CSS (Outlook on iOS,
  // the Gmail apps, the preview server's dark toggle): they keep a dark fill dark, so without an edge
  // the navy pill sinks into their near-black ground. They never lighten a background, so a white
  // button is not available there; an outline is.
  border: `1px solid ${palette.ink600}`,
  padding: '11px 23px',
  margin: '0',
}

/**
 * The outlined button: the site's `secondary`, a 1px navy edge and a navy label on no fill. Only ever
 * as the `second` of a `LetterButton`, for a pair of equal alternatives (share on X, share on Facebook).
 */
export const outlineButton: CSSProperties = {
  ...button,
  backgroundColor: 'transparent',
  color: palette.ink900,
  border: `1px solid ${palette.ink900}`,
}

/**
 * An email's one filled button. It stays on the left margin with the text instead of being centred
 * under it, and there is one per email. A second action is quieter: a `TextLink` passed as `aside`,
 * or written into a sentence, or, when it is the same action somewhere else, an outlined `second`.
 */
export const LetterButton = ({
  href,
  children,
  aside,
  second,
  style,
}: {
  href?: string
  children: ReactNode
  /** A quieter second action on the same line, e.g. a "View profile" link. */
  aside?: ReactNode
  /** The same action through another door, as an outlined button beside the filled one. */
  second?: {href: string; label: ReactNode}
  style?: CSSProperties
}) => (
  <Section style={{textAlign: 'left' as const, margin: '4px 0 28px 0', ...style}}>
    {/* The gap to the aside is the button's own right margin, not the aside's left padding, so that
        when a long label (German) pushes the aside onto its own line it starts at the left margin. */}
    <Button
      href={href}
      className="cm-cta"
      style={
        second
          ? {...button, margin: '0 10px 10px 0'}
          : aside
            ? {...button, margin: '0 18px 0 0'}
            : button
      }
    >
      {children}
    </Button>
    {/* Both carry a bottom margin, so that when the pair does not fit one line (a phone, German) the
        second sits under the first with a gap. Callers take those 10px off the margin below. */}
    {second && (
      <Button
        href={second.href}
        className="cm-outline"
        style={{...outlineButton, margin: '0 0 10px 0'}}
      >
        {second.label}
      </Button>
    )}
    {aside && (
      <span
        className="cm-letter"
        style={{
          display: 'inline-block',
          fontFamily: fonts.body,
          fontSize: '16px',
          lineHeight: '1.6',
          color: palette.ink800,
          padding: '10px 0',
        }}
      >
        {aside}
      </span>
    )}
  </Section>
)

/** Martin's sign-off, identical across the founder letters. */
export const Signature = ({title, style}: {title: string; style?: CSSProperties}) => (
  <Text
    style={{
      ...letterParagraph,
      lineHeight: '1.5',
      margin: '24px 0 0 0',
      color: palette.ink900,
      ...style,
    }}
    className="cm-heading"
  >
    Martin Braquet
    <br />
    <span className="cm-muted" style={{fontSize: '14px', color: palette.ink600}}>
      {title}
    </span>
  </Text>
)

// ─── Footer ───────────────────────────────────────────────────────────────────

interface Props {
  email?: string
  unsubscribeUrl: string
  locale?: string
}

/**
 * The footer icon row: where we are, then where we're funded. Each `path` is a redirect defined in
 * `web/next.config.ts`, so the destinations stay in one place rather than being baked into sent mail.
 * The last one, `donate`, is the page itself rather than a redirect.
 * The images live in `web/public/images/` at 512px so they stay sharp on retina clients.
 */
const SOCIAL_LINKS = [
  {path: 'github', file: 'github-logo.png', alt: 'GitHub'},
  {path: 'discord', file: 'discord-logo.png', alt: 'Discord'},
  // Black on transparent, so it disappears on a dark ground unless inverted there.
  {path: 'x', file: 'x-logo.png', alt: 'X', invertOnDark: true},
  {path: 'instagram', file: 'instagram-logo.png', alt: 'Instagram'},
  // One funding link, the one /donate sends people to. Patreon, PayPal, Liberapay and Ko-fi used to
  // follow it here; four more ways to pay under every email was a row of logos, not a choice.
  // It opens the /donate page itself since 2026-12-08 (Martin), not the `/opencollective` short link:
  // the page's button moved to PayPal that day (docs/money-pages.md, decision 2), and a link to the
  // page follows whatever it offers next. Mail already sent keeps the short link, which still lands.
  // A heart, not Open Collective's own mark: the reader has to know this is where to give, and few
  // would recognise the logo. Drawn in the ink colour, so it is inverted on a dark ground like X.
  // A hand holding the heart since 2026-12-02 (Martin): the heart alone, last in a row of logos, read
  // as "like" (the like button is the same outline heart) or as one more network. It is Lucide's
  // `hand-heart`, with the view box trimmed to 23 so it fills the square like the other marks.
  {path: 'donate', file: 'donate-icon.png', alt: 'Donate', invertOnDark: true},
]

/**
 * The footer: under a hairline, the icon row and the one line the law wants.
 *
 * The icons are the only way from an email to the Discord, the code and the donation pages, which is
 * why they stay. They sit on the left margin like everything else, small and at 60%, so they are
 * there for whoever looks without being the loudest thing under a short message. The one email with
 * no footer at all is the notice to a non-member (`unfinished-signup`), where they would be a pitch.
 */
export const Footer = ({email, unsubscribeUrl, locale}: Props) => {
  const t = createT(locale)
  return (
    <Section style={{margin: '32px 0 0 0', textAlign: 'left' as const}}>
      <hr
        style={{border: 'none', borderTop: `1px solid ${palette.canvas200}`, margin: '0 0 16px 0'}}
      />
      <div style={{margin: '0 0 12px 0', lineHeight: '0'}}>
        {SOCIAL_LINKS.map(({path, file, alt, invertOnDark}) => (
          <Link key={path} href={`${DEPLOYED_WEB_URL}/${path}`} target="_blank">
            <Img
              src={`${DEPLOYED_WEB_URL}/images/${file}`}
              width="20"
              height="20"
              alt={alt}
              className={invertOnDark ? 'cm-invert' : undefined}
              style={{
                display: 'inline-block',
                margin: '0 12px 0 0',
                opacity: '0.6',
              }}
            />
          </Link>
        ))}
      </div>
      <Text
        className="cm-muted"
        style={{
          fontFamily: fonts.body,
          fontSize: '13px',
          lineHeight: '1.6',
          color: palette.ink600,
          margin: '0',
        }}
      >
        {t(
          'email.footer.sent_to',
          'The email was sent to {email}. To no longer receive these emails, unsubscribe',
          {email},
        )}{' '}
        <TextLink href={unsubscribeUrl}>{t('email.footer.unsubscribe_link', 'here')}</TextLink>.
      </Text>
    </Section>
  )
}

// ─── Legacy style objects ─────────────────────────────────────────────────────
// Retained so nothing outside this package breaks, and retuned to the tokens above rather than left on
// the old blue-button / white-sheet values.

export const footer = {
  margin: '20px 0',
  textAlign: 'center' as const,
}

export const footerText = {
  fontSize: '11px',
  lineHeight: '22px',
  color: palette.ink500,
  fontFamily: fonts.body,
}

export const blackLinks = {
  color: palette.ink900,
}

// const footerLink = {
// color: 'inherit',
// textDecoration: 'none',
// }

export const logoContainer = {
  padding: '20px 0px 5px 0px',
  textAlign: 'center' as const,
  backgroundColor: palette.canvas50,
}

export const imageContainer = {
  textAlign: 'center' as const,
  margin: '20px 0',
}

export const profileImage = {
  // border: '1px solid #ec489a',
}

/**
 * Dark-mode overrides for email clients that honour `prefers-color-scheme` (Apple Mail, iOS Mail,
 * and Outlook.com among others). `EmailShell` drops it into every template's <Head/>.
 *
 * Emails are built from inline styles because that is what mail clients reliably support, and inline
 * styles beat a stylesheet — hence `!important` throughout. The hooks are the `cm-*` class names on
 * the elements that carry colour. Nothing paints a ground in either theme, so the text sits on the
 * client's own dark background and there is no catch-all: an element with a colour needs a hook.
 *
 * Values are the dark theme of `web/styles/tokens.css`, so the two themes stay one design rather
 * than two. Clients that ignore the media query keep the light email exactly as before.
 */
export const DARK_MODE_CSS = `
  @media (prefers-color-scheme: dark) {
    /* The hooks are written doubled (\`.cm-heading.cm-heading\`) purely for specificity, so none of them
       can lose to a client's own rule for p or span. */
    .cm-heading.cm-heading,
    .cm-name.cm-name { color: #f4f4f5 !important; }
    /* ink-800's dark value for the copy, and the gold for links, since primary-700 is a light-ground
       colour. */
    .cm-letter.cm-letter { color: #dcdce0 !important; }
    .cm-muted.cm-muted, .cm-muted.cm-muted span { color: #b4b4b9 !important; }
    .cm-link.cm-link { color: #c5ad81 !important; }
    /* The gold rule reads correctly on a dark ground as it is; it only needs taking down a step. */
    .cm-quote.cm-quote { border-color: #8a7751 !important; }
    .cm-rule.cm-rule { border-color: #2f3036 !important; }
    /* The navy button would vanish on a dark ground, so it inverts, as it does on the site. Buttons
       wrap their label in a <span> for the Outlook padding hack, so the label needs naming explicitly. */
    .cm-outline.cm-outline { border-color: #f4f4f5 !important; }
    .cm-outline.cm-outline, .cm-outline.cm-outline span { color: #f4f4f5 !important; }
    .cm-cta.cm-cta { background-color: #ffffff !important; border-color: #ffffff !important; }
    .cm-cta.cm-cta, .cm-cta.cm-cta span { color: #0a0a0c !important; }
    hr { border-color: #2f3036 !important; }
    .cm-invert.cm-invert { filter: invert(1) !important; }
  }
`
