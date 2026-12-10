import {SpacePage} from 'web/components/spaces/space-page'
import {getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'

export const getStaticProps = getHomeStaticProps('covid-conscious')

/** The Covid-conscious space's landing page at its own address, for a signed-in member who wants to see it. */
export default function CovidConsciousSpaceHome({home}: {home: HomeData}) {
  return <SpacePage space="covid-conscious" home={home} landing />
}
