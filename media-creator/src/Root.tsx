import {Composition, Still} from 'remotion'
import {FORMATS} from './theme'
import {Intro, INTRO_DURATION} from './scenes/Intro'
import {OgCard, OgCardProps} from './scenes/OgCard'
import {OgCardV1} from './scenes/OgCardV1'
import {
  calculateProfileScrollMetadata,
  PROFILE_SCROLL_DURATION,
  ProfileScroll,
  ProfileScrollProps,
} from './scenes/ProfileScroll'
import {PROFILE_TOUR_DURATION, ProfileTour} from './scenes/ProfileTour'
import {calculateSearchDemoMetadata, SearchDemo, SearchDemoProps} from './scenes/SearchDemo'
import {calculateSearchAlertMetadata, SearchAlert, SearchAlertProps} from './scenes/SearchAlert'
import {SpacePostProps} from './components/SpacePostParts'
import {SpacePostCovidConscious} from './scenes/SpacePostCovidConscious'
import {SpacePostImpact} from './scenes/SpacePostImpact'
import {SpacePostVegan} from './scenes/SpacePostVegan'

// What the studio shows for a space post before the render script passes the real figures.
const SPACE_POST_PREVIEW: SpacePostProps = {
  slide: 1,
  figures: [
    {kind: 'members', value: '000', label: 'members'},
    {kind: 'countries', value: '00', label: 'countries'},
    {kind: 'words', value: '000', label: 'words per profile, on average'},
    {kind: 'replies', value: '00%', label: 'of first messages get a reply'},
  ],
  asOf: 'preview',
}

// Register every video composition here. The same Intro scenes render into two
// Instagram-ready canvases; render with:
//   npm run render:post    -> out/compass-intro-post.mp4   (4:5 feed post)
//   npm run render:story   -> out/compass-intro-story.mp4  (9:16 story / reel)
//   npx remotion render <id> out/<name>.mp4
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="IntroPost"
        component={Intro}
        durationInFrames={INTRO_DURATION}
        fps={FORMATS.post.fps}
        width={FORMATS.post.width}
        height={FORMATS.post.height}
      />
      <Composition
        id="IntroStory"
        component={Intro}
        durationInFrames={INTRO_DURATION}
        fps={FORMATS.story.fps}
        width={FORMATS.story.width}
        height={FORMATS.story.height}
      />
      <Composition
        id="ProfileTourStory"
        component={ProfileTour}
        durationInFrames={PROFILE_TOUR_DURATION}
        fps={FORMATS.story.fps}
        width={FORMATS.story.width}
        height={FORMATS.story.height}
      />
      <Composition
        id="ProfileTourPost"
        component={ProfileTour}
        durationInFrames={PROFILE_TOUR_DURATION}
        fps={FORMATS.post.fps}
        width={FORMATS.post.width}
        height={FORMATS.post.height}
      />
      {/* Twelve-second silent b-roll of one whole profile, to lay under the closing sentences of a
          talking-head story. Story format only — it is never a standalone post.

          Which profile it plays is the `username` prop: the page's dimensions, crop and stops all
          come from public/profile-<username>/manifest.json via calculateMetadata, so a new profile
          needs no change here or in the scene.
            node scripts/capture-profile.mjs https://www.compassmeet.com/mhg1
            npm run render:scroll mhg1 */}
      <Composition
        id="ProfileScrollStory"
        component={ProfileScroll}
        durationInFrames={PROFILE_SCROLL_DURATION}
        fps={FORMATS.story.fps}
        width={FORMATS.story.width}
        height={FORMATS.story.height}
        // Cast so the prop type stays `ProfileScrollManifest | null` rather than being narrowed to
        // `null` by inference; calculateMetadata supplies the real manifest.
        defaultProps={{username: 'Martin', manifest: null} as ProfileScrollProps}
        calculateMetadata={calculateProfileScrollMetadata}
      />
      {/* Home-page hero clip. Not a social format: its canvas is the capture viewport, and both
          size and duration come from public/search/manifest.json via calculateMetadata, so a
          re-capture with a different --query needs no change here.
            npm run capture:search && npm run render:search */}
      <Composition
        id="SearchDemoLight"
        component={SearchDemo}
        durationInFrames={480}
        fps={30}
        width={780}
        height={1688}
        // Cast so the prop type stays `SearchManifest | null` rather than being narrowed to `null`
        // by inference; calculateMetadata supplies the real manifest.
        defaultProps={{manifest: null, theme: 'light'} as SearchDemoProps}
        calculateMetadata={calculateSearchDemoMetadata}
      />
      <Composition
        id="SearchDemoDark"
        component={SearchDemo}
        durationInFrames={514}
        fps={30}
        width={780}
        height={1688}
        defaultProps={{manifest: null, theme: 'dark'} as SearchDemoProps}
        calculateMetadata={calculateSearchDemoMetadata}
      />
      {/* The about-page saved-search clip. Canvas and duration come from
          public/alert/<theme>/manifest.json via calculateMetadata, so re-capturing with different
          filters or an extra beat needs no change here.
            npm run capture:alert && npm run render:alert */}
      <Composition
        id="SearchAlertLight"
        component={SearchAlert}
        durationInFrames={480}
        fps={30}
        width={780}
        height={1688}
        defaultProps={{manifest: null, theme: 'light'} as SearchAlertProps}
        calculateMetadata={calculateSearchAlertMetadata}
      />
      <Composition
        id="SearchAlertDark"
        component={SearchAlert}
        durationInFrames={480}
        fps={30}
        width={780}
        height={1688}
        defaultProps={{manifest: null, theme: 'dark'} as SearchAlertProps}
        calculateMetadata={calculateSearchAlertMetadata}
      />
      {/* The default social preview card. A Still, not a Composition — there is no timeline, and
          `remotion still` is the only way it is ever rendered:
            npm run still:og   -> out/compass-og-card.jpg */}
      {/* Note (2026-11-29): there are now three cards, one per page that has a headline of its
          own, all on the light surface (Martin chose it over navy). `npm run still:og` renders:
            OgCard       -> out/og-card-v2.jpg         (the default)
            OgCardVegan  -> out/og-card-vegan-v1.jpg   (/vegan)
            OgCardImpact -> out/og-card-impact-v2.jpg  (/impact; v2 since 2026-12-07, the new headline)
          The navy surface is still in OgCard.tsx: `surface: 'navy'` renders it.
          Note (2026-12-10): a fourth, for the Covid-conscious space:
            OgCardCovidConscious -> out/og-card-covid-conscious-v1.jpg  (/covid-conscious) */}
      {/* Note (2026-12-12): all four are one version up, with the new line under the headline
          ("Profiles a page long", "no paywall"): og-card-v3.jpg, og-card-vegan-v2.jpg,
          og-card-impact-v3.jpg and og-card-covid-conscious-v2.jpg. */}
      {/* Note (2026-12-24): the default card is og-card-v4.jpg, with the home headline "where nobody
          profits while you look". */}
      <Still
        id="OgCard"
        component={OgCard}
        width={FORMATS.og.width}
        height={FORMATS.og.height}
        defaultProps={{variant: 'default', surface: 'light'} as OgCardProps}
      />
      <Still
        id="OgCardVegan"
        component={OgCard}
        width={FORMATS.og.width}
        height={FORMATS.og.height}
        defaultProps={{variant: 'vegan', surface: 'light'} as OgCardProps}
      />
      <Still
        id="OgCardImpact"
        component={OgCard}
        width={FORMATS.og.width}
        height={FORMATS.og.height}
        defaultProps={{variant: 'impact', surface: 'light'} as OgCardProps}
      />
      <Still
        id="OgCardCovidConscious"
        component={OgCard}
        width={FORMATS.og.width}
        height={FORMATS.og.height}
        defaultProps={{variant: 'covid-conscious', surface: 'light'} as OgCardProps}
      />
      {/* The Instagram posts about the spaces: a carousel of 4:5 slides each, one Still per space
          whose `slide` prop picks the slide. Rendered by the script, which reads the live figures
          of the numbers slide and passes them as props:
            npm run render:space vegan             -> out/space-vegan/01-cover.jpg …, caption.txt
            npm run render:space impact            -> out/space-impact/
            npm run render:space covid-conscious   -> out/space-covid-conscious/
          The figures below are placeholders for the studio preview, never rendered into a post. */}
      <Still
        id="SpacePostVegan"
        component={SpacePostVegan}
        width={FORMATS.post.width}
        height={FORMATS.post.height}
        defaultProps={SPACE_POST_PREVIEW}
      />
      <Still
        id="SpacePostImpact"
        component={SpacePostImpact}
        width={FORMATS.post.width}
        height={FORMATS.post.height}
        defaultProps={SPACE_POST_PREVIEW}
      />
      <Still
        id="SpacePostCovidConscious"
        component={SpacePostCovidConscious}
        width={FORMATS.post.width}
        height={FORMATS.post.height}
        defaultProps={SPACE_POST_PREVIEW}
      />
      {/* The first card (og-card-v1.jpg), kept so it can be rebuilt; nothing uploads it any more. */}
      <Still
        id="OgCardV1"
        component={OgCardV1}
        width={FORMATS.og.width}
        height={FORMATS.og.height}
      />
    </>
  )
}
