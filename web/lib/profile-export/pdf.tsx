import {Document, Font, Image, Link, Page, pdf, StyleSheet, Text, View} from '@react-pdf/renderer'
import React from 'react'
import {DOT_SEPARATOR} from 'web/lib/profile/profile-details'

import {EmbeddedImage, loadPhotos, qrCodePng, toDataUrl} from './images'
import {galleryAnchor, ProfileExport} from './model'
import {Block, Run} from './rich-text'
import {footerLines, rowToText} from './text'

/**
 * The PDF export, laid out in the browser with `@react-pdf/renderer`. Loaded only when someone picks
 * it (`await import('./pdf')`): the renderer is several hundred kilobytes.
 *
 * Made here rather than through the browser's print dialog because the Android and iOS apps have no
 * print dialog to hand it to, and one code path is one layout to keep right. The cost is the fonts:
 * the PDF uses the standard Helvetica and Times faces every reader has, which cover Western European
 * languages but not, for example, Cyrillic or Chinese. Embedding a wider font is the fix if that
 * becomes a need (docs/profile-export.md).
 *
 * The page follows the profile's own order (name, photo, headline, bio, details) and its restraint:
 * one serif for the name and headings, grey for labels, a hairline under each heading, and no colour.
 */

// Whole words only. The default splits long words across lines, which reads as a typo in a name.
Font.registerHyphenationCallback((word) => [word])

const INK = '#1a1a1a'
const MUTED = '#666666'
const RULE = '#dddddd'
const FONT_SIZE = 10.5

const styles = StyleSheet.create({
  page: {
    paddingTop: 48,
    paddingBottom: 56,
    paddingHorizontal: 52,
    fontFamily: 'Helvetica',
    fontSize: FONT_SIZE,
    color: INK,
  },
  // The line height sits on a wrapper and not on the page, and in points rather than unitless.
  // react-pdf turns a unitless line height into points by multiplying it by the font size, and does
  // that again each time it lays a node out anew. On the page it reaches the page number, which is
  // laid out again on every page, so its height compounded until PDFKit refused it past page ten
  // ("unsupported number: -8.98e+21"), and drew it off the page before that. Unitless on a wrapper,
  // it compounds once more on the text inside (double spacing).
  body: {lineHeight: `${FONT_SIZE * 1.45}pt`},
  header: {flexDirection: 'row', gap: 20, marginBottom: 18},
  headerText: {flex: 1},
  name: {fontFamily: 'Times-Roman', fontSize: 30, lineHeight: 1.1, marginBottom: 6},
  summary: {color: MUTED, marginBottom: 10},
  headline: {fontFamily: 'Times-Italic', fontSize: 14, lineHeight: 1.35, marginBottom: 8},
  keywords: {color: MUTED},
  photo: {width: 150, height: 190, objectFit: 'cover', borderRadius: 6},
  section: {marginTop: 18},
  heading: {
    fontFamily: 'Times-Roman',
    fontSize: 15,
    paddingBottom: 4,
    marginBottom: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: RULE,
  },
  paragraph: {marginBottom: 6},
  bioHeading: {fontFamily: 'Helvetica-Bold', marginTop: 4, marginBottom: 4},
  quote: {marginBottom: 6, paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: RULE},
  listItem: {flexDirection: 'row', marginBottom: 2},
  bullet: {width: 14},
  row: {flexDirection: 'row', marginBottom: 4},
  label: {width: 110, color: MUTED},
  value: {flex: 1},
  answer: {marginBottom: 10},
  question: {fontFamily: 'Helvetica-Bold'},
  meta: {color: MUTED, fontSize: 9.5},
  gallery: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  galleryPhoto: {width: 120, height: 150, objectFit: 'cover', borderRadius: 4},
  footer: {
    marginTop: 28,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: RULE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  qr: {width: 64, height: 64},
  footerText: {flex: 1, fontSize: 9.5},
  footerLink: {color: INK},
  footerDate: {color: MUTED, fontSize: 9, marginTop: 2},
  link: {color: INK},
  pageNumber: {position: 'absolute', bottom: 24, right: 52, fontSize: 8, color: MUTED},
})

function Runs(props: {runs: Run[]}) {
  return (
    <>
      {props.runs.map((run, i) => {
        if (run.text === '\n') return <Text key={i}>{'\n'}</Text>
        const fontFamily =
          run.bold && run.italic
            ? 'Helvetica-BoldOblique'
            : run.bold
              ? 'Helvetica-Bold'
              : run.italic
                ? 'Helvetica-Oblique'
                : undefined
        const text = (
          <Text key={i} style={fontFamily ? {fontFamily} : undefined}>
            {run.text}
          </Text>
        )
        return run.href ? (
          <Link key={i} src={run.href} style={styles.link}>
            {text}
          </Link>
        ) : (
          text
        )
      })}
    </>
  )
}

function BioBlock(props: {block: Block}) {
  const {block} = props
  switch (block.type) {
    case 'heading':
      return (
        <Text style={styles.bioHeading}>
          <Runs runs={block.runs} />
        </Text>
      )
    case 'quote':
      return (
        <View style={styles.quote}>
          <Text>
            <Runs runs={block.runs} />
          </Text>
        </View>
      )
    case 'list':
      return (
        <View style={styles.paragraph}>
          {block.items.map((item, i) => (
            <View key={i} style={styles.listItem}>
              <Text style={styles.bullet}>{block.ordered ? `${i + 1}.` : '•'}</Text>
              <Text style={{flex: 1}}>
                <Runs runs={item} />
              </Text>
            </View>
          ))}
        </View>
      )
    case 'paragraph':
      return (
        <Text style={styles.paragraph}>
          <Runs runs={block.runs} />
        </Text>
      )
  }
}

function Section(props: {title: string; children: React.ReactNode}) {
  const [first, ...rest] = React.Children.toArray(props.children)
  return (
    <View style={styles.section}>
      {/* The heading and the first item under it are one unbreakable block, so a heading never ends
          a page alone. (`minPresenceAhead` on the heading did not hold it: it was still left at the
          foot of a page with its section on the next.) */}
      <View wrap={false}>
        <Text style={styles.heading}>{props.title}</Text>
        {first}
      </View>
      {rest}
    </View>
  )
}

function ProfileDocument(props: {
  data: ProfileExport
  photos: EmbeddedImage[]
  qr: EmbeddedImage | null
}) {
  const {data, photos, qr} = props
  const [cover, ...rest] = photos

  // The other photos, right below Details (see galleryAnchor).
  const anchor = galleryAnchor(data)
  const gallery = rest.length > 0 && (
    <Section title={data.labels.photos}>
      <View style={styles.gallery}>
        {rest.map((photo, i) => (
          <Image key={i} style={styles.galleryPhoto} src={toDataUrl(photo)} />
        ))}
      </View>
    </Section>
  )

  return (
    <Document title={data.name} author={data.name} creator="Compass" producer="Compass">
      <Page size="A4" style={styles.page}>
        <View style={styles.body}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.name}>{data.name}</Text>
              {data.summary.length > 0 && (
                <Text style={styles.summary}>{data.summary.join(', ')}</Text>
              )}
              {data.headline && <Text style={styles.headline}>“{data.headline}”</Text>}
              {data.keywords.length > 0 && (
                <Text style={styles.keywords}>{data.keywords.join(', ')}</Text>
              )}
            </View>
            {cover && <Image style={styles.photo} src={toDataUrl(cover)} />}
          </View>

          {data.bio && (
            <Section title={data.labels.about}>
              {data.bio.blocks.map((block, i) => (
                <BioBlock key={i} block={block} />
              ))}
            </Section>
          )}

          {/* Why they are vegan, why they live for others: under the bio, as on the page. */}
          {data.spaceSections.map((section) => (
            <Section key={section.key} title={section.heading}>
              {section.reasons && <Text style={styles.paragraph}>{section.reasons}</Text>}
              {section.words && <Text style={styles.paragraph}>{section.words}</Text>}
              {section.facts.map((fact) => (
                <View key={fact.key} style={styles.row} wrap={false}>
                  <Text style={styles.label}>{fact.label}</Text>
                  <Text style={styles.value}>{fact.items.join(DOT_SEPARATOR)}</Text>
                </View>
              ))}
            </Section>
          ))}

          {anchor === null && gallery}
          {data.sections.map((section) => (
            <React.Fragment key={section.key}>
              <Section title={section.heading}>
                {section.rows.map((row) => (
                  <View key={row.key} style={styles.row} wrap={false}>
                    <Text style={styles.label}>{row.title}</Text>
                    <Text style={styles.value}>{rowToText(row)}</Text>
                  </View>
                ))}
              </Section>
              {section.key === anchor && gallery}
            </React.Fragment>
          ))}

          {data.interests.length > 0 && (
            <Section title={data.labels.interests}>
              <Text>{data.interests.join(', ')}</Text>
            </Section>
          )}
          {data.causes.length > 0 && (
            <Section title={data.labels.causes}>
              <Text>{data.causes.join(', ')}</Text>
            </Section>
          )}

          {(data.links.length > 0 || data.onlineCommunities) && (
            <Section title={data.labels.links}>
              {data.links.map((link, i) => (
                <View key={i} style={styles.row}>
                  <Text style={styles.label}>{link.label}</Text>
                  <Link src={link.url} style={[styles.value, styles.link]}>
                    {link.url}
                  </Link>
                </View>
              ))}
              {data.onlineCommunities && (
                <View style={styles.row}>
                  <Text style={styles.label}>{data.labels.onlineCommunities}</Text>
                  <Text style={styles.value}>{data.onlineCommunities}</Text>
                </View>
              )}
            </Section>
          )}

          {(data.accessibilityNotes || data.healthTicks.length > 0) && (
            <Section title={data.labels.accessibility}>
              {data.healthTicks.length > 0 && <Text>{data.healthTicks.join(DOT_SEPARATOR)}</Text>}
              {data.accessibilityNotes && <Text>{data.accessibilityNotes}</Text>}
            </Section>
          )}

          {data.answers.length > 0 && (
            <Section title={data.labels.answers}>
              {data.answers.map((a, i) => (
                <View key={i} style={styles.answer} wrap={false}>
                  <Text style={styles.question}>{a.question}</Text>
                  <Text>{a.answer}</Text>
                  <Text style={styles.meta}>
                    {[
                      a.acceptable.length
                        ? `${data.labels.acceptable}: ${a.acceptable.join(', ')}`
                        : '',
                      `${data.labels.importance}: ${a.importance}`,
                    ]
                      .filter(Boolean)
                      .join('. ')}
                  </Text>
                  {a.explanation && <Text style={styles.meta}>“{a.explanation}”</Text>}
                </View>
              ))}
            </Section>
          )}

          <View style={styles.footer} wrap={false}>
            {qr && <Image style={styles.qr} src={toDataUrl(qr)} />}
            <View style={styles.footerText}>
              <Text>
                {data.labels.liveProfile}:{' '}
                <Link src={data.url} style={styles.footerLink}>
                  {data.url}
                </Link>
              </Text>
              <Text style={styles.footerDate}>{footerLines(data).date}</Text>
            </View>
          </View>
        </View>

        <Text
          style={styles.pageNumber}
          fixed
          render={({pageNumber, totalPages}) =>
            totalPages > 1 ? `${pageNumber} / ${totalPages}` : ''
          }
        />
      </Page>
    </Document>
  )
}

export async function toPdf(data: ProfileExport): Promise<Blob> {
  const [photos, qr] = await Promise.all([loadPhotos(data.photos), qrCodePng(data.url)])
  return pdf(<ProfileDocument data={data} photos={photos} qr={qr} />).toBlob()
}
