/**
 * Downloads the emoji artwork of the Instagram space posts into public/emoji/.
 *
 * The posts (src/scenes/SpacePostVegan.tsx) draw emoji as images, not as text: an emoji typed into
 * a headline is drawn with whatever emoji font the rendering machine has (Noto on Linux, Apple's on
 * a Mac), so the same slide would come out different from one laptop to the next. One set, fetched
 * once, gives the same picture everywhere.
 *
 * The set is Microsoft's Fluent Emoji, the "Color" style (MIT licence, so it needs no credit line on
 * the image): https://github.com/microsoft/fluentui-emoji. Read through jsDelivr, no credentials.
 *
 * The files are not committed: the root .gitignore excludes every `*.svg`, the same call as for
 * public/fonts and public/logo.svg. They are build inputs, refetched by this script.
 *
 *   npm run emoji            # no-op for the files already there
 *   npm run emoji -- --force # download them all again
 *
 * `npm run render:space` runs this first. Run it by hand before `npm run studio`.
 *
 * To use a new emoji in a slide: add its name here, as its folder is called in the repository above
 * ("Pig face", "Green salad", capitals included), then `<Emoji name="Pig face" />`. Emoji with skin
 * tones (hands, people) live one folder deeper there: the default yellow one is fetched.
 */
import {mkdir, stat, writeFile} from 'node:fs/promises'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const EMOJI_DIR = join(HERE, '../public/emoji')
const BASE = 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets'

/** Every emoji a slide draws. Keep in sync with the `<Emoji name>` uses in src/scenes. */
const NAMES = [
  // The animals of the cover
  'Pig face',
  'Cow face',
  'Chicken',
  'Ewe',
  'Fish',
  'Front-facing baby chick',
  // Plants and food
  'Seedling',
  'Green salad',
  'Cheese wedge',
  'Fork and knife with plate',
  'Carrot',
  'Avocado',
  // The rest
  'Thinking face',
  'Green heart',
  'Globe showing europe-africa',
  'Sparkles',
  'Speech balloon',
  'Writing hand',
  'World map',
  'Waving hand',
  // The Impact post: small marks beside the type
  'Briefcase',
  'Wrapped gift',
  'Hourglass not done',
  'Books',
  'Handshake',
  // The Covid-conscious post
  'Face with medical mask',
  'Check mark button',
  'Purple heart',
  'Sparkling heart',
]

/**
 * "Pig face" -> "pig_face", as the repository names its files. A hyphen stays as it is
 * ("front-facing_baby_chick"). src/components/Emoji.tsx names the file the same way.
 */
const slug = (name) => name.toLowerCase().replace(/\s+/g, '_')

const force = process.argv.includes('--force')
await mkdir(EMOJI_DIR, {recursive: true})

let fetched = 0
for (const name of NAMES) {
  const file = join(EMOJI_DIR, `${slug(name)}.svg`)
  if (!force && (await stat(file).catch(() => null))) continue
  const url = `${BASE}/${encodeURIComponent(name)}/Color/${slug(name)}_color.svg`
  const res = await fetch(url)
  if (!res.ok) {
    // Emoji with skin tones (hands, people) are in `<name>/Default/Color/<slug>_color_default.svg`.
    const alt = `${BASE}/${encodeURIComponent(name)}/Default/Color/${slug(name)}_color_default.svg`
    const res2 = await fetch(alt)
    // The folder names are not capitalised by one rule ("Globe showing europe-africa"): check the
    // name in the repository.
    if (!res2.ok) throw new Error(`No Fluent emoji named "${name}" (${res.status}): ${url}`)
    await writeFile(file, await res2.text())
  } else {
    await writeFile(file, await res.text())
  }
  fetched++
  console.log(`→ public/emoji/${slug(name)}.svg`)
}
console.log(fetched ? `Fetched ${fetched} emoji.` : 'Emoji already in public/emoji.')
