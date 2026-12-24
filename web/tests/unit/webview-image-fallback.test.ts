/** @jest-environment jsdom */
import {PROD_CONFIG} from 'common/envs/prod'
import {fallbackImageUrl, installImageFallback} from 'web/lib/webview-image-fallback'
import webviewImageLoader from 'web/lib/webview-image-loader'

const optimized = (src: string) => webviewImageLoader({src, width: 96})
const photo = `https://firebasestorage.googleapis.com/v0/b/${PROD_CONFIG.firebaseConfig.storageBucket}/o/user-images%2Fa%20b.jpg?alt=media&token=t`

describe('fallbackImageUrl', () => {
  it('gives back the original of one of our photos, unchanged', () => {
    expect(fallbackImageUrl(optimized(photo))).toBe(photo)
  })

  it('never sends the app to a host that is not ours', () => {
    expect(fallbackImageUrl(optimized('https://evil.example/x.jpg'))).toBeUndefined()
    expect(
      fallbackImageUrl(
        optimized('https://firebasestorage.googleapis.com/v0/b/someone-else/o/x.jpg'),
      ),
    ).toBeUndefined()
  })

  it('draws the initial of a member without a photo', () => {
    const src = fallbackImageUrl(optimized('https://ui-avatars.com/api/?name=%C3%A9'))!
    expect(decodeURIComponent(src)).toMatch(/^data:image\/svg\+xml,<svg.*>É<\/text><\/svg>$/)
    const markup = fallbackImageUrl(optimized('https://ui-avatars.com/api/?name=%3C'))!
    expect(decodeURIComponent(markup)).toContain('>&#60;</text>')
  })

  it('has nothing for an address that is not an optimised one', () => {
    expect(fallbackImageUrl(photo)).toBeUndefined()
    expect(fallbackImageUrl('/_next/image?url=x&w=96&q=75')).toBeUndefined()
  })
})

describe('installImageFallback', () => {
  beforeAll(() => installImageFallback())

  const broken = (src: string) => {
    const img = document.createElement('img')
    img.src = src
    img.setAttribute('srcset', `${src} 1x`)
    const onError = jest.fn()
    img.onerror = onError
    document.body.append(img)
    return {img, onError}
  }

  it('loads the original first, and reports a failure only when that fails too', () => {
    const {img, onError} = broken(optimized(photo))
    img.dispatchEvent(new Event('error'))
    expect(img.src).toBe(photo)
    expect(img.hasAttribute('srcset')).toBe(false)
    expect(onError).not.toHaveBeenCalled()
    img.dispatchEvent(new Event('error'))
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('leaves a picture with nothing to fall back to as it was', () => {
    const src = optimized('https://evil.example/x.jpg')
    const {img, onError} = broken(src)
    img.dispatchEvent(new Event('error'))
    expect(img.src).toBe(src)
    expect(onError).toHaveBeenCalledTimes(1)
  })
})
