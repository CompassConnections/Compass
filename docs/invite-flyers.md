# Flyers and posters from the invite page

A member makes a printable flyer or poster for Compass in a minute, on `/flyer`: it carries their invite
link as a QR code, says what the site's own pages say, and can be signed with a note in their words. It
continues "Download the QR code" on `/referrals` (2026-12-15), which gives the code to members who lay out
their own flyer. This is for the members who would not open Canva.

Built on 2026-12-22, from a draft Martin decided the open choices of the same day (§8).

## 1. Why, and what the other documents ask of it

- **Members bringing members is the channel that works**, and a member's word convinces where ours reads as
  promotion ([`user-acquisition.md`](user-acquisition.md) §4.1, §10.4). So the flyer can read as coming from
  a person: an optional note and name.
- **In person is an untried channel** (§4.8). A flyer is its cheapest form: a café board, a meetup table, a
  campus wall.
- **Places that share an identity convert, places about dating do not** (§4.2). So the page says where a
  flyer works, and the flyer can lead to a space page.
- **Say only what is true here** (§2, [`positioning.md`](positioning.md)). The printed text is the site's
  own, chosen from a short list. Only the note is free, and it is printed as a quotation.
- **Numbers go stale.** "Read from `/stats` on the day, not remembered" cannot hold for paper that hangs for
  six months. The flyer prints no member count.
- **The words of 2026-12-12**: "a page" and not "long", "no paywall" and not "no investors", "no swiping".
- **Paper has no referring site**, and someone who scans a code often skips "Where did you hear about
  Compass?". The link's tags are the only way to learn which wall brought members (§4.9).
- **No spam** (§2). The page asks the member to ask the place before pinning.

## 2. The page

`/flyer`, a page of its own, opened from `/referrals` by the link "Make a flyer or a poster" under "Download
the QR code". It arrives with the destination picked there (Compass or a space): the two pages share one
choice.

A page and not a modal: the preview needs the width, a phone needs the height, and Martin can send the
address in a message ("you can print one here").

Open to a visitor too, as `/referrals` is. Their flyer credits nobody.

**The sheet is complete before anything is typed.** Every input has a default, so the download works on
arrival.

**The preview stays in view while the form scrolls.** From `lg` up it stands beside the form, as tall as the
window allows. On a phone it is pinned to the top of the screen, over a third of its height, and the form
scrolls under it. It is repainted at every keystroke, and it is the file's own drawing at a smaller size
(§6), so what is seen is what prints. On a phone a field reached with the keyboard is scrolled clear of the
pinned sheet, its label with it (`keepClearOfSheet`: measured on focus, since browsers do not agree on when
a scroll margin makes them scroll).

Under the title, where a flyer works: "Pin it where people already share an interest: a vegan café, a
meetup, a campus board. Ask the place first."

## 3. The inputs

Three groups. Everything has a default.

**What it says**

| Input                | Choices                                                                               | Default                         |
| -------------------- | ------------------------------------------------------------------------------------- | ------------------------------- |
| Invite to            | Compass, or a space the member belongs to (the pills of `/referrals`)                 | What was picked on `/referrals` |
| Headline             | "Who is on Compass" (the page's own headline), or "A question about dating apps" (§4) | The page's own headline         |
| A note in your words | Free text, 180 characters at most                                                     | Empty                           |
| Signed               | Free text, 40 characters at most                                                      | The member's first name         |

- The note's hint is the advice of §10.4: "What was missing elsewhere, and what you found on Compass. One or
  two sentences, printed in quotation marks."
- With a note, the name is printed under it ("Priya, a member"), or "A member" when left empty. Without a
  note, a name is printed as "Invited by Priya" in the band at the foot. With neither, nothing is printed.
- The headline is not free text. A sentence in display type under the logo is read as Compass speaking.

**Where it leads**

| Input                     | What it does                                                         | Default |
| ------------------------- | -------------------------------------------------------------------- | ------- |
| Where will it hang?       | Becomes `utm_source` on the link, as a slug of 30 characters at most | Empty   |
| Credit the sign-ups to me | Adds `?referrer=<username>`. Members only                            | On      |

- "Where will it hang?" has the placeholder "A vegan café in Brussels" and the hint "It goes into the
  address of the code, so we can tell which places bring people. A person who scans the code can read it."
  Typing it gives `a-vegan-cafe-in-brussels`. The hint says the place is public because it is: the tag is
  in the address anyone who scans the code opens.
- `utm_medium=flyer` is always added and is not an input: it is how every flyer is told from a link shared
  online, with or without a place.
- The full link is shown under the two inputs ("The code opens …"), so nothing on the code is hidden from
  the member.
- The credit box has a hint: "The code then carries your username, which a person who scans it can read." A
  member who pins a poster in public and wants no trace of themselves unticks it and empties the name.

**Paper**

| Input        | Choices                          | Default                                                      |
| ------------ | -------------------------------- | ------------------------------------------------------------ |
| On the sheet | One poster, four handouts to cut | One poster                                                   |
| Size         | A4, US Letter                    | Letter in the United States, Canada and Mexico, A4 elsewhere |
| Language     | The languages of the site        | The member's language                                        |

- The language is an input because a flyer is read where it hangs, not where its maker reads the site
  (`useTFor` in `web/lib/locale.ts`).
- No colour choice. One sheet: navy on white, gold for the curve and one rule. It costs little ink and
  prints legibly on a black-and-white office printer.
- No tear-off strips (Martin, 2026-12-22).

The choices are kept on the device (`flyer-choices-v1` in `localStorage`), so a member who comes back for a
second place changes one field. Nothing is sent to us.

## 4. What is printed

From top to bottom:

1. **The lockup**: the mark and the word "Compass", in the logo's own colours.
2. **The headline**, in the display face, with the gold curve under its marked words. It is cut in two where
   the site's hero cuts it, and set a little smaller where that saves a line.
   - _The page's own headline_: the hero headline of the page the code opens ("Find a partner and close
     friends where nobody profits while you look.", or the space's). Same rule as the link cards: a flyer cannot promise
     what its page does not say. The strings are the hero's own (`web/components/home/hero-copy.ts`), so
     they exist in every language of the site and change with the page.
   - _The question_ (§10.1, the argument to repeat): "When do dating apps earn money: when you find someone,
     or while you're still looking?", followed by "Compass earns nothing either way. Donations are its only
     income." It names a model, never an app.
3. **The facts**, four short lines: "Profiles are a page long.", then the hero's three ("First messages
   must be a paragraph.", "No swiping. Search everyone with any filter.", "Truly free. No ads, no
   subscription."; the hero lists the free one first, the flyer last). For
   a space, who is in it comes first ("Everyone in the Vegan space is vegan.").
4. **The note**, when there is one: in quotation marks, with a gold rule on its left and the signature
   under it. Then "Non-profit, open source. Run by volunteers, paid for by donations." (without the
   donations under the question, whose answer already names them). A long name is never set smaller or
   cut: the signature takes a second line, and "Invited by" leaves the band for the column above the
   closing line when it would not hold beside the address.
5. **The code**, in a navy frame whose cap says "Scan to read who is here", about 6 cm wide on A4, with the
   mark in its middle.
6. **A navy band at the foot**, with the address in letters (`compassmeet.com`, `compassmeet.com/vegan`) for
   a reader who does not scan.

**The logo three times**, as on the flyer members made by hand in December 2026: the lockup at the top, the
mark very pale and very large behind the lower half, and the mark in the code. All three are paths, sharp at
any size: the mark's are the site's (`web/components/compass-mark.tsx`), the word's is copied from
`lockup-color.svg` in the assets repository (`web/lib/flyer/wordmark.ts`).

No photo of anyone, no member count, no testimonial we chose: a face reads as a swiping app, a count goes
stale, and a quote needs its author's consent for each use.

**The two layouts.** One poster on the sheet, or the same flyer four times at half size with dashed lines to
cut along, for a table at an event.

**The code's density.** A plain invite link makes a code of 37 to 45 modules a side. With a referrer, a
place and the medium it is 53 to 57, and 61 in the worst case (the longest username, a space's address, a
place of 30 characters). On the poster a module is then 0.9 mm, read at arm's length; on a handout 0.45 mm,
read in the hand. This is why the place is cut to 30 characters and `utm_campaign` is not offered. A unit
test holds the 61.

## 5. The file

- **PDF**, one page, named `compass-flyer.pdf` (`compass-vegan-flyer.pdf`, and so on). A print shop and a
  home printer both take it, and it scales to A3.
- **A PNG** of the same sheet as a second, quiet button, for a member who posts it in a group chat or keeps
  working on it elsewhere.
- "Download the QR code" stays on `/referrals` for the member who lays out their own.

## 6. How it is built

Everything in the browser, with no endpoint and nothing stored on our side, like the profile export
([`profile-export.md`](profile-export.md)).

```
web/pages/flyer.tsx                    the page: the form, the choices kept on the device, the downloads
web/components/flyer/flyer-preview.tsx the sheet on the page, repainted on every change
web/lib/flyer/
  link.ts      flyerLink(): the address with referrer, utm_source (a slug) and utm_medium=flyer
  model.ts     flyerModel(options, t): the lines to print. No drawing
  wrap.ts      cutting a sentence into lines, with whatever measures a string
  paint.ts     paintFlyer(): draws a sheet on a canvas. No wording
  wordmark.ts  the word "Compass" of the lockup, as a path
  file.ts      the canvas for the preview and for the file; the PNG and the PDF
  pdf.ts       a one-page PDF round one JPEG, written by hand
web/components/home/hero-copy.ts       the hero's headline and facts, shared with the home page
```

- **One painter for the preview and the file**, on a canvas, as the QR code already has
  (`web/lib/util/qr-paint.ts`, which this calls for the code). The preview is the same drawing at screen
  size. A preview in the page's own elements beside a separate PDF layout would be two layouts to keep
  alike, and the curve under the marked words needs the text measured, which a canvas does.
- **In points**, 72 to the inch, so a headline of 58 is 58pt on paper and the heading face picks the cut
  made for that size.
- **The site's faces**, already loaded by the page (`document.fonts.load` before the first paint). No font
  file is added to the repository. Offline in the apps, the flyer prints in the fallback faces.
- **300 dots an inch**: 2480 by 3508 pixels for A4, under the canvas limit of the phones.
- **The PDF holds the sheet as a JPEG**, whose bytes a PDF stores as they are, so nothing is compressed
  twice on a phone. It is six objects and a table, written in `pdf.ts`: the library the profile export uses
  lays out text, and here there is none to lay out. The text of the flyer cannot be selected, which a flyer
  does not need.
- **In the apps** the file goes through `downloadBinaryFile` (the share sheet), as the QR code and the
  profile PDF do.
- **Compass addresses only** (`compassUrl`), as for every code the site draws.
- **The canvas has a text alternative**: the flyer's lines, in order.
- **Analytics**: `download referral flyer` with `{format, headline, layout, paper, language, space, hasNote,
hasName, hasPlace, credited}`. Never the note, the name or the place.

**Checked when it was built**: the PDF opens as one A4 page (`pdfinfo`), and the code decodes (OpenCV) from
the poster's PDF rendered at 150 dots an inch and from one handout shrunk to 600 pixels wide. Run that again
after a change to the frame or the code: the unit tests (`web/tests/unit/flyer.test.ts`) check the link,
the lines, the density and the PDF's structure, not that a phone reads the print.

**To change the look**, everything is in `paint.ts`: the measures are constants at its top, in points.

## 7. Reading the result

Nothing new is stored: the tags land in `signup_sources` as any others do.

```sql
select
  s.utm_source as place,
  p.referred_by_username as member,
  count(*) as members,
  count(*) filter (
    where
      p.bio_length >= 500
  ) as with_bio
from
  signup_sources s
  join profiles p on p.user_id = s.user_id
where
  s.utm_medium = 'flyer'
group by
  1,
  2
order by
  3 desc;
```

It undercounts: someone who types the address at the foot has neither tag nor referrer.

## 8. Decided on 2026-12-22

- The address is `/flyer`.
- The question is a headline every member can choose.
- No third headline from [`tagline.md`](tagline.md): no tagline is chosen yet.
- The signature is filled with the member's first name.
- The page is open to visitors.
- "Nobody is paid" is not printed under the question.
- No tear-off strips.
- The logo is used as on the hand-made flyer: lockup, pale mark, mark in the code.

## 9. Later, if it is used

- **What each flyer brought, shown to its maker** on `/referrals`: "The café poster: 3 people." It is the
  recognition of §5.2 applied to paper, and needs an endpoint that reads the member's own referrals by
  `utm_source`.
- **A dated count** as an optional line ("1,080 members in 69 countries, December 2026").
- **A square or a story image** for Instagram, from the same painter.
- **A flyer for an event** on `/events`, with its date and place.
