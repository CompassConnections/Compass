import {appendNoteLine, eurConversionNote, eurToUsdCents} from 'common/financials'

// A bill typed in euros at /admin/expenses, converted by `create-expense`. Made-up rates: the real one
// is fetched when the expense is saved.
describe('expenses typed in euros', () => {
  it('converts euros to US cents, rounded to the cent', () => {
    expect(eurToUsdCents(12, 1.0834)).toBe(1300) // 13.0008
    expect(eurToUsdCents(12.5, 1.0957)).toBe(1370) // 13.69625
    expect(eurToUsdCents(0.01, 1.0957)).toBe(1)
  })

  it('rounds a half cent up, even where the float product falls just under it', () => {
    // 3000 × 1.0835 is 3250.5 cents, computed as 3250.4999999999995.
    expect(eurToUsdCents(30, 1.0835)).toBe(3251)
    expect(eurToUsdCents(50, 1.0957)).toBe(5479)
  })

  it('rounds the euros to the cent before converting, as on the receipt', () => {
    expect(eurToUsdCents(9.999, 1.1)).toBe(1100)
  })

  it('writes the euros, the rate as published and its date', () => {
    expect(eurConversionNote(12, 1.0834, '2026-11-28')).toBe(
      'Entered as 12.00 EUR at 1.0834 USD per EUR (ECB, 2026-11-28)',
    )
    expect(eurConversionNote(7.5, 1.1, '2026-11-27')).toBe(
      'Entered as 7.50 EUR at 1.1 USD per EUR (ECB, 2026-11-27)',
    )
  })

  it('appends the line to the admin note', () => {
    const line = 'Entered as 12.00 EUR at 1.0834 USD per EUR (ECB, 2026-11-28)'
    expect(appendNoteLine(null, line)).toBe(line)
    expect(appendNoteLine('  ', line)).toBe(line)
    expect(appendNoteLine('Invoice 42', line)).toBe(`Invoice 42. ${line}`)
    expect(appendNoteLine('Invoice 42.', line)).toBe(`Invoice 42. ${line}`)
  })
})
