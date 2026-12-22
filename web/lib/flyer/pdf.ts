/**
 * A one-page PDF that holds one JPEG, the whole page wide: the flyer as a file a printer takes.
 *
 * Written by hand, in about forty lines, where the profile export uses `@react-pdf/renderer`
 * (`web/lib/profile-export/pdf.tsx`). That library lays out text; here there is no text to lay out,
 * since the flyer is drawn on a canvas (`paint.ts`) so that the preview and the file are one
 * drawing. What is left is a wrapper: a PDF stores a JPEG's bytes as they are (`DCTDecode`), so
 * nothing is decoded or compressed again, which matters on a phone with a picture of 2480 by 3508.
 *
 * The file is six objects: the catalog, the page list, the page, the picture, the one drawing
 * instruction that stretches it over the page, and the title. Then the table that says at which
 * byte each starts, which is why the lengths are counted in bytes and not in characters.
 */
export function jpegPdf(args: {
  /** The picture's bytes: a baseline RGB JPEG, as a canvas gives. */
  jpeg: Uint8Array
  /** The picture's size in pixels. */
  pixelWidth: number
  pixelHeight: number
  /** The page's size in points (1/72 inch). */
  pageWidth: number
  pageHeight: number
  /** ASCII only: it is written without an encoding. */
  title: string
}): Blob {
  const {jpeg, pixelWidth, pixelHeight, pageWidth, pageHeight, title} = args
  const encoder = new TextEncoder()
  const number = (value: number) => String(Math.round(value * 100) / 100)
  const width = number(pageWidth)
  const height = number(pageHeight)

  const parts: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const write = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk
    parts.push(bytes)
    length += bytes.length
  }
  const object = (id: number, body: string, stream?: Uint8Array) => {
    offsets[id] = length
    write(`${id} 0 obj\n${body}\n`)
    if (stream) {
      write('stream\n')
      write(stream)
      write('\nendstream\n')
    }
    write('endobj\n')
  }

  // The second line is four bytes above 127: it tells a program that the file is not text.
  write('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] ` +
      '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>',
  )
  object(
    4,
    `<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
    jpeg,
  )
  // A picture is one unit square: this scales it to the page.
  const draw = encoder.encode(`q ${width} 0 0 ${height} 0 0 cm /Im0 Do Q`)
  object(5, `<< /Length ${draw.length} >>`, draw)
  object(
    6,
    `<< /Title (${title.replace(/[^\x20-\x7e]|[()\\]/g, '')}) /Creator (compassmeet.com) >>`,
  )

  const tableStart = length
  write(`xref\n0 7\n0000000000 65535 f \n`)
  for (let id = 1; id <= 6; id++) write(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`)
  write(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${tableStart}\n%%EOF\n`)

  return new Blob(parts as BlobPart[], {type: 'application/pdf'})
}
