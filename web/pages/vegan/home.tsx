import {SpacePage} from 'web/components/spaces/space-page'
import {getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'

export const getStaticProps = getHomeStaticProps('vegan')

/** The Vegan space's landing page at its own address, for a signed-in member who wants to see it. */
export default function VeganSpaceHome({home}: {home: HomeData}) {
  return <SpacePage space="vegan" home={home} landing />
}
