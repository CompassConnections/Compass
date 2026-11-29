import {SpacePage} from 'web/components/spaces/space-page'
import {getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'

export const getStaticProps = getHomeStaticProps('impact')

/** The Impact space's landing page at its own address, for a signed-in member who wants to see it. */
export default function ImpactSpaceHome({home}: {home: HomeData}) {
  return <SpacePage space="impact" home={home} landing />
}
