import {extractGoogleDocId} from 'shared/google-docs'

const doc = (rest: string) => `https://docs.google.com/document/${rest}`

describe('extractGoogleDocId', () => {
  it('reads the id from every link to the document itself', () => {
    for (const link of [
      doc('d/abc-DEF_123/edit'),
      doc('d/abc-DEF_123/edit?usp=sharing'),
      doc('d/abc-DEF_123/edit?tab=t.0#heading=h.x'),
      doc('d/abc-DEF_123/preview'),
      doc('d/abc-DEF_123'),
      doc('d/abc-DEF_123/'),
      doc('d/abc-DEF_123?usp=drive_link'),
      // The ones that were read as the editor's own page, with its notice or its menus as the bio.
      doc('d/abc-DEF_123/view'),
      doc('d/abc-DEF_123/view?usp=sharing'),
      doc('d/abc-DEF_123/mobilebasic'),
      doc('d/abc-DEF_123/copy'),
      doc('u/1/d/abc-DEF_123/edit'),
      doc('d/abc-DEF_123/export?format=html'),
    ]) {
      expect([link, extractGoogleDocId(link)]).toEqual([link, 'abc-DEF_123'])
    }
  })

  it('leaves a document published to the web to be read as a page', () => {
    expect(extractGoogleDocId(doc('d/e/2PACX-1vRVB4Ozn/pub'))).toBeNull()
    expect(extractGoogleDocId(doc('d/abc-DEF_123/pub'))).toBeNull()
    expect(extractGoogleDocId(doc('d/abc-DEF_123/pub?embedded=true'))).toBeNull()
  })

  it('ignores what is not a document', () => {
    expect(extractGoogleDocId('https://docs.google.com/spreadsheets/d/abc/edit')).toBeNull()
    expect(extractGoogleDocId('https://docs.google.com/document/u/0/')).toBeNull()
    expect(extractGoogleDocId('https://example.com/about')).toBeNull()
  })
})
