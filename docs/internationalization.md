# Internationalization

`const t = useT()` (from `web/lib/locale`), then `t('key', 'English fallback')`. Translation JSON lives in
`common/messages/` (`fr.json`; English is the inline fallback). To add a language see `docs/development.md`
and the `LOCALES` dict in `common/src/constants.ts`.

### Rewording an English string

For a reader in French, `t('key', 'English fallback')` returns the text stored under `key` in
`common/messages/fr.json` and uses the English only when the key is missing (`getTranslationMethod` in
`common/src/translate.ts`). So changing the English under an existing key changes nothing for them: they keep
reading the old sentence, and nothing fails.

- When the **meaning** changes, use a new key, and add it to every message file in the same change.
- When only the wording changes (a typo, a tighter sentence that says the same thing), keep the key and
  check that the translations still match.

### French says "tu"

Every French text a reader meets addresses them as "tu": the message file, the pages in `web/public/md/fr`
(legal pages included), emails, notifications and the store listing. The site mixed "vous" and "tu" until
2026-12-24.

"Vous" stays only where it means two people, the reader and the other member: "Aucun de vous deux ne peut
trouver l'autre", "Vos profils diffèrent", "Vous êtes compatibles sur cette question".

### Adding a new language

Adding a new language is very easy, especially with translating tools like large language models (ChatGPT, Claude, etc.)
which
you can use as first draft.

- Add the language to the LOCALES dictionary in [constants.ts](../common/src/constants.ts) (the key is the locale code,
  the value is the original language name (not in English)).
- Duplicate [fr.json](../common/messages/fr.json) and rename it to the locale code (e.g., `es.json` for Spanish).
  Translate
  all the strings in the new file (keep the keys identical). LLMs like ChatGPT may not be able to translate the whole
  file in one go; try to copy-paste by batch of 300 lines and ask the LLM to
  `translate the values of the json above to <new language> (keep the keys unchanged)`. In order to fit the bottom
  navigation bar on mobile, make sure the values for those keys are less than 10 characters: "nav.home", "
  nav.messages", "nav.more", "nav.notifs", "nav.people".
- Duplicate the [fr](../web/public/md/fr) folder and rename it to the locale code (e.g., `es` for Spanish). Translate all
  the markdown files in the new folder. To do so, you can copy-paste each file into an LLM and ask it to
  `translate the markdown above to <new language>`.

That's all, no code needed!

### Removing a language

German was removed on 2026-12-19. Three kinds of reader still hold a removed language, and each gets
English, through `toSupportedLocale` in `common/src/constants.ts` (the locale when it is in `LOCALES`,
English otherwise):

- **A browser that chose it**: the `lang` cookie and the `lang` key of `localStorage` still say `de`.
  `getLocale` (`web/lib/locale-cookie.ts`) reads that as English, and not as the next language of the
  browser: the reader chose a language, so the answer is the default and not a guess. The stale value
  stays until the next pick in the language picker.
- **A member's record**: `private_users.data.locale` is what emails, push notifications and
  notification texts are written in (`createT` in `backend/shared/src/locale.ts`). It reads a removed
  language as English, and the record is rewritten to `en` the next time the member opens the site
  (`onAuthLoad` in `web/components/auth-context.tsx`).
- **An installed app**: a store build carries its own copy of the site, message files included, so it
  stays in the removed language until the member updates, and keeps sending that locale to the API.
  The API takes any locale: `createT` answers in English, and the queries that join a `*_translations`
  table fall back to the untranslated row when there is none.

To remove one: take it out of `LOCALES`, delete its message file and its folder under
`web/public/md/`, its entries in the per-locale maps (`LOCALE_TO_LANGUAGE` in `common/src/choices.ts`,
`ANCHORS` in `web/components/safety-note.tsx`, `SPACE_BEFORE_PERCENT` in `common/src/util/format.ts`),
its store listing (`docs/app-store-listing.<locale>.json`, `fastlane/metadata/android/<locale>/`, the
loop of `scripts/fastlane-metadata.mjs`), and the sentences that list the languages
(`about.where.languages.v2`, `press.facts.languages_value.v2`, the two store descriptions). The rows of
the removed language in the database (`*_translations`, `testimonial_translations`, the notification
template translations) are no longer read by the site and can stay.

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
