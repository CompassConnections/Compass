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
