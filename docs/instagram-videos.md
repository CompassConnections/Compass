# Instagram videos

The scripts of the short videos Martin posts on Instagram, each with the notes for editing its cut. One
section per video.

Three rules hold for every script here:

- **Say it about the way of earning money, never about a dating app by name**
  ([`user-acquisition.md`](user-acquisition.md) §10.1, [`page-roles.md`](page-roles.md)). An app from another
  field may be named when it is the good example.
- **Compass comes at the end.** The video is worth watching for its argument; the last lines say who is
  speaking and where to go.
- **Each claim about Compass is one a page backs**: free, no ads, no paid tier, donations as the only income,
  the accounts public on `/financials`. "Non-profit" is said as an adjective (nobody earns from it), not as
  "a registered non-profit": the association does not exist yet ([`asbl.md`](asbl.md)).

---

## 1. Incentives

**Status:** filmed and edited on 2026-12-19, not posted yet.

The argument of [`user-acquisition.md`](user-acquisition.md) §10.1, told from the economic side: a product
does not get worse because of bad intentions, it gets worse because profit is the number that says whether a
change created value, and that number moves the product one feature at a time.

### Script

About 205 words, 75 to 80 seconds spoken, to camera, filmed portrait on a phone. Running past a minute is
fine (Martin, 2026-12-19).

```text
When does a dating app make money: when you find someone, or while you're still looking?

If you've spent years on these apps, you've paid in time, money and mental health. People tell me the apps are broken and keep getting worse, but few truly understand what needs to change.

Most people working there don't want you single. But the business model does it on its own.

A company needs a number to tell whether it's creating value. Usually that number is revenue, from ads or subscriptions.

Often that works. Spotify gets paid when I keep listening, and listening is what I came for. Same direction.

On a dating app, I came to meet someone and leave. But ads pay for my time on screen, and a subscription pays for every month I haven't found anyone. When it works, they lose two customers.

So nobody decides to make it worse. Every change is tested against the number of ads, and the ones that keep people around a little longer are the ones that ship. One feature at a time.

Could profit pull the right way? Only if the app charged for the result itself: for most people, that's finding a life partner. But by then you've left the app, so that's very hard to enforce.

That's why Compass is non-profit: free, no ads, no subscription, only funded by donations when you delete the app. Nothing to earn from your time.
```

The eight paragraphs are the eight beats: the hook, a question (first 5 seconds), what it explains, the
metric, when it works, when it does not, the mechanism, why charging for the result fails, Compass (last 8
seconds).

If a cut has to be shorter, the third paragraph (20 words) is the one to drop: the Spotify line carries the
idea on its own.

### What the script has to keep

- The economic view: the cause is the way of being paid, not the intentions of the people.
- The drift happens one feature at a time, each change judged on the number the company earns from.
- Ads, subscriptions and profit are not bad in themselves: where what is sold is what the user came for, as
  with music, they pull the same way.
- The difference in dating: what the user came for is independent of that number, or opposite to it.
- What would line profit up with the user: charging for the end goal itself, for most people a life partner.
  It is very hard to enforce, since the people who reached it have left the app. That is the reason Compass
  is non-profit, and the last paragraph says so.
- No word of Compass before the last paragraph.

### Caption

The text posted under the video. Its first line is the hook again, since it is all Instagram shows before
"more".

```text
When does a dating app make money: when you find someone, or while you're still looking?

That one question explains why the apps keep getting worse. Not because the people who build them want you single, but because ads and subscriptions pay for every month you stay.

The only way to make profit pull your way would be to charge for the result itself: a life partner. But by then, you've left the app.

That's why Compass is non-profit: free, no ads, no subscription, funded by donations.

Has an app ever felt built to keep you looking? Tell me below.

compassmeet.com (link in bio)

#datingapps #onlinedating #incentives #nonprofit #opensource
```

For X, where a post holds 280 characters and the link counts for 23 of them (this one is 274):

```text
When does a dating app make money: when you find someone, or while you're still looking?

Ads and subscriptions pay for every month you stay. Nobody has to want you single: the model does it.

So Compass is non-profit: free, no ads, no subscription.

compassmeet.com
```

### Editing

Done on the raw take of 2026-12-19 (86 s), which gave a video of 83 s, outro included. The text on screen is
kept simple, at Martin's request: captions, and one small pill at a time with a symbol or the logo. No card or
panel over the picture; the only card is the outro, after the last word.

| Edit          | What                                                                                                                                                                                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pauses        | Every silence of 0.45 s or more is cut down to 0.22 s, or to 0.30 s between two beats. The take starts on the first word                                                                                                                             |
| Captions      | From the first word, 2 to 5 words each, broken by phrase, above the bottom 20% of the frame, which the Instagram interface covers                                                                                                                    |
| Gold words    | About one phrase per sentence is in the accent gold (sixteen in all): the words that carry the argument, such as "make money?", "two customers", "one feature at a time", "non-profit". Not word by word: when every word lights up, none stands out |
| Two pills     | A green check with "Paid when you listen" during the Spotify lines; a red cross with "Paid while you're still looking" during the dating ones                                                                                                        |
| Address       | A pill with the logo and compassmeet.com, from "That's why Compass" to the last word                                                                                                                                                                 |
| Ending        | The picture stops 0.3 s after the last word, before the hand reaches for the phone, and fades into an outro card held 3 s: logo, "Compass", "Free. No ads. No subscription.", compassmeet.com                                                        |
| Emphasis      | A zoom-in of 15% on "When it works, they lose two customers" and on "one feature at a time", nowhere else                                                                                                                                            |
| Picture       | A little brighter and less yellow                                                                                                                                                                                                                    |
| Sound, format | Levelled to about -15 LUFS with peaks under -1 dB; 1080×1920, 30 frames a second                                                                                                                                                                     |
| Cover frame   | A still from the first second with "When does a dating app make money?" on it: it is what shows on the profile grid                                                                                                                                  |

How it is made: ffmpeg for the cuts, the sound and the export; a transcription on the machine (faster-whisper)
for the timing of each word, corrected by hand against the script; the pills drawn as a web page in the
Compass faces and colours and laid over the picture. The files are not in the repository.

---

## 2. Open source

**Status:** filmed and edited on 2026-12-24, from the script as Martin rewrote it below. Not posted yet.

The follow-up to the first video. That one said what an app is paid for, which tells what it wants. This one
is about what it does, and how anyone could check: the code is a recipe, and open source means the recipe is
published.

### Script

About 205 words, 75 to 80 seconds spoken, to camera, the same length as the first.

```text
Most dating apps decides who you see. So why can't you see how they decide?
Last time I said you just have to ask how they get paid. That will tell you right away what they want. But of course those dating apps will tell you that even with their shady ads and subscriptions, they are designed to be "deleted". So how do you know what the app actually does? How do you know that they are really trying their best to show you the greatest matches as you swipe? Because honestly it truly feels like they make us almost find someone. Their profiles we see keep us hopeful enough to stay, but they make sure they are never good enough to be your person.
An app is made of code, and code is like a cooking recipe: a list of steps. Who is shown first. Who is hidden.
All the apps you know keep that recipe secret. You get the dish, and you have to trust the cook.
Open source means the recipe is published. Anyone can read it, question it, and suggest a better one.
You can't read code yourself? You don't have to. Myself I can't judge every ingredient on a food label either. What matters is that anyone who can is free to look, and to say so when something is off.
Also anyone may cook from that recipe. So if a cook ever slips in something you didn't order (think of ads and selling your data), it shows in the recipe, and someone else can open a kitchen without it (and outcompete the shady practices).
That's why Compass is open source. Free, no ads, no subscription: you don't have to take my word for it. The recipe is public. Explore the code below.
```

The eight paragraphs are the eight beats: the hook, a question (first 5 seconds), the link to the first
video, the recipe, the secret recipe, what open source means, the objection ("I can't read code"), what
stops the cook, Compass (last 8 seconds).

"Last time I said" assumes the first video is posted before this one. The line stands on its own for a
viewer who has not seen it.

If a cut has to be shorter, the food label paragraph (37 words) is the one to drop.

### What the script has to keep

- The pair with the first video: how an app is paid says what it wants, the code says what it does.
- The recipe: code is a list of steps, and the three examples are things a member meets (who is shown first,
  who is hidden, how the score is calculated).
- What open source means, in three verbs a page backs: read it, question it, suggest a change (About, "Who
  decides").
- Nobody has to read code themselves. It is enough that anyone who can is free to look.
- The tie to incentives: anyone may run their own copy, and the licence (AGPL) asks whoever runs a changed
  copy to publish it. So a change made to earn from members would show, and a copy without it could be run.
  This is said about "a cook", not as a promise about what Compass will never do.
- "You don't have to take my word for it", not "this proves it": the code being public lets people check, it
  is not a proof by itself.
- No word of Compass before the last paragraph.

### Caption

```text
A dating app decides who you see. So why can't you see how it decides?

It decides with code, and code is like a cooking recipe: a list of steps that says who is shown first, who is hidden, how your match score is calculated. Most apps keep that recipe secret, so you get the dish and have to trust the cook.

Open source means the recipe is published. Anyone can read it, question it, suggest a better one, or cook from it. You don't need to read code yourself: it's enough that anyone who can is free to look.

That's why Compass is open source. Free, no ads, no subscription, and you don't have to take my word for it.

Would knowing how an app picks who you see change which one you use? Tell me below.

compassmeet.com (link in bio)

#datingapps #onlinedating #opensource #transparency #nonprofit
```

For X (this one is 278 characters, the link counted for 23):

```text
A dating app decides who you see. Why can't you see how?

Code is a recipe: who is shown first, who is hidden, how your match score is calculated. Most apps keep it secret.

Compass publishes its recipe. Anyone can read it, question it, or cook from it.

Code in the comments:
```

### Editing

Done on the raw take of 2026-12-24 (107 s, one take), which gave a video of 99.6 s, outro included. Same
style as the first video: captions, one small pill at a time, and the outro card after the last word.

| Edit          | What                                                                                                                                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Pauses        | Every silence of 0.45 s or more is cut down to 0.22 s, or to 0.30 s between two beats (23 cuts). The take starts on the first word                                                                                                         |
| One cut       | "an expert or anything", said after "when something is off", is taken out (1.6 s): the sentence ends on "off"                                                                                                                              |
| Captions      | 91 captions of 2 to 5 words, in the same place as the first video. They follow what is said, which differs from the script in places. "Shady ads" is written as in the script; the transcription heard a ruder word there                  |
| Gold words    | 24 phrases, such as "who you see", "a cooking recipe", "trust the cook", "is published", "You don't have to", "it shows in the recipe", "The recipe is public"                                                                             |
| Two pills     | A red cross with "Recipe kept secret" from "All the apps you know" to "trust the cook"; a green check with "Recipe published" from "Open source means" to "suggest a better one"                                                           |
| Address       | A pill with the logo and compassmeet.com, from "That's why Compass" to the last word                                                                                                                                                       |
| Ending        | The picture stops 0.35 s after the last word and fades into an outro card held 3 s: logo, "Compass", "Free. No ads. Open source.", compassmeet.com                                                                                         |
| Emphasis      | No zoom this time: the phone is held in the hand and close to the face, so a zoom would cut into the head                                                                                                                                  |
| Picture       | A little brighter and less yellow, with a light denoise (the take is filmed in low light)                                                                                                                                                  |
| Sound, format | Levelled to -15 LUFS with peaks under -1 dB; 1080×1920, 30 frames a second                                                                                                                                                                 |
| File size     | 66 MB (5.2 Mbit/s), against 231 MB for the raw take. H.264 at a constant quality (CRF 23, preset slow) after the denoise: on an 8 s sample, the face and the text were compared at full size with a lossless copy and showed no difference |
| Cover frame   | A still from the first two seconds with "Dating apps decide who you see. Why can't you see how?" on it                                                                                                                                     |

The first video was exported at 9.7 Mbit/s (102 MB for 83 s). The same settings would probably halve it; that
has not been tried.
