import {uploadEachFile, uploadFailureMessage} from 'web/lib/upload-files'

// The real module pulls in Firebase and Sentry. Only the refusal class has to be the real shape.
jest.mock('web/lib/firebase/storage', () => {
  class UploadRefusedError extends Error {
    constructor(
      readonly reason: string,
      message: string,
    ) {
      super(message)
    }
  }
  return {UploadRefusedError, uploadImage: jest.fn()}
})

const {uploadImage, UploadRefusedError} = jest.requireMock('web/lib/firebase/storage')

const file = (name: string) => new File(['x'], name, {type: 'image/jpeg'})
const t = (_key: string, fallback: string, params?: Record<string, string>) =>
  Object.entries(params ?? {}).reduce((text, [k, v]) => text.replace(`{${k}}`, v), fallback)

describe('uploadEachFile', () => {
  beforeEach(() => uploadImage.mockReset())

  it('keeps the files that went up when one is over 20 MB', async () => {
    uploadImage.mockImplementation(async (f: File) => {
      if (f.name === 'big.mp4') throw new UploadRefusedError('too_large', 'File is over 20 MB')
      return `https://storage/${f.name}`
    })

    const {uploaded, failures} = await uploadEachFile(
      [file('a.jpg'), file('big.mp4'), file('b.jpg')],
      'profiles',
    )

    expect(uploaded.map((u) => u.url)).toEqual(['https://storage/a.jpg', 'https://storage/b.jpg'])
    expect(failures.map((f) => f.file.name)).toEqual(['big.mp4'])
    expect(uploadImage).toHaveBeenCalledWith(expect.anything(), 'profiles')
  })

  it('reports every file when all fail, and none as uploaded', async () => {
    uploadImage.mockRejectedValue(new Error('storage/retry-limit-exceeded'))
    const {uploaded, failures} = await uploadEachFile([file('a.jpg'), file('b.jpg')])
    expect(uploaded).toEqual([])
    expect(failures).toHaveLength(2)
  })
})

describe('uploadFailureMessage', () => {
  const fallback = 'Could not upload your photos. Please try again.'

  it('names the file and the 20 MB limit', () => {
    const error = new UploadRefusedError('too_large', 'File is over 20 MB')
    expect(uploadFailureMessage({file: file('holiday.mp4'), error}, t, fallback)).toBe(
      'holiday.mp4 is larger than 20 MB, so it was not added.',
    )
  })

  it('says when the format is the reason', () => {
    const format = new UploadRefusedError('unsupported_format', 'x')
    const notMedia = new UploadRefusedError('not_media', 'x')
    expect(uploadFailureMessage({file: file('a.tiff'), error: format}, t, fallback)).toContain(
      'a.tiff is in a format we cannot take',
    )
    expect(uploadFailureMessage({file: file('cv.pdf'), error: notMedia}, t, fallback)).toContain(
      'cv.pdf is not an image or a video',
    )
  })

  it('shortens a long file name', () => {
    const error = new UploadRefusedError('too_large', 'x')
    const message = uploadFailureMessage({file: file('x'.repeat(80) + '.mp4'), error}, t, fallback)
    expect(message).toMatch(/^x{37}\.\.\. is larger than 20 MB/)
  })

  it('is always a string: the caller’s sentence for a rejection that is not an Error', () => {
    expect(
      uploadFailureMessage({file: file('a.jpg'), error: {code: 'storage/x'}}, t, fallback),
    ).toBe(fallback)
    expect(uploadFailureMessage({file: file('a.jpg'), error: 'boom'}, t, fallback)).toBe(fallback)
    expect(
      uploadFailureMessage({file: file('a.jpg'), error: new Error('offline')}, t, fallback),
    ).toBe('offline')
  })
})
