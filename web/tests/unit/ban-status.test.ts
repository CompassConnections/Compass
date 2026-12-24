import {banStatus} from 'web/components/moderation/ban-status'

// What the moderator's bar says of a banned or held account. The stored reason is the same for
// several cases; the cause tells them apart.
describe('banStatus', () => {
  it('says a ban is for good', () => {
    const status = banStatus('confirmed_abuse', null)
    expect(status.title).toBe('Banned for good')
    expect(status.permanent).toBe(true)
    expect(status.told).toContain('permanently closed')
  })

  it('says a hold placed at signup from a VPN is that, and that the member has seen no notice', () => {
    const status = banStatus('under_review', 'signup_review')
    expect(status.title).toBe('On hold since signup (VPN)')
    expect(status.why).toContain('VPN network')
    expect(status.told).toContain('quiet hold')
    expect(status.permanent).toBe(false)
  })

  it('says a hold is waiting for a photo verification, and who asked', () => {
    const status = banStatus('under_review', 'photo_verification', {name: 'Dana'})
    expect(status.title).toBe('On hold until the photo is verified')
    expect(status.why).toBe('Dana asked them to verify their main photo with a live selfie.')
    expect(status.told).toContain('lifts by itself when they pass')
    expect(banStatus('under_review', 'photo_verification').why).toContain('A moderator asked')
  })

  it('keeps the three apart from each other and from a hold by hand', () => {
    const titles = [
      banStatus('confirmed_abuse', null),
      banStatus('under_review', 'signup_review'),
      banStatus('under_review', 'photo_verification'),
      banStatus('under_review', null),
    ].map((s) => `${s.title} / ${s.why}`)
    expect(new Set(titles).size).toBe(4)
  })

  it('names what tripped an automatic hold', () => {
    expect(banStatus('auto_rate_limit', 'conversation_limit').why).toContain(
      'too many conversations',
    )
    expect(banStatus('auto_rate_limit', 'duplicate_opener').why).toContain('same first message')
    expect(banStatus('auto_rate_limit', 'opener_looks').why).toContain('looks')
    expect(banStatus('auto_rate_limit', 'opener_review').why).toContain('scam pattern')
    expect(banStatus('under_review', 'reports').why).toContain('reported by members')
    expect(banStatus('under_review', 'reports').title).toBe('On hold after reports')
  })

  it('falls back on the stored reason when no cause was recorded', () => {
    expect(banStatus('under_review', null).why).toBe('Held for review by a moderator.')
    expect(banStatus('auto_rate_limit', undefined).why).toContain('too many conversations')
    const unknown = banStatus(null, null)
    expect(unknown.title).toBe('Banned')
    expect(unknown.why).toContain('No reason recorded')
  })
})
