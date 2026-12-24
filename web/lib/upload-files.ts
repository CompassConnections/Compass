import {truncate} from 'lodash'
import {uploadImage, UploadRefusedError} from 'web/lib/firebase/storage'

export type UploadFailure = {file: File; error: unknown}

/**
 * Uploads several files, each on its own: one that fails no longer takes the others with it.
 *
 * `Promise.all` over the uploads rejected as soon as one file did, so a single video over 20 MB among
 * five photos left the member with none of them, and with a message that did not say which file or
 * why. Here every file gets its answer: the ones that went up come back in the order they were
 * chosen, the others with what refused them, for `uploadFailureMessage` below.
 */
export async function uploadEachFile(files: File[], folder?: string) {
  const results = await Promise.allSettled(files.map((file) => uploadImage(file, folder)))
  const uploaded: {file: File; url: string}[] = []
  const failures: UploadFailure[] = []
  results.forEach((result, i) => {
    const file = files[i]
    if (result.status === 'fulfilled') uploaded.push({file, url: result.value})
    else failures.push({file, error: result.reason})
  })
  return {uploaded, failures}
}

type Translate = (key: string, fallback: string, params?: Record<string, string>) => string

/**
 * What to tell the member about a file that was not added: its name, and the reason when it is one
 * of ours (over 20 MB, a format we do not take). Always a string: react-hot-toast renders its
 * argument as a React child, and a rejection handed over as it is (a `FirebaseError`) throws out of
 * the toaster and takes the page down.
 *
 * `fallback` is the caller's own sentence for a failure with no reason to give (the network, the
 * storage service).
 */
export function uploadFailureMessage(failure: UploadFailure, t: Translate, fallback: string) {
  const {file, error} = failure
  // A phone's file names run long ("PXL_20261223_101500123.MP.jpg"), and a toast is narrow.
  const name = truncate(file.name || t('upload.unnamed_file', 'A file'), {length: 40})
  if (error instanceof UploadRefusedError) {
    if (error.reason === 'too_large')
      return t('upload.too_large', '{name} is larger than 20 MB, so it was not added.', {name})
    if (error.reason === 'unsupported_format')
      return t(
        'upload.unsupported_format',
        '{name} is in a format we cannot take, so it was not added.',
        {name},
      )
    return t('upload.not_media', '{name} is not an image or a video, so it was not added.', {name})
  }
  return error instanceof Error && error.message ? error.message : fallback
}
