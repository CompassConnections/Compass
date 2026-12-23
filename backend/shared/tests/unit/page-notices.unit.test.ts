import {JSONContent} from '@tiptap/core'
import {dropPageNotices, pageNoticeKind} from 'shared/page-notices'

const para = (text: string): JSONContent => ({type: 'paragraph', content: [{type: 'text', text}]})
const page = (...content: JSONContent[]): JSONContent => ({type: 'doc', content})

// What docs.google.com wrote into a document's page for Chrome 120, in December 2026.
const GOOGLE_BANNER =
  'This browser version is no longer supported. Please upgrade to a supported browser.'

describe('pageNoticeKind', () => {
  it('recognises what a site says to a reader it does not like', () => {
    expect(pageNoticeKind(GOOGLE_BANNER)).toBe('unsupported browser')
    expect(pageNoticeKind(`${GOOGLE_BANNER}Dismiss`)).toBe('unsupported browser')
    expect(pageNoticeKind('The version of the browser you are using is no longer supported.')).toBe(
      'unsupported browser',
    )
    expect(pageNoticeKind('Please update your browser to view this site.')).toBe(
      'unsupported browser',
    )
    expect(pageNoticeKind('JavaScript must be enabled in order to use Notion.')).toBe(
      'JavaScript required',
    )
    expect(pageNoticeKind('You need to enable JavaScript to run this app.')).toBe(
      'JavaScript required',
    )
    expect(pageNoticeKind('Verifying you are human. This may take a few seconds.')).toBe(
      'robot check',
    )
    expect(pageNoticeKind('Sign in to continue to Google Docs')).toBe('sign-in wall')
  })

  it('leaves alone what somebody wrote about themselves', () => {
    for (const text of [
      'I build browser extensions for a living.',
      'I love JavaScript, and I will happily talk about it for hours.',
      'I am a human who checks in with friends every week.',
      'I sign in to work at nine and I am out by five.',
      'My browser history is mostly recipes.',
    ]) {
      expect([text, pageNoticeKind(text)]).toEqual([text, null])
    }
  })

  it('leaves alone a long paragraph that happens to hold the words', () => {
    const story =
      'I spent two years at a company whose whole product was a banner telling people that their ' +
      'browser is no longer supported, and it taught me a great deal about what people do when a ' +
      'machine tells them to go away. Most of them, it turns out, simply go away.'
    expect(pageNoticeKind(story)).toBeNull()
  })
})

describe('dropPageNotices', () => {
  it('takes the notice out and keeps the page', () => {
    const {content, notices} = dropPageNotices(
      page(para(GOOGLE_BANNER), para('I am a software engineer.')),
    )
    expect(notices).toEqual(['unsupported browser'])
    expect(content).toEqual(page(para('I am a software engineer.')))
  })

  it('leaves nothing of a page that was only the notice', () => {
    const {content, notices} = dropPageNotices(page(para(GOOGLE_BANNER)))
    expect(notices).toEqual(['unsupported browser'])
    expect(content).toEqual(page())
  })

  it('finds a notice inside a list or a quote, and drops the container it emptied', () => {
    const list: JSONContent = {
      type: 'bulletList',
      content: [
        {type: 'listItem', content: [para('You need to enable JavaScript to run this app.')]},
      ],
    }
    const quote: JSONContent = {
      type: 'blockquote',
      content: [para(GOOGLE_BANNER), para('Kept: the second paragraph of a quote.')],
    }
    const {content, notices} = dropPageNotices(page(list, quote, para('About me.')))
    expect(notices.sort()).toEqual(['JavaScript required', 'unsupported browser'])
    expect(content).toEqual(
      page(
        {type: 'blockquote', content: [para('Kept: the second paragraph of a quote.')]},
        para('About me.'),
      ),
    )
  })

  it('names each kind once', () => {
    const {notices} = dropPageNotices(page(para(GOOGLE_BANNER), para(GOOGLE_BANNER)))
    expect(notices).toEqual(['unsupported browser'])
  })

  it('hands back the very same page when there is nothing to take out', () => {
    const original = page(para('I am a software engineer.'), {type: 'image', attrs: {src: 'x'}})
    const {content, notices} = dropPageNotices(original)
    expect(notices).toEqual([])
    expect(content).toBe(original)
  })
})
