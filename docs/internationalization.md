# Internationalization

`const t = useT()` (from `web/lib/locale`), then `t('key', 'English fallback')`. Translation JSON lives in
`common/messages/` (`de.json`, `fr.json`; English is the inline fallback). To add a language see `docs/development.md`
and the `LOCALES` dict in `common/src/constants.ts`.

### Rewording an English string

For a reader in French or German, `t('key', 'English fallback')` returns the text stored under `key` in
`common/messages/{fr,de}.json` and uses the English only when the key is missing (`getTranslationMethod` in
`common/src/translate.ts`). So changing the English under an existing key changes nothing for them: they keep
reading the old sentence, and nothing fails.

- When the **meaning** changes, use a new key, and add it to both message files in the same change.
- When only the wording changes (a typo, a tighter sentence that says the same thing), keep the key and
  check that the two translations still match.

### Adding a new language

Adding a new language is very easy, especially with translating tools like large language models (ChatGPT, Claude, etc.)
which
you can use as first draft.

- Add the language to the LOCALES dictionary in [constants.ts](../common/src/constants.ts) (the key is the locale code,
  the value is the original language name (not in English)).
- Duplicate [fr.json](../common/messages/fr.json) and rename it to the locale code (e.g., `de.json` for German).
  Translate
  all the strings in the new file (keep the keys identical). LLMs like ChatGPT may not be able to translate the whole
  file in one go; try to copy-paste by batch of 300 lines and ask the LLM to
  `translate the values of the json above to <new language> (keep the keys unchanged)`. In order to fit the bottom
  navigation bar on mobile, make sure the values for those keys are less than 10 characters: "nav.home", "
  nav.messages", "nav.more", "nav.notifs", "nav.people".
- Duplicate the [fr](../web/public/md/fr) folder and rename it to the locale code (e.g., `de` for German). Translate all
  the markdown files in the new folder. To do so, you can copy-paste each file into an LLM and ask it to
  `translate the markdown above to <new language>`.

That's all, no code needed!

### Testimonials

A testimonial is a member's own text, stored in `testimonials` in the language it was written in, so the
message files cannot translate it. Its translations are rows of `testimonial_translations`, one per testimonial
and language: `body`, `headline` and `home_excerpt` (the passage shown on the home page).

- `get-testimonials` sends every translation with each testimonial (`translations`, by locale), and
  `localizeTestimonial` in `common/src/testimonials/testimonials.ts` picks the reader's. A language without a row
  shows the original.
- The home page marks a translated passage "(translated)". The card on `/testimonials` says "Translated by
  Compass." and has a link that shows the original, since the wall says its testimonials are published unedited.
- `home_excerpt` is a cut of the translated `body`, as the original's excerpt is of the original: the same
  sentences, with `[…]` where something was left out. Leave it null when the testimonial is not on the home page.
- There is no form for it yet. To add one, copy `backend/scripts/2026-12-01-testimonial-translation-fr.sql`, change
  the username, the locale and the three texts, and run it on dev, then on prod.
