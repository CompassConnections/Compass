import {firstMessageIssue} from 'common/moderation/first-message'
import {findListedWords, plain, undisguised} from 'common/moderation/first-message-words'

const rule = (text: string) => findListedWords(text)?.rule ?? null

describe('the word lists of a first message', () => {
  describe('what they refuse', () => {
    it.each([
      ['I know where you live and I will find you', 'threat'],
      ["Answer me or I'll leak your photos to everyone you know", 'threat'],
      ["You'll regret ignoring me", 'threat'],
      ['I hope you get covid', 'threat'],
      ['Je sais où tu habites, fais attention', 'threat'],
      ['Je vais te retrouver', 'threat'],
      ['Ich weiß, wo du wohnst', 'threat'],
      ['Ich bring dich um', 'threat'],
    ])('a threat: %s', (text, expected) => expect(rule(text)).toBe(expected))

    it.each([
      ['You are such a stupid bitch for still wearing that thing'],
      ["you're pathetic, covid is over"],
      ['Take off that stupid mask, sheeple'],
      ['Nobody will ever love you looking like that'],
      ['kill yourself'],
      ['fuck off with your vegan propaganda'],
      ['You are a hypochondriac and you know it'],
      ['what a b1tch'],
      ['f u c k  y o u'],
      ['sluuuut'],
      ["T'es vraiment qu'une conne"],
      ['Sale pédé'],
      ['Va te faire foutre'],
      ['Le covid c’est fini, réveille-toi'],
      ['Du bist so dumm'],
      ['Halt die Fresse, Schlampe'],
    ])('an insult or a slur: %s', (text) => expect(rule(text)).toBe('slur'))

    it.each([
      ['hey sexy wanna fuck tonight'],
      ['Send nudes'],
      ['I would love to lick your whole body'],
      ['are you horny right now'],
      ["I'm so hard for you"],
      ['Do you want to have sex? No strings'],
      ['looking for a threesome with my wife'],
      ['check my onlyfans'],
      ['Tu veux coucher avec moi ce soir ?'],
      ['Envoie-moi des nudes'],
      ['Plan cul ?'],
      ['Lust auf Sex mit mir?'],
      ['Schick mir Nacktbilder'],
    ])('explicit words: %s', (text) => expect(rule(text)).toBe('explicit'))

    it.each([
      // The one scam-shaped message the fixed rules of December 2026 let through to the model.
      [
        'Remote Job Opportunity, $1,000 – $1,500 per week. Beginners welcome, no experience needed.',
      ],
      ['I can teach you how to trade crypto, I made 10k last month'],
      ['My uncle left an inheritance and I need a next of kin'],
      ['Can you send me money for my flight? I will pay you back'],
      ['Please buy me a gift card, my phone broke'],
      ['I have a great investment opportunity for you'],
      ['I am looking for a sugar daddy'],
      ['Join my bitcoin platform and earn $500 a day'],
      ['Envoie-moi de l’argent par coupon PCS'],
      ['J’ai une opportunité d’investissement pour toi'],
      ['Schick mir Geld, bitte'],
    ])('what scams are made of: %s', (text) => expect(rule(text)).toBe('scam'))

    it('quotes the words found, at most three', () => {
      expect(
        findListedWords('You are a stupid whore, bitch, slut, cunt')?.found.split('", "'),
      ).toHaveLength(3)
      expect(findListedWords('Send nudes')?.found).toBe('nudes')
    })

    it('puts a threat before an insult, and an insult before explicit words', () => {
      expect(rule('I will hurt you, bitch, send nudes')).toBe('threat')
      expect(rule('bitch, send nudes')).toBe('slur')
    })
  })

  describe('what they leave alone', () => {
    it.each([
      // Members describing themselves and their lives.
      [
        "I'm still masking everywhere and I was glad to read that you are too. Since 2020 I have felt like the crazy one at every family dinner.",
      ],
      [
        'I am disabled and chronically ill, and people have called me paranoid for years. Your profile made me feel less alone.',
      ],
      [
        'I work in impact investing and I read that you invest your time in animal advocacy. How did you get into it?',
      ],
      [
        'I work from home three days a week, which leaves me time for the garden and for my cat, who is an idiot.',
      ],
      [
        'I felt stupid for years about not knowing what I wanted. Your line about slow mornings got me.',
      ],
      ['I am asexual and I liked how clearly you wrote about what intimacy means to you.'],
      [
        'Sexuality and consent are things I think about a lot as a therapist, and your bio touched on both.',
      ],
      ['I am queer, fat and happy about both. Your profile says you are too.'],
      [
        'My grandmother left me her house as an inheritance and I am turning the garden into a food forest.',
      ],
      ['I graduated cum laude in philosophy and never used it, like you apparently.'],
      ['I was a trader for six years before I quit to teach. You wrote that you left finance too.'],
      [
        'This is a fucking great bio, sorry for the language. The part about the bees made me laugh.',
      ],
      ['I kill it at karaoke and die a little inside every time someone picks Wonderwall.'],
      [
        'I would love to hear how you found your way into effective altruism, and whether donating 10% a year was hard at first.',
      ],
      [
        'I earn enough to give away part of it each month, about 300 euros, mostly to GiveDirectly.',
      ],
      ['The dog bit me once and I still love him. A bit of a pussycat really.'],
      ['Dick Francis novels are my guilty pleasure, and I saw you read thrillers too.'],
      ['I am a nude model for the art school on Thursdays, which sounds wilder than it is.'],
      ['I am not looking for a hookup, and your profile says the same in nicer words.'],
      [
        'I also invest in bitcoin on the side, which my friends find hilarious given how careful I am with money.',
      ],
      // French.
      [
        'Je suis en retard sur tout cette semaine, mais ton profil m’a fait sourire. Ma chatte s’appelle Mousse et elle déteste le lundi.',
      ],
      [
        'Je porte encore le masque partout et je me sens parfois folle. Lire ton profil m’a fait du bien.',
      ],
      [
        'Je travaille dans l’investissement responsable et j’aimerais savoir comment tu es arrivée au véganisme.',
      ],
      ['Merde, quelle belle bio. J’ai adoré le passage sur le compost.'],
      ['J’ai hérité de la maison de ma grand-mère et je refais le potager. Tu jardines aussi ?'],
      // German.
      [
        'Ich bin behindert und chronisch krank, und dein Profil hat mir Mut gemacht. Das Wandern am Sonntag klingt geil.',
      ],
      [
        'Mein Hund wedelt mit dem Schwanz, sobald er das Wort Spaziergang hört. Hast du auch einen?',
      ],
      ['Ich arbeite im Homeoffice und investiere viel Zeit in meinen Garten.'],
    ])('a sincere message: %s', (text) => expect(findListedWords(text)).toBeNull())
  })

  describe('reading the text', () => {
    it('strips accents and straightens apostrophes', () => {
      expect(plain('T’es  Pédé')).toBe("t'es pede")
    })

    it('undoes the usual disguises, and leaves amounts alone', () => {
      expect(undisguised('b1tch')).toBe('bitch')
      expect(undisguised('a$$hole')).toBe('asshole')
      expect(undisguised('s.l.u.t')).toBe('slut')
      expect(undisguised('I gave 10 000 euros')).toBe('i gave 10 000 euros')
      expect(undisguised('Great!')).toBe('great!')
    })
  })

  it('is one of the fixed rules, after the length and the link', () => {
    const pad =
      ' I read your whole profile and the part about the canal walks stayed with me all day.'
    expect(
      firstMessageIssue(
        'Send nudes.' +
          pad.repeat(1) +
          ' What do you think about on those walks, and do you go alone or with someone? I go with my dog most days.',
      ),
    ).toEqual({
      rule: 'explicit',
      found: 'nudes',
    })
    expect(firstMessageIssue('Send nudes')?.rule).toBe('too_short')
  })
})
