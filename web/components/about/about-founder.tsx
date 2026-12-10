import Image from 'next/image'
import {AboutBlock, AboutPart, AboutText} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {useT} from 'web/lib/locale'

/** The portrait, as a file of the site: 1440 by 1920, the face in the upper middle. */
const FOUNDER_PHOTO = '/images/about/martin-braquet.jpg'

/**
 * Martin's portrait, a static file of the site and never fetched. It used to be read live from his
 * public profile, which tied this page to whatever that profile showed: a profile photo can be
 * changed, reordered or hidden from visitors at any time, for reasons that have nothing to do with
 * this page, and the founder's portrait here should not change or vanish with it. A file also
 * arrives with the HTML, with no request to wait for and nothing to fall back to.
 *
 * It is the one photo in this part: he is writing about himself, in his own section. Above the text
 * on a narrow screen, as a square crop three quarters of the column wide and never over 18rem: a
 * small picture read as an avatar there, and one from edge to edge took the screen from the text.
 * From `xl` it is the whole 3:4 portrait, in the margin.
 */
function FounderPhoto() {
  return (
    <div className="relative aspect-square w-3/4 max-w-72 overflow-hidden rounded-media ring-1 ring-line xl:aspect-3/4 xl:w-full xl:max-w-none">
      {/* `object-position` keeps the face in the square crop: it is in the upper half of the frame. */}
      <Image
        src={FOUNDER_PHOTO}
        alt="Martin Braquet"
        fill
        sizes="(min-width: 1280px) 256px, (min-width: 420px) 288px, 75vw"
        className="object-cover object-[50%_25%]"
        priority
      />
    </div>
  )
}

/**
 * Part 2: why Martin started Compass. Short, in the first person, with his photograph: a person at
 * the top of the page is the first answer to "is anyone accountable for this?". The mission and
 * the vision each survive as one sentence of his text, not as blocks of their own.
 *
 * The photo comes before the text in the document (`asideFirst`), so on a phone the reader sees who
 * is writing before reading him, not after three paragraphs. That he still does most of the work is
 * said once on the page, in the list of what Compass is not good at yet.
 */
export function AboutFounder() {
  const t = useT()
  const part = useAboutPart('why')
  return (
    <AboutPart {...part}>
      <AboutBlock aside={<FounderPhoto />} asideFirst>
        <AboutText>
          {t(
            'about.why.p1',
            'I’m Martin Braquet, a quantitative engineer and researcher from Belgium, now based in the UK. I have over five years of experience developing fast and secure applications. While studying and working in the United States, I talked online with people all over the world. A few of them saw life the way I do: helping vulnerable people while recognizing that our own happiness comes mostly from the mind, not from owning more. After traveling to Asia to meet the two I felt closest to, I realized I would never have found them without the internet.',
          )}
        </AboutText>
        <AboutText>
          {t(
            'about.why.p2.v2',
            "But the platforms I was using weren't built for finding them: they earned money for as long as I kept looking. Swiping through photos and digging for the bio behind each one, I went through hundreds of attempts that led nowhere, with the rejection and disappointment that came with them. So in 2025 I started Compass, to give other people a better chance of finding their people than I had. Read [my profile](/Martin) to learn more, and feel free to reach out!",
          )}
        </AboutText>
      </AboutBlock>
    </AboutPart>
  )
}
