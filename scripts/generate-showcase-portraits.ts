/**
 * Generates the showcase-persona portraits with the Gemini image API.
 *
 * The personas in `tests/e2e/utils/showcase-profiles.ts` are fictional, so their photos have to be too:
 * no real person to consent, no license to track, nothing scraped. See `docs/marketing-visuals.md` (W0b).
 *
 * Identity consistency across a persona's photos comes from generating shot 1 from text, then passing that
 * image back as a reference for shots 2..N. Text alone drifts — same description, different face.
 *
 * Usage (needs GEMINI_API_KEY in the repo-root .env.local or .env):
 *
 *   npx tsx scripts/generate-showcase-portraits.ts                # all missing portraits
 *   npx tsx scripts/generate-showcase-portraits.ts --only priyaraman
 *   npx tsx scripts/generate-showcase-portraits.ts --force        # regenerate existing
 *   npx tsx scripts/generate-showcase-portraits.ts --dry-run      # print prompts, call nothing
 */

import {VEGAN_PERSONAS} from '../tests/e2e/utils/space-personas'
import {execFileSync} from 'child_process'
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'fs'
import {join} from 'path'

import {
  SHOWCASE_PROFILES,
  SHOWCASE_VIEWER,
  ShowcaseProfile,
} from '../tests/e2e/utils/showcase-profiles'

/** The viewer account needs a face too — it shows up as the nav avatar in every signed-in capture. */
/**
 * The made-up people of the home page's example ("How it goes", docs/ui-redesign-plan.md, phase 6):
 * Nora, whom Sam writes to, and the two other women on the result cards. They are not showcase
 * personas and are not seeded anywhere: only their portraits are needed, in the same style, as new
 * faces, so a face never appears in two places with two biographies. Sam has no portrait.
 *
 * Unlike the showcase set these are served to visitors: they are written to `web/public/images/home/`
 * and have to be uploaded where the build fetches them (web/scripts/fetch-media.mjs), then switched
 * on with STORY_PORTRAITS_READY in web/components/home/how-it-goes-story.ts.
 */
const HOME_STORY_PEOPLE = [
  {
    slug: 'nora',
    occupation_title: 'nurse',
    city: 'Bristol',
    country: 'United Kingdom',
    age: 31,
    photoCount: 3,
  },
  {
    slug: 'ines',
    occupation_title: 'research assistant at an NGO that brings clean water to sub-Saharan Africa',
    city: 'Bath',
    country: 'United Kingdom',
    age: 29,
    photoCount: 1,
  },
  {
    slug: 'maud',
    occupation_title: 'animal advocacy campaigner',
    city: 'Cardiff',
    country: 'United Kingdom',
    age: 34,
    photoCount: 1,
  },
] as unknown as ShowcaseProfile[]
const HOME_STORY_SLUGS = new Set(HOME_STORY_PEOPLE.map((p) => p.slug))

const ALL_PROFILES = [
  ...SHOWCASE_PROFILES,
  SHOWCASE_VIEWER,
  // The members of the Vegan space (tests/e2e/utils/space-personas.ts), seeded like the others.
  ...VEGAN_PERSONAS,
  ...HOME_STORY_PEOPLE,
]

const REPO_ROOT = join(__dirname, '..')
const OUT_DIR = join(REPO_ROOT, 'web/public/images/showcase')
const HOME_OUT_DIR = join(REPO_ROOT, 'web/public/images/home')
const MODEL = 'gemini-3-pro-image'
const API = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`

/** Target size after re-compression. Raw API output is ~700 KB. */
const JPEG_QUALITY = 82

/**
 * Shared photographic direction. The negatives matter more than the positives here — without them the
 * model reliably produces glossy stock-photo faces, which is precisely the register this product is
 * positioned against.
 */
const STYLE =
  'Candid documentary-style photograph, natural available light, shot on a 50mm lens, shallow depth of ' +
  'field, realistic skin texture with visible pores and blemishes, unretouched. Not a stock photo, not a ' +
  'studio portrait, no artificial lighting, no perfect teeth, no posed corporate smile. Slightly imperfect ' +
  'framing, as if taken by a friend. ' +
  // The "candid / shot on film" register reliably drags in a white film border and an orange date stamp,
  // which look broken inside a profile card. Rule them out explicitly.
  'Full-bleed digital photograph filling the entire frame: no white border, no film frame, no Polaroid ' +
  'edge, no date stamp, no timestamp, no watermark, no text or lettering anywhere in the image.'

interface PortraitSpec {
  /** Stable physical description — repeated in every shot so the reference has something to lock onto. */
  appearance: string
  /**
   * One scene per photo. Length must equal the persona's `photoCount`. A scene given as an object
   * replaces the default framing line (face large and in focus), for shots meant to be wide, side-on
   * or not looking at the camera.
   */
  scenes: (string | {scene: string; framing: string})[]
  /** Replaces STYLE for this persona, when the shared look comes out too polished. */
  style?: string
}

/**
 * A rougher register than STYLE: phone snapshots with the faults real photos have. STYLE's 50mm,
 * shallow-focus look reads as AI-generated once it sits next to real members' photos.
 */
const SNAPSHOT_STYLE =
  'An ordinary smartphone photo taken by a friend, not by a photographer. Everything mostly in focus, ' +
  'no creamy background blur, no cinematic colour grading, flat slightly washed-out colours, a little ' +
  'digital noise, slightly overexposed sky or highlights, a horizon that is not quite level, the subject ' +
  'not centred. Real, imperfect person: uneven skin tone, a few spots and fine lines, an asymmetric ' +
  'face, flyaway hairs, slightly crooked teeth, clothes creased and worn. Unremarkable, believable, the ' +
  'kind of photo someone picks for a profile because they like it, not because it is beautiful. ' +
  'Full-bleed digital photograph filling the entire frame: no white border, no film frame, no date ' +
  'stamp, no timestamp, no watermark, no text or lettering anywhere in the image.'

const PORTRAITS: Record<string, PortraitSpec> = {
  hannekevos: {
    appearance:
      '34-year-old Dutch woman, fair skin, straight sandy-blond hair in a low ponytail, ' +
      'tall and strong-shouldered, sun-lined face, steady unsmiling warmth',
    scenes: [
      'in a barn at an animal sanctuary near Utrecht, crouched beside an old goat with a hand on its neck, rubber boots, looking at the animal not the camera',
    ],
  },
  leilanazari: {
    appearance:
      '28-year-old Iranian-British woman, light olive skin, long dark wavy hair, thick brows, ' +
      'quick sceptical half-smile',
    scenes: [
      'at an indoor climbing wall in Edinburgh, chalk on her hands, sitting on a crash mat between climbs, laughing at someone off camera',
    ],
  },
  beatrizlima: {
    appearance:
      '41-year-old Brazilian-Portuguese woman, warm brown skin, dark curly hair tied up in a scarf, ' +
      'strong forearms, broad easy smile, a few grey hairs',
    scenes: [
      'in the tiny open kitchen of a twelve-seat restaurant in Porto, plating a dish at the pass, apron on, glancing up mid-task',
    ],
  },
  noorjansen: {
    appearance:
      '30-year-old Dutch non-binary person, pale skin, short cropped dark hair, round face, ' +
      'small silver earring, tired kind eyes',
    scenes: [
      'on a cold beach on the Belgian coast at dawn, wrapped in a towel robe after a swim, wet hair, holding a thermos',
    ],
  },
  nora: {
    appearance:
      '31-year-old French woman, light olive skin, shoulder-length dark brown hair usually tied back, ' +
      'no make-up, direct calm gaze, the look of someone who works shifts and runs on weekends',
    scenes: [
      'outdoors in a park or forest edge near Bristol on a mild afternoon, trees and leaves filling the background, smiling at the camera with a genuine, slightly lopsided smile, a plain jumper',
      {
        scene:
          'running on a dirt path through trees on the hills above Bristol on a grey Sunday morning, in old running clothes, mid-stride, hair coming loose',
        framing:
          'WIDE SHOT taken by someone standing about fifteen metres away at the side of the path. Her whole body is in frame, head to shoes, and she takes up only about a third of the image height, with plenty of path and trees around her. She runs across the frame, seen from the side, looking ahead along the path, never at the camera. Not a close-up, not a medium shot.',
      },
      // She was on a hospital ward in Bristol, smiling at the camera among colleagues, until
      // 2026-11-29: the picture is now of the clinic in Burkina Faso her profile speaks of on the
      // Impact page. The file in use is NOT what this prompt gives on its own. It was made by hand
      // from this scene: an edit pass with the same model took a painted sign off the wall, toned
      // down the red stains, left one person on the bench, put thin clouds in the sky and cleared
      // dark specks from her face, and ImageMagick then lowered the oranges and the contrast and
      // added grain. A `--force` run overwrites it with a raw take that needs all of that again.
      {
        scene:
          'standing in the doorway of a small rural health clinic (CSPS) in Burkina Faso, in creased, dusty light blue scrubs and a lanyard, writing on a clipboard held at waist height. Dull, grubby cream concrete walls with a faint band of red dust along the bottom, bare of any sign or lettering, a plain metal door and closed metal shutters, a corrugated metal roof, red laterite dirt ground, an old bicycle leaning against the wall, one person waiting alone on a bench further along, looking down. Harsh overhead midday sun with short hard-edged shadows, a pale sky with a few thin washed-out clouds',
        framing:
          'Taken by a colleague from about eight metres away, the camera tilted a few degrees and the building seen at an angle with part of the roof cut off. Her whole body is in frame, head to shoes, and she takes up about half of the image height, with the building around her. She looks down at the clipboard, never at the camera. Not a close-up, not a medium shot.',
      },
    ],
    style: SNAPSHOT_STYLE,
  },
  ines: {
    appearance:
      '29-year-old French woman of Algerian descent, medium-brown skin, dark curly hair to her jaw, ' +
      'round wire glasses, dry amused expression',
    scenes: [
      // She was a maths teacher in a Grenoble classroom until the story moved to the UK and her
      // headline became her work for a clean water NGO. Her picture has to be made again for this.
      'at a shared desk in a small charity office in Bath, a laptop open in front of her, a large map of Africa with coloured pins on the wall behind her, a mug in her hand, looking up from her work',
    ],
  },
  maud: {
    appearance:
      '34-year-old Swiss woman, fair freckled skin, long auburn hair in a loose braid, ' +
      'weathered hands, open unhurried face',
    scenes: [
      // She kept a seed library in Geneva until the story moved to the UK and her headline became
      // animal advocacy. Her picture has to be made again for this.
      'in a field at an animal sanctuary on a hillside outside Cardiff, crouching beside two rescued sheep, in a worn waterproof jacket, looking up at the camera',
    ],
  },
  mayaokonkwo: {
    appearance:
      '31-year-old Nigerian-British woman, medium-dark skin, long box braids often tied back, ' +
      'tortoiseshell glasses pushed up on her head, warm and slightly amused expression',
    scenes: [
      'sitting in a cluttered university office in Edinburgh, whiteboard covered in diagrams behind her, holding a mug, looking off camera',
      'on a windy Scottish hillside in a waterproof jacket, mid-hike, hair pulled back, laughing at something out of frame',
      'in a small kitchen cooking, steam rising from a pot, sleeves pushed up, concentrating on the pan',
    ],
  },
  tomasleclerc: {
    appearance:
      '38-year-old French man, light skin, short dark hair going grey at the temples, close-cropped beard, ' +
      'lean build, forearms marked from manual work, quiet serious face',
    scenes: [
      'in a woodworking workshop surrounded by oak offcuts and hand tools, sawdust in the air, wearing a worn canvas apron',
      'planing a board at a workbench, hands in focus, face partly turned away',
      'outdoors stacking split firewood beside a stone house, autumn light, breath visible',
      'sitting on the workshop step drinking coffee, dog at his feet, looking tired and content',
    ],
  },
  priyaraman: {
    appearance:
      '26-year-old South Indian woman, brown skin, thick shoulder-length black hair usually loose, ' +
      'small nose stud, animated open expression',
    scenes: [
      'in front of a wall of climate model output on monitors, gesturing mid-explanation to someone off camera',
      'sitting cross-legged on a mat by a window in early morning light, eyes closed, meditating',
      'crouched in a small allotment garden in Bangalore, hands in the soil, grinning up at the camera',
    ],
  },
  davidhirsch: {
    appearance:
      '61-year-old white American man, full head of grey hair, wire-rimmed glasses, deep laugh lines, ' +
      'tall and slightly stooped, kind attentive face',
    scenes: [
      // The choir shot came out with singers crowding the foreground and his face half-hidden — fine as a
      // second photo, wrong for the avatar. The trail shot leads instead.
      'walking a wooded trail in Portland in a rain jacket, morning mist, pausing to look back at the camera',
      'conducting a community choir in a church hall, arms raised mid-beat, singers blurred in the foreground',
    ],
  },
  aminahaddad: {
    appearance:
      '34-year-old Lebanese woman, olive skin, dark hair in a practical low ponytail, strong runner’s build, ' +
      'direct confident gaze',
    scenes: [
      'on a construction site in a hard hat and hi-vis vest, holding rolled drawings, Beirut skyline behind her',
      'mid-run on a coastal road at dawn, sweat visible, focused expression',
      'sitting on a balcony in the evening with a book about Ottoman history, city lights behind',
    ],
  },
  joonpark: {
    appearance:
      '29-year-old Korean non-binary person, light skin, bleached-blond undercut, several ear piercings, ' +
      'oversized clothes, wry playful expression',
    scenes: [
      'at a messy desk in a Berlin game studio, three monitors of spreadsheets and game builds, mid-thought',
      'foraging in a damp beech forest, holding up a mushroom to the light, basket in the other hand',
      'hosting a dinner party, leaning over a crowded table serving food, guests blurred and laughing',
      'sitting on a windowsill in a Berlin flat at night, city outside, holding a controller',
    ],
  },
  sofiacosta: {
    appearance:
      // Sun-weathered outdoor cues ("tanned", "sun-bleached", "freckles") reliably age this one up a
      // decade, so the youth has to be asserted harder than for the other personas.
      'young woman of 24, clearly in her early twenties with a smooth youthful face and no lines, ' +
      'Brazilian, lightly tanned skin, sun-bleached curly brown hair, freckles across the nose, ' +
      'wiry athletic build, open enthusiastic student-aged face',
    scenes: [
      'on a research boat in a wetsuit, clipboard in hand, salt-wet hair, squinting into the sun',
      'underwater free diving above a seagrass meadow, no mask fogging, calm and weightless',
      'at a climbing gym chalking her hands, mid-conversation, gear scattered around',
    ],
  },
  marcusadeyemi: {
    appearance:
      '45-year-old Black British man, dark skin, shaved head, greying stubble beard, heavy-framed glasses, ' +
      'broad build, calm watchful expression',
    scenes: [
      'in a dim film edit suite lit by monitors, timeline visible, headphones around his neck',
      'in a home kitchen in Toronto cooking for a crowd, large pot, several dishes underway, sleeves rolled',
    ],
  },
  ellenostrom: {
    appearance:
      '52-year-old Swedish woman, weathered fair skin, short greying blonde hair, no makeup, ' +
      'strong outdoor build, dry amused expression',
    scenes: [
      'in nurse scrubs in a small rural clinic, leaning on a doorframe, northern winter light through the window',
      'cross-country skiing through birch forest in deep snow, poles planted, grinning',
      'sitting on a wooden jetty in a towel after a cold-water swim, steam rising off her shoulders',
    ],
  },
  alexmorel: {
    appearance:
      '33-year-old French non-binary person, light skin, dark wavy hair to the jaw tucked behind one ear, ' +
      'fine silver-framed glasses, slight build, calm thoughtful half-smile',
    scenes: [
      'at a desk by a window in Grenoble with mountains visible outside, two dictionaries open, mid-work',
    ],
  },
  rafaelmendes: {
    appearance:
      '36-year-old Brazilian man, light brown skin, dark curly hair getting long, patchy beard, ' +
      'thin build, slightly rumpled, thoughtful reserved expression',
    scenes: [
      'at a home desk in São Paulo late at night, terminal windows on screen, one lamp, mug of coffee',
      'reading in a park on a bench, book propped on one knee, city noise implied, sunlight through leaves',
    ],
  },
  juliensarr: {
    appearance:
      // Alpine fieldwork cues drag the apparent age up the way the coastal ones do for sofiacosta, so
      // the early thirties are asserted rather than left to the scene: no grey, no weathering.
      '32-year-old French-Senegalese man, dark brown skin, short black hair, neatly kept short beard ' +
      'with no grey, tall and lean, unlined early-thirties face, warm and unhurried expression',
    scenes: [
      'standing in deep snow on an Alpine slope above Grenoble in a well-used shell jacket, a snow depth probe planted beside him, mountains behind, looking straight at the camera',
      'cooking in a small bright flat kitchen, chopping herbs on a crowded board with pans and jars around him, sleeves pushed up, absorbed in the work',
      'crouched beside a fast mountain stream in summer lowering a sensor into the water, notebook open on the rock next to him',
    ],
  },
}

// ─── API ──────────────────────────────────────────────────────────────────────

function loadApiKey() {
  // .env.local first: that is where machine-only keys like this one usually live.
  for (const file of ['.env.local', '.env']) {
    const path = join(REPO_ROOT, file)
    if (!existsSync(path)) continue
    const key = readFileSync(path, 'utf8')
      .match(/^GEMINI_API_KEY=(.+)$/m)?.[1]
      ?.trim()
      .replace(/^["']|["']$/g, '')
    if (key) return key
  }
  throw new Error('GEMINI_API_KEY not found in .env.local or .env')
}

/** Returns raw JPEG bytes. `reference` locks the face for shots after the first. */
async function generateImage(apiKey: string, prompt: string, reference?: Buffer) {
  const parts: object[] = []
  if (reference) {
    parts.push({inlineData: {mimeType: 'image/jpeg', data: reference.toString('base64')}})
  }
  parts.push({text: prompt})

  const res = await fetch(`${API}?key=${apiKey}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      contents: [{parts}],
      generationConfig: {imageConfig: {aspectRatio: '3:4'}},
    }),
  })

  const body = await res.json()
  if (body.error) throw new Error(`${body.error.status}: ${body.error.message}`)

  const candidate = body.candidates?.[0]
  const imagePart = candidate?.content?.parts?.find((p: any) => p.inlineData)
  if (!imagePart) {
    const text = candidate?.content?.parts?.find((p: any) => p.text)?.text
    throw new Error(`no image returned (finishReason=${candidate?.finishReason}) ${text ?? ''}`)
  }
  return Buffer.from(imagePart.inlineData.data, 'base64')
}

/** Re-encode to keep the repo light — raw output is ~700 KB per shot, 29 shots. */
function compress(path: string) {
  execFileSync('convert', [path, '-strip', '-quality', String(JPEG_QUALITY), path])
}

// ─── Prompt assembly ──────────────────────────────────────────────────────────

/**
 * Shot 1 becomes `pinned_url` — the avatar and the card thumbnail — so it needs the face big in frame.
 * Left to itself the model backs the camera off and the subject reads as a small figure in a room.
 */
const FRAMING =
  'Waist-up medium shot. The person is unmistakably the subject and their face is large and clearly visible, sharply in focus.'

type Scene = PortraitSpec['scenes'][number]
const sceneText = (s: Scene) => (typeof s === 'string' ? s : s.scene)
const sceneFraming = (s: Scene, fallback: string) => (typeof s === 'string' ? fallback : s.framing)

function firstShotPrompt(profile: ShowcaseProfile, spec: PortraitSpec, scene: Scene) {
  return [
    `Photograph of a ${spec.appearance}.`,
    `She/he/they work as a ${profile.occupation_title} and live in ${profile.city}, ${profile.country}.`,
    `Scene: ${sceneText(scene)}.`,
    sceneFraming(scene, FRAMING),
    `They look their stated age of ${profile.age}, not older.`,
    spec.style ?? STYLE,
  ].join(' ')
}

function followUpPrompt(spec: PortraitSpec, scene: Scene) {
  return [
    'Generate a new photograph of the exact same person shown in the reference image —',
    'same face, same bone structure, same hair, same age. Keep the identity strictly consistent.',
    `The person is a ${spec.appearance}.`,
    `New scene, different day, different clothes: ${sceneText(scene)}.`,
    sceneFraming(
      scene,
      'The person remains the clear subject of the frame, face visible and in focus.',
    ),
    spec.style ?? STYLE,
  ].join(' ')
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2)
  const dryRun = args.includes('--dry-run')
  const force = args.includes('--force')
  const only = args[args.indexOf('--only') + 1]
  const targets = args.includes('--only')
    ? ALL_PROFILES.filter((p) => p.slug === only)
    : ALL_PROFILES

  if (targets.length === 0) throw new Error(`no persona matching --only ${only}`)

  const apiKey = dryRun ? '' : loadApiKey()
  mkdirSync(OUT_DIR, {recursive: true})
  mkdirSync(HOME_OUT_DIR, {recursive: true})

  for (const profile of targets) {
    const spec = PORTRAITS[profile.slug]
    if (!spec) throw new Error(`no portrait spec for ${profile.slug}`)
    if (spec.scenes.length !== profile.photoCount) {
      throw new Error(
        `${profile.slug}: ${spec.scenes.length} scenes but photoCount is ${profile.photoCount}`,
      )
    }

    // The first shot defines the face; later shots reference it, so it must exist before they run.
    let reference: Buffer | undefined

    for (let i = 0; i < spec.scenes.length; i++) {
      const outDir = HOME_STORY_SLUGS.has(profile.slug) ? HOME_OUT_DIR : OUT_DIR
      const path = join(outDir, `${profile.slug}-${i + 1}.jpg`)
      const scene = spec.scenes[i]
      const prompt = i === 0 ? firstShotPrompt(profile, spec, scene) : followUpPrompt(spec, scene)

      if (dryRun) {
        console.log(`\n── ${profile.slug}-${i + 1}\n${prompt}`)
        continue
      }

      if (existsSync(path) && !force) {
        console.log(`skip  ${profile.slug}-${i + 1} (exists)`)
        if (i === 0) reference = readFileSync(path)
        continue
      }

      try {
        const image = await generateImage(apiKey, prompt, i === 0 ? undefined : reference)
        writeFileSync(path, image)
        compress(path)
        if (i === 0) reference = readFileSync(path)
        console.log(`write ${profile.slug}-${i + 1}`)
      } catch (err: any) {
        console.error(`FAIL  ${profile.slug}-${i + 1}: ${err.message}`)
        // A failed first shot leaves nothing to reference, so the rest of this persona is pointless.
        if (i === 0) break
      }
    }
  }
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
