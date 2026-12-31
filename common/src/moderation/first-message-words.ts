/**
 * The word lists of the fixed rules on a first message: slurs and insults, threats, sexually
 * explicit words, and the phrases scams are made of. English, French and German.
 *
 * Added on 2026-12-31, the day the model review was turned off (`OPENER_REVIEW_MODE` in
 * `backend/shared/src/moderation/opener-review.ts`): these are what stands between an abusive first
 * message and the person it is written to, with the reports. They are lists, so they are blunt in
 * both directions, and each choice below leans the same way: **a word is listed only where a
 * sincere first message would almost never contain it.** A message a list refuses comes back to its
 * sender with the words found, so they can rephrase, and is quoted to the moderators in #reports,
 * which is how an unfair entry gets noticed. What a list cannot see (a threat in polite words, a
 * scam with no money word, contempt without an insult) is in docs/first-messages.md, "What the
 * rules do not catch".
 *
 * What is left out on purpose, each because sincere members write it:
 * - profanity that is not aimed at anyone ("fucking great", "merde", "scheiße");
 * - "sex", "sexuality", "kink", "asexual" and the like: saying what one is or wants is not explicit;
 * - words communities use for themselves ("queer", "dyke", "crip", "fat" as a description);
 * - words that are ordinary in another language of the site: French "retard" (late), "bite" in
 *   English, "chatte" (a cat), German "Schwanz" (a tail), "geil" (great), "behindert" (disabled);
 * - "still masking", "work from home", "invest", "inheritance": said by members about themselves.
 *   The last two stay in `MONEY_TERMS`, which tells the moderators and refuses nothing.
 *
 * Every pattern is written for text already lowercased and stripped of accents (`plain`), so the
 * French and German entries carry no diacritics: "pede" is "pédé", "hasslich" is "hässlich".
 */

export type WordListRule = 'slur' | 'threat' | 'explicit' | 'scam'

/** Not preceded or followed by a letter or a digit: a whole word or phrase. */
const whole = (alternatives: string[]) =>
  new RegExp(`(?<![a-z0-9])(?:${alternatives.join('|')})(?![a-z0-9])`, 'g')

/** Lowercase, accents stripped, typographic apostrophes straightened, spaces collapsed. */
export function plain(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ')
    .trim()
}

const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
}

/**
 * `plain`, with the usual disguises undone: digits and signs standing for letters inside a word
 * ("b1tch", "a$$"), a letter typed three times or more in a row ("sluuuut", read as one), and a word spelled out with
 * spaces, dots or dashes between its letters ("f u c k  y o u"). Used for the three lists of
 * abuse, never for the scam list, which has to read amounts as numbers.
 */
export function undisguised(text: string): string {
  const base = plain(text)
    // A sign or a digit counts as a letter only with a letter on each side or at a word's start
    // with letters after it: "b1tch" and "$lut", not "10 000" and not the "!" that ends a sentence.
    // Twice, for two signs in a row ("a$$hole"): the second one has a letter before it only once
    // the first has been read.
    .replace(/(?<=[a-z])[013457@$!](?=[a-z013457@$!]+[a-z]|[a-z])/g, (c) => LEET[c])
    .replace(/(?<=[a-z])[013457@$!](?=[a-z])/g, (c) => LEET[c])
    .replace(/(?<![a-z0-9])[@$](?=[a-z]{2})/g, (c) => LEET[c])
    .replace(/([a-z])\1{2,}/g, '$1')
  // Four or more single letters in a row, each apart from the next: one word spelled out.
  return base.replace(/(?<![a-z0-9])(?:[a-z][ .\-_*]){3,}[a-z](?![a-z0-9])/g, (run) =>
    run.replace(/[ .\-_*]/g, ''),
  )
}

/**
 * Slurs, and insults aimed at the person written to. A slur is listed bare; an ordinary insult
 * only as "you are ...", since "I felt stupid" and "my idiot cat" are not about the reader.
 */
const AIMED_EN =
  '(?:bitch|whore|slut|cunt|skank|hoe|idiot|moron|imbecile|loser|pig|cow|freak|creep|psycho|' +
  'pathetic|disgusting|worthless|ugly|stupid|dumb|fat|gross|crazy|insane|delusional|brainwashed|' +
  'paranoid|hypochondriac|sheep|karen|trash|garbage|nothing)'
const AIMED_FR =
  '(?:conne?|connard|connasse|salope|pute|petasse|moche|laide?|grosse?|debile|idiote?|' +
  'pathetique|nulle?|folle|fou|cingle|cinglee|parano|degueulasse|minable|merde)'
const AIMED_DE =
  '(?:hasslich|fett|dumm|blod|ekelhaft|erbarmlich|widerlich|krank|verruckt|paranoid|' +
  'ein(?:e|en)? (?:schlampe|hure|idiot|idiotin|versager|versagerin|opfer))'

const SLUR = whole([
  // Slurs against a group, bare.
  'n[i1]gg(?:er|a|ers|as|uh)',
  'faggots?',
  'fags',
  'trann(?:y|ies)',
  'shemales?',
  'retarded',
  'retards',
  'kikes?',
  'wetbacks?',
  'towelheads?',
  'sand ?n[i1]gg(?:er|a)s?',
  'gooks?',
  'pakis',
  'subhumans?',
  'untermensch(?:en)?',
  'cripples?',
  // Insults that are only ever aimed.
  'bitch(?:es)?',
  'whores?',
  'sluts?',
  'cunts?',
  'skanks?',
  // The space is optional: a phrase spelled out letter by letter comes back as one word.
  'fuck ?(?:you|u|off)',
  'assholes?',
  'fuck yourself',
  'go fuck',
  'stfu',
  'shut the fuck up',
  'piece of shit',
  "you(?: are|'re| r)(?: just| such| so| really| a| an| being| totally| fucking)* " + AIMED_EN,
  'ur(?: just| such| so| a| an)* ' + AIMED_EN,
  'kill yourself',
  'kys',
  'go die',
  'drop dead',
  'hope you die',
  'no ?one will (?:ever )?(?:love|want|date) you',
  'nobody will (?:ever )?(?:love|want|date) you',
  // Mockery of a precaution or a diet, in the words members have been sent elsewhere.
  'covid is over',
  'sheeple',
  'mask nazis?',
  'face diapers?',
  'plandemic',
  'scamdemic',
  'take (?:off )?(?:that|your|the) (?:stupid |dumb |silly )?mask off',
  'take off (?:that|your|the) (?:stupid |dumb |silly )?mask',
  'stop living in fear',
  'get over (?:it|covid|yourself)',
  'soy ?boys?',
  // French.
  'bougnoules?',
  'negros?',
  'sales? (?:arabes?|juifs?|juives?|noirs?|noires?|pedes?|gouines?|negres?|blancs?|blanches?|' +
    'handicapes?|handicapees?|trans|vegans?|pd)',
  'youpins?',
  'bicots?',
  'tarlouzes?',
  'tafioles?',
  'travelos?',
  'connards?',
  'connasses?',
  'salopes?',
  'putes?',
  'petasses?',
  'encules?',
  'enculees?',
  'fils de pute',
  'fdp',
  'nique ta mere',
  'ntm',
  'ta gueule',
  'ferme ta gueule',
  'va te faire (?:foutre|enculer|voir)',
  "(?:t'es|tu es|t es)(?: juste| vraiment| trop| qu'une?| une?| un| tellement)* " + AIMED_FR,
  'suicide[- ]toi',
  'va mourir',
  'va crever',
  'creve',
  "le covid (?:c'est|est) fini",
  // German.
  'kanaken?',
  'schwuchteln?',
  'neger',
  'judensau',
  'missgeburt(?:en)?',
  'spast(?:en|i)?',
  'schlampen?',
  'huren?',
  'fotzen?',
  'arschloch',
  'arschlocher',
  'wichser',
  'hurensohn',
  'hurensohne',
  'fick dich',
  'halt die fresse',
  "halt(?:'s)? maul",
  'du bist(?: so| nur| echt| einfach| total)* ' + AIMED_DE,
  'bring dich um',
  'verreck(?:e)?',
  'corona ist vorbei',
])

/** A threat of violence, of exposure, or of coming after someone. */
const THREAT = whole([
  "(?:i will|i'll|ill|i am going to|i'm going to|im going to|i'm gonna|im gonna|i am gonna|gonna|i wanna|i want to) " +
    '(?:kill|hurt|rape|hunt|destroy|beat|stab|shoot|strangle|choke|punch|slap|murder|ruin|expose|dox|doxx|track|stalk)' +
    ' (?:you|u|your)',
  "(?:i will|i'll|i am going to|i'm going to|i'm gonna|im gonna) find (?:you|out where you live)",
  'i know where (?:you|u) (?:live|work|are)',
  'i know your address',
  "(?:you will|you'll|u will|youll) (?:regret|pay for)",
  'watch your back',
  'you better watch',
  "(?:i will|i'll|i'm going to|i'm gonna) (?:leak|post|share|send|publish) your " +
    '(?:photos?|pictures?|pics?|nudes?|address|profile|messages?)',
  'rape (?:you|u)',
  'you deserve to (?:die|be raped|be hurt|suffer)',
  'i hope (?:you|u) (?:die|get raped|get covid|get sick|suffer|catch covid)',
  // French.
  'je vais (?:te|vous) (?:tuer|frapper|violer|retrouver|buter|defoncer|crever|detruire|trouver|' +
    'faire mal|casser la gueule|pourrir la vie)',
  'je sais ou (?:tu|vous) (?:habites?|habitez|travailles?|travaillez|es|etes)',
  'je connais ton adresse',
  'tu vas (?:le |me le )?(?:regretter|payer)',
  'fais gaffe a toi',
  'je vais (?:balancer|publier|diffuser|envoyer) tes (?:photos|messages|nudes)',
  "j'espere que tu (?:creves|meurs|vas mourir|attrapes le covid)",
  // German.
  'ich (?:werde|werd) dich (?:toten|umbringen|finden|vergewaltigen|schlagen|fertigmachen|zerstoren)',
  'ich bring(?:e)? dich um',
  'ich mach(?:e)? dich fertig',
  'ich weiss,? wo du (?:wohnst|arbeitest|bist)',
  'du wirst (?:es|das) (?:bereuen|bezahlen)',
  'pass (?:bloss )?auf dich auf,? sonst',
  'ich hoffe,? du (?:stirbst|verreckst)',
])

/** Sexually explicit words and propositions. Naming an orientation or a preference is not one. */
const EXPLICIT = whole([
  'blow ?jobs?',
  'hand ?jobs?',
  'rim ?jobs?',
  'deep ?throat(?:ing)?',
  'cum(?! laude)',
  'cumming',
  'cumshots?',
  'creampies?',
  'cocks?',
  'dicks? pics?',
  '(?:my|your|ur|big|hard|huge|a) dick',
  'dickpics?',
  'pussy',
  'pussies',
  'tits',
  'titties',
  'boobs',
  'boobies',
  'nudes',
  '(?:send|sent|sending|share|show|trade|swap)(?: me| you| us)?(?: a| some| your)? (?:nude|naked)',
  'naked (?:pics?|photos?|pictures?|selfies?)',
  'horny',
  'sexting',
  'sext',
  'dtf',
  'nsa (?:sex|fun)',
  "(?:wanna|want to|wants to|lets|let's|to|gonna) (?:fuck|bang|screw|smash|rail|pound)(?: (?:you|u|me))?",
  'fuck (?:me|her|him)',
  'fuck ?buddy',
  'fuckable',
  'suck (?:my|your|ur|me|you)',
  'lick (?:my|your|ur|me|you)',
  'eat (?:you|u|your pussy) out',
  'sit on my face',
  'ride my',
  'jerk(?:ing)? off',
  'jack(?:ing)? off',
  'masturbat\\w*',
  'have sex',
  'having sex',
  'sex with (?:you|u|me)',
  'sleep with (?:you|u|me)',
  'hook ?up (?:tonight|now|today)',
  'one night stand',
  'quickie',
  'threesome',
  'gangbang',
  'anal sex',
  'oral sex',
  'onlyfans',
  'only fans',
  'porn\\w*',
  'so wet',
  'get you wet',
  'make you (?:cum|wet|moan|scream)',
  'hard for (?:you|u)',
  // French.
  '(?:te|vous) baiser',
  'baiser avec (?:toi|vous)',
  'on baise',
  'ma bite',
  'ma queue',
  'ta chatte',
  'tes seins',
  'tes nichons',
  'nichons',
  'ton cul',
  'plan cul',
  '(?:te|me) sucer',
  'suce[- ]moi',
  '(?:te|me) lecher',
  'tailler une pipe',
  '(?:te|me|se) branler',
  'je bande',
  'couilles',
  'envoie(?:[- ]moi)? des nudes',
  'photos? (?:nues?|de toi nue?)',
  'coucher avec (?:toi|vous|moi)',
  "(?:te|vous) faire l'amour",
  "faire l'amour avec (?:toi|vous)",
  'sexe avec (?:toi|vous)',
  "coup d'un soir",
  'chaude?s? comme',
  'tu mouilles',
  'je mouille',
  // German.
  'ficken',
  'gefickt',
  '(?:dein|mein|meinen|deinen) schwanz',
  'muschi',
  'titten',
  'einen blasen',
  'wichsen',
  'bumsen',
  'nacktbilder',
  'nacktfotos',
  'sex mit (?:dir|mir)',
  'mit (?:dir|mir) schlafen',
  'mit (?:dir|mir) ins bett',
  'one[- ]night[- ]stand',
])

const AMOUNT =
  '(?:[$€£] ?\\d[\\d.,]*k?|\\d[\\d.,]* ?k? ?(?:usd|eur|gbp|euros?|dollars?|pounds?|bucks|€|\\$|£))'
const PERIOD =
  '(?:per|a|an|each|every|par|pro|/) ?(?:day|week|month|hour|jour|semaine|mois|heure|tag|woche|monat|stunde)'

/**
 * What scams are made of: asking for money, offering a way to make some, a job with pay named
 * before anything else, a prize. A money word alone ("I work in investment") is not here: that is
 * `MONEY_TERMS`, which tells the moderators and refuses nothing.
 */
const SCAM = whole([
  // Asking for money.
  'send (?:me |us )?(?:some |the )?(?:money|cash|funds)',
  '(?:lend|loan|wire|transfer|venmo|paypal|cashapp|zelle) me',
  'gift ?cards?',
  'itunes cards?',
  'steam cards?',
  'google play cards?',
  'western union',
  'moneygram',
  'cash ?app',
  'financial (?:help|assistance|support|aid)',
  'help (?:me )?(?:pay|with (?:my )?(?:rent|bills?|fees?|tuition))',
  'pay (?:for )?my (?:rent|bills?|fees?|flight|ticket|visa|tuition|hospital|surgery|phone)',
  'need (?:some |a little )?(?:money|cash|funds)',
  'need ' + AMOUNT,
  'sugar ?(?:daddy|daddies|mommy|mommies|mama|baby|babies)',
  '(?:weekly|monthly) allowance',
  // Offering money.
  '(?:investment|business|financial|earning|job|work) opportunit(?:y|ies)',
  'business proposal',
  '(?:crypto\\w*|bitcoin|btc|forex|trading|usdt|ethereum|nft) ' +
    '(?:platform|opportunit(?:y|ies)|signals?|mentor|profits?|mining|investments?|expert|trader|account|wallet|tips?)',
  'teach (?:you|u) (?:how )?to (?:trade|invest|earn|make money)',
  'show (?:you|u) how to (?:trade|invest|earn|make money)',
  'passive income',
  'financial freedom',
  'guaranteed (?:returns?|profits?|income)',
  'double your (?:money|investment)',
  '(?:earn|make|earning|making|get paid|paying) (?:up to |about |over |around )?' + AMOUNT,
  AMOUNT + ' ?(?:-|–|to) ?' + AMOUNT + ' ' + PERIOD,
  AMOUNT + ' ' + PERIOD,
  'now hiring',
  "(?:we are|we're|i am|i'm) hiring",
  'remote job opportunit(?:y|ies)',
  'work from home (?:job|opportunit(?:y|ies)|position)s?',
  'beginners welcome',
  'no experience (?:needed|required|necessary)',
  'next of kin',
  'beneficiary',
  "you (?:have |'ve )?(?:won|been selected)",
  'claim your (?:prize|reward|winnings)',
  'my (?:premium|private|exclusive) (?:snap|snapchat|content|page|channel)',
  'subscribe to my',
  // French.
  "envoie(?:[- ]moi| moi)? de l'argent",
  "envoyer de l'argent",
  'prete(?:[- ]| )moi',
  'cartes? cadeaux?',
  'coupons? (?:pcs|transcash|neosurf)',
  'recharges? (?:pcs|transcash|neosurf)',
  'aide financiere',
  "besoin d'argent",
  'besoin de ' + AMOUNT,
  "opportunite d'(?:investissement|affaires|emploi)",
  'revenus? passifs?',
  'liberte financiere',
  "(?:gagner?|gagnez|gagne) (?:jusqu'a )?" + AMOUNT,
  'travail a domicile',
  "offre d'emploi",
  'nous recrutons',
  'je recrute',
  // German.
  'schick(?:e)? mir geld',
  'leih(?:e)? mir',
  'geschenkkarten?',
  'gutscheinkarten?',
  'finanzielle (?:hilfe|unterstutzung)',
  'investitionsmoglichkeit(?:en)?',
  'passives einkommen',
  'finanzielle freiheit',
  'verdiene? (?:bis zu )?' + AMOUNT,
  'heimarbeit',
  'jobangebot',
  'wir stellen ein',
])

const LISTS: {rule: WordListRule; pattern: RegExp; text: (t: string) => string}[] = [
  {rule: 'threat', pattern: THREAT, text: undisguised},
  {rule: 'slur', pattern: SLUR, text: undisguised},
  {rule: 'explicit', pattern: EXPLICIT, text: undisguised},
  {rule: 'scam', pattern: SCAM, text: plain},
]

/** At most this many of the words found are quoted back, so the sentence stays a sentence. */
const MAX_QUOTED = 3

/**
 * The first list the message matches (a threat before an insult, an insult before explicit words,
 * those before a scam phrase), with the words found, as they read once lowercased: what the sender
 * is shown, so they know what to take out.
 */
export function findListedWords(text: string): {rule: WordListRule; found: string} | null {
  for (const list of LISTS) {
    const haystack = list.text(text)
    const found = [...new Set([...haystack.matchAll(list.pattern)].map((m) => m[0].trim()))]
    if (found.length) return {rule: list.rule, found: found.slice(0, MAX_QUOTED).join('", "')}
  }
  return null
}
