import {getTranslationMethod} from 'common/translate'
import {flyerLink, flyerTypedAddress, MAX_PLACE_LENGTH, placeSlug} from 'web/lib/flyer/link'
import {
  cleanNote,
  flyerFilename,
  flyerModel,
  type FlyerOptions,
  flyerText,
  MAX_NOTE_LENGTH,
} from 'web/lib/flyer/model'
import {jpegPdf} from 'web/lib/flyer/pdf'
import {balancedLines, normalise, wrapLines} from 'web/lib/flyer/wrap'
import {compassUrl} from 'web/lib/util/compass-url'
import {qrLayout} from 'web/lib/util/qr-layout'

import french from '../../../common/messages/fr.json'

/**
 * The flyer a member prints from `/flyer` (docs/invite-flyers.md). A mistake here is found on paper,
 * after it was printed and pinned, so these hold what cannot be seen on the page: what the code
 * carries, that it stays readable, what is printed for each choice, and that the file is a PDF.
 *
 * The drawing itself (`paint.ts`) needs a canvas, which this environment does not have: it was
 * checked in a browser, in both languages and both layouts.
 */

const DOMAIN = 'compassmeet.com'
const english = getTranslationMethod('en', {})
const inFrench = getTranslationMethod('fr', french as Record<string, string>)

const options = (change: Partial<FlyerOptions> = {}): FlyerOptions => ({
  headline: 'page',
  note: '',
  name: '',
  place: '',
  ...change,
})

describe('the link on the code', () => {
  it('always says it is a flyer, and nothing else unasked', () => {
    expect(flyerLink({domain: DOMAIN, path: '/'})).toBe('https://compassmeet.com/?utm_medium=flyer')
  })

  it('carries the member and the place when given', () => {
    const url = new URL(
      flyerLink({domain: DOMAIN, path: '/vegan', username: 'priya', place: 'Café Vert, Bruxelles'}),
    )
    expect(url.pathname).toBe('/vegan')
    expect(url.searchParams.get('referrer')).toBe('priya')
    expect(url.searchParams.get('utm_source')).toBe('cafe-vert-bruxelles')
    expect(url.searchParams.get('utm_medium')).toBe('flyer')
  })

  it('writes a place as lowercase words joined by hyphens', () => {
    expect(placeSlug('  A vegan café in Brussels! ')).toBe('a-vegan-cafe-in-brussels')
    expect(placeSlug('¿?')).toBe('')
    const long = placeSlug('the notice board by the door of the climbing gym in Ghent')
    expect(long.length).toBeLessThanOrEqual(MAX_PLACE_LENGTH)
    expect(long).not.toMatch(/-$/)
  })

  it('is an address the code is drawn for', () => {
    expect(compassUrl(flyerLink({domain: DOMAIN, path: '/', username: 'priya'}))).not.toBeNull()
  })

  it('stays a code a phone reads at arm’s length, with the longest marks', () => {
    // A username of 25 characters, the longest address and a place cut to its cap: the densest
    // code the form can ask for. At the 61mm the poster prints it, 61 modules and the quiet zone
    // make a module of 0.9mm, and half that on a handout.
    const url = flyerLink({
      domain: DOMAIN,
      path: '/covid-conscious',
      username: 'a'.repeat(25),
      place: 'b'.repeat(60),
    })
    expect(qrLayout(url).count).toBeLessThanOrEqual(61)
  })

  it('prints the address without scheme, www or marks', () => {
    expect(flyerTypedAddress('www.compassmeet.com', '/')).toBe('compassmeet.com')
    expect(flyerTypedAddress(DOMAIN, '/vegan')).toBe('compassmeet.com/vegan')
  })
})

describe('what is printed', () => {
  it('is complete with nothing typed', () => {
    const model = flyerModel(options(), english, DOMAIN)
    expect(model.headline).toBe(
      'Find a partner and close friends where nobody profits while you look.',
    )
    expect(model.answer).toBeUndefined()
    expect(model.facts).toHaveLength(4)
    expect(model.note).toBeUndefined()
    expect(model.signature).toBeUndefined()
    expect(model.invitedBy).toBeUndefined()
    expect(model.address).toBe('compassmeet.com')
    expect(model.url).toBe('https://compassmeet.com/?utm_medium=flyer')
  })

  it('prints the note in quotation marks, signed', () => {
    const model = flyerModel(
      options({note: ' "People read\nwhat I wrote." ', name: 'Priya'}),
      english,
      DOMAIN,
    )
    expect(model.note).toBe('“People read what I wrote.”')
    expect(model.signature).toBe('Priya, a member')
    expect(model.invitedBy).toBeUndefined()
  })

  it('signs a note without a name as a member, and a name without a note as an invitation', () => {
    expect(flyerModel(options({note: 'It works.'}), english, DOMAIN).signature).toBe('A member')
    const named = flyerModel(options({name: 'Priya'}), english, DOMAIN)
    expect(named.signature).toBeUndefined()
    expect(named.invitedBy).toBe('Invited by Priya')
  })

  it('cuts a note to its length', () => {
    expect(cleanNote('x'.repeat(500))).toHaveLength(MAX_NOTE_LENGTH)
  })

  it('answers the question about what an app is paid for', () => {
    const model = flyerModel(options({headline: 'question'}), english, DOMAIN)
    expect(model.headline).toMatch(/^When do dating apps earn money/)
    expect(model.answer).toBe('Compass earns nothing either way. Donations are its only income.')
    // Said once: the closing line leaves the donations to the answer.
    expect(model.closing).toBe('Non-profit, open source. Run by volunteers.')
    expect(flyerModel(options(), english, DOMAIN).closing).toMatch(/paid for by donations\.$/)
  })

  it('says who is in a space first, and opens the space', () => {
    const model = flyerModel(options({space: 'vegan', username: 'priya'}), english, DOMAIN)
    expect(model.facts[0]).toBe('Everyone in the Vegan space is vegan.')
    expect(model.facts).toHaveLength(5)
    expect(model.address).toBe('compassmeet.com/vegan')
    expect(model.url).toBe('https://compassmeet.com/vegan?referrer=priya&utm_medium=flyer')
  })

  // The gold line and the line break are found by looking for these words in the headline: a
  // translation that words them differently silently loses the line, so each pair is held here.
  it.each([
    ['English', english],
    ['French', inFrench],
  ] as const)('finds the marked words and the break in every %s headline', (_, t) => {
    for (const space of [undefined, 'vegan', 'impact', 'covid-conscious'] as const) {
      for (const headline of ['page', 'question'] as const) {
        const model = flyerModel(options({space, headline}), t, DOMAIN)
        const sentence = normalise(model.headline)
        expect(sentence).toContain(model.mark)
        expect(sentence.indexOf(model.breakBefore)).toBeGreaterThan(0)
      }
    }
  })

  it('is in the language asked for', () => {
    const model = flyerModel(options({note: 'Ça marche.', name: 'Priya'}), inFrench, DOMAIN)
    expect(model.headline).toMatch(/^Trouvez/)
    expect(model.note).toBe('«\u00a0Ça marche.\u00a0»')
    expect(model.signature).toBe('Priya, membre')
  })

  it('reads out every printed line', () => {
    const model = flyerModel(options({note: 'It works.', name: 'Priya'}), english, DOMAIN)
    const text = flyerText(model)
    expect(text[0]).toBe('Compass')
    expect(text).toEqual(expect.arrayContaining([model.headline, model.note, model.closing]))
    expect(text).not.toContain(undefined)
  })

  it('names the file after what the code opens', () => {
    expect(flyerFilename(undefined, 'pdf')).toBe('compass-flyer.pdf')
    expect(flyerFilename('vegan', 'png')).toBe('compass-vegan-flyer.png')
  })
})

describe('cutting a sentence into lines', () => {
  // One unit a character: a line of width 10 holds ten characters.
  const measure = (text: string) => text.length

  it('fills each line and says where it starts', () => {
    expect(wrapLines(measure, 'one two three four', 9)).toEqual([
      {text: 'one two', start: 0},
      {text: 'three', start: 8},
      {text: 'four', start: 14},
    ])
  })

  it('keeps French punctuation with its word', () => {
    const lines = wrapLines(measure, 'quand vous trouvez : ici ?', 18)
    expect(lines.map((l) => l.text)).toEqual(['quand vous', 'trouvez : ici ?'])
  })

  it('evens out the lines without adding one', () => {
    const filled = wrapLines(measure, 'aaaa bbbb cccc dddd e', 20)
    expect(filled.map((l) => l.text)).toEqual(['aaaa bbbb cccc dddd', 'e'])
    const balanced = balancedLines(measure, 'aaaa bbbb cccc dddd e', 20)
    expect(balanced.map((l) => l.text)).toEqual(['aaaa bbbb', 'cccc dddd e'])
  })
})

describe('the PDF', () => {
  it('is one page the size asked for, holding the picture’s bytes as they are', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9])
    const blob = jpegPdf({
      jpeg,
      pixelWidth: 2480,
      pixelHeight: 3508,
      pageWidth: 595.28,
      pageHeight: 841.89,
      title: 'Compass (flyer)',
    })
    expect(blob.type).toBe('application/pdf')
    const bytes = Buffer.from(await blob.arrayBuffer())
    const text = bytes.toString('latin1')
    expect(text.startsWith('%PDF-1.4\n')).toBe(true)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(text).toContain('/MediaBox [0 0 595.28 841.89]')
    expect(text).toContain('/Width 2480 /Height 3508')
    expect(text).toContain(`/Filter /DCTDecode /Length ${jpeg.length}`)
    expect(text).toContain('/Title (Compass flyer)')
    expect(bytes.includes(Buffer.from(jpeg))).toBe(true)

    // The table at the end gives the byte each object starts at: a reader that trusts it (a
    // printer's) finds nothing if one is off.
    const tableStart = Number(/startxref\n(\d+)\n/.exec(text)?.[1])
    expect(text.slice(tableStart, tableStart + 4)).toBe('xref')
    const offsets = [...text.slice(tableStart).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) =>
      Number(m[1]),
    )
    expect(offsets).toHaveLength(6)
    offsets.forEach((offset, index) =>
      expect(text.slice(offset, offset + 8)).toBe(`${index + 1} 0 obj\n`),
    )
  })
})
