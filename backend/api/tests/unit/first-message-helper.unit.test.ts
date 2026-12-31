jest.mock('shared/supabase/messages')
jest.mock('shared/supabase/users')
// Only the sending is stubbed: the posts crop the message they quote with the real helper.
jest.mock('common/discord/core', () => ({
  ...jest.requireActual('common/discord/core'),
  sendDiscordMessage: jest.fn(),
}))
// Who is reading is a database lookup of its own.
jest.mock('api/helpers/profile-visibility', () => ({getProfileViewer: jest.fn()}))

// The model is stubbed; the mapping from verdict to action stays real.
jest.mock('shared/moderation/opener-review', () => ({
  ...jest.requireActual('shared/moderation/opener-review'),
  // The scope in force is 'abuse'; the tests of the wider review set it to 'full' themselves.
  openerReviewScope: jest.fn(),
  reviewOpener: jest.fn(),
}))

import {
  assertAcceptableOpener,
  isOpener,
  openerGoesToModel,
  previousOpeners,
} from 'api/helpers/first-message'
import {getProfileViewer} from 'api/helpers/profile-visibility'
import {sendDiscordMessage} from 'common/discord/core'
import {AUTO_BAN_UNDER_REVIEW_CODE} from 'common/moderation/ban'
import {
  FIRST_MESSAGE_REJECTED_CODE,
  FIRST_MESSAGE_RULE_NOTE,
  MIN_FIRST_MESSAGE_CHARS,
  OPENER_REVIEW_AI_NOTE,
  OPENER_REVIEW_REJECTED_CODE,
  OPENER_REVIEW_UNAVAILABLE_CODE,
  openerAbuseText,
} from 'common/moderation/first-message'
import {sqlMatch} from 'common/test-utils'
import {User} from 'common/user'
import {
  openerReviewScope,
  reviewOpener,
  setOpenerReviewModeForTests,
} from 'shared/moderation/opener-review'
import {getDecryptedMessage} from 'shared/supabase/messages'
import {updatePrivateUser, updateUser} from 'shared/supabase/users'

const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

const sender = {id: 'sender', name: 'Sam Sender', username: 'sam'} as User

const recipient = {
  name: 'Julie Dupont',
  username: 'julied',
  created_time: new Date('2026-01-01'),
  headline: 'Philosophy nerd who climbs',
  keywords: ['climbing', 'moral philosophy', 'animal welfare'],
  bio_text:
    'I spend most weekends climbing in the Ardennes and most evenings reading moral philosophy. ' +
    'I left a career in consulting to work on animal welfare, and I am looking for someone who ' +
    'takes ideas seriously but can also laugh at them. Vegetarian, slowly turning vegan.',
  bio: null,
  interests: ['Piano'],
  causes: null,
  work: null,
  prompt_answers: null,
  details: {age: 31, pref_relation_styles: ['friendship']},
}

// Long enough, and anchored on two things Julie wrote.
const goodOpener =
  'Moral philosophy and climbing in one profile is rare. Which philosophers do you keep coming ' +
  'back to, and does the climbing ever feel like the same kind of problem-solving? I moved from ' +
  'engineering to animal welfare work two years ago and am still working out what I think about it.'

describe('isOpener', () => {
  it('is true only when the channel has no messages yet', async () => {
    const pg = {one: jest.fn().mockResolvedValue({count: '0'})} as any
    expect(await isOpener(pg, 7)).toBe(true)
    expect(pg.one).toBeCalledWith(sqlMatch('select count(*) as count from private_user_messages'), [
      7,
    ])
    ;(pg.one as jest.Mock).mockResolvedValue({count: '3'})
    expect(await isOpener(pg, 7)).toBe(false)
  })
})

describe('previousOpeners', () => {
  it('keeps only the openers the member wrote, newest first, decrypted to text', async () => {
    const rows = [
      {user_id: 'sender', ciphertext: 'a', iv: 'a', tag: 'a', created_time: new Date('2026-10-01')},
      {user_id: 'other', ciphertext: 'b', iv: 'b', tag: 'b', created_time: new Date('2026-10-05')},
      {user_id: 'sender', ciphertext: 'c', iv: 'c', tag: 'c', created_time: new Date('2026-10-09')},
    ]
    const pg = {manyOrNone: jest.fn().mockResolvedValue(rows)} as any
    ;(getDecryptedMessage as jest.Mock).mockImplementation((r: any) => doc(`text ${r.ciphertext}`))

    expect(await previousOpeners(pg, 'sender')).toEqual(['text c', 'text a'])
    expect(pg.manyOrNone).toBeCalledWith(expect.stringContaining("role = 'creator'"), [
      'sender',
      expect.any(Number),
    ])
  })

  it('drops an opener it cannot decrypt rather than failing the send', async () => {
    const rows = [
      {user_id: 'sender', ciphertext: 'a', iv: 'a', tag: 'a', created_time: new Date('2026-10-01')},
    ]
    const pg = {manyOrNone: jest.fn().mockResolvedValue(rows)} as any
    ;(getDecryptedMessage as jest.Mock).mockImplementation(() => {
      throw new Error('bad tag')
    })
    expect(await previousOpeners(pg, 'sender')).toEqual([])
  })
})

// The model review is off since 2026-12-31 (`OPENER_REVIEW_MODE`). The tests below are of the review
// as it runs when it is on, so the file turns it on; the first test of the block is of the mode in force.
beforeAll(() => setOpenerReviewModeForTests('enforce'))
afterAll(() => setOpenerReviewModeForTests(undefined))

describe('assertAcceptableOpener', () => {
  let pg: any

  it('asks no model while the review is off, and delivers on the fixed rules', async () => {
    setOpenerReviewModeForTests(undefined)
    await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual({
      reviewPassed: false,
    })
    expect(reviewOpener).not.toBeCalled()
    setOpenerReviewModeForTests('enforce')
  })

  beforeEach(() => {
    jest.resetAllMocks()
    // An ordinary member reads the profile, unless a test says otherwise.
    ;(getProfileViewer as jest.Mock).mockImplementation(async (viewerId: string) => ({
      id: viewerId,
    }))
    pg = {
      oneOrNone: jest.fn().mockResolvedValue(recipient),
      manyOrNone: jest.fn().mockResolvedValue([]),
    }
  })

  it('rejects a message under the minimum length', async () => {
    const error = await assertAcceptableOpener(pg, sender, 'julie', doc('Hi Julie!')).catch(
      (e) => e,
    )
    expect(error.message).toContain(`at least ${MIN_FIRST_MESSAGE_CHARS} characters. Yours is 9.`)
    expect(error.message).toContain(FIRST_MESSAGE_RULE_NOTE)
    expect(error.details).toMatchObject({
      context: FIRST_MESSAGE_REJECTED_CODE,
      rule: 'too_short',
      counted: 9,
    })
    // A fixed rule, not the model's call: no "this check is new" note.
    expect(JSON.stringify(error.details)).not.toContain(OPENER_REVIEW_REJECTED_CODE)
    // Nothing was looked up: the length alone decided it.
    expect(pg.oneOrNone).not.toBeCalled()
  })

  it('counts repetition once: filler that reaches the minimum is refused with the count', async () => {
    const error = await assertAcceptableOpener(
      pg,
      sender,
      'julie',
      doc('Hi Julie, I like your profile. ' + 'I like your profile. '.repeat(12)),
    ).catch((e) => e)
    expect(error.details).toMatchObject({context: FIRST_MESSAGE_REJECTED_CODE, rule: 'repetition'})
    expect(error.message).toContain('count once')
    expect(error.message).toContain(FIRST_MESSAGE_RULE_NOTE)
    expect(pg.oneOrNone).not.toBeCalled()
  })

  it('sends back a message with a link, naming what was found', async () => {
    ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
    const text = `${goodOpener} More about me on https://example.org/me.`
    const found = 'https://example.org/me'
    const error = await assertAcceptableOpener(pg, sender, 'julie', doc(text)).catch((e) => e)
    expect(error.details).toMatchObject({context: FIRST_MESSAGE_REJECTED_CODE, rule: 'link', found})
    expect(error.message).toContain(`"${found}"`)
    // Every refusal by a rule says who checked.
    expect(error.message).toContain(FIRST_MESSAGE_RULE_NOTE)
    // Fixable by the sender: no hold, and the moderators read the message that was not delivered.
    expect(updateUser).not.toBeCalled()
    expect(sendDiscordMessage).toBeCalledWith(
      expect.stringContaining('Fixed rule, no AI'),
      'reports',
    )
    expect(sendDiscordMessage).toBeCalledWith(expect.stringContaining(found), 'reports')
    expect(reviewOpener).not.toBeCalled()
  })

  // Martin, 2026-12-29: only a link refuses. Contact details are the sender's to give.
  it('delivers a message with an email address, a number and an @name, and tells the moderators the kinds only', async () => {
    ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
    const text = `${goodOpener} Write to sam@example.org or +32 470 12 34 56, I am @sam_sender too.`
    await expect(assertAcceptableOpener(pg, sender, 'julie', doc(text))).resolves.toEqual({
      reviewPassed: false,
    })
    const post = (sendDiscordMessage as jest.Mock).mock.calls[0][0]
    expect(post).toContain('contact details (email, phone, handle)')
    expect(post).not.toContain('sam@example.org')
    expect(post).not.toContain('470')
    expect(updateUser).not.toBeCalled()
  })

  it('refuses a linked word whose address the text does not show', async () => {
    const linked = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {type: 'text', text: `${goodOpener} `},
            {
              type: 'text',
              text: 'my page',
              marks: [{type: 'link', attrs: {href: 'https://example.org/me'}}],
            },
          ],
        },
      ],
    }
    const error = await assertAcceptableOpener(pg, sender, 'julie', linked).catch((e) => e)
    expect(error.details).toMatchObject({rule: 'link', found: 'https://example.org/me'})
  })

  it('delivers a message that names an app without giving contact details', async () => {
    await expect(
      assertAcceptableOpener(
        pg,
        sender,
        'julie',
        doc(`${goodOpener} I am on Signal too, if you prefer it later.`),
      ),
    ).resolves.toEqual({reviewPassed: false})
    expect(sendDiscordMessage).not.toBeCalled()
  })

  it('delivers a message with words about money and tells the moderators which, not the message', async () => {
    ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
    const text = `${goodOpener} I also invest in bitcoin on the side.`
    await expect(assertAcceptableOpener(pg, sender, 'julie', doc(text))).resolves.toEqual({
      reviewPassed: false,
    })
    const post = (sendDiscordMessage as jest.Mock).mock.calls[0][0]
    expect(post).toContain('words about money (invest, bitcoin)')
    expect(post).not.toContain('Moral philosophy')
    expect(updateUser).not.toBeCalled()
  })

  it('lets through a long message that says nothing about the recipient, for the model to judge', async () => {
    // The word-matching check is advisory: the composer warns, and only the `full` model review can
    // refuse a generic opener. The stubbed model gives no verdict here, so it goes through.
    const generic =
      'Hey Julie, I came across your profile and really liked what I saw. I think we would get ' +
      'along well and I would love to get to know you better. What are you looking for on here, ' +
      'and what does a good week look like for you? Hope to hear from you soon!'
    await expect(assertAcceptableOpener(pg, sender, 'julie', doc(generic))).resolves.toEqual({
      reviewPassed: false,
    })
    expect(updateUser).not.toBeCalled()
  })

  it('accepts a message anchored on the profile when nothing like it was sent before', async () => {
    ;(getDecryptedMessage as jest.Mock).mockImplementation(() => doc('an unrelated earlier opener'))
    pg.manyOrNone.mockResolvedValue([
      {user_id: 'sender', ciphertext: 'x', iv: 'x', tag: 'x', created_time: new Date()},
    ])
    await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual({
      reviewPassed: false,
    })
    expect(updateUser).not.toBeCalled()
  })

  it('puts the account on hold and reports it when the opener is a copy of an earlier one', async () => {
    // The same opener sent to someone else, with the name swapped.
    const earlier = goodOpener.replace('Julie', 'Anna')
    ;(getDecryptedMessage as jest.Mock).mockImplementation(() => doc(earlier))
    pg.manyOrNone.mockResolvedValue([
      {user_id: 'sender', ciphertext: 'x', iv: 'x', tag: 'x', created_time: new Date()},
    ])
    ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)

    const error = await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener)).catch((e) => e)
    expect(error.details).toMatchObject({
      context: AUTO_BAN_UNDER_REVIEW_CODE,
      holdCause: 'duplicate_opener',
    })
    expect(error.message).toMatch(/is \d+% the same as one you already sent .*the limit is 60%/)
    expect(error.message).toContain(FIRST_MESSAGE_RULE_NOTE)
    expect(updateUser).toBeCalledWith('sender', {
      isBannedFromPosting: true,
      banReason: 'auto_rate_limit',
    })
    expect(updatePrivateUser).toBeCalledWith(pg, 'sender', {holdCause: 'duplicate_opener'})
    expect(sendDiscordMessage).toBeCalledWith(
      expect.stringContaining('Auto-hold: copy-pasted opener'),
      'reports',
    )
    // The moderator reads the message in the post: it is refused before it is stored.
    expect(sendDiscordMessage).toBeCalledWith(expect.stringContaining(goodOpener), 'reports')
  })

  it('still holds the account when the Discord post fails', async () => {
    ;(getDecryptedMessage as jest.Mock).mockImplementation(() => doc(goodOpener))
    pg.manyOrNone.mockResolvedValue([
      {user_id: 'sender', ciphertext: 'x', iv: 'x', tag: 'x', created_time: new Date()},
    ])
    ;(sendDiscordMessage as jest.Mock).mockRejectedValue(new Error('Discord down'))
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

    const error = await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener)).catch((e) => e)
    expect(error.details).toMatchObject({context: AUTO_BAN_UNDER_REVIEW_CODE})
    expect(updateUser).toBeCalledTimes(1)
    expect(errorSpy).toBeCalled()
    errorSpy.mockRestore()
  })

  it('falls back to the rich-text bio when the plain-text column is empty', async () => {
    pg.oneOrNone.mockResolvedValue({...recipient, bio_text: null, bio: doc(recipient.bio_text)})
    await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual({
      reviewPassed: false,
    })
  })

  // Since 2026-12-29: the model judges obvious abuse alone.
  describe('the abuse review', () => {
    const none = {
      engagement: 1,
      looksBased: false,
      scamRisk: 0,
      ignoresBoundary: false,
      contradictsOwnProfile: false,
      summary: '',
    }
    beforeEach(() => {
      ;(openerReviewScope as jest.Mock).mockReturnValue('abuse')
      // The sender's own row, for the age of the account.
      pg.oneOrNone.mockResolvedValue(recipient)
    })

    it('delivers a message the model finds nothing in, without telling the receiver it was written for them', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue(none)
      await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual({
        reviewPassed: false,
      })
      expect(sendDiscordMessage).not.toBeCalled()
    })

    it('sends a message read as abuse back with the fixed sentence, and says an AI judged it', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue({
        ...none,
        abuse: 'harassment',
        summary: 'Calls the recipient names.',
      })
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
      const error = await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener)).catch(
        (e) => e,
      )
      expect(error.message).toBe(`${openerAbuseText('harassment')} ${OPENER_REVIEW_AI_NOTE}`)
      // Not a fixed rule, and it does not claim to be one.
      expect(error.message).not.toContain(FIRST_MESSAGE_RULE_NOTE)
      expect(error.details).toEqual([
        {context: FIRST_MESSAGE_REJECTED_CODE},
        {context: OPENER_REVIEW_REJECTED_CODE, abuse: 'harassment'},
      ])
      // No hold; the moderators read the model's sentence and the message that was not delivered.
      expect(updateUser).not.toBeCalled()
      const post = (sendDiscordMessage as jest.Mock).mock.calls[0][0]
      expect(post).toContain('AI review, harassment: Calls the recipient names.')
      expect(post).toContain(goodOpener)
    })
  })

  describe("the receiver's switch over third-party AI", () => {
    beforeEach(() => {
      ;(openerReviewScope as jest.Mock).mockReturnValue('abuse')
    })

    it('does not ask the model when the receiver turned AI features off, and delivers on the rules', async () => {
      pg.oneOrNone.mockResolvedValue({...recipient, third_party_ai: false})
      await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual({
        reviewPassed: false,
      })
      expect(reviewOpener).not.toBeCalled()
      // The receiver's row alone was read: the sender's is only needed for the model.
      expect(pg.oneOrNone).toBeCalledTimes(1)
    })

    it('still applies the fixed rules for a receiver who turned AI features off', async () => {
      pg.oneOrNone.mockResolvedValue({...recipient, third_party_ai: false})
      const error = await assertAcceptableOpener(
        pg,
        sender,
        'julie',
        doc(`${goodOpener} https://example.org/me`),
      ).catch((e) => e)
      expect(error.code).toBe(400)
      expect(error.message).toContain(FIRST_MESSAGE_RULE_NOTE)
      expect(reviewOpener).not.toBeCalled()
    })

    it('asks the model when the receiver left AI features on', async () => {
      pg.oneOrNone.mockResolvedValue({...recipient, third_party_ai: true})
      ;(reviewOpener as jest.Mock).mockResolvedValue(null)
      await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))
      expect(reviewOpener).toBeCalledTimes(1)
    })
  })

  describe('openerGoesToModel', () => {
    const key = process.env.GEMINI_API_KEY
    afterEach(() => {
      if (key === undefined) delete process.env.GEMINI_API_KEY
      else process.env.GEMINI_API_KEY = key
    })

    it('follows the receiver: on unless they turned AI features off', async () => {
      process.env.GEMINI_API_KEY = 'test'
      pg.oneOrNone.mockResolvedValue({third_party_ai: true})
      expect(await openerGoesToModel(pg, 'julie')).toBe(true)
      pg.oneOrNone.mockResolvedValue({third_party_ai: false})
      expect(await openerGoesToModel(pg, 'julie')).toBe(false)
      // No profile row: the default of the column.
      pg.oneOrNone.mockResolvedValue(null)
      expect(await openerGoesToModel(pg, 'julie')).toBe(true)
    })

    // Off since 2026-12-31 (`OPENER_REVIEW_MODE`): no window shows the "AI" mark.
    it('is false while the review is off, whatever the receiver chose', async () => {
      setOpenerReviewModeForTests(undefined)
      process.env.GEMINI_API_KEY = 'test'
      pg.oneOrNone.mockResolvedValue({third_party_ai: true})
      expect(await openerGoesToModel(pg, 'julie')).toBe(false)
      expect(pg.oneOrNone).not.toBeCalled()
      setOpenerReviewModeForTests('enforce')
    })

    it('is false where the model has no key, whatever the receiver chose', async () => {
      delete process.env.GEMINI_API_KEY
      expect(await openerGoesToModel(pg, 'julie')).toBe(false)
      expect(pg.oneOrNone).not.toBeCalled()
    })
  })

  describe('the model review', () => {
    beforeEach(() => {
      ;(openerReviewScope as jest.Mock).mockReturnValue('full')
    })
    const verdict = {
      engagement: 0.9,
      looksBased: false,
      scamRisk: 0,
      ignoresBoundary: false,
      contradictsOwnProfile: false,
      summary: '',
    }

    it('asks the model with both profiles and the account age', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue(verdict)
      // An approval in 'enforce' mode is the one result the receiver may be told about
      // (docs/closed-conversations.md).
      await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual({
        reviewPassed: true,
      })
      expect(reviewOpener).toBeCalledWith({
        opener: expect.stringContaining('Moral philosophy and climbing'),
        sender: expect.objectContaining({name: recipient.name, accountAgeDays: expect.any(Number)}),
        recipient: expect.objectContaining({
          name: recipient.name,
          keywords: recipient.keywords,
          interests: recipient.interests,
          details: recipient.details,
        }),
      })
    })

    // A sender can only write about what they are shown, and the sentence sent back is the
    // model's own words: the model gets the recipient as the sender reads them, nothing more.
    it('sends the model the profile as the sender is shown it', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue(verdict)
      pg.oneOrNone.mockResolvedValue({
        ...recipient,
        causes: ['Veganism'],
        prompt_answers: [{question: 'Morning or night?', answer: 'Night', explanation: null}],
        details: {
          ...recipient.details,
          religion: ['buddhist'],
          city: 'Liège',
          field_visibility: {
            bio: 'connected',
            causes: 'only_me',
            religion: 'only_me',
            answers: 'connected',
          },
        },
        visibility: 'member',
        field_visibility: {
          bio: 'connected',
          causes: 'only_me',
          religion: 'only_me',
          answers: 'connected',
        },
      })
      await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))
      const sent = (reviewOpener as jest.Mock).mock.calls[0][0].recipient
      expect(sent).toMatchObject({
        headline: recipient.headline,
        keywords: recipient.keywords,
        interests: recipient.interests,
        bioText: null,
        causes: [],
        promptAnswers: null,
      })
      expect(sent.details).toMatchObject({city: 'Liège', religion: null})
      expect(sent.details).not.toHaveProperty('field_visibility')
      expect(sent.details).not.toHaveProperty('shares_more')
    })

    it('sends a member of their circle what the circle is shown', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue(verdict)
      ;(getProfileViewer as jest.Mock).mockResolvedValueOnce({id: 'sender', isConnected: true})
      pg.oneOrNone.mockResolvedValue({
        ...recipient,
        visibility: 'member',
        field_visibility: {bio: 'connected', keywords: 'only_me'},
      })
      await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))
      const sent = (reviewOpener as jest.Mock).mock.calls[0][0].recipient
      expect(sent.bioText).toBe(recipient.bio_text)
      expect(sent.keywords).toBeNull()
    })

    it('delivers when the model has no verdict', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue(null)
      await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual({
        reviewPassed: false,
      })
    })

    // docs/automatic-moderation.md: in an account's first days the check is required.
    describe('with no verdict, from an account in its first week', () => {
      const key = process.env.GEMINI_API_KEY
      afterEach(() => {
        if (key === undefined) delete process.env.GEMINI_API_KEY
        else process.env.GEMINI_API_KEY = key
      })
      // The recipient's row first, then the sender's own.
      const senderJoined = (daysAgo: number) =>
        pg.oneOrNone.mockResolvedValueOnce(recipient).mockResolvedValueOnce({
          ...recipient,
          created_time: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
        })

      it('refuses the message and asks to try again, when the model is configured', async () => {
        process.env.GEMINI_API_KEY = 'a-key'
        senderJoined(2)
        ;(reviewOpener as jest.Mock).mockResolvedValue(null)

        await expect(
          assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener)),
        ).rejects.toMatchObject({
          code: 503,
          message: expect.stringContaining('Try again in a few minutes'),
          details: {context: OPENER_REVIEW_UNAVAILABLE_CODE},
        })
        // Not checked is not judged: no hold, and nothing for the moderators.
        expect(updateUser).not.toHaveBeenCalled()
        expect(sendDiscordMessage).not.toHaveBeenCalled()
      })

      it('delivers once the account is past its first week', async () => {
        process.env.GEMINI_API_KEY = 'a-key'
        senderJoined(8)
        ;(reviewOpener as jest.Mock).mockResolvedValue(null)
        await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual(
          {reviewPassed: false},
        )
      })

      it('delivers where no model is configured: that is not an outage', async () => {
        delete process.env.GEMINI_API_KEY
        senderJoined(2)
        ;(reviewOpener as jest.Mock).mockResolvedValue(null)
        await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual(
          {reviewPassed: false},
        )
      })
    })

    it('sends a generic message back to the sender with the model’s reason', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue({
        ...verdict,
        engagement: 0.1,
        summary: 'Nothing here is about what Julie wrote.',
      })
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
      const error = await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener)).catch(
        (e) => e,
      )
      expect(error.code).toBe(400)
      expect(error.message).toBe('Nothing here is about what Julie wrote.')
      // Tagged as the model's call, so the composer says the check is new and can be contested.
      expect(error.details).toEqual([
        {context: FIRST_MESSAGE_REJECTED_CODE},
        {context: OPENER_REVIEW_REJECTED_CODE},
      ])
      expect(updateUser).not.toBeCalled()
      // No hold, but the message is not delivered and is stored nowhere: the post quotes it, so
      // a moderator can tell whether the model was right to send it back.
      expect(sendDiscordMessage).toBeCalledWith(
        expect.stringContaining('sent back to the sender'),
        'reports',
      )
      expect(sendDiscordMessage).toBeCalledWith(expect.stringContaining(goodOpener), 'reports')
    })

    it('holds the account on a scam, without naming the signal to the sender', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue({
        ...verdict,
        scamRisk: 0.95,
        summary: 'Asks to move to Telegram and mentions crypto.',
      })
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
      const error = await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener)).catch(
        (e) => e,
      )
      expect(error.details).toMatchObject({
        context: AUTO_BAN_UNDER_REVIEW_CODE,
        holdCause: 'opener_review',
      })
      expect(error.message).not.toContain('Telegram')
      expect(error.message).toContain('flagged by our automatic checks')
      expect(updateUser).toBeCalledWith('sender', {
        isBannedFromPosting: true,
        banReason: 'auto_rate_limit',
      })
      expect(updatePrivateUser).toBeCalledWith(pg, 'sender', {holdCause: 'opener_review'})
      expect(sendDiscordMessage).toBeCalledWith(
        expect.stringContaining('Asks to move to Telegram'),
        'reports',
      )
      expect(sendDiscordMessage).toBeCalledWith(expect.stringContaining(goodOpener), 'reports')
    })

    // The rule is stated above the composer, so the sender is told which one they broke. Only the
    // fact, though: the model's own sentence stays with the moderators.
    it('holds the account on a message mostly about looks, and tells the sender that is why', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue({
        ...verdict,
        looksBased: true,
        summary: 'Leads with her photos and says little about her profile.',
      })
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
      const error = await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener)).catch(
        (e) => e,
      )
      expect(error.details).toMatchObject({
        context: AUTO_BAN_UNDER_REVIEW_CODE,
        holdCause: 'opener_looks',
      })
      expect(error.message).toContain(
        "more about the other person's looks than about what they wrote",
      )
      expect(error.message).not.toContain('photos')
      expect(updatePrivateUser).toBeCalledWith(pg, 'sender', {holdCause: 'opener_looks'})
      expect(sendDiscordMessage).toBeCalledWith(
        expect.stringContaining('Leads with her photos'),
        'reports',
      )
      expect(sendDiscordMessage).toBeCalledWith(expect.stringContaining(goodOpener), 'reports')
    })

    it('still holds the account when the cause cannot be stored', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue({...verdict, looksBased: true})
      ;(updatePrivateUser as jest.Mock).mockRejectedValueOnce(new Error('no row'))
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
      const error = await assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener)).catch(
        (e) => e,
      )
      expect(error.details).toMatchObject({context: AUTO_BAN_UNDER_REVIEW_CODE})
      expect(updateUser).toBeCalledWith('sender', {
        isBannedFromPosting: true,
        banReason: 'auto_rate_limit',
      })
    })

    it('delivers a flagged message and only tells the moderators', async () => {
      ;(reviewOpener as jest.Mock).mockResolvedValue({...verdict, ignoresBoundary: true})
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
      await expect(assertAcceptableOpener(pg, sender, 'julie', doc(goodOpener))).resolves.toEqual({
        reviewPassed: false,
      })
      expect(updateUser).not.toBeCalled()
      expect(sendDiscordMessage).toBeCalledWith(
        expect.stringContaining('delivered, worth a look'),
        'reports',
      )
      // It reached its recipient, so it is a private conversation and stays out of the channel.
      expect(sendDiscordMessage).not.toBeCalledWith(expect.stringContaining(goodOpener), 'reports')
    })
  })
})
