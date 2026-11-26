import {debug} from 'common/logger'
import {copyToClipboard} from 'web/lib/util/copy'
import {downloadBinaryFile, downloadTextFile} from 'web/lib/util/download'

import {toHtml} from './html'
import {toJsonString} from './json'
import {exportFilename, ProfileExport} from './model'
import {ExportFormat, FORMAT_EXTENSIONS, FORMAT_MIME} from './reasons'
import {toMarkdown, toPlainText} from './text'

/**
 * Writes the export in the chosen format and hands it to the member: a download (or the share sheet
 * in the apps), or the clipboard for "Copy formatted".
 *
 * Word and PDF are imported here, on demand, so neither library is in any page's bundle until
 * someone asks for that file.
 */
export async function runExport(format: ExportFormat, data: ProfileExport) {
  switch (format) {
    case 'copy':
      return copyFormatted(data)
    case 'txt':
    case 'md':
    case 'json': {
      const content =
        format === 'txt'
          ? toPlainText(data)
          : format === 'md'
            ? toMarkdown(data)
            : toJsonString(data)
      return downloadTextFile(
        exportFilename(data, FORMAT_EXTENSIONS[format]),
        content,
        FORMAT_MIME[format],
      )
    }
    case 'docx': {
      const {toDocx} = await import('./docx')
      return downloadBinaryFile(exportFilename(data, 'docx'), await toDocx(data))
    }
    case 'pdf': {
      const {toPdf} = await import('./pdf')
      return downloadBinaryFile(exportFilename(data, 'pdf'), await toPdf(data))
    }
  }
}

/**
 * The profile on the clipboard as HTML and as plain text together. Pasted into Google Docs, Word or
 * an email it keeps its headings and lists; pasted into a plain field it is the text version.
 * Where the browser cannot put HTML on the clipboard (some Android WebViews), it copies the text.
 */
async function copyFormatted(data: ProfileExport) {
  const html = toHtml(data)
  const text = toPlainText(data)
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], {type: 'text/html'}),
          'text/plain': new Blob([text], {type: 'text/plain'}),
        }),
      ])
      return
    } catch (e) {
      debug('Rich copy failed, copying plain text', e)
    }
  }
  copyToClipboard(text)
}
