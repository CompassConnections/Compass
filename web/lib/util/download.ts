import {Directory, Encoding, Filesystem} from '@capacitor/filesystem'
import {Share} from '@capacitor/share'
import {debug} from 'common/logger'

import {isAndroidApp, isIosApp} from './webview'

/**
 * Save a text file the user asked for, on whichever shell we're running in.
 *
 * Three paths, because "download" is not one thing:
 * - **Android app**: the System WebView drops `<a download>` and blob URLs on the floor, so
 *   `MainActivity`'s `AndroidBridge.downloadFile` writes to the Downloads collection instead.
 * - **iOS app**: WKWebView has no Downloads folder to write to and Capacitor doesn't wire up
 *   `WKDownloadDelegate`, so write the file into the app's own Documents directory and hand it to
 *   the share sheet — which is how iOS expects a file to leave an app (Files, AirDrop, Mail, ...).
 * - **Browser**: the ordinary blob URL + synthetic click.
 */
export async function downloadTextFile(filename: string, content: string, mimeType: string) {
  if (isAndroidApp() && window.AndroidBridge?.downloadFile) {
    window.AndroidBridge.downloadFile(filename, content)
    return
  }

  if (isIosApp()) {
    const {uri} = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    })
    debug('Wrote export to', uri)
    await Share.share({title: filename, url: uri})
    return
  }

  saveBlobInBrowser(filename, new Blob([content], {type: mimeType}))
}

/**
 * Save a binary file (a .docx, a .pdf) the user asked for.
 *
 * Not through `AndroidBridge.downloadFile`: that bridge takes a string and writes it out as UTF-8,
 * which corrupts anything that is not text. Both apps instead write the bytes to the app's own
 * storage and open the share sheet, from which the member saves it to Files, Drive, or sends it on.
 * On Android that storage is the cache: writing to the shared Documents folder needs a permission
 * the app does not ask for.
 */
export async function downloadBinaryFile(filename: string, blob: Blob) {
  if (isAndroidApp() || isIosApp()) {
    const {uri} = await Filesystem.writeFile({
      path: filename,
      data: await blobToBase64(blob),
      directory: isIosApp() ? Directory.Documents : Directory.Cache,
    })
    debug('Wrote export to', uri)
    await Share.share({title: filename, url: uri})
    return
  }

  saveBlobInBrowser(filename, blob)
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  // In slices: `String.fromCharCode(...bytes)` on a whole PDF overflows the call stack.
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

function saveBlobInBrowser(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
