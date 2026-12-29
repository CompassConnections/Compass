# FAQ – Compass

Compass is a free, open directory where each member writes a page about who they are, for finding a life partner and
close friends.

## The basics

### Why is the platform called Compass?

Because a compass gives direction. The platform points you toward people who share your values and what you want from
life: first of all a life partner, and also other lasting connections such as close friends and collaborators.

### Who is Compass for?

People who want a lasting relationship and are willing to work for it: who write down what they value and what they
need from a partner, who read a profile before writing to the person behind it, and who would rather have one real
conversation than twenty openers. Most members spend their career leaving the world a better place. They are intellectually curious, analytical, introspective, and emotionally transparent. We have many effective altruists, rationalists, vegans, and non-profit workers. Some fields that our community cares about most include AI safety, animal welfare, and global development.

### Why is Compass different from other meeting apps?

- A profile runs to a page and says what has to match and where the writer is happy to differ. A first message has to be a
  paragraph about what the person wrote. So the first conversation is usually about whether your lives would fit.
- The directory is open: you see all profiles, filter them and search freely. No algorithm chooses people for you.
- You can save a search and be notified when someone new matches it, so there is no need to keep scrolling.
- Values and ideas come first. Photos stay secondary.
- A first message is never a pasted opener, and you need a written profile before you can send one.
- You can even search by keyword if you're exclusively looking for someone sharing your niche interest.
- Members tell us it is one of the
  few platforms where they have not run into scams or bots. Sign-ups from VPNs and from networks used by past abusers are held. When the photos of an account look suspicious, a moderator puts it on hold until a live selfie shows that the person behind it is the one in its main photo. Since everyone sees everyone else's profile, scams get reported quickly.
- No ads, no subscription, nothing to unlock. The code and our financials are public, and volunteers run it.

### Is Compass for dating or friendship?

Compass is built first for people looking for a long-term partner, and it works for other lasting connections too. On
your profile you say whether you are looking for a romantic, platonic or collaborative connection, and you can filter
other profiles the same way.

### How is the compatibility score calculated?

The compatibility score estimates how likely two people are to be happy together in the long run. We build it from
your whole profile:

- **Compatibility prompts.** For each question you give your answer, the answers you would accept from others, and
  how much it matters to you. Two people are scored on how well their answers and accepted answers align, in both
  directions, weighted by importance. This [TED-Ed video](https://www.youtube.com/watch?v=m9PiPlRuy6E) shows the
  idea with visuals.
- **The rest of your profile.** Age range, distance, wanting children, relationship style and status, languages,
  religion, politics, diet, substances, personality, and shared interests, causes and work each add a weighted
  part to the score. A few structural mismatches (gender sought, kind of connection, opposite answers on children)
  are dealbreakers that stop the score altogether.

The rows combine as a weighted geometric mean, so one bad row on something that matters pulls the number down rather
than averaging out. Each score comes with a likely range, and on any profile you can open the breakdown to see
each row. [How the score is computed](/compatibility-score) explains the rules and weights.

The [full implementation](https://github.com/CompassConnections/Compass/blob/main/common/src/profiles/compatibility-factors.ts)
is open source and open to review, feedback and improvement by the community.

### How do I stay safe on Compass?

Stay on Compass until you trust the person, get on a video call before you meet, and never send money to someone
you have not met in person. The [safety guide](/safety) covers each of these in detail, along with how to check
that a profile is real and what to do if something has gone wrong. To report or block someone, see
[the help page](/help#safety-report).

## Money & governance

### Is Compass really free?

Yes. There are no ads, no subscriptions and no paid tier, and the code is open source. Compass is funded by
[donations](/donate) and by the people who give their time to it: code, design, feedback, or simply spreading the
word. All income and spending is published on the [financials page](/financials).

### How does governance work?

Compass is run under a public [constitution](/constitution). The team makes the decisions, and members can veto any of
them: every member has one vote, and no vote is earned by donating or volunteering. Introducing ads, paid features or
data monetisation would take a community vote. Members also make and vote on [proposals](/vote), which help the team
decide what to build. Compass will always remain a community-owned project, protected from corporate capture.

### Who started Compass?

Compass was started by [Martin Braquet](https://www.martinbraquet.com), an engineer and researcher from Belgium, now
based in the UK. He worked in the US, then spent half a year in India and Indonesia, living with friends he had first
met online. That time left him caring deeply about people in developing countries, and he now gives part of his work
to global development. It also showed him what the internet can do: it changed the course of his life and brought him
relationships with people he would never have met otherwise.

Research in relationship psychology points to shared values as central to relationship satisfaction. Mainstream
platforms, with their swipes, short bios and prominent photos, are not built to surface them. Compass was started to
fill that gap between what people need and what dating apps provide: an open directory of people with clear
intentions.

Compass is one of the non-profit, tech-for-good projects Martin has started. He has a [profile](/Martin) on
Compass like everyone else.

### What is the long-term vision?

For Compass to become what Linux is for software, Wikipedia for knowledge and Firefox for browsing: public,
open-source infrastructure that anyone can use, contribute to and trust. We believe human connection deserves the same
treatment: free, transparent, community-owned and protected from corporate capture.

For now the focus is on gathering feedback, growing the community and securing the donations that keep the platform
running.

## Privacy & technology

### Is my data safe?

- Your data is never sold, and there are no ads to target.
- You choose who can see your profile: members only, or everyone on the web.
- Messages are encrypted in the database with AES-256. They are not end-to-end encrypted yet; that may come in a later
  version.
- Data is stored with Supabase and Firebase, and the API runs on Google Cloud. A notification of a new message
  on your phone carries its text through Google, and through Apple on an iPhone: the privacy policy lists
  [what reaches Google](/privacy#what-reaches-google).
- You can download what Compass holds about you, or delete your account, at any time from your [settings](/settings).

The [privacy policy](/privacy) has the details.

### Does Compass make money from my data?

No. Your data is not sold and not shared for anyone's advertising, there are no ads, and no model is trained on
what you write.

Your data is used to run the platform: to show your profile to the people you chose to show it to, and to tell us
what to improve next. The companies that host the service receive what that job needs, and the privacy policy
[names each of them](/privacy#third-parties-we-rely-on). The [statistics page](/stats) publishes totals that
identify nobody.

We know that a profile here holds very sensitive information: beliefs, politics, orientation, health, what you want
from your life. We do the best we can to keep them safe, and we say where the limits are, under
[Is my data safe?](/faq#is-my-data-safe) and in the privacy policy's section on
[storage and security](/privacy#storage-and-security). Also, since our platform is an open directory (visible potentially thousands of member in the future), we recommend you only share general information about you on your profile and keep sensitive information for later when you interact with someone in private.

### Where does Compass use AI?

In two places: to write the code, and in a few features.

- **Writing the code.** Like most production platforms you're using today (Instagram, WhatsApp, Gmail, etc.), Compass is built with AI coding assistants. That is AI-assisted engineering, not vibe
  coding, where what a model writes is accepted without being read. Here an engineer decides what to build, reads
  and tests each change, and answers for it. The [code is public](https://github.com/CompassConnections/Compass),
  so anyone can check.
- **Features you choose to use.** The profile assistant fills in the form from a text, a link or your voice, and
  the question box on the help pages answers from our public pages. Both are optional: every field can be typed
  by hand, and the contact form reaches a person.
- **One check you cannot switch off.** The first message of each conversation is first checked by fixed rules
  in our code: its length, with repetition counted once, no link, and not a copy of one already sent to someone
  else. A message that passes them is then read by a model, for one thing only: obvious abuse (sexually explicit
  content, hate speech, harassment, threats, scams). The model does not judge effort or how well a message is
  written. Only the text is sent, without either profile, any name or anything about the sender. Every refusal
  says exactly why, and whether a rule in our code or the model made it.

Today these run on Google's Gemini API, and dictation on OpenAI. We plan to host the models ourselves as soon as
we can (mostly limited by funding), so that what you write no longer goes to an AI company. The compatibility score
uses no AI: it is arithmetic on your answers. The privacy policy says
[what is sent in each case](/privacy#ai-features-and-what-we-send-them).

### What platforms does Compass run on?

Compass runs in any browser at [compassmeet.com](https://www.compassmeet.com/), and as a native app on both phones:
[Android](https://play.google.com/store/apps/details?id=com.compassconnections.app) (Android 7.0 and up) and
[iPhone](https://apps.apple.com/app/compass-social-connections/id6804429364) (iOS 16.4 and up). It is the same account and
the same data everywhere. [The download page](/download) sends your phone straight to the right store.

On an Android phone without Google Play, install [the APK](https://github.com/CompassConnections/Compass/releases/latest/download/compass.apk) from our GitHub releases instead. Push
notifications and signing in with Google need Google Play services; signing in with email works without them.

The apps are the simplest way to get push notifications when someone writes to you: install, sign in, and accept the
notification permission.

### What is open source?

Open source means the code is public: anyone can read it, suggest improvements or contribute. That keeps Compass
transparent and lets the community shape it.

Contributions of every size are welcome, from fixing a small bug to adding a feature, improving the design or writing
tests. The code and the instructions are in the [GitHub repository](https://github.com/CompassConnections/Compass).

### Does Compass have an API?

Yes. Compass has a public API for developers who want to build tools, integrations or visualizations around the
platform, documented with Swagger/OpenAPI at [api.compassmeet.com](https://api.compassmeet.com).

Public, non-sensitive endpoints are open, endpoints that act for a user need authentication, requests are
rate-limited, and the API is versioned so that existing integrations keep working. Developers can contribute new
endpoints or suggest improvements.

## Community & updates

### How can I help?

- Spread the word. It is by far the most useful thing: tell friends and family, post about Compass, or share the [QR
  code](/referrals).
- Join the discussion on [Discord](https://discord.gg/8Vd7jzqjun).
- Make and vote on [proposals](/vote).
- Contribute code on [GitHub](https://github.com/CompassConnections/Compass).
- [Donate](/donate) to cover the infrastructure.

### Where can I follow what is happening?

Releases and new features are on the [news page](/news). The [stats page](/stats) shows live numbers since the launch
in October 2025: members, messages, compatibility prompts answered, proposals and votes. Press coverage, the media kit
and brand assets are on the [press page](/press), and Compass is on several [social networks](/contact#elsewhere). To reach the
team, use the [contact form](/contact).

[//]: # '* Contributions and donations'
