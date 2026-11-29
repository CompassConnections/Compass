import {SpacePage} from 'web/components/spaces/space-page'
import {getHomeStaticProps, type HomeData} from 'web/lib/home/home-data'

export const getStaticProps = getHomeStaticProps('impact')

export default function ImpactSpace({home}: {home: HomeData}) {
  return <SpacePage space="impact" home={home} />
}
