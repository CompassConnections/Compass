import {
  clampAspect,
  FALLBACK_ASPECT,
  fitHeroPhotos,
  isLonePortraitRow,
  MAX_ASPECT,
  MIN_ASPECT,
  packPhotoRows,
  PhotoRowItem,
  rowShare,
} from 'web/components/profile/photo-layout'

/**
 * Where the profile's photos go is the part of the layout with checkable answers: the hero takes a
 * prefix of the set that fits whole, and the rest pair into rows that keep close to upload order.
 */

const items = (aspects: number[]): PhotoRowItem[] =>
  aspects.map((aspect, index) => ({index, aspect}))
const indices = (rows: PhotoRowItem[][]) => rows.map((row) => row.map((item) => item.index))

describe('clampAspect', () => {
  it('keeps shapes inside 4:5 to 16:9', () => {
    expect(clampAspect(0.5)).toBe(MIN_ASPECT)
    expect(clampAspect(3)).toBe(MAX_ASPECT)
    expect(clampAspect(1.5)).toBe(1.5)
  })

  it('falls back to 4:5 for an unknown or broken shape', () => {
    expect(clampAspect(undefined)).toBe(FALLBACK_ASPECT)
    expect(clampAspect(0)).toBe(FALLBACK_ASPECT)
    expect(clampAspect(NaN)).toBe(FALLBACK_ASPECT)
    expect(clampAspect(Infinity)).toBe(FALLBACK_ASPECT)
  })
})

describe('fitHeroPhotos', () => {
  it('always shows the first photo, even when it does not fit', () => {
    expect(
      fitHeroPhotos({aspects: [1, 1], height: 300, firstMaxWidth: 1000, rowWidth: () => 10}),
    ).toEqual({height: 300, count: 1})
  })

  it('shows nothing when there is nothing to show', () => {
    expect(
      fitHeroPhotos({aspects: [], height: 300, firstMaxWidth: 1000, rowWidth: () => 1000}).count,
    ).toBe(0)
  })

  it('adds photos in upload order while the next one fits whole', () => {
    // 240 + 12 + 300 + 12 + 240 = 804; the fourth (+12 +240) would need 1056.
    const fit = fitHeroPhotos({
      aspects: [0.8, 1, 0.8, 0.8],
      height: 300,
      firstMaxWidth: 1000,
      rowWidth: () => 900,
    })
    expect(fit).toEqual({height: 300, count: 3})
  })

  it('stops at the first photo that does not fit instead of skipping to a narrower one', () => {
    // The landscape (533px) does not fit after the first; the portrait after it would, but the
    // hero does not reorder.
    const fit = fitHeroPhotos({
      aspects: [0.8, 16 / 9, 0.8],
      height: 300,
      firstMaxWidth: 1000,
      rowWidth: () => 600,
    })
    expect(fit.count).toBe(1)
  })

  it('leaves a pixel of slack rather than filling the row to the exact pixel', () => {
    // 300 + 12 + 300 = 612 exactly.
    const exact = {aspects: [1, 1], height: 300, firstMaxWidth: 1000}
    expect(fitHeroPhotos({...exact, rowWidth: () => 612}).count).toBe(1)
    expect(fitHeroPhotos({...exact, rowWidth: () => 613}).count).toBe(2)
  })

  it('lowers the row rather than letting the first photo pass its width cap', () => {
    // A 16:9 first photo at 300px would be 533px wide; capped at 400 it is 225px tall.
    const fit = fitHeroPhotos({
      aspects: [16 / 9, 0.8],
      height: 300,
      firstMaxWidth: 400,
      rowWidth: () => 2000,
    })
    expect(fit.height).toBeCloseTo(225)
    // The others take the same, lowered, height: 400 + 12 + 180.
    expect(fit.count).toBe(2)
  })

  it('gives the room left to the others from how wide the first one came out', () => {
    // Beside text that takes what it can up to 768px: a band of 1400 with a 72px gap.
    const rowWidth = (firstWidth: number) => 1400 - 72 - Math.min(768, 1400 - 72 - firstWidth)
    const seen: number[] = []
    fitHeroPhotos({
      aspects: [0.8, 0.8],
      height: 400,
      firstMaxWidth: 644,
      rowWidth: (w) => {
        seen.push(w)
        return rowWidth(w)
      },
    })
    expect(seen).toEqual([320])
    // 560px for the photos: 320 + 12 + 320 = 652 does not fit, so the text keeps its 768.
    expect(
      fitHeroPhotos({aspects: [0.8, 0.8], height: 400, firstMaxWidth: 644, rowWidth}).count,
    ).toBe(1)
    // A shorter text column, so a lower row: 240 + 12 + 240 = 492 fits in 560.
    expect(
      fitHeroPhotos({aspects: [0.8, 0.8], height: 300, firstMaxWidth: 644, rowWidth}).count,
    ).toBe(2)
  })
})

describe('packPhotoRows', () => {
  it('returns no rows for no photos', () => {
    expect(packPhotoRows([])).toEqual([])
  })

  it('pairs same-shape portraits in upload order', () => {
    expect(indices(packPhotoRows(items([0.8, 0.8, 0.8, 0.8])))).toEqual([
      [0, 1],
      [2, 3],
    ])
  })

  it('pairs the narrowest portrait with the widest', () => {
    // Shapes 0.8, 1.2, 0.8, 1.2 would pair as two 1.6s and two 2.4s in upload order.
    const rows = packPhotoRows(items([0.8, 0.8, 1.2, 1.2]))
    expect(indices(rows)).toEqual([
      [0, 2],
      [1, 3],
    ])
    expect(rows.map((row) => row[0].aspect + row[1].aspect)).toEqual([2, 2])
  })

  it('pairs next-narrowest with next-widest', () => {
    const rows = packPhotoRows(items([0.8, 0.9, 1, 1.1, 1.2, 0.85]))
    // 0.8+1.2, 0.85+1.1, 0.9+1: combined widths 2, 1.95, 1.9.
    expect(indices(rows)).toEqual([
      [0, 4],
      [1, 2],
      [3, 5],
    ])
  })

  it('treats shapes a hair apart as the same, keeping upload order', () => {
    expect(indices(packPhotoRows(items([0.8, 0.81, 0.8, 0.79])))).toEqual([
      [0, 1],
      [2, 3],
    ])
  })

  it('gives each landscape a row of its own', () => {
    expect(indices(packPhotoRows(items([1.5, 0.8, 0.8, 16 / 9])))).toEqual([[0], [1, 2], [3]])
  })

  it('puts an odd portrait beside the landscape nearest it in upload order', () => {
    expect(indices(packPhotoRows(items([1.5, 0.8, 0.8, 0.8, 1.6])))).toEqual([[0], [1, 2], [3, 4]])
  })

  it('leaves an odd portrait alone when there is no landscape', () => {
    const rows = packPhotoRows(items([0.8, 0.8, 0.8]))
    expect(indices(rows)).toEqual([[0, 1], [2]])
    expect(isLonePortraitRow(rows[1])).toBe(true)
  })

  it('does not count a lone landscape as a lone portrait', () => {
    const rows = packPhotoRows(items([1.5]))
    expect(isLonePortraitRow(rows[0])).toBe(false)
  })

  it('orders the rows by the earliest photo each holds, and each row by upload order', () => {
    const rows = packPhotoRows(items([1.2, 16 / 9, 0.8, 1.2, 0.8]))
    for (const row of rows) {
      expect(row.map((item) => item.index)).toEqual([...row.map((item) => item.index)].sort())
    }
    const firsts = rows.map((row) => row[0].index)
    expect(firsts).toEqual([...firsts].sort((a, b) => a - b))
  })

  it('places every photo exactly once', () => {
    const input = items([0.8, 1.5, 1.1, 0.9, 16 / 9, 1, 0.8, 1.3, 0.85])
    const placed = packPhotoRows(input).flat()
    expect(placed).toHaveLength(input.length)
    expect(new Set(placed.map((item) => item.index)).size).toBe(input.length)
  })

  it('never puts more than two photos in a row', () => {
    const rows = packPhotoRows(items([0.8, 0.9, 1, 1.1, 1.2, 1.5, 1.7, 0.8, 0.8]))
    expect(Math.max(...rows.map((row) => row.length))).toBeLessThanOrEqual(2)
  })

  it('keeps extra fields on the items it groups', () => {
    const rows = packPhotoRows([
      {index: 0, aspect: 0.8, url: 'a'},
      {index: 1, aspect: 0.8, url: 'b'},
    ])
    expect(rows[0].map((item) => item.url)).toEqual(['a', 'b'])
  })
})

describe('rowShare', () => {
  it('splits the row in proportion to the shapes, so the tiles share one height', () => {
    const row = items([0.8, 1.2])
    expect(rowShare(row, row[0])).toBeCloseTo(0.4)
    expect(rowShare(row, row[1])).toBeCloseTo(0.6)
  })
})
