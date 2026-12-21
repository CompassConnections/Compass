import {DISCORD_MAX_LENGTH} from 'common/discord/core'
import {
  duplicateOpenerDiscordMessage,
  memberMilestoneDiscordMessage,
  newMemberDiscordMessage,
  newProposalDiscordMessage,
  openerReviewDiscordMessage,
} from 'common/discord/messages'
import {DEPLOYED_WEB_URL} from 'common/envs/constants'

const alice = {name: 'Alice', username: 'alice'}
const bob = {name: 'Bob', username: 'bob'}

describe('newMemberDiscordMessage', () => {
  it('announces a member who arrived on their own', () => {
    expect(newMemberDiscordMessage(alice, null)).toBe(
      `[**Alice**](${DEPLOYED_WEB_URL}/alice) just created a profile`,
    )
  })

  it('names and links the member who brought them', () => {
    expect(newMemberDiscordMessage(alice, bob)).toBe(
      `[**Alice**](${DEPLOYED_WEB_URL}/alice) just created a profile, ` + `brought by bob`,
    )
  })
})

describe('memberMilestoneDiscordMessage', () => {
  it('gives the number of members and asks to pass Compass on', () => {
    expect(memberMilestoneDiscordMessage(500)).toBe(
      'There are now **500** of us on Compass 🎉 ' +
        'If you know someone who would fit, this is a good day to send them the link.',
    )
  })

  it('groups the digits of a large number', () => {
    expect(memberMilestoneDiscordMessage(1000)).toContain('**1,000** of us')
  })
})

const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

describe('newProposalDiscordMessage', () => {
  const proposal = {id: 7, title: 'Chronological feed'}

  it('names and links the author, then the proposal', () => {
    expect(newProposalDiscordMessage(proposal, alice)).toBe(
      `[**Alice**](${DEPLOYED_WEB_URL}/alice) opened a new proposal: ` +
        `[**Chronological feed**](${DEPLOYED_WEB_URL}/vote/7)`,
    )
  })

  it('says nothing about the author of an anonymous proposal', () => {
    expect(newProposalDiscordMessage(proposal, null)).toBe(
      `A new anonymous proposal: [**Chronological feed**](${DEPLOYED_WEB_URL}/vote/7)`,
    )
  })

  it('appends the description as a single-line excerpt', () => {
    expect(newProposalDiscordMessage({...proposal, description: doc('Sort by time.')}, null)).toBe(
      `A new anonymous proposal: [**Chronological feed**](${DEPLOYED_WEB_URL}/vote/7)\n` +
        `Sort by time.`,
    )
  })

  // A proposal body is a whole document; the post is a pointer to it, not a copy of it.
  it('truncates a long description', () => {
    const message = newProposalDiscordMessage(
      {...proposal, description: doc('word '.repeat(200))},
      null,
    )
    const excerpt = message.split('\n')[1]

    // 300 characters plus the ellipsis, minus whatever trailing whitespace the cut left behind.
    expect(excerpt.length).toBeLessThanOrEqual(301)
    expect(excerpt.endsWith('…')).toBe(true)
  })

  it('omits an empty description entirely', () => {
    expect(newProposalDiscordMessage({...proposal, description: doc('')}, null)).not.toContain('\n')
  })
})

describe('duplicateOpenerDiscordMessage', () => {
  it('names both people and says how close the match was', () => {
    const message = duplicateOpenerDiscordMessage(alice, bob, {
      similarity: 0.874,
      earlierOpeners: 6,
      text: 'Hi Bob, I loved your bio.',
    })
    expect(message).toContain('Auto-hold: copy-pasted opener')
    expect(message).toContain(`[**Alice**](${DEPLOYED_WEB_URL}/alice) (@alice)`)
    expect(message).toContain(`[**Bob**](${DEPLOYED_WEB_URL}/bob)`)
    expect(message).toContain('87% identical to one of the 6 conversations')
  })

  // The message is refused before it is stored, so the post is the only place a moderator can read it.
  it('ends with the message that was held, in a code block', () => {
    const message = duplicateOpenerDiscordMessage(alice, bob, {
      similarity: 1,
      earlierOpeners: 2,
      text: 'Hi Bob, I loved your bio.',
    })
    expect(
      message.endsWith(
        'until someone looks.\n**Their message** (not delivered):\n```\nHi Bob, I loved your bio.\n```',
      ),
    ).toBe(true)
  })
})

describe('openerReviewDiscordMessage', () => {
  it('posts a hold with both people and the model’s reason', () => {
    const message = openerReviewDiscordMessage(alice, bob, {
      action: 'hold',
      reason: 'Asks to move to Telegram.',
      shadow: false,
    })
    expect(message).toContain('Auto-hold')
    expect(message).toContain(`[**Alice**](${DEPLOYED_WEB_URL}/alice) (@alice)`)
    expect(message).toContain(`**To:** [**Bob**](${DEPLOYED_WEB_URL}/bob)`)
    expect(message).toContain('**Review:** Asks to move to Telegram.')
    expect(message).not.toContain('shadow')
    expect(message).not.toContain('Their message')
  })

  it('says when nothing was applied', () => {
    expect(
      openerReviewDiscordMessage(alice, bob, {action: 'flag', reason: '', shadow: true}),
    ).toMatch(/^\(shadow, nothing applied\) 👀/)
  })

  it('quotes the held message after the review when it is given one', () => {
    const message = openerReviewDiscordMessage(alice, bob, {
      action: 'hold',
      reason: 'Asks to move to Telegram.',
      shadow: false,
      text: 'Add me on Telegram, I have an offer.',
    })
    expect(
      message.endsWith(
        '**Review:** Asks to move to Telegram.\n**Their message** (not delivered):\n' +
          '```\nAdd me on Telegram, I have an offer.\n```',
      ),
    ).toBe(true)
  })

  it('quotes a message sent back to its sender the same way', () => {
    const message = openerReviewDiscordMessage(alice, bob, {
      action: 'reject',
      reason: 'Nothing here is about what Bob wrote.',
      shadow: false,
      text: 'Hey, how are you doing today?',
    })
    expect(message).toMatch(/^↩️ \*\*First message sent back to the sender\*\*/)
    expect(
      message.endsWith(
        '**Review:** Nothing here is about what Bob wrote.\n**Their message** (not delivered):\n' +
          '```\nHey, how are you doing today?\n```',
      ),
    ).toBe(true)
  })

  // Discord refuses a post over its limit whole, and a crop by the sender would cut the closing fence.
  it('crops a long message so the post fits and the code block still closes', () => {
    const message = openerReviewDiscordMessage(alice, bob, {
      action: 'hold',
      reason: 'Scam pattern',
      shadow: false,
      text: 'a'.repeat(5000),
    })
    expect(message).toHaveLength(DISCORD_MAX_LENGTH)
    expect(message.endsWith('a…\n```')).toBe(true)
    expect(message).toContain('**Review:** Scam pattern')
  })

  it('keeps a code fence in the message from closing the block', () => {
    const message = openerReviewDiscordMessage(alice, bob, {
      action: 'hold',
      reason: 'Scam pattern',
      shadow: false,
      text: 'before ``` **after**',
    })
    expect(message.endsWith("```\nbefore ''' **after**\n```")).toBe(true)
    expect(message.match(/```/g)).toHaveLength(2)
  })
})
