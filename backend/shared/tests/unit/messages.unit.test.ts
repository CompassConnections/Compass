import {decryptMessage} from 'shared/encryption'
import {convertPrivateChatMessage, getDecryptedMessage} from 'shared/supabase/messages'

jest.mock('shared/encryption', () => ({decryptMessage: jest.fn()}))

const decryptMock = decryptMessage as jest.Mock

const OURS =
  'https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/user-images%2Fuid%2Fa.jpg?alt=media'
const THEIRS = 'https://attacker.example/pixel.png?to=reader'

const text = {type: 'paragraph', content: [{type: 'text', text: 'Read this'}]}
const img = (src: string) => ({type: 'image', attrs: {src}})
const encrypted = {ciphertext: 'c', iv: 'i', tag: 't'}

/** What is stored for a message: its content, as the JSON the cipher holds. */
const stored = (content: unknown) => decryptMock.mockReturnValue(JSON.stringify(content))

describe('a stored message, when it is read', () => {
  beforeEach(() => decryptMock.mockReset())

  it('comes without the pictures and videos hosted elsewhere', () => {
    stored({
      type: 'doc',
      content: [text, img(THEIRS), {type: 'video', attrs: {src: 'https://attacker.example/v.mp4'}}],
    })
    expect(getDecryptedMessage({...encrypted})).toEqual({type: 'doc', content: [text]})
  })

  it('keeps the pictures we host', () => {
    const content = {type: 'doc', content: [text, img(OURS)]}
    stored(content)
    expect(getDecryptedMessage({...encrypted})).toEqual(content)
  })

  it('is cleaned for the conversation page too', () => {
    stored({type: 'doc', content: [img(THEIRS), img(OURS)]})
    const message = convertPrivateChatMessage({
      id: 1,
      channel_id: 2,
      user_id: 'sender',
      created_time: '2026-12-23T10:00:00Z',
      visibility: 'private',
      ...encrypted,
    } as any)
    expect(message.content).toEqual({type: 'doc', content: [img(OURS)]})
    expect(message).not.toHaveProperty('ciphertext')
  })

  it('leaves a message stored as a plain string as it is', () => {
    stored('an old message')
    expect(getDecryptedMessage({...encrypted})).toBe('an old message')
  })
})
