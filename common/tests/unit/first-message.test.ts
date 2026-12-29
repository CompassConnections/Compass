import {
  contactDetails,
  distinctiveWords,
  DUPLICATE_OPENER_SIMILARITY,
  findDuplicateOpener,
  findHandle,
  findLink,
  findPhone,
  FIRST_MESSAGE_RULE_NOTE,
  firstMessageIssue,
  firstMessageIssueText,
  MIN_ANSWERS_TO_MESSAGE,
  MIN_BIO_CHARS_TO_MESSAGE,
  MIN_FIRST_MESSAGE_CHARS,
  moneyTerms,
  normalizeWord,
  openerSimilarity,
  profileGateIssues,
  profileReferences,
  profileVocabulary,
  referencesProfile,
  requiredReferences,
  withoutRepetition,
} from 'common/moderation/first-message'

const bio =
  'I spend most weekends climbing in the Ardennes and most evenings reading moral philosophy. ' +
  'I left a career in consulting to work on animal welfare, and I am looking for someone who ' +
  'takes ideas seriously but can also laugh at them. Vegetarian, slowly turning vegan.'

const profile = {
  name: 'Julie Dupont',
  username: 'julied',
  headline: 'Philosophy nerd who climbs',
  keywords: ['climbing', 'moral philosophy', 'animal welfare'],
  bioText: bio,
}

describe('normalizeWord', () => {
  it('lowercases, strips diacritics, possessives and punctuation', () => {
    expect(normalizeWord('Éthique,')).toBe('ethique')
    expect(normalizeWord("Julie's")).toBe('julie')
    expect(normalizeWord('Julie’s')).toBe('julie')
    expect(normalizeWord('(climbing)')).toBe('climbing')
  })
})

describe('distinctiveWords', () => {
  it('keeps only words of five letters or more that are not stopwords', () => {
    expect(distinctiveWords('I really love climbing and good food')).toEqual(['climbing'])
  })

  it('drops the excluded words and returns each word once', () => {
    expect(distinctiveWords('Julie climbs, Julie reads, climbs', ['Julie'])).toEqual([
      'climbs',
      'reads',
    ])
  })
})

describe('profileVocabulary', () => {
  it('draws on headline, keywords and bio but never on the member’s own name', () => {
    const vocabulary = profileVocabulary(profile)
    expect(vocabulary).toEqual(expect.arrayContaining(['climbing', 'philosophy', 'welfare']))
    expect(vocabulary).not.toContain('julie')
    expect(vocabulary).not.toContain('dupont')
    expect(vocabulary).not.toContain('julied')
  })

  it('is empty for an empty profile', () => {
    expect(profileVocabulary({})).toEqual([])
  })
})

describe('profileReferences', () => {
  const vocabulary = profileVocabulary(profile)

  it('finds the profile words a message picks up, with simple inflections', () => {
    const message = 'You climb in the Ardennes? I started climbing last year. And the welfare work'
    expect(profileReferences(message, vocabulary)).toEqual(
      expect.arrayContaining(['climbing', 'welfare']),
    )
  })

  it('does not count the recipient’s name or a generic compliment', () => {
    const message =
      'Hi Julie! You seem really interesting and your photos are beautiful, lovely smile'
    expect(profileReferences(message, vocabulary)).toEqual([])
  })
})

describe('requiredReferences', () => {
  it('asks for nothing from a near-empty profile and one word from any other', () => {
    expect(requiredReferences([])).toBe(0)
    expect(requiredReferences(['climbing', 'ardennes'])).toBe(0)
    expect(requiredReferences(Array.from({length: 10}, (_, i) => `word${i}`))).toBe(1)
    // Advisory check: one shared keyword is enough to stay quiet, however long the bio.
    expect(requiredReferences(Array.from({length: 40}, (_, i) => `word${i}`))).toBe(1)
  })
})

describe('referencesProfile', () => {
  const vocabulary = profileVocabulary(profile)

  it('accepts a message that picks up two things from the profile', () => {
    expect(
      referencesProfile(
        'Moral philosophy and climbing in one profile — which philosophers do you keep coming back to?',
        vocabulary,
      ),
    ).toBe(true)
  })

  it('rejects a generic opener', () => {
    expect(
      referencesProfile(
        'Hey Julie, I really liked your profile and I think we would get along. How is your week going?',
        vocabulary,
      ),
    ).toBe(false)
  })

  it('lets anything through when the recipient wrote almost nothing', () => {
    expect(
      referencesProfile('Hello there, how are you?', profileVocabulary({headline: 'hi'})),
    ).toBe(true)
  })
})

describe('openerSimilarity', () => {
  const template = (name: string, topic: string) =>
    `Hi ${name}, I came across your profile and really liked what you wrote about ${topic}. ` +
    'I am also into deep conversations and would love to get to know you better. ' +
    'What are you looking for on here, and what does a good week look like for you?'

  it('scores a name-swapped template as near-identical', () => {
    const similarity = openerSimilarity(template('Julie', 'climbing'), template('Anna', 'pottery'))
    expect(similarity).toBeGreaterThan(DUPLICATE_OPENER_SIMILARITY)
  })

  it('scores two different messages as different', () => {
    const other =
      'Your line about leaving consulting for animal welfare stopped me: I did the opposite move ' +
      'three years ago and still think about it. Was there one moment that decided it for you?'
    expect(openerSimilarity(template('Julie', 'climbing'), other)).toBeLessThan(0.3)
  })

  it('is 0 when either side is empty', () => {
    expect(openerSimilarity('', 'anything')).toBe(0)
  })
})

describe('findDuplicateOpener', () => {
  it('returns the closest earlier opener over the threshold', () => {
    const message = 'one two three four five six seven eight nine ten'
    const previous = [
      'completely different words here nothing shared at all',
      'one two three four five six seven eight nine eleven',
      'one two three four five six seven twelve thirteen fourteen',
    ]
    expect(findDuplicateOpener(message, previous)).toEqual({
      index: 1,
      similarity: expect.closeTo(9 / 11, 5),
    })
  })

  it('returns null when nothing is close', () => {
    expect(findDuplicateOpener('alpha beta gamma delta', ['one two three four'])).toBeNull()
  })
})

describe('profileGateIssues', () => {
  it('passes a profile with a bio and enough answers', () => {
    expect(
      profileGateIssues({bioChars: MIN_BIO_CHARS_TO_MESSAGE, answers: MIN_ANSWERS_TO_MESSAGE}),
    ).toBeNull()
  })

  it('names what is missing', () => {
    expect(profileGateIssues({bioChars: 0, answers: MIN_ANSWERS_TO_MESSAGE})).toEqual({
      bio: true,
      answers: false,
    })
    // The answers rule is tunable down to zero, at which point nobody can fail it.
    expect(profileGateIssues({bioChars: MIN_BIO_CHARS_TO_MESSAGE, answers: 0})).toEqual(
      MIN_ANSWERS_TO_MESSAGE > 0 ? {bio: false, answers: true} : null,
    )
  })
})

describe('the fixed rules on the text', () => {
  // Long enough, and nothing in it a rule looks for.
  const body =
    'I read your profile twice and the part about leaving consulting for animal welfare work ' +
    'stayed with me, because I made a similar move two years ago and still wonder about it. ' +
    'What decided it for you in the end?'

  it('passes an ordinary message', () => {
    expect(body.length).toBeGreaterThanOrEqual(MIN_FIRST_MESSAGE_CHARS)
    expect(firstMessageIssue(body)).toBeNull()
  })

  it('gives the length of a message that is too short', () => {
    expect(firstMessageIssue('Hi  there!')).toEqual({rule: 'too_short', counted: 9})
  })

  describe('repetition', () => {
    it('keeps a character three times, a repeated word once and a repeated sentence once', () => {
      expect(withoutRepetition('So so good!!!!!! I like you. I like you. Yes.')).toBe(
        'So good!!! I like you. Yes.',
      )
    })

    it('leaves ordinary writing as it is', () => {
      expect(withoutRepetition(body)).toBe(body)
    })

    it.each([
      ['a word', 'hello '.repeat(60)],
      ['a sentence', 'I really like your profile. '.repeat(12)],
      ['a letter', `Hi${'i'.repeat(250)}`],
    ])('refuses a message made long by repeating %s, with what is left', (_what, text) => {
      const issue = firstMessageIssue(text)
      expect(issue?.rule).toBe('repetition')
      expect(issue?.counted).toBeLessThan(MIN_FIRST_MESSAGE_CHARS)
    })
  })

  describe('links', () => {
    it.each([
      ['See https://example.org/me.', 'https://example.org/me'],
      ['It is on www.example.org, at the top', 'www.example.org'],
      ['My site is example.com/about, have a look', 'example.com/about'],
      ['Write on t.me/sam_s', 't.me/sam_s'],
    ])('finds the address in "%s"', (text, found) => {
      expect(findLink(text)).toBe(found)
      expect(firstMessageIssue(`${body} ${text}`)).toEqual({rule: 'link', found})
    })

    it('does not take a missing space after a full stop for an address', () => {
      expect(
        findLink('It was fine at home.it rained later. e.g. this.The end, tell.me more.'),
      ).toBe(undefined)
    })

    it('lets a Compass address through', () => {
      expect(findLink('The event is on https://compassmeet.com/events')).toBe(undefined)
    })

    it('finds the target of a linked word', () => {
      expect(findLink('my page', ['https://example.org/me'])).toBe('https://example.org/me')
    })
  })

  // Not a rule: the message is delivered and the moderators are told the kinds.
  describe('contact details', () => {
    it('refuse nothing', () => {
      expect(
        firstMessageIssue(
          `${body} I am sam.s@example.org, +33 6 12 34 56 78, @sam_sender99 on Instagram.`,
        ),
      ).toBeNull()
    })

    it('are listed by kind, without the detail', () => {
      expect(contactDetails(`${body} I am sam.s@example.org.`)).toEqual(['email'])
      expect(contactDetails('Call +33 6 12 34 56 78 or write to @sam_sender99')).toEqual([
        'phone',
        'handle',
      ])
      expect(contactDetails(`${body} I use Signal and Telegram too.`)).toEqual([])
    })

    it.each(['+33 6 12 34 56 78', '06.12.34.56.78', '(555) 123-4567', '0470123456'])(
      'finds the phone number %s',
      (number) => {
        expect(findPhone(`Call me on ${number} tonight`)).toBe(number)
      },
    )

    it.each([
      'I ran 10 000 - 15 000 steps a day',
      'from 2019-2023 I lived abroad',
      'born in 1990, moved in 2015',
    ])('does not take "%s" for a phone number', (text) => {
      expect(findPhone(text)).toBe(undefined)
    })

    it('finds an @name, and not an "at" sign standing alone', () => {
      expect(findHandle('I am @sam_sender99 on Instagram')).toBe('@sam_sender99')
      expect(findHandle('See you @ the wall')).toBe(undefined)
    })
  })

  it('explains each rule with what it counted or found', () => {
    expect(firstMessageIssueText({rule: 'too_short', counted: 143})).toBe(
      `A first message is at least ${MIN_FIRST_MESSAGE_CHARS} characters. Yours is 143.`,
    )
    expect(firstMessageIssueText({rule: 'repetition', counted: 11})).toContain('yours is 11')
    expect(firstMessageIssueText({rule: 'link', found: 'XYZ'})).toContain('("XYZ")')
    expect(FIRST_MESSAGE_RULE_NOTE).toContain('not by an AI')
  })

  it('lists words about money in English and French, each once', () => {
    expect(moneyTerms('I invest in Bitcoin, bitcoin and crypto-monnaies. Un virement ?')).toEqual([
      'invest',
      'bitcoin',
      'crypto-monnaies',
      'virement',
    ])
    expect(moneyTerms(body)).toEqual([])
    // "prêt" is "ready": not listed.
    expect(moneyTerms('Je suis prêt à en parler')).toEqual([])
  })
})
