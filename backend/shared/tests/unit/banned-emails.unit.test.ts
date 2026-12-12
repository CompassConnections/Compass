import {
  BANNED_EMAIL_HOLD_TTL_DAYS,
  emailFingerprint,
  findBannedEmail,
  forgetBannedEmail,
  normalizeEmail,
  rememberBannedEmail,
} from 'shared/moderation/banned-emails'

// The addresses of accounts deleted while banned (docs/automatic-moderation.md). The SQL runs in
// backend/api/tests/integration/banned-emails.integration.test.ts; here, what is stored and how an
// address is recognised again.
jest.mock('shared/encryption', () => ({
  keyedFingerprint: (purpose: string, value: string) => `hmac(${purpose}:${value})`,
}))

describe('normalizeEmail', () => {
  it('reads one mailbox one way, whatever the spelling', () => {
    expect(normalizeEmail('  Jo.Smith@Example.com ')).toBe('jo.smith@example.com')
    expect(normalizeEmail('jo+compass@example.com')).toBe('jo@example.com')
    // Gmail ignores the dots, and googlemail.com is the same inbox.
    expect(normalizeEmail('J.o.Smith+2@gmail.com')).toBe('josmith@gmail.com')
    expect(normalizeEmail('jo.smith@googlemail.com')).toBe('josmith@gmail.com')
  })

  it('keeps the dots where they are part of the address', () => {
    expect(normalizeEmail('jo.smith@proton.me')).toBe('jo.smith@proton.me')
  })

  it('answers null for nothing, and for what is not an address', () => {
    for (const value of [
      null,
      undefined,
      '',
      '   ',
      'no-at-sign',
      '@example.com',
      'jo@',
      '+x@a.b',
    ]) {
      expect(normalizeEmail(value)).toBeNull()
    }
  })
})

describe('emailFingerprint', () => {
  it('is the same for two spellings of one mailbox, and is not the address', () => {
    const one = emailFingerprint('Jo.Smith+a@gmail.com')
    expect(one).toBe(emailFingerprint('josmith@googlemail.com'))
    expect(one).toBe('hmac(banned-email:josmith@gmail.com)')
    expect(emailFingerprint(null)).toBeNull()
  })
})

describe('rememberBannedEmail', () => {
  const pg = () => ({none: jest.fn(), oneOrNone: jest.fn()}) as any

  it('stores the fingerprint and the ban, never the address', async () => {
    const db = pg()
    await expect(rememberBannedEmail(db, 'Scam@Example.com', 'confirmed_abuse')).resolves.toBe(true)
    const [sql, params] = db.none.mock.calls[0]
    expect(sql).toContain('insert into banned_emails')
    expect(params).toEqual({
      hash: 'hmac(banned-email:scam@example.com)',
      banReason: 'confirmed_abuse',
      provisional: false,
      days: BANNED_EMAIL_HOLD_TTL_DAYS,
    })
    expect(JSON.stringify(params)).not.toContain('Scam@Example.com')
  })

  it('lets a provisional hold expire, and nothing else', async () => {
    const provisional = async (reason: any) => {
      const db = pg()
      await rememberBannedEmail(db, 'a@example.com', reason)
      return db.none.mock.calls[0][1].provisional
    }
    expect(await provisional('auto_rate_limit')).toBe(true)
    expect(await provisional('under_review')).toBe(true)
    expect(await provisional('confirmed_abuse')).toBe(false)
    // The full lockout of a banned device has no reason.
    expect(await provisional(null)).toBe(false)
  })

  it('writes nothing when the account has no address', async () => {
    const db = pg()
    await expect(rememberBannedEmail(db, undefined, 'confirmed_abuse')).resolves.toBe(false)
    expect(db.none).not.toHaveBeenCalled()
  })
})

describe('findBannedEmail', () => {
  const pg = (row: unknown) => ({oneOrNone: jest.fn().mockResolvedValue(row)}) as any

  it('answers null for an address nobody banned', async () => {
    await expect(findBannedEmail(pg(null), 'new@example.com')).resolves.toBeNull()
  })

  it('locks out after a verdict or a device lockout, and holds after a hold', async () => {
    const match = async (ban_reason: string | null) =>
      (await findBannedEmail(pg({ban_reason}), 'back@example.com'))?.lockedOut
    expect(await match('confirmed_abuse')).toBe(true)
    expect(await match(null)).toBe(true)
    expect(await match('auto_rate_limit')).toBe(false)
    expect(await match('under_review')).toBe(false)
  })

  it('looks up the fingerprint and skips expired rows', async () => {
    const db = pg(null)
    await findBannedEmail(db, 'Back+1@Example.com')
    const [sql, params] = db.oneOrNone.mock.calls[0]
    expect(sql).toContain('expires_at is null or expires_at > now()')
    expect(params).toEqual({hash: 'hmac(banned-email:back@example.com)'})
  })

  it('asks nothing when there is no address', async () => {
    const db = pg(null)
    await expect(findBannedEmail(db, undefined)).resolves.toBeNull()
    expect(db.oneOrNone).not.toHaveBeenCalled()
  })
})

describe('forgetBannedEmail', () => {
  it('deletes the row of that address', async () => {
    const db = {none: jest.fn()} as any
    await forgetBannedEmail(db, 'back@example.com')
    expect(db.none.mock.calls[0][1]).toEqual({hash: 'hmac(banned-email:back@example.com)'})
  })
})
