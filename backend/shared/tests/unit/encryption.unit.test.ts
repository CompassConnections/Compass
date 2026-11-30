import {decryptMessage, encryptMessage} from 'shared/encryption'

describe('message encryption', () => {
  it('gives back the text it was given, including non-ASCII characters', () => {
    const plaintext = 'Salut Zoé 👋 on se retrouve à 18h ?'

    expect(decryptMessage(encryptMessage(plaintext))).toBe(plaintext)
    expect(decryptMessage(encryptMessage(''))).toBe('')
  })

  it('never stores the text in the clear', () => {
    const plaintext = 'a private message'
    const {ciphertext} = encryptMessage(plaintext)

    expect(ciphertext).not.toContain(plaintext)
    expect(Buffer.from(ciphertext, 'base64').toString('utf8')).not.toContain(plaintext)
  })

  it('encrypts the same text differently each time, so equal messages cannot be spotted', () => {
    const first = encryptMessage('hello')
    const second = encryptMessage('hello')

    expect(first.iv).not.toBe(second.iv)
    expect(first.ciphertext).not.toBe(second.ciphertext)
    // 96-bit IV and 128-bit tag, as AES-GCM expects.
    expect(Buffer.from(first.iv, 'base64')).toHaveLength(12)
    expect(Buffer.from(first.tag, 'base64')).toHaveLength(16)
  })

  it('refuses a message whose ciphertext, tag or IV was altered', () => {
    const encrypted = encryptMessage('meet me at the station')
    const flipFirstByte = (base64: string) => {
      const bytes = Buffer.from(base64, 'base64')
      bytes[0] ^= 1
      return bytes.toString('base64')
    }

    expect(() =>
      decryptMessage({...encrypted, ciphertext: flipFirstByte(encrypted.ciphertext)}),
    ).toThrow()
    expect(() => decryptMessage({...encrypted, tag: flipFirstByte(encrypted.tag)})).toThrow()
    expect(() => decryptMessage({...encrypted, iv: flipFirstByte(encrypted.iv)})).toThrow()
  })

  it('refuses the tag of another message', () => {
    const one = encryptMessage('first')
    const other = encryptMessage('second')

    expect(() => decryptMessage({...one, tag: other.tag})).toThrow()
  })
})
