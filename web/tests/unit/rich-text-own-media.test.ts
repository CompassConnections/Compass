/** @jest-environment jsdom */
import {render} from '@testing-library/react'
import {createElement} from 'react'
import {MessagePictures} from 'web/components/chat/message-pictures'
import {Content} from 'web/components/widgets/editor'

jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string) => fallback,
}))
// The viewer a tap opens and the upload of the editor are not what is tested here, and both pull
// in Firebase Storage.
jest.mock('web/components/media-modal', () => ({MediaModal: () => null}))
jest.mock('web/lib/firebase/storage', () => ({uploadImage: jest.fn(), isVideo: () => false}))

const OURS =
  'https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/user-images%2Fuid%2Fa.jpg?alt=media'
const OUR_VIDEO =
  'https://firebasestorage.googleapis.com/v0/b/compass-57c3c.firebasestorage.app/o/user-images%2Fuid%2Fclip.mp4?alt=media'
const THEIRS = 'https://attacker.example/pixel.png'
const THEIR_VIDEO = 'https://attacker.example/v.mp4'

const img = (src: string) => ({type: 'image', attrs: {src}})
const video = (src: string) => ({type: 'video', attrs: {src}})
const p = (text: string) => ({type: 'paragraph', content: [{type: 'text', text}]})

/** Every address the browser would request for the pictures and videos drawn. */
const requested = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('img, video, iframe, source')).map((el) =>
    el.getAttribute('src'),
  )

describe('rich text shown to a reader', () => {
  it('draws the pictures and videos we host, and none hosted elsewhere', () => {
    const {container} = render(
      createElement(Content, {
        content: {
          type: 'doc',
          content: [
            p('About me'),
            img(THEIRS),
            img(OURS),
            video(THEIR_VIDEO),
            video(OUR_VIDEO),
            {type: 'blockquote', content: [img(THEIRS)]},
            {type: 'iframe', attrs: {src: 'https://attacker.example/page'}},
          ],
        },
      }),
    )

    expect(container.textContent).toContain('About me')
    expect(requested(container)).toEqual([OURS, `${OUR_VIDEO}#t=0.001`])
  })

  it('draws a static image of our own site', () => {
    const {container} = render(
      createElement(Content, {
        content: {type: 'doc', content: [img('/images/default-avatar.png')]},
      }),
    )
    expect(requested(container)).toEqual(['/images/default-avatar.png'])
  })
})

describe('MessagePictures', () => {
  it('draws only the pictures and videos we host', () => {
    const {container} = render(
      createElement(MessagePictures, {
        media: [img(THEIRS), img(OURS), video(THEIR_VIDEO), video(OUR_VIDEO)],
        isMe: false,
      }),
    )
    expect(requested(container)).toEqual([OURS, `${OUR_VIDEO}#t=0.001`])
  })

  it('draws nothing for a message of pictures hosted elsewhere', () => {
    const {container} = render(
      createElement(MessagePictures, {media: [img(THEIRS), video(THEIR_VIDEO)], isMe: false}),
    )
    expect(container.innerHTML).toBe('')
  })
})
